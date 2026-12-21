// src/components/shared/FirstRunPreload.tsx
//
// أول مرة يفتح فيها المستخدم التطبيق: بنحمّل البيانات الأساسية مرة واحدة
// (الأبطال، المعدات، الأركانا، التعويذات، التحديثات، الأكواد، مقارنة البيلد،
// الأحداث) قبل ما يشوف الرئيسية أو شاشة الدخول، عشان أول تجربة تبقى كاملة
// بدل شاشات فاضية بتتحمّل قدامه.
//
// قواعد متفق عليها:
// - بدون نت: مفيش أي تحميل ولا شاشة بتمنع الدخول. التطبيق بيفتح عادي مع شريط
//   «لا يوجد اتصال»، والمودال مش بيظهر أصلًا.
// - المفتاح النهائي (hok-cache:first-run-done:v1) بيتكتب بس لما كل الخطوات
//   تنجح. الخطوات اللي فشلت بتتحفظ وبتتحاول تاني في الفتحة الجاية.
// - المودال جوّه الشاشة (مش شاشة لوحدها)، والكلمة اللي بتتغيّر هي اسم الخطوة
//   الجارية، وتحتيه سطر بيطمّن المستخدم إنها مرة واحدة بس.

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ActivityIndicator, Animated, StyleSheet, Text, View } from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useDispatch } from "react-redux";
import { useTheme } from "../../context/ThemeContext";
import { ThemeColors } from "../../theme/theme";
import { APP_FONT } from "../../theme/typography";
import { BORDER, RADIUS, SPACING } from "../../theme/layout";
import { supabase } from "../../lib/supabaseClient";
import { CACHE_KEYS } from "../../lib/offlineCache";
import { refreshVersionedCache } from "../../lib/datasetVersion";
import { useNetworkStatus } from "../../hooks/useNetworkStatus";
import type { AppDispatch } from "../../store/store";
import { fetchHeroes } from "../../store/slices/heroesSlice";
import { fetchSections } from "../../store/slices/sectionsSlice";
import { fetchCarousel } from "../../store/slices/carouselSlice";
import { fetchActiveEvents } from "../../store/slices/eventsSlice";
import { fetchHokFeed } from "../../store/slices/hokFeedSlice";
import { fetchEquipment } from "../../store/slices/equipmentSlice";
import { fetchSpells } from "../../store/slices/spellsSlice";
import { fetchEmblems } from "../../store/slices/emblemsSlice";
import { fetchTalents } from "../../store/slices/talentsSlice";
import { prefetchFirstRunImages } from "../../lib/firstRunImages";

/** المفتاح اللي معناه «التحميل الأول خلص بالكامل». */
export const FIRST_RUN_DONE_KEY = "hok-cache:first-run-done:v1";
/** الخطوات اللي نجحت، عشان اللي فشل بس هو اللي يتحاول تاني. */
const FIRST_RUN_STEPS_KEY = "hok-cache:first-run-steps:v1";
/**
 * سقف زمن المودال: لو الخطوات ما خلصتش في المدة دي، المودال بيقفل والتطبيق
 * بيفتح باللي وصل، والباقي بيكمّل في الخلفية. ممنوع أي خطوة تحبس المستخدم.
 */
const PRELOAD_DEADLINE_MS = 10000;

interface PreloadStep {
  id: string;
  label: string;
  run: (dispatch: AppDispatch) => Promise<void>;
}

const PRELOAD_STEPS: PreloadStep[] = [
  {
    // خطوة واحدة للأقسام: الأقسام + الكاروسيل + خلاصة التحديثات + بيانات
    // مقارنة المعدات — كلها نص خفيف.
    id: "sections",
    label: "الأقسام",
    run: async (dispatch) => {
      await dispatch(fetchSections(null)).unwrap();
      await dispatch(fetchCarousel(null)).unwrap();
      void dispatch(fetchHokFeed(null))
        .unwrap()
        .catch(() => undefined);
      await refreshVersionedCache({
        key: CACHE_KEYS.buildCompareItems,
        table: "equipment",
        fetchRows: async () => {
          const { data, error } = await supabase
            .from("equipment")
            .select("id,name,image_url,cost,attributes");
          if (error) throw error;
          return data ?? [];
        },
      });
    },
  },
  {
    id: "heroes",
    label: "أسماء الأبطال",
    run: async (dispatch) => void (await dispatch(fetchHeroes(null)).unwrap()),
  },
  {
    // بيانات المراجع كاملة: المعدات والتعويذات والأركانا والتعويدات — كلها
    // بتتحفظ في redux-persist، فبعد أول فتح التطبيق بيفتح أوفلاين بكل حاجة.
    id: "reference",
    label: "المعدات والتعويذات والأركانا",
    run: async (dispatch) => {
      await dispatch(fetchEquipment(null)).unwrap();
      await dispatch(fetchSpells(null)).unwrap();
      await dispatch(fetchEmblems(null)).unwrap();
      void dispatch(fetchTalents(null))
        .unwrap()
        .catch(() => undefined);
    },
  },
  {
    // صور القوايم الأساسية ورا شاشة التحميل، عشان التطبيق يبقى كامل أوفلاين
    // بعد أول فتحة. صور التفاصيل الكبيرة بتكمّل في الخلفية بعد كده.
    id: "images",
    label: "صور الأبطال والمعدات",
    run: async () => {
      await prefetchFirstRunImages();
    },
  },
  {
    id: "events",
    label: "الأحداث",
    run: async (dispatch) => void (await dispatch(fetchActiveEvents()).unwrap()),
  },
  {
    id: "codes",
    label: "الأكواد",
    run: async () => {
      await refreshVersionedCache({
        key: CACHE_KEYS.redeemCodes,
        table: "redeem_codes",
        fetchRows: async () => {
          const { data, error } = await supabase
            .from("redeem_codes")
            .select("code,reward,expires_at")
            .order("expires_at", { ascending: true, nullsFirst: false });
          if (error) throw error;
          return data ?? [];
        },
      });
    },
  },
];

type Phase = "idle" | "running" | "done" | "partial";

export default function FirstRunPreload() {
  const { theme } = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);
  const dispatch = useDispatch<AppDispatch>();
  const isConnected = useNetworkStatus();
  const [phase, setPhase] = useState<Phase>("idle");
  const [currentLabel, setCurrentLabel] = useState(PRELOAD_STEPS[0].label);
  const [completed, setCompleted] = useState(0);
  const startedRef = useRef(false);
  const fade = useRef(new Animated.Value(0)).current;

  const runPreload = useCallback(async () => {
    setPhase("running");
    Animated.timing(fade, { toValue: 1, duration: 220, useNativeDriver: true }).start();

    let alreadyDone: Record<string, boolean> = {};
    try {
      const raw = await AsyncStorage.getItem(FIRST_RUN_STEPS_KEY);
      if (raw) alreadyDone = JSON.parse(raw) as Record<string, boolean>;
    } catch {
      alreadyDone = {};
    }

    const done: Record<string, boolean> = { ...alreadyDone };
    let finished = Object.keys(done).filter((key) => done[key]).length;
    setCompleted(finished);

    const deadline = Date.now() + PRELOAD_DEADLINE_MS;
    let ranOutOfTime = false;

    for (const step of PRELOAD_STEPS) {
      if (done[step.id]) continue;
      const remaining = deadline - Date.now();
      if (remaining <= 0) {
        ranOutOfTime = true;
        break;
      }
      setCurrentLabel(step.label);
      try {
        // كل خطوة مسموح لها بالمتبقي من الـ١٠ ثواني بس.
        await Promise.race([
          step.run(dispatch),
          new Promise((_resolve, reject) =>
            setTimeout(() => reject(new Error("preload-timeout")), remaining),
          ),
        ]);
        done[step.id] = true;
        finished += 1;
        setCompleted(finished);
        try {
          await AsyncStorage.setItem(FIRST_RUN_STEPS_KEY, JSON.stringify(done));
        } catch {
          // الحفظ فشل: الخطوة هتتعاد المرة الجاية، مش مشكلة.
        }
      } catch (stepError) {
        // مهلة خلصت: منسجّلش الخطوة فاشلة (هي لسه بتحمّل) — بنقفل المودال
        // وبنكمّل في الخلفية.
        if (stepError instanceof Error && stepError.message === "preload-timeout") {
          ranOutOfTime = true;
          break;
        }
        done[step.id] = false;
      }
    }

    if (ranOutOfTime) {
      // المودال بيقفل فورًا، والباقي بيكمّل بهدوء من غير ما يمنع أي شاشة.
      setPhase("done");
      void (async () => {
        for (const step of PRELOAD_STEPS) {
          if (done[step.id]) continue;
          try {
            await step.run(dispatch);
            done[step.id] = true;
            try {
              await AsyncStorage.setItem(FIRST_RUN_STEPS_KEY, JSON.stringify(done));
            } catch {
              // تجاهل
            }
          } catch {
            done[step.id] = false;
          }
        }
        if (PRELOAD_STEPS.every((step) => done[step.id])) {
          try {
            await AsyncStorage.setItem(FIRST_RUN_DONE_KEY, "1");
          } catch {
            // تجاهل
          }
        }
      })();
      return;
    }

    const allDone = PRELOAD_STEPS.every((step) => done[step.id]);
    if (allDone) {
      try {
        await AsyncStorage.setItem(FIRST_RUN_DONE_KEY, "1");
      } catch {
        // لو الحفظ فشل، المودال هيتكرر المرة الجاية — أفضل من إنه مايظهرش أبدًا.
      }
      setPhase("done");
    } else {
      setPhase("partial");
    }
  }, [dispatch, fade]);

  useEffect(() => {
    if (startedRef.current) return;
    // بدون نت: مفيش مودال ولا انتظار. بنسيب التطبيق يفتح عادي.
    if (isConnected === false) return;
    if (isConnected !== true) return;
    startedRef.current = true;
    let cancelled = false;
    void AsyncStorage.getItem(FIRST_RUN_DONE_KEY).then((value) => {
      if (cancelled || value === "1") return;
      void runPreload();
    });
    return () => {
      cancelled = true;
    };
  }, [isConnected, runPreload]);

  // المودال بيختفي في الحالتين: نجاح (على طول) أو فشل جزئي (بعد ما نقول
  // للمستخدم إن اللي فشل هيتحاول تاني). عمره ما يفضل قافل التطبيق.
  useEffect(() => {
    if (phase !== "done" && phase !== "partial") return;
    const delay = phase === "partial" ? 2600 : 150;
    const timer = setTimeout(() => {
      Animated.timing(fade, { toValue: 0, duration: 220, useNativeDriver: true }).start(() =>
        setPhase("idle"),
      );
    }, delay);
    return () => clearTimeout(timer);
  }, [phase, fade]);

  if (phase === "idle") return null;

  const total = PRELOAD_STEPS.length;
  const progress = Math.min(1, completed / total);

  return (
    <Animated.View style={[styles.overlay, { opacity: fade }]} pointerEvents="auto">
      <View style={styles.card} accessibilityLabel="جاري تحميل بيانات التطبيق">
        {phase === "partial" ? null : <ActivityIndicator color={theme.primary} />}
        <Text style={styles.title}>
          {phase === "partial" ? "بعض البيانات ما اتحملتش" : "جاري تحميل بيانات التطبيق"}
        </Text>
        {phase === "partial" ? (
          <Text style={styles.step}>هنحاول تاني المرة الجاية لما تفتح التطبيق.</Text>
        ) : (
          <Text style={styles.step}>{currentLabel}</Text>
        )}
        <View style={styles.track}>
          <View style={[styles.fill, { width: `${Math.round(progress * 100)}%` }]} />
        </View>
        <Text style={styles.note}>التحميل الأولي سريع — باقي الصور بتتنزّل في الخلفية.</Text>
      </View>
    </Animated.View>
  );
}

const createStyles = (theme: ThemeColors) =>
  StyleSheet.create({
    overlay: {
      ...StyleSheet.absoluteFillObject,
      backgroundColor: theme.background,
      alignItems: "center",
      justifyContent: "center",
      padding: SPACING.xl,
      zIndex: 50,
    },
    card: {
      width: "100%",
      maxWidth: 340,
      alignItems: "center",
      gap: SPACING.sm,
      paddingVertical: SPACING.xl,
      paddingHorizontal: SPACING.lg,
      borderRadius: RADIUS.card,
      borderWidth: BORDER.hairline,
      borderColor: theme.goldHairline,
      backgroundColor: theme.card,
    },
    title: {
      fontFamily: APP_FONT.bold,
      fontSize: 17,
      color: theme.textPrimary,
      textAlign: "center",
      writingDirection: "rtl",
    },
    step: {
      fontFamily: APP_FONT.semibold,
      fontSize: 15,
      color: theme.primary,
      textAlign: "center",
      writingDirection: "rtl",
      minHeight: 22,
    },
    track: {
      width: "100%",
      height: 6,
      borderRadius: RADIUS.pill,
      backgroundColor: theme.surfaceElevated,
      overflow: "hidden",
      marginTop: SPACING.xs,
    },
    fill: { height: "100%", borderRadius: RADIUS.pill, backgroundColor: theme.primary },
    note: {
      fontFamily: APP_FONT.regular,
      fontSize: 12.5,
      color: theme.textSecondary,
      textAlign: "center",
      writingDirection: "rtl",
    },
  });

// src/components/shared/FirstRunPreload.tsx
//
// أول مرة يفتح فيها المستخدم التطبيق: بنحمّل البيانات الأساسية مرة واحدة
// (الأبطال، المعدات، الأركانا، التعويذات، التحديثات، الأكواد، مقارنة البيلد،
// الأحداث) قبل ما يشوف الرئيسية أو شاشة الدخول، عشان أول تجربة تبقى كاملة
// بدل شاشات فاضية بتتحمّل قدامه.
//
// قواعد متفق عليها:
// - بدون نت: مفيش شاشة ولا انتظار — التطبيق بيفتح عادي مع شريط «لا يوجد اتصال».
//   وأول ما الاتصال يرجع في نفس الجلسة بنبدأ التحميل على طول.
// - المفتاح النهائي (hok-cache:first-run-done:v1) بيتكتب بس لما كل الخطوات
//   تنجح. الخطوات اللي فشلت بتتحفظ وبتتحاول مرة أخرى في الفتحة الجاية.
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
import { useNetworkStatus } from "../../hooks/useNetworkStatus";
import { refreshVersionedCache } from "../../lib/datasetVersion";
import { store, type AppDispatch } from "../../store/store";
import { fetchHeroes } from "../../store/slices/heroesSlice";
import { fetchSections } from "../../store/slices/sectionsSlice";
import { fetchCarousel } from "../../store/slices/carouselSlice";
import { fetchActiveEvents } from "../../store/slices/eventsSlice";
import { fetchHokFeed } from "../../store/slices/hokFeedSlice";
import { fetchEquipment } from "../../store/slices/equipmentSlice";
import { fetchSpells } from "../../store/slices/spellsSlice";
import { fetchEmblems } from "../../store/slices/emblemsSlice";
import { fetchTalents } from "../../store/slices/talentsSlice";
import { prefetchHeroDetails } from "../../store/slices/heroesSlice";
import { fetchRanks } from "../../store/slices/ranksSlice";
import { fetchRecipeComponents } from "../../store/slices/recipeComponentsSlice";
import { fetchHomeSections } from "../../services/homeSections";
import { fetchUiStrings } from "../../services/uiStrings";
import { fetchFreeBlocks } from "../../services/freeScreen";
import { fetchAllAppSettings } from "../../services/appSettings";
import { refreshAccountTypeStyles } from "../../services/accountTypeStyles";
import { prefetchImageSection } from "../../lib/firstRunImages";

/** المفتاح اللي معناه «التحميل الأول خلص بالكامل». */
export const FIRST_RUN_DONE_KEY = "hok-cache:first-run-done:v1";
/** الخطوات اللي نجحت، عشان اللي فشل بس هو اللي يتحاول مرة أخرى. */
const FIRST_RUN_STEPS_KEY = "hok-cache:first-run-steps:v1";
/**
 * سقف زمن المودال: لو الخطوات ما خلصتش في المدة دي، المودال بيقفل والتطبيق
 * بيفتح باللي وصل، والباقي بيكمّل في الخلفية. ممنوع أي خطوة تحبس المستخدم.
 */
const PRELOAD_DEADLINE_MS = 240000;

interface PreloadStep {
  id: string;
  label: string;
  /**
   * خطوة أساسية: من غيرها الشاشات الأساسية مش هتشتغل. علم «خلص» بيتكتب لما
   * الأساسية كلها تنجح بس — خطوة كمالية (صور/تفاصيل/أحداث) تفشل مش بتمنع
   * العلم، وإلا مصدر واحد متذبذب يخلّي الشاشة ترجع للأبد (٢٣ ديسمبر).
   */
  required?: boolean;
  /** onProgress: نسبة تقدّم داخل البند نفسه (٠ إلى ١). */
  run: (dispatch: AppDispatch, onProgress: (fraction: number) => void) => Promise<void>;
}

const PRELOAD_STEPS: PreloadStep[] = [
  {
    id: "sections",
    required: true,
    label: "الأقسام — معلومات",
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
    id: "images:carousel",
    label: "الأقسام — صور",
    run: async (_dispatch, onProgress) => {
      await prefetchImageSection("carousel", (done, total) => onProgress(total ? done / total : 1));
    },
  },
  {
    id: "heroes",
    required: true,
    label: "الأبطال — معلومات",
    run: async (dispatch) => void (await dispatch(fetchHeroes(null)).unwrap()),
  },
  {
    id: "images:heroes",
    label: "الأبطال — صور",
    run: async (_dispatch, onProgress) => {
      await prefetchImageSection("heroes", (done, total) => onProgress(total ? done / total : 1));
    },
  },
  {
    id: "equipment",
    required: true,
    label: "المعدات — معلومات",
    run: async (dispatch) => void (await dispatch(fetchEquipment(null)).unwrap()),
  },
  {
    id: "images:equipment",
    label: "المعدات — صور",
    run: async (_dispatch, onProgress) => {
      await prefetchImageSection("equipment", (done, total) =>
        onProgress(total ? done / total : 1),
      );
    },
  },
  {
    id: "spells",
    required: true,
    label: "التعويذات — معلومات",
    run: async (dispatch) => void (await dispatch(fetchSpells(null)).unwrap()),
  },
  {
    id: "images:spells",
    label: "التعويذات — صور",
    run: async (_dispatch, onProgress) => {
      await prefetchImageSection("spells", (done, total) => onProgress(total ? done / total : 1));
    },
  },
  {
    id: "emblems",
    required: true,
    label: "الأركانا — معلومات",
    run: async (dispatch) => void (await dispatch(fetchEmblems(null)).unwrap()),
  },
  {
    id: "images:emblems",
    label: "الأركانا — صور",
    run: async (_dispatch, onProgress) => {
      await prefetchImageSection("emblems", (done, total) => onProgress(total ? done / total : 1));
    },
  },
  {
    id: "talents",
    required: true,
    label: "الأركانا — تعويذات",
    run: async (dispatch) => {
      void dispatch(fetchTalents(null))
        .unwrap()
        .catch(() => undefined);
    },
  },
  {
    id: "images:arcana",
    label: "الأركانا — صور التعويذات",
    run: async (_dispatch, onProgress) => {
      await prefetchImageSection("arcana", (done, total) => onProgress(total ? done / total : 1));
    },
  },
  {
    // مهارات كل بطل وأسلوب اللعب بييجوا من تفاصيل الأبطال — أثقل خطوة بيانات.
    id: "heroDetails",
    label: "الأبطال — مهارات وأسلوب لعب",
    run: async (dispatch, onProgress) => {
      const ids = (store.getState().heroes.data ?? []).map((hero) => String(hero.id));
      // طلب واحد لكل التفاصيل بدل دفعات ١٠: نفس الحجم، طلب واحد بدل ١٣،
      // والأوفرايدز بتتجاب مرة واحدة جواه بدل مرة مع كل دفعة.
      if (ids.length) {
        await dispatch(prefetchHeroDetails(ids))
          .unwrap()
          .catch(() => undefined);
      }
      onProgress(1);
    },
  },
  {
    id: "images:heroFull",
    label: "الأبطال — صور كبيرة",
    run: async (_dispatch, onProgress) => {
      await prefetchImageSection("heroFull", (done, total) => onProgress(total ? done / total : 1));
    },
  },
  {
    id: "images:skills",
    label: "الأبطال — صور المهارات",
    run: async (_dispatch, onProgress) => {
      await prefetchImageSection("skills", (done, total) => onProgress(total ? done / total : 1));
    },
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
  {
    id: "events",
    label: "الأحداث",
    run: async (dispatch) => void (await dispatch(fetchActiveEvents()).unwrap()),
  },
  {
    // إعدادات ونصوص وأقسام وأركانا الصور: محتواها ثابت ومابتتغيرش لحظيًا،
    // فبتتسحب مرة واحدة في أول فتحة عشان مفيش شاشة تطلع فاضية أوفلاين.
    id: "config",
    label: "الإعدادات والنصوص",
    run: async (dispatch) => {
      await Promise.all([
        fetchHomeSections().catch(() => undefined),
        fetchUiStrings().catch(() => undefined),
        fetchFreeBlocks().catch(() => undefined),
        fetchAllAppSettings().catch(() => undefined),
        refreshAccountTypeStyles().catch(() => undefined),
        dispatch(fetchRecipeComponents(null))
          .unwrap()
          .catch(() => undefined),
        dispatch(fetchRanks(null))
          .unwrap()
          .catch(() => undefined),
      ]);
    },
  },
  {
    id: "images:profile",
    label: "صورة البروفايل",
    run: async (_dispatch, onProgress) => {
      await prefetchImageSection("profile", (done, total) => onProgress(total ? done / total : 1));
    },
  },
];

/** أرقام لاتينية (قرار طارق ٢٤ ديسمبر: مفيش أرقام عربية-هندية في التطبيق). */
const arabicNumber = (value: number): string => String(value);

type Phase = "idle" | "running" | "done" | "partial";

export default function FirstRunPreload() {
  const { theme } = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);
  const dispatch = useDispatch<AppDispatch>();
  const isConnected = useNetworkStatus();
  const [phase, setPhase] = useState<Phase>("idle");
  const [currentLabel, setCurrentLabel] = useState(PRELOAD_STEPS[0].label);
  const [completed, setCompleted] = useState(0);
  // تقدّم البند الحالي (٠ إلى ١) — بيخلّي الشريط يتحرك جوه البند مش بس بين البنود.
  const [stepFraction, setStepFraction] = useState(0);
  const startedRef = useRef(false);
  const fade = useRef(new Animated.Value(0)).current;

  const retryOptionalSteps = useCallback(async () => {
    let done: Record<string, boolean> = {};
    try {
      const raw = await AsyncStorage.getItem(FIRST_RUN_STEPS_KEY);
      if (raw) done = JSON.parse(raw) as Record<string, boolean>;
    } catch {
      return;
    }
    const pending = PRELOAD_STEPS.filter((step) => !step.required && !done[step.id]);
    for (const step of pending) {
      try {
        await step.run(dispatch, () => undefined);
        done[step.id] = true;
        await AsyncStorage.setItem(FIRST_RUN_STEPS_KEY, JSON.stringify(done));
      } catch {
        // فشلت تاني: بنقف هنا ونسيبها لفتحة تانية — مفيش لفّة إعادة محاولة.
        break;
      }
    }
  }, [dispatch]);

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
      setStepFraction(0);
      try {
        await Promise.race([
          step.run(dispatch, (fraction) => {
            if (Number.isFinite(fraction)) setStepFraction(Math.max(0, Math.min(1, fraction)));
          }),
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
            await step.run(dispatch, () => undefined);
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

    // شرط العلم: الخطوات الأساسية بس. أي خطوة كمالية فشلت بتتحاول في الخلفية
    // في فتحة تانية من غير ما الشاشة ترجع.
    const requiredDone = PRELOAD_STEPS.filter((step) => step.required).every(
      (step) => done[step.id],
    );
    if (requiredDone) {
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
    // القرار عند الفتح وعند أي تغيّر في الاتصال: علم «خلص» بيتقرأ الأول، وأول
    // ما الاتصال يبقى متأكد (حتى لو حصل بعد الفتح بشوية في نفس الجلسة) بنبدأ
    // على طول — من غير أي مهلة انتظار مصطنعة. بدون نت: مفيش شاشة، والتطبيق
    // بيفتح عادي زي الأول.
    if (isConnected !== true) return;
    let cancelled = false;
    void (async () => {
      let doneFlag: string | null = null;
      try {
        doneFlag = await AsyncStorage.getItem(FIRST_RUN_DONE_KEY);
      } catch {
        doneFlag = null;
      }
      if (cancelled) return;
      if (doneFlag === "1") {
        // التحميل الأول خلص خلاص: مفيش شاشة أبدًا. بس لو فيه خطوة كمالية
        // كانت فشلت، بنحاول مرة أخرى بهدوء في الخلفية — مرة واحدة في الفتحة.
        void retryOptionalSteps();
        return;
      }
      startedRef.current = true;
      void runPreload();
    })();
    return () => {
      cancelled = true;
    };
  }, [isConnected, runPreload]);

  // المودال بيختفي في الحالتين: نجاح (على طول) أو فشل جزئي (بعد ما نقول
  // للمستخدم إن اللي فشل هيتحاول مرة أخرى). عمره ما يفضل قافل التطبيق.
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
  const progress = Math.min(1, (completed + (phase === "running" ? stepFraction : 0)) / total);

  return (
    <Animated.View style={[styles.overlay, { opacity: fade }]} pointerEvents="auto">
      <View style={styles.card} accessibilityLabel="جاري تحميل بيانات التطبيق">
        {phase === "partial" ? null : <ActivityIndicator color={theme.primary} />}
        <Text style={styles.title}>
          {phase === "partial" ? "بعض البيانات ما اتحملتش" : "بنجهّز التطبيق لأول مرة"}
        </Text>
        {phase === "partial" ? (
          <Text style={styles.step}>هنحاول مرة أخرى المرة الجاية لما تفتح التطبيق.</Text>
        ) : (
          <Text style={styles.step}>{currentLabel}</Text>
        )}
        <View style={styles.track}>
          <View style={[styles.fill, { width: `${Math.round(progress * 100)}%` }]} />
        </View>
        {phase === "partial" ? null : (
          <Text style={styles.counter}>
            {`خلص ${arabicNumber(completed)} من ${arabicNumber(total)} · ${arabicNumber(
              Math.round(progress * 100),
            )}٪`}
          </Text>
        )}
        <Text style={styles.note}>
          {phase === "partial"
            ? "هنكمّل الباقي في الخلفية."
            : "مرة واحدة فقط. بعد ذلك يفتح التطبيق ويعمل بدون إنترنت. وإذا أغلقت التطبيق، يستكمل التحميل من حيث توقف."}
        </Text>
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
      // الشريط بيتملى من اليمين زي اتجاه الصفحة.
      alignItems: "flex-end",
      height: 6,
      borderRadius: RADIUS.pill,
      backgroundColor: theme.surfaceElevated,
      overflow: "hidden",
      marginTop: SPACING.xs,
    },
    fill: { height: "100%", borderRadius: RADIUS.pill, backgroundColor: theme.primaryFill },
    counter: {
      fontFamily: APP_FONT.medium,
      fontSize: 12,
      color: theme.textMuted,
      textAlign: "center",
      writingDirection: "rtl",
    },
    note: {
      fontFamily: APP_FONT.regular,
      fontSize: 12.5,
      color: theme.textSecondary,
      textAlign: "center",
      writingDirection: "rtl",
    },
  });

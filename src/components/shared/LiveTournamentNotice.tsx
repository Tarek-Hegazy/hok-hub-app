// src/components/shared/LiveTournamentNotice.tsx
//
// إشعار جوه التطبيق لما بطولة تبدأ. البوش لسه مش مفعّل، فده البديل: بنقرأ صف
// live_tournament كل دقيقة، وأول مرة نشوف video_id جديد بنطلع بانر فوق لمدة
// ١٥ ثانية، وبنسجّل إننا علنّاه عشان ميتكررش مع كل فتحة.

import React, { useCallback, useEffect, useState } from "react";
import { isAppActive } from "../../lib/appLifecycle";
import { Platform, Pressable, StyleSheet, Text, View } from "react-native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import type { RootStackParamList } from "../../navigation/types";
import { useNavigation } from "@react-navigation/native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useTheme } from "../../context/ThemeContext";
import { ThemeColors } from "../../theme/theme";
import { APP_FONT } from "../../theme/typography";
import { BORDER, MIN_TOUCH_TARGET, RADIUS, SPACING } from "../../theme/layout";
import { LiveTournament, fetchLiveTournament } from "../../services/liveTournament";

const ANNOUNCED_KEY = "hokhub-live-tournament-announced";
const POLL_MS = 60_000;
const VISIBLE_MS = 15_000;

export default function LiveTournamentNotice() {
  const { theme } = useTheme();
  const styles = createStyles(theme);
  const insets = useSafeAreaInsets();
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const [tournament, setTournament] = useState<LiveTournament | null>(null);
  const [visible, setVisible] = useState(false);

  const check = useCallback(async () => {
    const row = await fetchLiveTournament();
    if (!row) {
      setVisible(false);
      return;
    }
    const id = row.video_id ?? row.id ?? "";
    let announced: string | null = null;
    try {
      announced = await AsyncStorage.getItem(ANNOUNCED_KEY);
    } catch {
      announced = null;
    }
    if (id && announced === id) return;
    setTournament(row);
    setVisible(true);
    try {
      if (id) await AsyncStorage.setItem(ANNOUNCED_KEY, id);
    } catch {
      // لو التخزين مش متاح، البانر هيظهر تاني بعد الريلود — مش مشكلة.
    }
  }, []);

  useEffect(() => {
    let alive = true;
    void check();
    const timer = setInterval(() => {
      // في الخلفية بنوقف السحب؛ بنرجع نسحب أول ما التطبيق يرجع للمقدمة.
      if (alive && isAppActive()) void check();
    }, POLL_MS);
    return () => {
      alive = false;
      clearInterval(timer);
    };
  }, [check]);

  useEffect(() => {
    if (!visible) return;
    const timer = setTimeout(() => setVisible(false), VISIBLE_MS);
    return () => clearTimeout(timer);
  }, [visible]);

  if (!visible || !tournament) return null;

  return (
    <View
      style={[styles.wrap, { paddingTop: insets.top + (Platform.OS === "web" ? 6 : 0) }]}
      pointerEvents="box-none"
    >
      <Pressable
        style={styles.banner}
        onPress={() => {
          setVisible(false);
          navigation.navigate("LiveTournament");
        }}
        accessibilityRole="button"
        accessibilityLabel="البطولة بدأت — افتح التفاصيل"
      >
        <View style={styles.dot} />
        <View style={styles.textWrap}>
          <Text style={styles.title} numberOfLines={1}>
            البطولة بدأت
          </Text>
          <Text style={styles.line} numberOfLines={1}>
            {tournament.tournament_name ?? tournament.title ?? "بث مباشر شغال دلوقتي"}
          </Text>
        </View>
        <Text style={styles.cta}>شوف</Text>
        <Pressable
          onPress={() => setVisible(false)}
          hitSlop={8}
          accessibilityRole="button"
          accessibilityLabel="إغلاق التنبيه"
        >
          <Ionicons name="close" size={16} color={theme.textMuted} />
        </Pressable>
      </Pressable>
    </View>
  );
}

const createStyles = (theme: ThemeColors) =>
  StyleSheet.create({
    wrap: {
      position: "absolute",
      top: 0,
      left: 0,
      right: 0,
      paddingHorizontal: SPACING.md,
      zIndex: 50,
    },
    banner: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: SPACING.sm,
      minHeight: MIN_TOUCH_TARGET + 10,
      paddingHorizontal: SPACING.md,
      paddingVertical: SPACING.sm,
      borderRadius: RADIUS.md,
      borderWidth: BORDER.hairline,
      borderColor: theme.goldBorder,
      backgroundColor: theme.surfaceElevated,
      shadowColor: theme.mediaBackdrop,
      shadowOpacity: 0.25,
      shadowRadius: 12,
      shadowOffset: { width: 0, height: 6 },
      elevation: 6,
    },
    dot: { width: 9, height: 9, borderRadius: 5, backgroundColor: theme.error },
    textWrap: { flex: 1, gap: 1 },
    title: {
      fontFamily: APP_FONT.bold,
      fontSize: 12.5,
      color: theme.textPrimary,
      textAlign: "right",
      writingDirection: "rtl",
    },
    line: {
      fontFamily: APP_FONT.regular,
      fontSize: 11,
      color: theme.textSecondary,
      textAlign: "right",
      writingDirection: "rtl",
    },
    cta: {
      fontFamily: APP_FONT.bold,
      fontSize: 11.5,
      color: theme.primary,
      writingDirection: "rtl",
    },
  });

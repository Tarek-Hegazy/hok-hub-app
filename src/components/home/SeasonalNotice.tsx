import React, { useEffect, useMemo, useState } from "react";
import { View, Text, StyleSheet, Pressable } from "react-native";
import { useSelector } from "react-redux";
import { useNavigation } from "@react-navigation/native";
import { Ionicons } from "@expo/vector-icons";
import AsyncStorage from "@react-native-async-storage/async-storage";

import { RootState } from "../../store/store";
import { AppNavigationProp } from "../../navigation/types";
import { useTheme } from "../../context/ThemeContext";
import { ThemeColors } from "../../theme/theme";
import { APP_FONT, TYPE } from "../../theme/typography";
import { BORDER, RADIUS, SPACING } from "../../theme/layout";
import { decodeUnicodeEscapes } from "../heroes/heroData";
import SeasonalBadge from "../equipments/SeasonalBadge";
import { isSeasonal, seasonExpiryLabel, seasonShortAr, variantRoleLabel } from "../../lib/seasonal";

const DISMISS_KEY = "hokhub:seasonal-notice";

/**
 * إشعار الموسم في الرئيسية: بيطلع لوحده أول ما معدة موسمية توصل، وبيختفي
 * لوحده آخر الموسم (البيانات هي اللي بتقرر) أو لما المستخدم يقفله.
 * القفل بيتخزن بالموسم، فموسم جديد بيرجّع الإشعار من غير ما حد يفتكر حاجة.
 */
export default function SeasonalNotice() {
  const equipment = useSelector((state: RootState) => state.equipment.data ?? []);
  const navigation = useNavigation<AppNavigationProp>();
  const { theme } = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);

  const seasonal = useMemo(() => equipment.filter((item) => isSeasonal(item)), [equipment]);
  const head = seasonal[0];
  const family = head?.item_family ?? null;

  const [dismissedSeason, setDismissedSeason] = useState<string | null>(null);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    let alive = true;
    if (!family) return undefined;
    AsyncStorage.getItem(DISMISS_KEY)
      .then((value) => {
        if (alive) {
          setDismissedSeason(value);
          setLoaded(true);
        }
      })
      .catch(() => {
        if (alive) setLoaded(true);
      });
    return () => {
      alive = false;
    };
  }, [family]);

  if (!head || !family || !loaded) return null;
  if (dismissedSeason && dismissedSeason === head.season_key) return null;

  const itemName = decodeUnicodeEscapes(head.name?.ar ?? "")
    .split("(")[0]
    .trim();
  const roles = [...new Set(seasonal.map((item) => variantRoleLabel(item.variant_role)))].filter(
    Boolean,
  );

  const dismiss = () => {
    const season = head.season_key ?? "";
    setDismissedSeason(season);
    void AsyncStorage.setItem(DISMISS_KEY, season).catch(() => undefined);
  };

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`معدة ${seasonShortAr(head)}: ${itemName}`}
      onPress={() => navigation.navigate("EquipmentDetail", { itemId: head.id })}
      style={({ pressed }) => [styles.card, pressed && styles.cardPressed]}
    >
      <View style={styles.headRow}>
        <SeasonalBadge />
        <Text style={styles.title} numberOfLines={1}>
          معدة {seasonShortAr(head)}: {itemName}
        </Text>
        <Pressable
          onPress={dismiss}
          accessibilityRole="button"
          accessibilityLabel="إخفاء إشعار الموسم"
          hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
        >
          <Ionicons name="close" size={15} color={theme.textMuted} />
        </Pressable>
      </View>
      <Text style={styles.body} numberOfLines={2}>
        {roles.length > 1
          ? `نسخة لكل فئة بطل (${roles.join(" · ")}) — ${seasonExpiryLabel(head)}.`
          : seasonExpiryLabel(head)}
      </Text>
      <View style={styles.ctaRow}>
        <Text style={styles.cta}>شوف المعدة</Text>
        <Ionicons name="chevron-back" size={13} color={theme.goldBright} />
      </View>
    </Pressable>
  );
}

const createStyles = (theme: ThemeColors) =>
  StyleSheet.create({
    card: {
      marginHorizontal: SPACING.md,
      padding: SPACING.sm,
      borderRadius: RADIUS.lg,
      borderWidth: BORDER.hairline,
      borderColor: theme.goldBorder,
      backgroundColor: theme.card,
    },
    cardPressed: { opacity: 0.85 },
    headRow: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: 6,
    },
    title: {
      flex: 1,
      fontFamily: APP_FONT.bold,
      fontSize: TYPE.body,
      lineHeight: 20,
      color: theme.textPrimary,
      writingDirection: "rtl",
      textAlign: "right",
    },
    body: {
      marginTop: 4,
      fontFamily: APP_FONT.regular,
      fontSize: TYPE.caption,
      lineHeight: 18,
      color: theme.textSecondary,
      writingDirection: "rtl",
      textAlign: "right",
    },
    ctaRow: {
      marginTop: 6,
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: 3,
    },
    cta: {
      fontFamily: APP_FONT.bold,
      fontSize: TYPE.caption,
      lineHeight: 17,
      color: theme.goldBright,
      writingDirection: "rtl",
    },
  });

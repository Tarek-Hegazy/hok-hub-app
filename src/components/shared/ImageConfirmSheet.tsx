// src/components/shared/ImageConfirmSheet.tsx
//
// معاينة من عندنا بعد ما المستخدم يرجع من بيكر النظام: صورة كبيرة + زرار
// «استخدم الصورة» بارز + «اختيار تاني». السبب إن بيكر النظام (iOS/أندرويد)
// بيحط زر التأكيد فوق الشمال بلون غامق ومحدش بيشوفه، وإحنا مش بنتحكم فيه.
// JS/UI بس — مفيش أي مكتبة جديدة ولا حاجة محتاجة rebuild.

import React from "react";
import {
  ActivityIndicator,
  Image,
  Modal,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useTheme } from "../../context/ThemeContext";
import { ThemeColors } from "../../theme/theme";
import { APP_FONT, TYPE } from "../../theme/typography";
import { BORDER, MIN_TOUCH_TARGET, RADIUS, SPACING } from "../../theme/layout";

interface Props {
  visible: boolean;
  uri: string | null;
  title?: string;
  busy?: boolean;
  busyLabel?: string;
  onUse: () => void;
  onRetry: () => void;
  onCancel?: () => void;
}

export default function ImageConfirmSheet({
  visible,
  uri,
  title = "الصورة جاهزة",
  busy = false,
  busyLabel = "بيتم الرفع…",
  onUse,
  onRetry,
  onCancel,
}: Props) {
  const { theme } = useTheme();
  const styles = createStyles(theme);

  return (
    <Modal visible={visible && !!uri} transparent animationType="fade" onRequestClose={onCancel}>
      <View style={styles.backdrop}>
        <View style={styles.sheet}>
          <Text style={styles.title}>{title}</Text>
          <Text style={styles.hint}>لو الصورة مش عاجباك اختار غيرها.</Text>

          <View style={styles.previewWrap}>
            {uri ? <Image source={{ uri }} style={styles.preview} resizeMode="cover" /> : null}
            {busy ? (
              <View style={styles.busyOverlay}>
                <ActivityIndicator color={theme.onPrimaryFill} />
                <Text style={styles.busyText}>{busyLabel}</Text>
              </View>
            ) : null}
          </View>

          <TouchableOpacity
            style={[styles.primary, busy && styles.primaryDisabled]}
            onPress={onUse}
            disabled={busy}
            accessibilityRole="button"
            accessibilityLabel="استخدم الصورة"
          >
            {busy ? (
              <ActivityIndicator color={theme.onPrimaryFill} size="small" />
            ) : (
              <Ionicons name="checkmark-circle-outline" size={16} color={theme.onPrimaryFill} />
            )}
            <Text style={styles.primaryText}>استخدم الصورة</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.secondary}
            onPress={onRetry}
            disabled={busy}
            accessibilityRole="button"
            accessibilityLabel="اختيار تاني"
          >
            <Ionicons name="refresh-outline" size={15} color={theme.primary} />
            <Text style={styles.secondaryText}>اختيار تاني</Text>
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );
}

const createStyles = (theme: ThemeColors) =>
  StyleSheet.create({
    backdrop: {
      flex: 1,
      backgroundColor: "rgba(0,0,0,0.72)",
      alignItems: "center",
      justifyContent: "center",
      padding: SPACING.lg,
    },
    sheet: {
      width: "100%",
      maxWidth: 380,
      backgroundColor: theme.card,
      borderRadius: RADIUS.card,
      borderWidth: BORDER.hairline,
      borderColor: theme.goldBorder,
      padding: SPACING.lg,
      gap: SPACING.sm,
    },
    title: {
      fontFamily: APP_FONT.bold,
      fontSize: TYPE.body,
      color: theme.textPrimary,
      textAlign: "right",
      writingDirection: "rtl",
    },
    hint: {
      fontFamily: APP_FONT.medium,
      fontSize: TYPE.caption,
      color: theme.textMuted,
      textAlign: "right",
      writingDirection: "rtl",
    },
    previewWrap: {
      width: "100%",
      aspectRatio: 1,
      borderRadius: RADIUS.card,
      overflow: "hidden",
      borderWidth: BORDER.hairline,
      borderColor: theme.goldRim,
      backgroundColor: theme.surface,
    },
    preview: { width: "100%", height: "100%" },
    busyOverlay: {
      ...StyleSheet.absoluteFillObject,
      alignItems: "center",
      justifyContent: "center",
      gap: 6,
      backgroundColor: "rgba(0,0,0,0.55)",
    },
    busyText: {
      fontFamily: APP_FONT.medium,
      fontSize: TYPE.caption,
      color: theme.onPrimaryFill,
      writingDirection: "rtl",
    },
    primary: {
      flexDirection: "row-reverse",
      alignItems: "center",
      justifyContent: "center",
      gap: 6,
      minHeight: MIN_TOUCH_TARGET + 4,
      borderRadius: RADIUS.pill,
      backgroundColor: theme.primaryFill,
    },
    primaryDisabled: { opacity: 0.7 },
    primaryText: {
      fontFamily: APP_FONT.bold,
      fontSize: TYPE.body,
      color: theme.onPrimaryFill,
      writingDirection: "rtl",
    },
    secondary: {
      flexDirection: "row-reverse",
      alignItems: "center",
      justifyContent: "center",
      gap: 6,
      minHeight: MIN_TOUCH_TARGET,
      borderRadius: RADIUS.pill,
      borderWidth: BORDER.hairline,
      borderColor: theme.goldBorder,
    },
    secondaryText: {
      fontFamily: APP_FONT.semibold,
      fontSize: TYPE.label,
      color: theme.primary,
      writingDirection: "rtl",
    },
  });

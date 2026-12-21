import React, { useMemo } from "react";
import { View, Text, StyleSheet, Pressable, ScrollView, TouchableOpacity } from "react-native";
import ToastAwareModal from "../shared/ToastAwareModal";

import { Ionicons } from "@expo/vector-icons";

import { Talent } from "../../store/slices/talentsSlice";

import { useTheme } from "../../context/ThemeContext";
import { ThemeColors } from "../../theme/theme";

import { TYPOGRAPHY } from "../../theme/typography";
import { SPACING, RADIUS } from "../../theme/layout";

import ImageWithFallback from "../shared/ImageWithFallback";
import { decodeUnicodeEscapes, localizedText } from "../heroes/heroData";

interface Props {
  arcana: Talent | null;
  onClose: () => void;
}

export default function ArcanaDetailModal({ arcana, onClose }: Props) {
  const { theme } = useTheme();

  const styles = useMemo(() => createStyles(theme), [theme]);

  if (!arcana) return null;

  const colorName =
    arcana.arcana_color === "red"
      ? "أركانا حمراء"
      : arcana.arcana_color === "blue"
        ? "أركانا زرقاء"
        : "أركانا خضراء";

  return (
    <ToastAwareModal
      visible={!!arcana}
      transparent
      animationType="fade"
      statusBarTranslucent
      onRequestClose={onClose}
    >
      <Pressable style={styles.overlay} onPress={onClose}>
        <Pressable style={styles.modal}>
          <TouchableOpacity
            style={styles.closeButton}
            onPress={onClose}
            accessibilityRole="button"
            accessibilityLabel="إغلاق"
          >
            <Ionicons name="close" size={24} color={theme.textSecondary} />
          </TouchableOpacity>

          <ScrollView
            showsVerticalScrollIndicator={false}
            // flexShrink عشان الكارت (maxHeight 80%) يقيّد السكرول بدل ما
            // المحتوى يفيض بره الكارت ومايتوصلوش.
            style={{ flexGrow: 0, flexShrink: 1 }}
            nestedScrollEnabled
            contentContainerStyle={{ paddingBottom: 40 }}
          >
            <View style={styles.header}>
              <ImageWithFallback uri={arcana.icon_url} style={styles.image} />

              <View style={styles.headerInfo}>
                <Text style={styles.arName}>{localizedText(arcana.name, "أركانا")}</Text>

                <Text style={styles.enName}>{decodeUnicodeEscapes(arcana.name?.en)}</Text>

                <View
                  style={[
                    styles.badge,

                    arcana.arcana_color === "red" && styles.redBadge,

                    arcana.arcana_color === "blue" && styles.blueBadge,

                    arcana.arcana_color === "green" && styles.greenBadge,
                  ]}
                >
                  <Text style={styles.badgeText}>{colorName}</Text>
                </View>
              </View>
            </View>

            <View style={styles.sectionCard}>
              <Text style={styles.sectionTitle}>التأثيرات</Text>

              <Text style={styles.content}>{localizedText(arcana.benefits, "")}</Text>
            </View>

            {!!localizedText(arcana.description, "") && (
              <View style={styles.sectionCard}>
                <Text style={styles.sectionTitle}>الوصف</Text>

                <Text style={styles.content}>{localizedText(arcana.description, "")}</Text>
              </View>
            )}

            <View style={styles.sectionCard}>
              <Text style={styles.sectionTitle}>معلومات إضافية</Text>

              <Text style={styles.content}>المستوى الأقصى: {arcana.max_level}</Text>

              <Text style={styles.content}>العدد المقترح: {arcana.quantity}</Text>
            </View>
          </ScrollView>
        </Pressable>
      </Pressable>
    </ToastAwareModal>
  );
}

const createStyles = (theme: ThemeColors) =>
  StyleSheet.create({
    overlay: {
      flex: 1,
      backgroundColor: theme.backdrop,
      justifyContent: "center",
      alignItems: "center",
    },

    modal: {
      width: "90%",
      maxHeight: "80%",

      backgroundColor: theme.navbar,

      borderWidth: 1,
      borderColor: theme.border,

      borderRadius: RADIUS.lg,

      padding: SPACING.lg,
    },

    closeButton: {
      position: "absolute",
      top: 12,
      left: 12,
      zIndex: 10,
    },

    image: {
      width: 90,
      height: 90,

      alignSelf: "center",

      marginBottom: SPACING.md,
    },

    arName: {
      ...TYPOGRAPHY.h3,

      color: theme.textHighlight,

      textAlign: "center",
      writingDirection: "rtl",
    },

    enName: {
      ...TYPOGRAPHY.caption,

      color: theme.textSecondary,

      textAlign: "center",

      marginBottom: SPACING.md,
    },

    badge: {
      alignSelf: "flex-start",

      marginTop: 8,

      paddingHorizontal: 12,
      paddingVertical: 4,

      borderRadius: 999,

      borderWidth: 1,
    },

    badgeText: {
      ...TYPOGRAPHY.badge,

      color: theme.textPrimary,
    },

    sectionTitle: {
      ...TYPOGRAPHY.bigCaption,

      color: theme.textHighlight,

      marginTop: SPACING.lg,
      marginBottom: SPACING.sm,

      // العناوين كانت من غير محاذاة صريحة فبتقع على الشمال والمحتوى تحتها
      // على اليمين؛ بقت فوق محتواها.
      textAlign: "right",
      writingDirection: "rtl",
    },

    content: {
      ...TYPOGRAPHY.caption,

      color: theme.textPrimary,

      lineHeight: 22,
      writingDirection: "rtl",
      textAlign: "right",
    },
    header: {
      flexDirection: "row-reverse",

      alignItems: "center",

      marginBottom: 16,
    },

    headerInfo: {
      flex: 1,

      marginRight: 14,
    },

    redBadge: { backgroundColor: theme.badgeBackground, borderColor: theme.error },
    blueBadge: { backgroundColor: theme.badgeBackground, borderColor: theme.arcanaBlue },
    greenBadge: { backgroundColor: theme.badgeBackground, borderColor: theme.success },

    sectionCard: {
      backgroundColor: theme.surface,

      borderWidth: 1,
      borderColor: theme.border,

      borderRadius: 14,

      padding: 12,

      marginBottom: 10,
    },
  });

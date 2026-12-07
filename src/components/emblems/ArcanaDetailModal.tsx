import React, { useMemo } from "react";
import {
  Modal,
  View,
  Text,
  StyleSheet,
  Pressable,
  ScrollView,
  TouchableOpacity,
} from "react-native";

import { Ionicons } from "@expo/vector-icons";

import { Talent } from "../../store/slices/talentsSlice";

import { useTheme } from "../../context/ThemeContext";
import { ThemeColors } from "../../theme/theme";

import { TYPOGRAPHY } from "../../theme/typography";
import { SPACING, RADIUS } from "../../theme/layout";

import ImageWithFallback from "../shared/ImageWithFallback";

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
    <Modal
      visible={!!arcana}
      transparent
      animationType="fade"
      statusBarTranslucent
      onRequestClose={onClose}
    >
      <Pressable style={styles.overlay} onPress={onClose}>
        <Pressable style={styles.modal}>
          <TouchableOpacity style={styles.closeButton} onPress={onClose}>
            <Ionicons name="close" size={24} color={theme.textSecondary} />
          </TouchableOpacity>

          <ScrollView showsVerticalScrollIndicator={false}>
            <View style={styles.header}>
              <ImageWithFallback uri={arcana.icon_url} style={styles.image} />

              <View style={styles.headerInfo}>
                <Text style={styles.arName}>{arcana.name?.ar}</Text>

                <Text style={styles.enName}>{arcana.name?.en}</Text>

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

              <Text style={styles.content}>{arcana.benefits?.ar}</Text>
            </View>

            {!!arcana.description?.ar && (
              <View style={styles.sectionCard}>
                <Text style={styles.sectionTitle}>الوصف</Text>

                <Text style={styles.content}>{arcana.description.ar}</Text>
              </View>
            )}

            <View style={styles.sectionCard}>
              <Text style={styles.sectionTitle}>معلومات إضافية</Text>

              <Text style={styles.content}>
                المستوى الأقصى: {arcana.max_level}
              </Text>

              <Text style={styles.content}>
                العدد المقترح: {arcana.quantity}
              </Text>
            </View>
          </ScrollView>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const createStyles = (theme: ThemeColors) =>
  StyleSheet.create({
    overlay: {
      flex: 1,
      backgroundColor: "rgba(0,0,0,0.85)",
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
    },

    content: {
      ...TYPOGRAPHY.caption,

      color: theme.textPrimary,

      lineHeight: 22,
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

    redBadge: {
      backgroundColor: "rgba(239,68,68,0.15)",
      borderColor: "#EF4444",
    },

    blueBadge: {
      backgroundColor: "rgba(59,130,246,0.15)",
      borderColor: "#3B82F6",
    },

    greenBadge: {
      backgroundColor: "rgba(34,197,94,0.15)",
      borderColor: "#22C55E",
    },

    sectionCard: {
      backgroundColor: theme.surface,

      borderWidth: 1,
      borderColor: theme.border,

      borderRadius: 14,

      padding: 12,

      marginBottom: 10,
    },
  });

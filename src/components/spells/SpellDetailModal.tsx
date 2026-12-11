import React, { useMemo } from "react";
import { View, Text, StyleSheet, TouchableOpacity, ScrollView, Pressable } from "react-native";
import ToastAwareModal from "../shared/ToastAwareModal";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";

import { Spell } from "../../store/slices/spellsSlice";
import { useTheme } from "../../context/ThemeContext";
import { ThemeColors } from "../../theme/theme";
import { TYPOGRAPHY } from "../../theme/typography";

import ImageWithFallback from "../shared/ImageWithFallback";

interface Props {
  item: Spell | null;
  onClose: () => void;
}

export default function SpellDetailModal({ item, onClose }: Props) {
  const { theme } = useTheme();

  const styles = useMemo(() => createStyles(theme), [theme]);

  if (!item) return null;

  return (
    <ToastAwareModal
      visible={!!item}
      transparent
      animationType="fade"
      onRequestClose={onClose}
      statusBarTranslucent
    >
      <Pressable style={styles.overlay} onPress={onClose}>
        <SafeAreaView style={styles.modalSafeArea}>
          <Pressable style={styles.modalContainer}>
            <TouchableOpacity style={styles.closeButton} onPress={onClose}>
              <Ionicons name="close" size={24} color={theme.textPrimary} />
            </TouchableOpacity>

            <ScrollView
              showsVerticalScrollIndicator={false}
              contentContainerStyle={styles.scrollContent}
            >
              {/* Header */}
              <View style={styles.header}>
                <View style={styles.heroRow}>
                  <ImageWithFallback
                    uri={item.image_url}
                    style={styles.itemImage}
                  />

                  <View style={styles.infoContainer}>
                    <Text style={styles.itemName}>{item.name?.ar}</Text>

                    {!!item.name?.en && (
                      <Text style={styles.englishName}>{item.name.en}</Text>
                    )}
                  </View>
                </View>
                <>
                  {!!item.recommended_roles?.length && (
                    <View style={styles.rolesContainer}>
                      {!!item.cooldown && (
                        <View style={styles.cooldownBadge}>
                          <Ionicons
                            name="time-outline"
                            size={14}
                            color={theme.primary}
                          />

                          <Text style={styles.cooldownTime}>
                            {item.cooldown} ثانية
                          </Text>
                        </View>
                      )}
                      {item.recommended_roles.map((role, index) => (
                        <View key={index} style={styles.roleChip}>
                          <Text style={styles.roleChipText}>{role}</Text>
                        </View>
                      ))}
                    </View>
                  )}
                </>
              </View>

              {/* Summary */}
              {!!item.summary?.ar && (
                <View style={styles.sectionCard}>
                  <Text style={styles.sectionTitle}>نبذة</Text>
                  <Text style={styles.sectionText}>{item.summary.ar}</Text>
                </View>
              )}

              {/* Description */}
              {!!item.description?.ar && (
                <View style={styles.sectionCard}>
                  <Text style={styles.sectionTitle}>الوصف</Text>
                  <Text style={styles.sectionText}>{item.description.ar}</Text>
                </View>
              )}

              {/* متى تستخدمها */}
              {!!item.use_cases?.length && (
                <View style={styles.sectionCard}>
                  <Text style={styles.sectionTitle}>متى تستخدمها</Text>

                  {item.use_cases.map((useCase, index) => (
                    <View key={index} style={styles.bulletRow}>
                      <Text style={styles.bullet}>•</Text>
                      <Text style={styles.bulletText}>{useCase}</Text>
                    </View>
                  ))}
                </View>
              )}

              {/* متى تتجنبها */}
              {!!item.avoid_cases?.length && (
                <View style={styles.sectionCard}>
                  <Text style={styles.sectionTitle}>متى تتجنبها</Text>

                  {item.avoid_cases.map((avoidCase, index) => (
                    <View key={index} style={styles.bulletRow}>
                      <Text style={styles.bullet}>•</Text>
                      <Text style={styles.bulletText}>{avoidCase}</Text>
                    </View>
                  ))}
                </View>
              )}
            </ScrollView>
          </Pressable>
        </SafeAreaView>
      </Pressable>
    </ToastAwareModal>
  );
}

const createStyles = (theme: ThemeColors) =>
  StyleSheet.create({
    overlay: {
      flex: 1,

      backgroundColor: "rgba(0,0,0,0.75)",
      justifyContent: "center",
      alignItems: "center",

      padding: 20,
    },

    modalSafeArea: {
      width: "100%",
      justifyContent: "center",
      alignItems: "center",
    },

    cooldownText: {
      ...TYPOGRAPHY.badge,
      color: theme.textPrimary,
    },
    cooldownTime: {
      ...TYPOGRAPHY.badge,
      // marginLeft: 4,
      color: theme.primaryDark,
    },
    heroRow: {
      flexDirection: "row-reverse",

      alignItems: "center",

      marginTop: 10,
    },

    infoContainer: {
      flex: 1,

      marginRight: 12,
    },

    header: {
      marginBottom: 12,
    },

    rolesContainer: {
      flexDirection: "row",
      justifyContent: "center",
      flexWrap: "wrap",

      gap: 6,

      marginTop: 10,
    },
    separator: {
      height: 1,

      backgroundColor: theme.separator,

      marginVertical: 10,
    },

    bulletRow: {
      flexDirection: "row",

      alignItems: "flex-start",

      marginBottom: 3,
    },

    bullet: {
      ...TYPOGRAPHY.caption,

      color: theme.primary,

      marginRight: 6,
    },

    bulletText: {
      ...TYPOGRAPHY.badge,

      flex: 1,

      color: theme.textSecondary,
    },

    modalContainer: {
      width: "100%",
      // maxHeight: "92%",

      backgroundColor: theme.background,

      borderRadius: 20,

      borderWidth: 1,
      borderColor: theme.border,

      overflow: "hidden",
    },

    closeButton: {
      position: "absolute",

      top: 14,
      left: 14,

      zIndex: 10,

      width: 42,
      height: 42,

      borderRadius: 21,

      justifyContent: "center",
      alignItems: "center",

      backgroundColor: theme.surfaceElevated,

      borderWidth: 1,
      borderColor: theme.border,
    },

    scrollContent: {
      paddingHorizontal: 14,
      paddingVertical: 14,
    },

    imageContainer: {
      alignItems: "center",
      flex: 1,
    },

    itemImage: {
      width: 68,
      height: 68,

      borderRadius: 34,

      borderWidth: 2,
      borderColor: theme.primary,
    },

    itemName: {
      ...TYPOGRAPHY.modalTitle,

      color: theme.textPrimary,

      marginTop: 8,

      textAlign: "center",
    },

    englishName: {
      ...TYPOGRAPHY.chip,

      color: theme.textSecondary,

      marginTop: 2,

      textAlign: "center",
    },

    cooldownBadge: {
      flexDirection: "row",

      alignItems: "center",
      alignSelf: "center",

      gap: 5,

      backgroundColor: theme.surface,

      borderWidth: 1,

      borderColor: theme.primary,

      paddingHorizontal: 10,

      paddingVertical: 5,

      borderRadius: 999,
    },

    sectionCard: {
      backgroundColor: theme.surface,

      borderWidth: 1,

      borderColor: theme.border,

      borderRadius: 14,

      padding: 12,

      marginBottom: 8,
    },

    sectionTitle: {
      ...TYPOGRAPHY.caption,

      color: theme.textHighlight,

      marginBottom: 6,
    },

    sectionText: {
      ...TYPOGRAPHY.caption,

      color: theme.textSecondary,

      // lineHeight: 18,
    },

    roleChip: {
      backgroundColor: theme.badgeBackground,

      borderWidth: 1,

      borderColor: theme.border,

      paddingHorizontal: 8,

      paddingVertical: 4,

      borderRadius: 999,
    },

    roleChipText: {
      ...TYPOGRAPHY.chip,

      color: theme.textPrimary,
    },
  });

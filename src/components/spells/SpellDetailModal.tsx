// src/components/spells/SpellDetailModal.tsx
//
// The spell sheet that floats over the spells list. Sizes follow the approved
// spell-modal mockup: a 68 ring with the spell art, the name centred over its
// English line, the cooldown on its own before the role chips, and one card per
// block of copy at 12.5/21.

import React, { useMemo } from "react";
import { View, Text, StyleSheet, TouchableOpacity, ScrollView, Pressable } from "react-native";
import ToastAwareModal from "../shared/ToastAwareModal";
import { SafeAreaView } from "react-native-safe-area-context";
import { useWindowDimensions } from "react-native";
import { Ionicons } from "@expo/vector-icons";

import { Spell } from "../../store/slices/spellsSlice";
import { useTheme } from "../../context/ThemeContext";
import { ThemeColors } from "../../theme/theme";
import { APP_FONT } from "../../theme/typography";

import ImageWithFallback from "../shared/ImageWithFallback";

interface Props {
  item: Spell | null;
  onClose: () => void;
}

export default function SpellDetailModal({ item, onClose }: Props) {
  const { theme } = useTheme();

  const { height: windowHeight } = useWindowDimensions();
  const styles = useMemo(() => createStyles(theme, windowHeight), [theme, windowHeight]);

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
            <TouchableOpacity
              style={styles.closeButton}
              onPress={onClose}
              accessibilityRole="button"
              accessibilityLabel="إغلاق"
            >
              <Ionicons name="close" size={24} color={theme.textPrimary} />
            </TouchableOpacity>

            {/* The mockup keeps the name and the art pinned: only the cards
                below scroll, so the spell never loses its identity. */}
            <View style={styles.header}>
              <View style={styles.heroRow}>
                <ImageWithFallback uri={item.image_url} style={styles.itemImage} />

                <View style={styles.infoContainer}>
                  <Text style={styles.itemName}>{item.name?.ar}</Text>

                  {!!item.name?.en && <Text style={styles.englishName}>{item.name.en}</Text>}
                </View>
              </View>
            </View>

            <ScrollView
              showsVerticalScrollIndicator={false}
              nestedScrollEnabled
              bounces={false}
              style={styles.scroll}
              contentContainerStyle={styles.scrollContent}
            >
              {/* The cooldown stands on its own: a spell can have one without
                  recommended roles, and it is not a role chip. */}
              {!!item.cooldown && (
                <View style={styles.cooldownRow}>
                  <View style={styles.cooldownBadge}>
                    <Ionicons name="time-outline" size={14} color={theme.primaryLight} />
                    <Text style={styles.cooldownTime}>{item.cooldown} ثانية</Text>
                  </View>
                </View>
              )}

              {!!item.recommended_roles?.length && (
                <View style={styles.rolesContainer}>
                  {item.recommended_roles.map((role, index) => (
                    <View key={index} style={styles.roleChip}>
                      <Text style={styles.roleChipText}>{role}</Text>
                    </View>
                  ))}
                </View>
              )}

              {!!item.summary?.ar && (
                <View style={styles.sectionCard}>
                  <Text style={styles.sectionTitle}>نبذة</Text>
                  <Text style={styles.sectionText}>{item.summary.ar}</Text>
                </View>
              )}

              {!!item.description?.ar && (
                <View style={styles.sectionCard}>
                  <Text style={styles.sectionTitle}>الوصف</Text>
                  <Text style={styles.sectionText}>{item.description.ar}</Text>
                </View>
              )}

              {!!item.use_cases?.length && (
                <View style={styles.sectionCard}>
                  <Text style={styles.sectionTitle}>متى تستخدمها</Text>

                  {item.use_cases.map((useCase, index) => (
                    <View key={index} style={styles.bulletRow}>
                      <View style={styles.bullet} />
                      <Text style={styles.bulletText}>{useCase}</Text>
                    </View>
                  ))}
                </View>
              )}

              {!!item.avoid_cases?.length && (
                <View style={styles.sectionCard}>
                  <Text style={styles.sectionTitle}>متى تتجنبها</Text>

                  {item.avoid_cases.map((avoidCase, index) => (
                    <View key={index} style={styles.bulletRow}>
                      <View style={styles.bullet} />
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

// ارتفاع فعلي بالبكسل بدل نسبة: maxHeight بنسبة من أب ارتفاعه غير محدد
// بيتحسب كأنه مش موجود، فالكارت كان بيطلع أطول من الشاشة ومش بيسكرول
// (طلب طارق ٢٣ ديسمبر). ٩٣٪ من ارتفاع الشاشة + بادينج سفلي داخلي ٥٦.
const createStyles = (theme: ThemeColors, windowHeight: number) =>
  StyleSheet.create({
    overlay: {
      flex: 1,
      backgroundColor: theme.backdrop,
      justifyContent: "center",
      alignItems: "center",
      padding: 20,
    },
    modalSafeArea: {
      width: "100%",
      // ارتفاع صريح بالبكسل: flex:1 جوه Modal على الويب مش بيورّث ارتفاع،
      // فالـmaxHeight بنسبة كان بيتحسب كأنه مش موجود والكارت يطلع أطول من
      // الشاشة من غير سكرول (٢٣ ديسمبر).
      height: windowHeight,
      // flex: 1 ضروري: من غيره ارتفاع الحاوية بيبقى على قد المحتوى، فـ
      // maxHeight: "88%" على الكارت مش بيتحسب أصلًا (نسبة من ارتفاع غير
      // محدد) → الكارت بيطلع أطول من الشاشة وبيتقص بـoverflow، فالمحتوى
      // اللي تحت مستحيل توصله بالسكرول.
      flex: 1,
      justifyContent: "center",
      alignItems: "center",
    },
    modalContainer: {
      width: "100%",
      maxWidth: 440,
      // +٥٪ فوق الارتفاع القديم (٨٨٪ → ٩٣٪): مساحة أكبر للمحتوى الطويل (طلب طارق ٢٣ ديسمبر).
      maxHeight: Math.round(windowHeight * 0.93),
      // عمود صريح + flexShrink على الكارت: من غير كده المحتوى الطويل بيطلع
      // بره الحد وبيتقص بـoverflow من غير ما يبقى قابل للسكرول.
      flexDirection: "column",
      flexShrink: 1,
      backgroundColor: theme.background,
      borderRadius: 20,
      borderWidth: 1,
      borderColor: theme.goldHairline,
      overflow: "hidden",
      shadowColor: theme.mediaBackdrop,
      shadowOpacity: 0.5,
      shadowRadius: 20,
      shadowOffset: { width: 0, height: 18 },
      elevation: 12,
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
      borderColor: theme.goldHairline,
    },
    // minHeight: 0 ضروري على الويب عشان الـScrollView ياخد ارتفاع محدود ويسكرول.
    scroll: { flexGrow: 0, flexShrink: 1, minHeight: 0 },
    // paddingBottom أكبر عشان آخر كارت مايلزقش في حد المودال.
    // بادينج سفلي داخلي أكبر (٤٠ → ٥٦): لو السكرول ما اشتغلش لأي سبب،
    // الارتفاع الزيادة + البادينج بيعرضوا آخر المحتوى بدل ما يتقطع.
    scrollContent: { paddingHorizontal: 14, paddingTop: 4, paddingBottom: 56 },
    header: { paddingHorizontal: 14, paddingTop: 14, paddingBottom: 4 },
    heroRow: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: 12,
      marginTop: 10,
      // Clears the close button, which sits in its own corner.
      marginLeft: 46,
    },
    itemImage: {
      width: 68,
      height: 68,
      borderRadius: 34,
      borderWidth: 2,
      borderColor: theme.primary,
    },
    infoContainer: { flex: 1, minWidth: 0, alignItems: "center", paddingHorizontal: 6 },
    itemName: {
      fontFamily: APP_FONT.bold,
      fontSize: 20,
      lineHeight: 28,
      color: theme.textPrimary,
      textAlign: "center",
    },
    englishName: {
      fontFamily: APP_FONT.regular,
      fontSize: 11.5,
      lineHeight: 18,
      color: theme.textSecondary,
      textAlign: "center",
      marginTop: 2,
      writingDirection: "ltr",
    },
    cooldownRow: {
      flexDirection: "row-reverse",
      justifyContent: "center",
      // ٩ بدل ١٠: المسافة بين شارة التهدئة والهيدر أقصر ١٠٪.
      marginTop: 9,
    },
    cooldownBadge: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: 5,
      height: 26,
      paddingHorizontal: 10,
      borderRadius: 999,
      backgroundColor: theme.surface,
      borderWidth: 1,
      borderColor: theme.primary,
    },
    cooldownTime: {
      fontFamily: APP_FONT.semibold,
      fontSize: 11.5,
      lineHeight: 16,
      color: theme.primary,
    },
    rolesContainer: {
      flexDirection: "row-reverse",
      justifyContent: "center",
      flexWrap: "wrap",
      gap: 6,
      marginTop: 4,
    },
    roleChip: {
      // ٢٠ بدل ٢٤: حشو رأسي أقل للشرائح.
      height: 20,
      justifyContent: "center",
      paddingHorizontal: 8,
      borderRadius: 999,
      backgroundColor: theme.badgeBackground,
      borderWidth: 1,
      borderColor: theme.goldHairline,
    },
    roleChipText: {
      fontFamily: APP_FONT.medium,
      fontSize: 11,
      lineHeight: 18,
      color: theme.textPrimary,
    },
    sectionCard: {
      backgroundColor: theme.surface,
      borderWidth: 1,
      borderColor: theme.goldHairline,
      borderRadius: 14,
      padding: 12,
      marginTop: 8,
    },
    sectionTitle: {
      fontFamily: APP_FONT.semibold,
      fontSize: 12,
      lineHeight: 18,
      color: theme.primary,
      marginBottom: 6,
      // العناوين كانت من غير محاذاة صريحة فبتقع على الشمال، والنص تحتها على
      // اليمين — بقوا على اليمين فوق المحتوى بتاعهم.
      textAlign: "right",
      writingDirection: "rtl",
    },
    sectionText: {
      fontFamily: APP_FONT.medium,
      fontSize: 12.5,
      // ١٨ بدل ٢١: أقل مسافة بين السطور من غير تصغير الخط.
      lineHeight: 18,
      color: theme.textSecondary,
      textAlign: "right",
      writingDirection: "rtl",
    },
    bulletRow: {
      flexDirection: "row-reverse",
      alignItems: "flex-start",
      gap: 6,
      marginBottom: 3,
    },
    bullet: {
      width: 5,
      height: 5,
      borderRadius: 2.5,
      backgroundColor: theme.primaryFill,
      marginTop: 8,
    },
    bulletText: {
      flex: 1,
      fontFamily: APP_FONT.medium,
      fontSize: 12.5,
      lineHeight: 18,
      color: theme.textSecondary,
      textAlign: "right",
      writingDirection: "rtl",
    },
  });

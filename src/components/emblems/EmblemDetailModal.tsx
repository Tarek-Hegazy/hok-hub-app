import React, { useMemo } from "react";
import { View, Text, StyleSheet, TouchableOpacity, ScrollView, Pressable } from "react-native";
import ToastAwareModal from "../shared/ToastAwareModal";
import { useSelector } from "react-redux";
import { Ionicons } from "@expo/vector-icons";
import { TYPOGRAPHY } from "../../theme/typography";
import ImageWithFallback from "../shared/ImageWithFallback";
import RoleIcon from "./RoleIcon";
import { RootState } from "../../store/store";
import { Emblem } from "../../store/slices/emblemsSlice";
import { Talent } from "../../store/slices/talentsSlice";
import { SafeAreaView } from "react-native-safe-area-context";
import { useTheme } from "../../context/ThemeContext";
import { ThemeColors } from "../../theme/theme";
import { decodeUnicodeEscapes, localizedText } from "../heroes/heroData";

type RecommendedArcana = {
  red?: string[];
  blue?: string[];
  green?: string[];
};

interface Props {
  emblem: Emblem | null;
  onClose: () => void;
}

const HEADER_HEIGHT = 104;

export default function EmblemDetailModal({ emblem, onClose }: Props) {
  const { theme } = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);

  const allTalents = useSelector((state: RootState) => state.talents.data);

  const getArcana = (ids: string[] = []) =>
    ids.map((id) => allTalents.find((t) => t.id === id)).filter(Boolean) as Talent[];

  if (!emblem) return null;
  const recommended = (emblem.recommended_arcana as RecommendedArcana) || {};

  const redArcana = getArcana(recommended.red);

  const blueArcana = getArcana(recommended.blue);

  const greenArcana = getArcana(recommended.green);

  const arcanaColors = { red: theme.error, blue: theme.emblemBlue, green: theme.success };

  const renderArcana = (talent: Talent) => (
    <View key={talent.id} style={styles.arcanaCard}>
      <ImageWithFallback uri={talent.icon_url} style={styles.arcanaIcon} />

      <Text style={styles.arcanaName} numberOfLines={2}>
        {localizedText(talent.name, "أركانا")}
      </Text>
    </View>
  );

  return (
    <ToastAwareModal
      visible={!!emblem}
      transparent={true}
      animationType="fade"
      onRequestClose={onClose}
      statusBarTranslucent={true}
    >
      <Pressable style={styles.overlay} onPress={onClose}>
        <SafeAreaView style={styles.safeArea}>
          {/* تم استخدام الهيكل اللي الاسكرول فيه شغال */}
          <Pressable style={styles.modalContainer}>
            <View style={styles.header}>
              <View style={styles.iconWrapper}>
                <RoleIcon
                  name={localizedText(emblem.name, "")}
                  id={emblem.id}
                  style={styles.emblemImage}
                />
              </View>
              <View style={styles.headerText}>
                <Text style={styles.title} numberOfLines={2}>
                  {localizedText(emblem.name, "ميزة")}
                </Text>
                <Text style={styles.englishName} numberOfLines={1}>
                  {decodeUnicodeEscapes(emblem.name?.en)}
                </Text>
              </View>
            </View>
            <TouchableOpacity
              style={styles.closeButton}
              onPress={onClose}
              accessibilityRole="button"
              accessibilityLabel="إغلاق"
            >
              <Ionicons name="close-outline" size={32} color={theme.textSecondary} />
            </TouchableOpacity>
            <ScrollView
              showsVerticalScrollIndicator={false}
              bounces={false}
              nestedScrollEnabled
              style={{ flexGrow: 0, flexShrink: 1 }}
              contentContainerStyle={{
                paddingTop: HEADER_HEIGHT,
                paddingHorizontal: 14,
                paddingBottom: 40,
                flexGrow: 1,
              }}
            >
              {!!localizedText(emblem.summary, "") && (
                <Text style={styles.summary}>{localizedText(emblem.summary, "")}</Text>
              )}

              {!!localizedText(emblem.description, "") && (
                <Text style={styles.description}>{localizedText(emblem.description, "")}</Text>
              )}

              <View style={[styles.sectionCard, { borderColor: arcanaColors.red }]}>
                {/* <View
                  style={[
                    styles.colorBadge,
                    { backgroundColor: theme.badgeBackground },
                  ]}
                >
                  <Text style={[styles.colorBadgeText, { color: theme.error }]}>
                    الأركانا الحمراء
                  </Text>
                </View> */}
                <Text style={styles.sectionDescription}>
                  {localizedText(emblem.red_description, "")}
                </Text>
                <View style={styles.arcanaGrid}>{redArcana.map(renderArcana)}</View>
              </View>

              <View style={[styles.sectionCard, { borderColor: arcanaColors.blue }]}>
                {/* <View
                  style={[
                    styles.colorBadge,
                    { backgroundColor: theme.badgeBackground },
                  ]}
                >
                  <Text style={[styles.colorBadgeText, { color: theme.emblemBlue }]}>
                    الأركانا الزرقاء
                  </Text>
                </View> */}
                <Text style={styles.sectionDescription}>
                  {localizedText(emblem.blue_description, "")}
                </Text>
                <View style={styles.arcanaGrid}>{blueArcana.map(renderArcana)}</View>
              </View>

              <View style={[styles.sectionCard, { borderColor: arcanaColors.green }]}>
                {/* <View
                  style={[
                    styles.colorBadge,
                    { backgroundColor: theme.badgeBackground },
                  ]}
                >
                  <Text style={[styles.colorBadgeText, { color: theme.success }]}>
                    الأركانا الخضراء
                  </Text>
                </View> */}
                <Text style={styles.sectionDescription}>
                  {localizedText(emblem.green_description, "")}
                </Text>
                <View style={styles.arcanaGrid}>{greenArcana.map(renderArcana)}</View>
              </View>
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
      backgroundColor: theme.backdrop,
      justifyContent: "center",
      alignItems: "center",
    },
    safeArea: {
      flex: 1,
      width: "100%",
      justifyContent: "center",
      alignItems: "center",
    },
    modalContainer: {
      width: "92%",
      maxHeight: "82%",

      backgroundColor: theme.navbar,

      borderWidth: 1,
      borderColor: theme.border,

      borderRadius: 12,

      overflow: "hidden",
    },
    closeButton: {
      position: "absolute",
      // الإغلاق على الشمال (طلب طارق): كان على اليمين فوق أيقونة الشعار.
      top: 0,
      left: 0,
      zIndex: 10,
      width: 44,
      height: 44,
      alignItems: "center",
      justifyContent: "center",
    },
    header: {
      position: "absolute",

      top: 0,
      left: 0,
      right: 0,

      zIndex: 5,

      flexDirection: "row-reverse",
      alignItems: "center",

      paddingHorizontal: 14,
      paddingVertical: 12,

      backgroundColor: theme.navbar,

      height: 92,

      borderBottomWidth: 1,
      borderBottomColor: theme.separator,
    },
    iconWrapper: {
      width: 58,
      height: 58,

      borderRadius: 29,

      backgroundColor: theme.surface,

      borderWidth: 1.5,
      borderColor: theme.border,

      justifyContent: "center",
      alignItems: "center",
      marginRight: 10,
    },
    emblemImage: {
      width: 38,
      height: 38,
    },
    headerText: { flex: 1, marginRight: 10 },
    englishName: {
      ...TYPOGRAPHY.caption,
      color: theme.textSecondary,
      writingDirection: "ltr",
    },
    title: {
      ...TYPOGRAPHY.modalTitle,
      color: theme.textHighlight,
      textAlign: "right",
      writingDirection: "rtl",
    },
    summary: {
      ...TYPOGRAPHY.caption,
      color: theme.textHighlight,
      marginBottom: 6,
      textAlign: "right",
      writingDirection: "rtl",
    },

    description: {
      ...TYPOGRAPHY.chip,
      color: theme.textSecondary,
      lineHeight: 16,
      marginBottom: 10,
      textAlign: "right",
      writingDirection: "rtl",
    },

    section: {
      marginBottom: 10,
    },

    // sectionTitle: {
    //   ...TYPOGRAPHY.caption,

    //   color: theme.textHighlight,

    //   marginBottom: 4,

    //   borderBottomWidth: 1,
    //   borderBottomColor: theme.separator,

    //   paddingBottom: 3,
    // },

    sectionDescription: {
      ...TYPOGRAPHY.chip,

      color: theme.textSecondary,

      lineHeight: 16,

      marginBottom: 10,
      textAlign: "right",
      writingDirection: "rtl",
    },

    arcanaGrid: {
      flexDirection: "row-reverse",
      flexWrap: "wrap",
      justifyContent: "flex-start",
    },

    arcanaCard: {
      width: "23%",

      alignItems: "center",

      paddingVertical: 4,

      borderRadius: 12,

      backgroundColor: theme.surface,

      // borderWidth: 1,
      borderColor: theme.border,
    },

    arcanaIcon: {
      width: 32,
      height: 32,

      borderRadius: 18,

      marginBottom: 6,
    },

    arcanaName: {
      ...TYPOGRAPHY.chip,

      color: theme.textPrimary,

      textAlign: "center",
      writingDirection: "rtl",
      lineHeight: 18,
    },
    sectionCard: {
      backgroundColor: theme.surface,

      borderWidth: 1,

      borderRadius: 16,

      padding: 12,

      marginBottom: 12,
    },

    colorBadge: {
      alignSelf: "flex-start",

      paddingHorizontal: 10,
      paddingVertical: 4,

      borderRadius: 999,

      marginBottom: 8,
    },

    colorBadgeText: {
      ...TYPOGRAPHY.chip,
    },
  });

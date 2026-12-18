// src/screens/admin/AdminSectionsScreen.tsx
//
// «تعديل الأقسام»: هيكل الشاشة اللي هتشيل محرر الكاروسيل بعدين. دلوقتي بتعرض
// أقسام التطبيق اللي ليها سويتش تعديل (ui.*)، وكل قسم بيوريك حالته، وزرار
// التعديل بيظهر بس لما السويتش بتاعه مفتوح لنوع حسابك.
//
// السويتش نفسه بيتظبط من «تعديل الصلاحيات»، مش من هنا — هنا بنقرأ الحالة بس.

import React, { useMemo, useState } from "react";
import { ScrollView, StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { useNavigation } from "@react-navigation/native";
import { useTheme } from "../../context/ThemeContext";
import { ThemeColors } from "../../theme/theme";
import { APP_FONT, TYPE, TYPOGRAPHY } from "../../theme/typography";
import { BORDER, MIN_TOUCH_TARGET, RADIUS, SPACING } from "../../theme/layout";
import CustomHeader from "../../components/shared/CustomHeader";
import AlertModal from "../../components/shared/AlertModal";
import EditSectionButton from "../../components/admin/EditSectionButton";
import usePermissionMap from "../../hooks/usePermissionMap";

interface SectionDef {
  /** مفتاح ظهور الزرار (ui.*). */
  permissionKey: string;
  /** مفتاح الصلاحية نفسها اللي المحرر هيسأل عنها جوه. */
  editKey: string;
  title: string;
  description: string;
  icon: keyof typeof Ionicons.glyphMap;
  /** شاشة المحرر لو موجودة؛ غير كده الزرار بيفتح تنبيه «جاي». */
  editorRoute?: string;
}

/** كل قسم هنا بيقابل مفتاح ui.* في permissions_catalog. */
const SECTIONS: SectionDef[] = [
  {
    permissionKey: "ui.edit_carousel",
    editKey: "carousel.edit",
    editorRoute: "AdminCarousel",
    title: "كاروسيل الرئيسية",
    description: "الصور والباندجات اللي بتتحرك فوق في الرئيسية",
    icon: "images-outline",
  },
  {
    permissionKey: "ui.edit_tierlist",
    editKey: "tierlist.edit",
    editorRoute: "AdminTierList",
    title: "تير ليست",
    description: "ترتيب الأبطال في تير ليست الموسم",
    icon: "podium-outline",
  },
  {
    permissionKey: "ui.edit_heroes",
    editKey: "heroes.edit",
    editorRoute: "AdminHeroContent",
    title: "محتوى الأبطال",
    description: "بيانات الأبطال والمهارات والبيلدات",
    icon: "people-outline",
  },
  {
    permissionKey: "ui.edit_sections",
    editKey: "sections.edit",
    title: "الأقسام",
    description: "كروت «استكشف الأقسام» اللي في الرئيسية",
    icon: "grid-outline",
  },
];

function SectionRow({ section }: { section: SectionDef }) {
  const { theme } = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);
  const canEdit = true;
  const [noticeOpen, setNoticeOpen] = useState(false);
  const navigation = useNavigation<any>();

  return (
    <View style={styles.row}>
      <View style={styles.iconWrap}>
        <Ionicons name={section.icon} size={18} color={canEdit ? theme.primary : theme.textMuted} />
      </View>
      <View style={styles.rowText}>
        <Text style={styles.rowTitle}>{section.title}</Text>
        <Text style={styles.rowDesc}>{section.description}</Text>
        <Text style={styles.rowKeys}>{section.permissionKey} · {section.editKey}</Text>
      </View>
      <View style={styles.rowActions}>
        {canEdit ? null : (
          <Text style={styles.lockedHint}>مقفول — بيتفتح من «تعديل الصلاحيات»</Text>
        )}
        {canEdit ? (
          <EditSectionButton
            onPress={() => {
              if (section.editorRoute) navigation.navigate(section.editorRoute);
              else setNoticeOpen(true);
            }}
          />
        ) : null}
      </View>

      <AlertModal
        visible={noticeOpen}
        title={section.title}
        message="المحرر بتاع القسم ده هيتفتح من هنا في المرحلة الجاية. السويتش شغال، والشاشة دي جاهزة تستقبله."
        confirmText="تمام"
        onClose={() => setNoticeOpen(false)}
        onConfirm={() => setNoticeOpen(false)}
      />
    </View>
  );
}

export default function AdminSectionsScreen() {
  const { theme } = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);
  const insets = useSafeAreaInsets();
  // القسم بيظهر بس لو مفتاح ظهوره مفعّل للحساب.
  const allowed = usePermissionMap(SECTIONS.map((section) => section.permissionKey));
  const visibleSections = SECTIONS.filter((section) => allowed[section.permissionKey] === true);

  return (
    <View style={styles.container}>
      <CustomHeader title="تعديل الأقسام" subtitle="اللي بيتعدّل من التطبيق" canGoBack />
      <ScrollView
        contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + SPACING.xxl }]}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.noteBanner}>
          <Ionicons name="information-circle-outline" size={16} color={theme.primary} />
          <Text style={styles.noteText}>
            السويتشات بتتظبط من «تعديل الصلاحيات». هنا بتشوف الأقسام اللي التعديل فيها متاح لك وتفتح محررها.
          </Text>
        </View>

        {visibleSections.length === 0 ? (
          <View style={styles.card}>
            <Text style={styles.rowDesc}>
              مفيش أقسام مفعّلة لحسابك. الإدارة بتفتحها من «تعديل الصلاحيات».
            </Text>
          </View>
        ) : null}

        <View style={styles.card}>
          {visibleSections.map((section, index) => (
            <View key={section.permissionKey} style={index > 0 ? styles.divider : null}>
              <SectionRow section={section} />
            </View>
          ))}
        </View>
      </ScrollView>
    </View>
  );
}

const createStyles = (theme: ThemeColors) =>
  StyleSheet.create({
    container: { flex: 1, backgroundColor: theme.background },
    content: { padding: SPACING.lg, gap: SPACING.md },
    noteBanner: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: 6,
      borderRadius: RADIUS.md,
      borderWidth: BORDER.hairline,
      borderColor: theme.goldHairline,
      backgroundColor: theme.surface,
      paddingHorizontal: SPACING.sm,
      paddingVertical: SPACING.sm,
    },
    noteText: {
      flex: 1,
      fontFamily: APP_FONT.regular,
      fontSize: TYPE.label,
      lineHeight: 19,
      color: theme.textSecondary,
      textAlign: "right",
      writingDirection: "rtl",
    },
    card: {
      borderRadius: RADIUS.card,
      borderWidth: BORDER.hairline,
      borderColor: theme.goldHairline,
      backgroundColor: theme.card,
      overflow: "hidden",
    },
    divider: { borderTopWidth: BORDER.hairline, borderTopColor: theme.goldHairline },
    row: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: SPACING.md,
      paddingHorizontal: SPACING.md,
      paddingVertical: SPACING.md,
      minHeight: 64,
    },
    iconWrap: {
      width: 36,
      height: 36,
      borderRadius: RADIUS.md,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: theme.surface,
      borderWidth: BORDER.hairline,
      borderColor: theme.goldHairline,
    },
    rowText: { flex: 1, gap: 2 },
    rowTitle: {
      fontFamily: APP_FONT.semibold,
      fontSize: TYPE.sub,
      color: theme.textPrimary,
      textAlign: "right",
      writingDirection: "rtl",
    },
    rowDesc: {
      fontFamily: APP_FONT.regular,
      fontSize: TYPE.label,
      lineHeight: 18,
      color: theme.textSecondary,
      textAlign: "right",
      writingDirection: "rtl",
    },
    rowKeys: {
      fontFamily: APP_FONT.regular,
      fontSize: TYPE.caption,
      color: theme.textMuted,
      textAlign: "right",
      writingDirection: "ltr",
    },
    rowActions: { alignItems: "flex-end", gap: 6 },
    lockedHint: {
      fontFamily: APP_FONT.regular,
      fontSize: TYPE.caption,
      color: theme.textMuted,
      writingDirection: "rtl",
      textAlign: "right",
      maxWidth: 118,
    },
    stateChip: {
      paddingHorizontal: SPACING.sm,
      paddingVertical: 2,
      borderRadius: RADIUS.xs,
      borderWidth: BORDER.hairline,
    },
    stateOn: { borderColor: theme.primary, backgroundColor: theme.surface },
    stateOff: { borderColor: theme.goldHairline, backgroundColor: theme.surfaceElevated },
    stateText: { fontFamily: APP_FONT.semibold, fontSize: TYPE.caption, writingDirection: "rtl" },
    stateTextOn: { color: theme.primary },
    stateTextOff: { color: theme.textMuted },
    button: { minHeight: MIN_TOUCH_TARGET },
  });

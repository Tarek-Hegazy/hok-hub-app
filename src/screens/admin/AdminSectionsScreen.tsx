// src/screens/admin/AdminSectionsScreen.tsx
//
// «تعديل الأقسام»: هيكل الشاشة اللي هتشيل محرر الكاروسيل بعدين. دلوقتي بتعرض
// أقسام التطبيق اللي ليها سويتش تعديل (ui.*)، وكل قسم بيوريك حالته، وزرار
// التعديل بيظهر بس لما السويتش بتاعه مفتوح لنوع حسابك.
//
// السويتش نفسه بيتظبط من «تعديل الصلاحيات»، مش من هنا — هنا بنقرأ الحالة بس.

import React, { useMemo, useState } from "react";
import {
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TouchableOpacity,
  View,
  type SwitchProps,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { useNavigation } from "@react-navigation/native";
import { useTheme } from "../../context/ThemeContext";
import { ThemeColors } from "../../theme/theme";
import { APP_FONT, TYPE } from "../../theme/typography";
import { BORDER, MIN_TOUCH_TARGET, RADIUS, SPACING, SCREEN_TOP_GAP } from "../../theme/layout";
import CustomHeader from "../../components/shared/CustomHeader";
import AlertModal from "../../components/shared/AlertModal";
import EditSectionButton from "../../components/admin/EditSectionButton";
import usePermissionMap from "../../hooks/usePermissionMap";
import PermissionGate from "../../components/admin/PermissionGate";
import Toast from "react-native-toast-message";
import {
  fetchHomeSections,
  HomeSection,
  moveSection,
  setSectionVisibility,
} from "../../services/homeSections";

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
    editKey: "ui.edit_carousel",
    editorRoute: "AdminCarousel",
    title: "كاروسيل الرئيسية",
    description: "الصور والباندجات اللي بتتحرك فوق في الرئيسية",
    icon: "images-outline",
  },
  {
    permissionKey: "ui.edit_tierlist",
    editKey: "ui.edit_tierlist",
    editorRoute: "AdminTierList",
    title: "تير ليست",
    description: "ترتيب الأبطال في تير ليست الموسم",
    icon: "podium-outline",
  },
  {
    permissionKey: "ui.edit_heroes",
    editKey: "ui.edit_heroes",
    editorRoute: "AdminHeroContent",
    title: "محتوى الأبطال",
    description: "بيانات الأبطال والمهارات والبيلدات",
    icon: "people-outline",
  },
  {
    permissionKey: "ui.edit_sections",
    editKey: "ui.edit_sections",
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
  const navigation = useNavigation<{ navigate: (name: string, params?: object) => void }>();

  return (
    <View style={styles.row}>
      <View style={styles.iconWrap}>
        <Ionicons name={section.icon} size={18} color={canEdit ? theme.primary : theme.textMuted} />
      </View>
      <View style={styles.rowText}>
        <Text style={styles.rowTitle}>{section.title}</Text>
        <Text style={styles.rowDesc}>{section.description}</Text>
        <Text style={styles.rowKeys}>
          {section.permissionKey} · {section.editKey}
        </Text>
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
        message="سيُفتح محرر هذا القسم من هنا في المرحلة القادمة. المفتاح يعمل، وهذه الشاشة جاهزة لاستقباله."
        confirmText="حسنًا"
        onClose={() => setNoticeOpen(false)}
        onConfirm={() => setNoticeOpen(false)}
      />
    </View>
  );
}

// ---------------------------------------------------------------------------
// ظهور وترتيب الأقسام — القايمة كلها من جدول home_sections (نفس مصدر
// «استكشف الأقسام» في الرئيسية و«استكشف المزيد»)، فأي صف بيتضاف هناك بيظهر
// هنا لوحده بسويتش ظهور وترتيب، من غير أي تعديل في الكود.
// ---------------------------------------------------------------------------
interface SectionGroup {
  key: string;
  label: string;
  rows: HomeSection[];
}

/** ترتيب المجموعات زي ما بتظهر في التطبيق. أي صف مش مذكور هنا بيظهر في الآخر. */
const SECTION_GROUPS: { scope: string; row: string; label: string }[] = [
  { scope: "home", row: "tiles", label: "«استكشف الأقسام» في الرئيسية" },
  { scope: "home", row: "tools", label: "صف الأدوات في الرئيسية" },
  { scope: "explore", row: "tiles", label: "«استكشف المزيد»" },
];

const SCOPE_LABELS: Record<string, string> = { home: "الرئيسية", explore: "استكشف المزيد" };
const ROW_LABELS: Record<string, string> = { tiles: "الشبكة", tools: "صف الأدوات" };

function groupLabel(scope: string, row: string): string {
  return (
    SECTION_GROUPS.find((group) => group.scope === scope && group.row === row)?.label ??
    `${SCOPE_LABELS[scope] ?? scope} · ${ROW_LABELS[row] ?? row}`
  );
}

function HomeSectionsPanel() {
  const { theme } = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);
  const [sections, setSections] = useState<HomeSection[]>([]);
  const [busy, setBusy] = useState<string | null>(null);

  const load = React.useCallback(async () => {
    const { data, error } = await fetchHomeSections();
    if (error) {
      Toast.show({ type: "error", text1: "تعذر تحميل الأقسام", text2: error.slice(0, 90) });
      return;
    }
    // كل صفوف الجدول — مش الرئيسية بس — عشان أي قسم جديد يظهر هنا لوحده.
    setSections(data);
  }, []);

  React.useEffect(() => {
    void load();
  }, [load]);

  const groups = useMemo<SectionGroup[]>(() => {
    const buckets = new Map<string, HomeSection[]>();
    for (const section of sections) {
      const key = `${section.scope}|${section.row}`;
      const rows = buckets.get(key);
      if (rows) rows.push(section);
      else buckets.set(key, [section]);
    }
    const known = SECTION_GROUPS.map((group) => `${group.scope}|${group.row}`);
    const keys = [
      ...known.filter((key) => (buckets.get(key)?.length ?? 0) > 0),
      ...[...buckets.keys()].filter((key) => !known.includes(key)),
    ];
    return keys.map((key) => {
      const [scope, row] = key.split("|");
      return {
        key,
        label: groupLabel(scope, row),
        rows: [...(buckets.get(key) ?? [])].sort((a, b) => a.sort_order - b.sort_order),
      };
    });
  }, [sections]);

  const toggle = async (section: HomeSection, visible: boolean) => {
    setBusy(section.key);
    const error = await setSectionVisibility(section.key, visible);
    setBusy(null);
    if (error) {
      Toast.show({ type: "error", text1: "لم يتم الحفظ", text2: error.slice(0, 90) });
      return;
    }
    await load();
  };

  // الترتيب جوّه المجموعة نفسها: بنبدّل sort_order مع اللي فوق/تحت في نفس السطح.
  const move = async (rows: HomeSection[], section: HomeSection, direction: "up" | "down") => {
    setBusy(section.key);
    const error = await moveSection(rows, section.key, direction);
    setBusy(null);
    if (error) {
      Toast.show({ type: "error", text1: "لم يتم حفظ الترتيب", text2: error.slice(0, 90) });
      return;
    }
    await load();
  };

  return (
    <View style={styles.panelCard}>
      <View style={styles.panelHead}>
        <Text style={styles.panelTitle}>ظهور وترتيب الأقسام</Text>
        <Text style={styles.rowDesc}>
          كل الأقسام بتتقرا من نفس جدول «استكشف الأقسام» — شغّل اللي تحبه، خبّي اللي مش عايزه، وحرّك
          الترتيب.
        </Text>
      </View>

      {groups.length === 0 ? (
        <Text style={styles.panelEmpty}>الجدول لسه مش متظبط على السيرفر.</Text>
      ) : null}

      {groups.map((group, groupIndex) => (
        <View
          key={group.key}
          style={[styles.panelGroup, groupIndex > 0 ? styles.panelGroupDivider : null]}
        >
          <Text style={styles.panelGroupLabel}>{group.label}</Text>
          {group.rows.map((section, index) => (
            <View key={section.key} style={styles.homeSectionRow}>
              <View style={styles.homeSectionText}>
                <Text style={styles.rowTitle}>{section.title_ar}</Text>
                <Text style={styles.rowDesc}>{section.route}</Text>
              </View>
              <View style={styles.homeSectionActions}>
                <TouchableOpacity
                  onPress={() => void move(group.rows, section, "up")}
                  disabled={index === 0 || busy === section.key}
                  accessibilityRole="button"
                  accessibilityLabel={`تحريك ${section.title_ar} لفوق`}
                  style={[styles.orderButton, index === 0 ? styles.orderButtonOff : null]}
                >
                  <Ionicons
                    name="chevron-up"
                    size={15}
                    color={index === 0 ? theme.textMuted : theme.primary}
                  />
                </TouchableOpacity>
                <TouchableOpacity
                  onPress={() => void move(group.rows, section, "down")}
                  disabled={index === group.rows.length - 1 || busy === section.key}
                  accessibilityRole="button"
                  accessibilityLabel={`تحريك ${section.title_ar} لتحت`}
                  style={[
                    styles.orderButton,
                    index === group.rows.length - 1 ? styles.orderButtonOff : null,
                  ]}
                >
                  <Ionicons
                    name="chevron-down"
                    size={15}
                    color={index === group.rows.length - 1 ? theme.textMuted : theme.primary}
                  />
                </TouchableOpacity>
                <Switch
                  value={section.is_visible}
                  onValueChange={(value) => void toggle(section, value)}
                  disabled={busy === section.key}
                  trackColor={{ false: theme.surfaceElevated, true: theme.primary }}
                  thumbColor={theme.textPrimary}
                  ios_backgroundColor={theme.surfaceElevated}
                  // الويب بيقرا الأسماء دي، والموبايل بيقرا اللي فوق.
                  {...({
                    activeTrackColor: theme.primary,
                    activeThumbColor: theme.textPrimary,
                  } as unknown as SwitchProps)}
                />
              </View>
            </View>
          ))}
        </View>
      ))}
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
            السويتشات بتتظبط من «تعديل الصلاحيات». هنا بتشوف الأقسام اللي التعديل فيها متاح لك وتفتح
            محررها.
          </Text>
        </View>

        {visibleSections.length === 0 ? (
          <View style={styles.card}>
            <Text style={styles.rowDesc}>
              لا توجد أقسام مفعّلة لحسابك. تُفعّلها الإدارة من «تعديل الصلاحيات».
            </Text>
          </View>
        ) : null}

        <PermissionGate permissionKey="ui.edit_sections">
          <HomeSectionsPanel />
        </PermissionGate>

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
    content: { padding: SPACING.lg, gap: SPACING.md, paddingTop: SCREEN_TOP_GAP },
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
    homeSectionRow: {
      flexDirection: "row-reverse",
      alignItems: "center",
      justifyContent: "space-between",
      gap: 8,
      paddingVertical: 6,
    },
    homeSectionText: { flex: 1, minWidth: 0, gap: 2 },
    homeSectionActions: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: 6,
      flexShrink: 0,
    },
    orderButton: {
      width: 32,
      height: 32,
      borderRadius: RADIUS.chip,
      borderWidth: BORDER.hairline,
      borderColor: theme.goldHairline,
      alignItems: "center",
      justifyContent: "center",
    },
    orderButtonOff: { opacity: 0.4 },
    card: {
      borderRadius: RADIUS.card,
      borderWidth: BORDER.hairline,
      borderColor: theme.goldHairline,
      backgroundColor: theme.card,
      overflow: "hidden",
    },
    // كارت «ظهور وترتيب الأقسام»: بادينج من كل ناحية، ومن اليمين ومن فوق بالأخص
    // عشان المحتوى ما يبقاش لازق على الحدود.
    panelCard: {
      borderRadius: RADIUS.card,
      borderWidth: BORDER.hairline,
      borderColor: theme.goldHairline,
      backgroundColor: theme.card,
      overflow: "hidden",
      paddingHorizontal: SPACING.md,
      paddingTop: SPACING.md,
      paddingBottom: SPACING.sm,
    },
    panelHead: { gap: 4, paddingBottom: SPACING.xs },
    panelTitle: {
      fontFamily: APP_FONT.semibold,
      fontSize: TYPE.sub,
      color: theme.textPrimary,
      textAlign: "right",
      writingDirection: "rtl",
    },
    panelEmpty: {
      fontFamily: APP_FONT.regular,
      fontSize: TYPE.label,
      lineHeight: 18,
      color: theme.textSecondary,
      textAlign: "right",
      writingDirection: "rtl",
    },
    panelGroup: { paddingTop: SPACING.sm, gap: 2 },
    panelGroupDivider: {
      marginTop: SPACING.sm,
      borderTopWidth: BORDER.hairline,
      borderTopColor: theme.goldHairline,
    },
    panelGroupLabel: {
      fontFamily: APP_FONT.semibold,
      fontSize: TYPE.caption,
      color: theme.primary,
      textAlign: "right",
      writingDirection: "rtl",
      paddingTop: 2,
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

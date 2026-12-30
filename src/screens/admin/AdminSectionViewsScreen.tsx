import React, { useCallback, useEffect, useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  RefreshControl,
  ActivityIndicator,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useDispatch, useSelector } from "react-redux";
import { useTheme } from "../../context/ThemeContext";
import { useBottomSafeAreaPadding } from "../../hooks/useBottomSafeAreaPadding";
import { ThemeColors } from "../../theme/theme";
import { TYPOGRAPHY } from "../../theme/typography";
import { BORDER, MIN_TOUCH_TARGET, RADIUS, SPACING, SCREEN_TOP_GAP } from "../../theme/layout";
import { supabase } from "../../lib/supabaseClient";
import { AppDispatch, RootState } from "../../store/store";
import { fetchSections } from "../../store/slices/sectionsSlice";
import CustomHeader from "../../components/shared/CustomHeader";
import { BUNDLED_GUIDE } from "../../lib/guideContent";
import { TOOLS } from "../ToolsScreen";

const SECTION_KEY_LABELS: Record<string, string> = {
  heroes: "الأبطال",
  items: "المعدات",
  spells: "التعويذات",
  emblems: "الأركانا",
  tier_list: "تير ليست",
  redeem_codes: "أكواد الاسترداد",
  build_compare: "قارن البيلد",
  updates: "التحديثات",
};

// أسماء شاشات الدليل والأدوات: من القايمة المدمجة نفسها (مفيش أي طلب شبكة).
const GUIDE_KEY_LABELS: Record<string, string> = Object.fromEntries(
  BUNDLED_GUIDE.guides.map((guide) => [`guide_${guide.id}`, guide.title]),
);
const TOOL_KEY_LABELS: Record<string, string> = Object.fromEntries(
  TOOLS.map((tool) => [`tool_${tool.key}`, tool.title]),
);

interface SectionView {
  section_key: string;
  view_count: number;
}

export default function AdminSectionViewsScreen() {
  const { theme } = useTheme();
  const styles = createStyles(theme);
  const sections = useSelector((state: RootState) => state.sections.data);
  // الشاشة دي بتعتمد على كتالوج الأقسام في التسميات. زمان كانت بتستفيد من
  // fetch اللي الرئيسية بتعمله؛ الرئيسية بقت بتقرا من home_sections بس، فبقى
  // الجلب هنا عشان الشاشة ما تفضلش من غير أسماء.
  const dispatch = useDispatch<AppDispatch>();
  React.useEffect(() => {
    void dispatch(fetchSections(null));
  }, [dispatch]);
  const [views, setViews] = useState<SectionView[]>([]);
  const [error, setError] = useState<string | null>(null);
  const bottomPadding = useBottomSafeAreaPadding();
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    const { data, error: queryError } = await supabase
      .from("section_views")
      .select("*")
      .order("view_count", { ascending: false });
    if (queryError) {
      setError(queryError.message);
      return;
    }
    setError(null);
    setViews((data ?? []) as SectionView[]);
  }, []);

  useEffect(() => {
    load().finally(() => setLoading(false));
  }, [load]);

  const onRefresh = async () => {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  };

  const label = (key: string) => {
    if (key === "guide") return "شاشة الدليل (القايمة)";
    if (key.startsWith("guide_")) return GUIDE_KEY_LABELS[key] ?? key;
    if (key.startsWith("tool_")) return TOOL_KEY_LABELS[key] ?? key;
    const match = sections.find((section) => section.key === key || section.id === key);
    return match?.title?.ar ?? SECTION_KEY_LABELS[key] ?? key;
  };

  const total = views.reduce((sum, item) => sum + (item.view_count ?? 0), 0);
  // تلات مجموعات: الأقسام، شاشات الدليل، الأدوات. أي مفتاح مش معروف بيظهر
  // بنصه في مجموعته بدل ما يختفي.
  const isGuideKey = (key: string) => key === "guide" || key.startsWith("guide_");
  const isToolKey = (key: string) => key.startsWith("tool_");
  const byCount = (a: SectionView, b: SectionView) => (b.view_count ?? 0) - (a.view_count ?? 0);
  const groups = [
    {
      id: "sections",
      title: "الأقسام",
      rows: views
        .filter((v) => !isGuideKey(v.section_key) && !isToolKey(v.section_key))
        .sort(byCount),
    },
    {
      id: "guide",
      title: "شاشات الدليل",
      rows: views.filter((v) => isGuideKey(v.section_key)).sort(byCount),
    },
    {
      id: "tools",
      title: "الأدوات",
      rows: views.filter((v) => isToolKey(v.section_key)).sort(byCount),
    },
  ].filter((group) => group.rows.length > 0);
  const top = views.length ? Math.max(...views.map((item) => item.view_count ?? 0)) : 0;

  return (
    <View style={styles.container}>
      <CustomHeader title="مشاهدات الأقسام" subtitle={`${total} مشاهدة إجمالًا`} canGoBack />
      <ScrollView
        contentContainerStyle={[
          styles.content,
          // ٢٠ على الأقل تحت آخر قسم، وفوقها منطقة الأمان لو أكبر.
          { paddingBottom: Math.max(SPACING.xl, bottomPadding) },
        ]}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
      >
        {loading ? (
          <ActivityIndicator color={theme.primary} size="large" style={styles.loader} />
        ) : error ? (
          <View style={styles.errorRow}>
            <Ionicons name="alert-circle-outline" size={18} color={theme.error} />
            <Text style={styles.errorText}>{error}</Text>
          </View>
        ) : views.length === 0 ? (
          <Text style={styles.hint}>لا توجد مشاهدات مسجلة بعد.</Text>
        ) : (
          <View>
            {groups.map((group) => {
              const groupTotal = group.rows.reduce((sum, item) => sum + (item.view_count ?? 0), 0);
              return (
                <View key={group.id} style={styles.groupBlock}>
                  <View style={styles.groupHead}>
                    <Text style={styles.groupTitle}>{group.title}</Text>
                    <Text style={styles.groupTotal}>{groupTotal}</Text>
                  </View>
                  <View style={styles.listCard}>
                    {group.rows.map((item, index) => (
                      <View
                        key={item.section_key}
                        style={[styles.row, index < group.rows.length - 1 && styles.rowDivider]}
                      >
                        <Text style={styles.rowLabel}>{label(item.section_key)}</Text>
                        <View style={styles.barTrack}>
                          <View
                            style={[
                              styles.barFill,
                              {
                                width: `${top > 0 ? Math.max(6, Math.round(((item.view_count ?? 0) / top) * 100)) : 0}%`,
                              },
                            ]}
                          />
                        </View>
                        <Text style={styles.rowValue}>{item.view_count}</Text>
                      </View>
                    ))}
                  </View>
                </View>
              );
            })}
          </View>
        )}
      </ScrollView>
    </View>
  );
}

const createStyles = (theme: ThemeColors) =>
  StyleSheet.create({
    container: { flex: 1, backgroundColor: theme.background },
    // بادينج سفلي من التوكِن (٢٠) عشان نهاية آخر قسم تبان ومتتقصّش
    // (طلب طارق ٣٠ ديسمبر). بياخد الأكبر بين التوكِن ومنطقة الأمان.
    content: { padding: SPACING.lg, paddingTop: SCREEN_TOP_GAP },
    loader: { marginTop: SPACING.xxxl },
    groupBlock: { marginBottom: SPACING.lg },
    groupHead: {
      flexDirection: "row-reverse",
      alignItems: "center",
      justifyContent: "space-between",
      marginBottom: SPACING.sm,
    },
    groupTitle: { ...TYPOGRAPHY.body, color: theme.textPrimary },
    groupTotal: { ...TYPOGRAPHY.body, color: theme.textSecondary },
    listCard: {
      backgroundColor: theme.card,
      borderWidth: BORDER.hairline,
      borderColor: theme.goldHairline,
      borderRadius: RADIUS.card,
      paddingHorizontal: SPACING.md,
    },
    row: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: SPACING.md,
      minHeight: MIN_TOUCH_TARGET,
    },
    rowDivider: { borderBottomWidth: BORDER.hairline, borderBottomColor: theme.separator },
    rowLabel: { ...TYPOGRAPHY.body, color: theme.textPrimary, textAlign: "right", minWidth: 76 },
    barTrack: {
      flex: 1,
      height: 6,
      borderRadius: RADIUS.pill,
      backgroundColor: theme.surfaceElevated,
      overflow: "hidden",
      flexDirection: "row-reverse",
    },
    barFill: { height: 6, borderRadius: RADIUS.pill, backgroundColor: theme.primary },
    rowValue: { ...TYPOGRAPHY.body, color: theme.primary, minWidth: 44, textAlign: "left" },
    hint: {
      ...TYPOGRAPHY.bodySmall,
      color: theme.textSecondary,
      textAlign: "center",
      marginTop: SPACING.xl,
    },
    errorRow: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: SPACING.sm,
      backgroundColor: theme.errorWash,
      borderWidth: BORDER.hairline,
      borderColor: theme.errorBorder,
      borderRadius: RADIUS.md,
      padding: SPACING.md,
    },
    errorText: { ...TYPOGRAPHY.bodySmall, color: theme.error, textAlign: "right", flex: 1 },
  });

import React, { useEffect, useMemo, useRef, useState } from "react";
import { ScrollView, StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { useDispatch, useSelector } from "react-redux";
import { Ionicons } from "@expo/vector-icons";
import ScreenContainer from "../../components/shared/ScreenContainer";

import CustomHeader from "../../components/shared/CustomHeader";
import ImageWithFallback from "../../components/shared/ImageWithFallback";
import SkeletonPlaceholder from "../../components/shared/SkeletonPlaceholder";
import ShareFloatingButton from "../../components/share/ShareFloatingButton";
import SharePosterModal from "../../share/SharePosterModal";
import { useSharePoster } from "../../share/useSharePoster";
import SpellDetailModal from "../../components/spells/SpellDetailModal";
import { useTheme } from "../../context/ThemeContext";
import { useBottomSafeAreaPadding } from "../../hooks/useBottomSafeAreaPadding";
import { AppDispatch, RootState } from "../../store/store";
import { fetchSpells, Spell } from "../../store/slices/spellsSlice";
import { ThemeColors } from "../../theme/theme";
import { APP_FONT, TYPOGRAPHY } from "../../theme/typography";
import { RADIUS, BORDER, SPACING, GRID_CARD } from "../../theme/layout";

const SPELL_SYNC_INTERVAL_MS = 6 * 60 * 60 * 1000;

// تصنيف التعويذة جاي من عمود spells.category (بيتظبط من لوحة الإدارة).
// القيم المسموحة في الداتابيز: attack · defense · control · support · movement
// الترتيب هنا هو ترتيب العرض، واللي ملوش تصنيف بينزل في الآخر.
const SPELL_GROUPS: { key: string; label: string }[] = [
  { key: "attack", label: "هجوم" },
  { key: "defense", label: "دفاع" },
  { key: "control", label: "تحكم" },
  { key: "support", label: "دعم" },
  { key: "movement", label: "حركة وتنقل" },
];
const UNCATEGORIZED_KEY = "none";
const UNCATEGORIZED_LABEL = "غير مصنف";

const groupSpells = (list: Spell[]) => {
  const buckets = new Map<string, Spell[]>();
  SPELL_GROUPS.forEach((group) => buckets.set(group.key, []));
  buckets.set(UNCATEGORIZED_KEY, []);
  list.forEach((item) => {
    const key = String(item.category ?? "")
      .trim()
      .toLowerCase();
    const bucket = buckets.has(key) ? key : UNCATEGORIZED_KEY;
    buckets.get(bucket)!.push(item);
  });
  return [...SPELL_GROUPS, { key: UNCATEGORIZED_KEY, label: UNCATEGORIZED_LABEL }]
    .map((group) => ({ ...group, items: buckets.get(group.key) ?? [] }))
    .filter((group) => group.items.length > 0);
};

export default function SpellsListScreen() {
  const { theme } = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);
  const dispatch = useDispatch<AppDispatch>();
  const bottomPadding = useBottomSafeAreaPadding();
  const lastFetchKey = useRef<string | null>(null);
  const [selectedItem, setSelectedItem] = useState<Spell | null>(null);
  // مشاركة قايمة التعويذات كبوستر (الزرار مخفي ورا فلاج المشاركة).
  const share = useSharePoster({
    title: "التعويذات",
    subtitle: "دليل تعويذات هوك هاب",
    tagline: "جرّب دليل التعويذات من تطبيق هوك هاب",
  });
  const { data: spells, status, lastSync } = useSelector((state: RootState) => state.spells);

  useEffect(() => {
    const lastSyncTime = lastSync ? Date.parse(lastSync) : Number.NaN;
    const isStale =
      !Number.isFinite(lastSyncTime) || Date.now() - lastSyncTime > SPELL_SYNC_INTERVAL_MS;
    if (status === "loading" || (!isStale && (spells.length > 0 || status === "succeeded"))) return;

    const fetchKey = lastSync ?? "empty-catalog";
    if (lastFetchKey.current === fetchKey) return;
    lastFetchKey.current = fetchKey;
    void dispatch(fetchSpells(lastSync));
  }, [dispatch, lastSync, spells.length, status]);

  const retryFetch = () => {
    lastFetchKey.current = lastSync ?? "empty-catalog";
    void dispatch(fetchSpells(null));
  };

  // الهوك لازم يتنفّذ قبل أي return مبكر: كان تحت الـreturn فبيتخطّى في
  // حالة القايمة الفاضية، وده كسر ترتيب الهوكس (rules-of-hooks).
  const groupedSpells = useMemo(() => groupSpells(spells), [spells]);

  if (spells.length === 0) {
    return (
      <ScreenContainer>
        <View style={[styles.stateContainer, { paddingBottom: bottomPadding }]}>
          {status === "failed" ? (
            <>
              <Text style={styles.stateText}>
                تعذر تحميل التعويذات. تحقق من اتصالك وحاول مرة أخرى.
              </Text>
              <TouchableOpacity style={styles.retryButton} onPress={retryFetch}>
                <Ionicons name="refresh-outline" size={18} color={theme.onPrimaryFill} />
                <Text style={styles.retryText}>إعادة المحاولة</Text>
              </TouchableOpacity>
            </>
          ) : status === "succeeded" ? (
            <Text style={styles.stateText}>لا توجد تعويذات متاحة حالياً.</Text>
          ) : (
            <SkeletonPlaceholder variant="grid" columns={2} rows={6} />
          )}
        </View>
      </ScreenContainer>
    );
  }

  return (
    // من غير "top": الهيدر الأصلي حجز مساحة شريط الحالة، فكانت بتتحجز تاني
    // وبتعمل فراغ كبير. نفس اللي بتعمله شاشة «عن التطبيق».
    <ScreenContainer edges={["left", "right", "bottom"]}>
      <CustomHeader title="التعويذات" canGoBack />
      <SpellDetailModal item={selectedItem} onClose={() => setSelectedItem(null)} />
      <View
        ref={share.contentRef}
        collapsable={false}
        onLayout={share.onContentLayout}
        style={styles.shareHost}
      >
        <ScrollView
          contentContainerStyle={[
            styles.scrollContent,
            // ٨ بالظبط زي فراغ «عن التطبيق» تحت الهيدر.
            { paddingTop: SPACING.sm, paddingBottom: bottomPadding },
          ]}
        >
          {status === "failed" ? (
            <Text style={styles.refreshMessage}>
              تعذر تحديث القائمة. يتم عرض التعويذات المحفوظة.
            </Text>
          ) : null}
          {groupedSpells.map((group) => (
            <View key={group.key} style={styles.group}>
              <View style={styles.groupHead}>
                <Text style={styles.groupTitle}>{group.label}</Text>
                <View style={styles.groupLine} />
                <Text style={styles.groupCount}>{group.items.length}</Text>
              </View>
              {/* شبكة ٤ كروت في الصف زي المعدات بالظبط: الصورة والاسم بس،
                  والضغط على الكارت بيفتح التفاصيل. ١٢ تعويذة بتظهر كلها من
                  غير سكرول طويل. */}
              <View style={styles.grid}>
                {group.items.map((item) => (
                  <TouchableOpacity
                    key={item.id}
                    activeOpacity={0.85}
                    style={styles.card}
                    onPress={() => setSelectedItem(item)}
                    accessibilityRole="button"
                    accessibilityLabel={item.name?.ar || item.name?.en || "تعويذة"}
                  >
                    <ImageWithFallback uri={item.image_url} style={styles.cardImage} />
                    <Text
                      style={styles.cardName}
                      numberOfLines={2}
                      adjustsFontSizeToFit
                      minimumFontScale={0.85}
                    >
                      {item.name?.ar || item.name?.en || "تعويذة"}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
            </View>
          ))}
        </ScrollView>
      </View>
      <ShareFloatingButton onPress={share.capture} busy={share.preparing} />
      <SharePosterModal data={share.posterData} onClose={share.closePoster} />
    </ScreenContainer>
  );
}

const createStyles = (theme: ThemeColors) =>
  StyleSheet.create({
    shareHost: { flex: 1 },
    stateContainer: {
      flex: 1,
      justifyContent: "center",
      alignItems: "center",
      gap: 14,
      paddingHorizontal: 24,
    },
    stateText: { ...TYPOGRAPHY.body, color: theme.textSecondary, textAlign: "center" },
    retryButton: {
      minHeight: 44,
      flexDirection: "row-reverse",
      alignItems: "center",
      justifyContent: "center",
      gap: 8,
      paddingHorizontal: 18,
      borderRadius: RADIUS.chip,
      backgroundColor: theme.primaryFill,
    },
    retryText: { ...TYPOGRAPHY.button, color: theme.onPrimaryFill },
    refreshMessage: {
      ...TYPOGRAPHY.caption,
      color: theme.textSecondary,
      textAlign: "center",
      marginBottom: 8,
    },
    scrollContent: { paddingHorizontal: 10, flexGrow: 1, paddingBottom: 20 },
    group: { gap: 8, marginBottom: 14 },
    groupHead: { flexDirection: "row-reverse", alignItems: "center", gap: 8, paddingHorizontal: 4 },
    groupTitle: { ...TYPOGRAPHY.bigCaption, color: theme.textPrimary, writingDirection: "rtl" },
    groupLine: { flex: 1, height: BORDER.hairline, backgroundColor: theme.goldHairline },
    groupCount: { ...TYPOGRAPHY.caption, color: theme.textSecondary },
    // الشبكة: نفس أبعاد كارت المعدات من التوكِنز (٤ في الصف).
    grid: {
      flexDirection: "row-reverse",
      flexWrap: "wrap",
      // RTL: أول كارت يلزق في حد اليمين والسطر يتكمّل ناحية الشمال — مش في نص الصف.
      justifyContent: "flex-start",
      gap: GRID_CARD.gap,
      paddingHorizontal: 5,
    },
    card: {
      width: GRID_CARD.width,
      alignItems: "center",
      marginBottom: 12,
      paddingVertical: 8,
      paddingHorizontal: 2,
      borderRadius: GRID_CARD.radius,
      borderWidth: BORDER.hairline,
      borderColor: theme.goldHairline,
      backgroundColor: theme.card,
    },
    cardImage: {
      width: GRID_CARD.image,
      height: GRID_CARD.image,
      borderRadius: GRID_CARD.image / 2,
      borderWidth: BORDER.control,
      borderColor: `${theme.primary}BF`,
      backgroundColor: theme.surfaceElevated,
    },
    cardName: {
      fontFamily: APP_FONT.semibold,
      fontSize: 11,
      lineHeight: 15,
      minHeight: 30,
      color: theme.textPrimary,
      textAlign: "center",
      writingDirection: "rtl",
      marginTop: 6,
    },
  });

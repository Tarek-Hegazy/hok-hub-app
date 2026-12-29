// src/screens/counter/EquipmentCounterScreen.tsx
//
// «كونتر المعدات» — بيلد داخل، وإيه اللي يكسر أرقامه بره.
//
// المصدر: عمود `countered_by` في جدول المعدات نفسه (items + heroes + effects).
// مفيش أي قاعدة مخترعة: المعدة اللي مالهاش countered_by بتتقال صريحة.
// اختيار المعدات بنفس شبكة المرجع (ItemPickerModal)، والنتيجة بتطلع بالاسم
// والصورة وسبب الكونتر.

import React, { useEffect, useMemo, useState } from "react";
import { stripSourceNames } from "../../lib/sourceNames";
import { ScrollView, StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { useDispatch, useSelector } from "react-redux";
import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";

import { AppDispatch, RootState } from "../../store/store";
import { Equipment, fetchEquipment } from "../../store/slices/equipmentSlice";
import { useTheme } from "../../context/ThemeContext";
import { ThemeColors } from "../../theme/theme";
import { APP_FONT, TYPE } from "../../theme/typography";
import { BORDER, RADIUS, SPACING } from "../../theme/layout";
import ScreenContainer from "../../components/shared/ScreenContainer";
import ShareFloatingButton from "../../components/share/ShareFloatingButton";
import SharePosterModal from "../../share/SharePosterModal";
import { useSharePoster } from "../../share/useSharePoster";
import CustomHeader from "../../components/shared/CustomHeader";
import ImageWithFallback from "../../components/shared/ImageWithFallback";
import SectionHead from "../../components/shared/SectionHead";
import ItemPickerModal from "../../components/shared/ItemPickerModal";
import { itemCategories } from "../../lib/buildTotals";
import { arabicDigits } from "../../lib/heroMatchups";

const MAX_ITEMS = 6;

const nameOf = (value: Equipment["name"]): string => (value ? value.ar || value.en || "" : "");

const itemName = (item: Equipment): string => nameOf(item.name) || "معدة";

/** مرجع معدة في countered_by: نص (id) أو كائن { name, description }. */
const parseItemRef = (ref: unknown): { id: string; name: string } => {
  if (typeof ref === "string") return { id: ref, name: "" };
  if (ref && typeof ref === "object") {
    const obj = ref as { id?: unknown; item_id?: unknown; name?: unknown };
    const id =
      typeof obj.id === "string" ? obj.id : typeof obj.item_id === "string" ? obj.item_id : "";
    const rawName = obj.name as unknown;
    const name =
      typeof rawName === "string"
        ? rawName
        : rawName && typeof rawName === "object"
          ? String(
              (rawName as { ar?: string; en?: string }).ar ?? (rawName as { en?: string }).en ?? "",
            )
          : "";
    return { id, name };
  }
  return { id: "", name: "" };
};

interface CounterItem {
  id: string;
  name: string;
  image: string | null;
  /** أسماء معدات البيلد اللي بيكسرها. */
  answers: string[];
  /** التأثيرات اللي بيستغلها ضدها. */
  reasons: string[];
}

export default function EquipmentCounterScreen() {
  // مشاركة النتيجة كبوستر (الزرار مخفي ورا فلاج المشاركة).
  const share = useSharePoster({
    title: "كونتر المعدات",
    subtitle: "إيه اللي بيكسر البيلد",
    tagline: "جرّب كونتر المعدات من تطبيق هوك هاب",
  });
  const { theme } = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);
  // الصف بتاع المعدات المختارة بيلزق تحت الهيدر: بنقيس مكانه في المحتوى،
  // وأول ما السكرول يعدّيه بنشغّل الظل/السكريم.
  const [slotsY, setSlotsY] = useState(0);
  const [slotsStuck, setSlotsStuck] = useState(false);
  const dispatch = useDispatch<AppDispatch>();

  const equipment = useSelector((state: RootState) => state.equipment.data);
  const status = useSelector((state: RootState) => state.equipment.status);

  const [picked, setPicked] = useState<string[]>([]);
  const [pickerOpen, setPickerOpen] = useState(false);

  useEffect(() => {
    if (equipment.length === 0 && status === "idle") void dispatch(fetchEquipment(null));
  }, [dispatch, equipment.length, status]);

  const byId = useMemo(
    () => new Map(equipment.map((item) => [String(item.id), item] as const)),
    [equipment],
  );

  const build = useMemo(
    () => picked.map((id) => byId.get(id)).filter((item): item is Equipment => Boolean(item)),
    [picked, byId],
  );

  const categories = useMemo(() => {
    const set = new Set<string>();
    equipment.forEach((item) => itemCategories(item.category).forEach((entry) => set.add(entry)));
    return [...set];
  }, [equipment]);

  const counters = useMemo(() => {
    const items = new Map<string, CounterItem>();
    const effects = new Map<string, Set<string>>();
    const heroes = new Map<string, Set<string>>();

    build.forEach((owner) => {
      const countered = owner.countered_by;
      if (!countered) return;
      const ownerName = itemName(owner);
      const ownerEffects = (countered.effects ?? []).map((effect) => String(effect));

      (countered.effects ?? []).forEach((effect) => {
        const key = String(effect);
        const set = effects.get(key) ?? new Set<string>();
        set.add(ownerName);
        effects.set(key, set);
      });

      (countered.items ?? []).forEach((ref) => {
        // بعض الصفوف بتحط كائن { name, description } بدل id المعدة، وكان
        // بيتحول نص «[object Object]» ويظهر كعنوان. بنقرا الاسم من الكائن
        // وبنحاول نطابقه بمعدة عندنا (بالاسم الإنجليزي) عشان الصورة والاسم
        // العربي.
        const parsed = parseItemRef(ref);
        const counter =
          byId.get(parsed.id) ??
          (parsed.name
            ? equipment.find(
                (item) =>
                  nameOf(item.name).trim() === parsed.name ||
                  String((item.name as { en?: string }).en ?? "").toLowerCase() ===
                    parsed.name.toLowerCase(),
              )
            : undefined);
        const key = parsed.id || parsed.name;
        if (!key) return;
        const entry =
          items.get(key) ??
          ({
            id: key,
            name: counter ? itemName(counter) : parsed.name || parsed.id,
            image: counter?.image_url ?? null,
            answers: [],
            reasons: [],
          } as CounterItem);
        if (!entry.answers.includes(ownerName)) entry.answers.push(ownerName);
        ownerEffects.forEach((effect) => {
          if (!entry.reasons.includes(effect)) entry.reasons.push(effect);
        });
        items.set(key, entry);
      });

      (countered.heroes ?? []).forEach((hero) => {
        // hero.name ممكن يكون كائن { ar, en } — قبل كده كان بيتحول نص
        // «[object Object]» ويظهر في العنوان.
        const rawName = hero.name as unknown;
        const key =
          typeof rawName === "string"
            ? rawName
            : rawName && typeof rawName === "object"
              ? String(
                  (rawName as { ar?: string; en?: string }).ar ??
                    (rawName as { en?: string }).en ??
                    "",
                )
              : "";
        if (!key) return;
        const set = heroes.get(key) ?? new Set<string>();
        set.add(ownerName);
        heroes.set(key, set);
      });
    });

    return {
      items: [...items.values()].sort((a, b) => b.answers.length - a.answers.length),
      effects: [...effects.entries()]
        .map(([label, owners]) => ({ label, answers: [...owners] }))
        .sort((a, b) => b.answers.length - a.answers.length),
      heroes: [...heroes.entries()]
        .map(([label, owners]) => ({ label, answers: [...owners] }))
        .sort((a, b) => b.answers.length - a.answers.length),
    };
  }, [build, byId]);

  const withData = build.filter((item) => {
    const countered = item.countered_by;
    return Boolean(
      countered &&
      ((countered.effects?.length ?? 0) > 0 ||
        (countered.items?.length ?? 0) > 0 ||
        (countered.heroes?.length ?? 0) > 0),
    );
  }).length;

  const hasCounters =
    counters.items.length > 0 || counters.effects.length > 0 || counters.heroes.length > 0;

  return (
    <ScreenContainer bare>
      <CustomHeader title="كونتر المعدات" canGoBack />
      <View
        ref={share.contentRef}
        collapsable={false}
        onLayout={share.onContentLayout}
        style={{ flex: 1 }}
      >
        <ScrollView
          contentContainerStyle={styles.content}
          showsVerticalScrollIndicator={false}
          stickyHeaderIndices={build.length > 0 ? [2] : undefined}
          scrollEventThrottle={16}
          onScroll={(event) => {
            const next = event.nativeEvent.contentOffset.y > slotsY - 1;
            setSlotsStuck((current) => (current === next ? current : next));
          }}
        >
          <Text style={styles.lead}>
            {`حط بيلد الخصم (لحد ${arabicDigits(MAX_ITEMS)} معدات)، والشاشة تقول إيه اللي بيانات اللعبة بتقول إنه بيكسره.`}
          </Text>

          <TouchableOpacity
            accessibilityRole="button"
            accessibilityLabel="اختار المعدات"
            style={styles.pickButton}
            onPress={() => setPickerOpen(true)}
          >
            <Ionicons name="add" size={17} color={theme.onPrimaryFill} />
            <Text style={styles.pickLabel}>اختار المعدات</Text>
          </TouchableOpacity>

          {build.length > 0 ? (
            <View
              style={[styles.slotsBar, slotsStuck ? styles.slotsBarStuck : null]}
              onLayout={(event) => setSlotsY(event.nativeEvent.layout.y)}
            >
              {slotsStuck ? (
                <LinearGradient
                  pointerEvents="none"
                  colors={["rgba(204,156,83,0.20)", "rgba(204,156,83,0)"]}
                  style={styles.slotsScrim}
                />
              ) : null}
              {/* صف أفقي بيتسحب: المعدات جنب بعضها من اليمين للشمال، والأسماء
                تحت الأيقونة. على الشاشات الضيقة بيتسحب بدل ما يتقص أو ينزل عمود. */}
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.slotsRow}
              >
                {build.map((item) => (
                  <TouchableOpacity
                    key={item.id}
                    accessibilityRole="button"
                    accessibilityLabel={`شيل ${itemName(item)}`}
                    style={styles.buildCell}
                    onPress={() => setPicked((current) => current.filter((id) => id !== item.id))}
                  >
                    <View style={styles.buildArtWrap}>
                      <ImageWithFallback uri={item.image_url} style={styles.buildArt} />
                      <View style={styles.removeBadge}>
                        <Ionicons name="close" size={12} color={theme.onSelectedFill} />
                      </View>
                    </View>
                    <Text numberOfLines={2} style={styles.buildName}>
                      {itemName(item)}
                    </Text>
                  </TouchableOpacity>
                ))}
              </ScrollView>
            </View>
          ) : (
            <Text style={styles.empty}>البيلد فاضي — اختار معدات عشان نحسب.</Text>
          )}

          {build.length > 0 ? (
            <>
              <SectionHead title="إيه اللي بيكسر البيلد" />
              {!hasCounters ? (
                <Text style={styles.empty}>
                  المعدات دي مالهاش بيانات «بيتكسر بإيه» في داتا اللعبة، فمفيش حاجة أقولها من غير
                  تخمين.
                </Text>
              ) : (
                <>
                  {counters.items.length > 0 ? (
                    <View style={styles.card}>
                      {counters.items.map((entry) => (
                        <View key={entry.id} style={styles.row}>
                          <ImageWithFallback uri={entry.image} style={styles.rowArt} />
                          <View style={styles.rowText}>
                            <Text style={styles.rowName} numberOfLines={1}>
                              {entry.name}
                            </Text>
                            <Text style={styles.rowReason} numberOfLines={3}>
                              {`بيكسر ${entry.answers.join("، ")}${
                                // حارس الرندر: أي سبب فيه اسم مصدر بيتشال قبل العرض.
                                stripSourceNames(entry.reasons.join("، "))
                                  ? ` — ${stripSourceNames(entry.reasons.join("، "))}`
                                  : ""
                              }`}
                            </Text>
                          </View>
                        </View>
                      ))}
                    </View>
                  ) : null}

                  {counters.effects.length > 0 ? (
                    <>
                      <SectionHead title="بأي تأثير" compact />
                      <View style={styles.card}>
                        {counters.effects.map((entry) => (
                          <View key={entry.label} style={styles.row}>
                            <View style={styles.effectDot} />
                            <View style={styles.rowText}>
                              <Text style={styles.rowName} numberOfLines={2}>
                                {entry.label}
                              </Text>
                              <Text style={styles.rowReason} numberOfLines={2}>
                                {`بيوقف ${entry.answers.join("، ")}`}
                              </Text>
                            </View>
                          </View>
                        ))}
                      </View>
                    </>
                  ) : null}

                  {counters.heroes.length > 0 ? (
                    <>
                      <SectionHead title="أبطال بيكسروه" compact />
                      <View style={styles.card}>
                        {counters.heroes.map((entry) => (
                          <View key={entry.label} style={styles.row}>
                            <View style={styles.effectDot} />
                            <View style={styles.rowText}>
                              <Text style={styles.rowName} numberOfLines={1}>
                                {entry.label}
                              </Text>
                              <Text style={styles.rowReason} numberOfLines={2}>
                                {`ضد ${entry.answers.join("، ")}`}
                              </Text>
                            </View>
                          </View>
                        ))}
                      </View>
                    </>
                  ) : null}

                  <Text style={styles.honest}>
                    {`${arabicDigits(withData)} من ${arabicDigits(build.length)} معدات في البيلد عندها بيانات كونتر مسجّلة.`}
                  </Text>
                </>
              )}
            </>
          ) : null}
        </ScrollView>
        <ShareFloatingButton onPress={share.capture} busy={share.preparing} />
        <SharePosterModal data={share.posterData} onClose={share.closePoster} />
      </View>

      <ItemPickerModal
        visible={pickerOpen}
        items={equipment.map((item) => ({
          id: String(item.id),
          name: item.name,
          image_url: item.image_url ?? undefined,
          cost: item.cost ?? undefined,
          attributes: (item.attributes ?? []).map((attribute) => ({
            name: attribute.name,
            value: attribute.value,
          })),
          category: item.category,
        }))}
        categories={categories}
        selectedIds={picked}
        max={MAX_ITEMS}
        mode="multi"
        title="اختار معدة"
        onClose={() => setPickerOpen(false)}
        onToggle={(id) =>
          setPicked((current) =>
            current.includes(id)
              ? current.filter((entry) => entry !== id)
              : current.length >= MAX_ITEMS
                ? current
                : [...current, id],
          )
        }
        onConfirm={() => setPickerOpen(false)}
        onRetry={() => void dispatch(fetchEquipment(null))}
      />
    </ScreenContainer>
  );
}

const createStyles = (theme: ThemeColors) =>
  StyleSheet.create({
    content: {
      paddingHorizontal: SPACING.md + 2,
      paddingTop: SPACING.xs,
      paddingBottom: SPACING.xxxl,
      gap: SPACING.sm,
    },
    lead: {
      fontFamily: APP_FONT.regular,
      fontSize: TYPE.label,
      color: theme.textSecondary,
      textAlign: "right",
      writingDirection: "rtl",
      lineHeight: 19,
    },
    pickButton: {
      flexDirection: "row-reverse",
      alignItems: "center",
      justifyContent: "center",
      gap: 6,
      minHeight: 44,
      borderRadius: RADIUS.md,
      backgroundColor: theme.primaryFill,
      borderWidth: BORDER.hairline,
      borderColor: theme.primary,
    },
    pickLabel: {
      fontFamily: APP_FONT.bold,
      fontSize: TYPE.body,
      color: theme.onPrimaryFill,
      writingDirection: "rtl",
    },
    // صف واحد بـ٦ خانات: 6×56 + 5×4 = 356 جوّه 362 متاحين على 390.
    slotsBar: {
      // البار نفسه مش صف: جواه ScrollView أفقي، فمفيش هوامش سالبة ولا قص.
      paddingHorizontal: 0,
      paddingTop: SPACING.xs,
      paddingBottom: SPACING.sm,
      backgroundColor: theme.background,
    },
    slotsBarStuck: {
      borderBottomWidth: BORDER.hairline,
      borderBottomColor: theme.goldHairline,
      shadowColor: "#000000",
      shadowOpacity: 0.5,
      shadowRadius: 10,
      shadowOffset: { width: 0, height: 6 },
      elevation: 8,
      zIndex: 3,
    },
    // سكريم رفيع تحت الشريط لما يلزق، عشان يبان إن تحته محتوى بيمر.
    slotsScrim: { position: "absolute", left: 0, right: 0, bottom: -18, height: 18 },
    slotsRow: {
      flexDirection: "row-reverse",
      alignItems: "flex-start",
      gap: 6,
      paddingHorizontal: 2,
      paddingBottom: 2,
    },
    // 6 معدات كحد أقصى: 6×56 + المسافات = 366، بتدخل في شاشة 380 من غير قص،
    // وعلى أي شاشة أضيق الشريط بيتسحب بدل ما يتقص.
    buildCell: { width: 56, alignItems: "center" },
    buildArtWrap: { width: 50, height: 50 },
    buildArt: { width: 50, height: 50, borderRadius: 25 },
    removeBadge: {
      position: "absolute",
      top: -4,
      right: -4,
      width: 20,
      height: 20,
      borderRadius: 10,
      backgroundColor: theme.selectedFill,
      borderWidth: BORDER.hairline,
      borderColor: theme.primary,
      alignItems: "center",
      justifyContent: "center",
    },
    buildName: {
      marginTop: 4,
      width: 56,
      fontFamily: APP_FONT.regular,
      fontSize: TYPE.caption,
      lineHeight: 13,
      color: theme.textSecondary,
      textAlign: "center",
      writingDirection: "rtl",
    },
    card: {
      borderRadius: RADIUS.card,
      borderWidth: BORDER.hairline,
      borderColor: theme.goldHairline,
      backgroundColor: theme.card,
      overflow: "hidden",
    },
    row: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: SPACING.sm + 2,
      paddingHorizontal: SPACING.md,
      paddingVertical: SPACING.sm,
      minHeight: 56,
      borderBottomWidth: StyleSheet.hairlineWidth,
      borderBottomColor: theme.goldHairline,
    },
    rowArt: { width: 44, height: 44, borderRadius: 22 },
    rowText: { flex: 1, alignItems: "flex-end" },
    rowName: {
      fontFamily: APP_FONT.bold,
      fontSize: TYPE.body,
      color: theme.textPrimary,
      textAlign: "right",
      writingDirection: "rtl",
    },
    rowReason: {
      fontFamily: APP_FONT.regular,
      fontSize: TYPE.caption + 1,
      color: theme.textSecondary,
      textAlign: "right",
      writingDirection: "rtl",
      marginTop: 2,
      lineHeight: 17,
    },
    effectDot: {
      width: 6,
      height: 6,
      borderRadius: 3,
      backgroundColor: theme.primary,
      marginHorizontal: SPACING.sm,
    },
    empty: {
      fontFamily: APP_FONT.regular,
      fontSize: TYPE.label,
      color: theme.textSecondary,
      textAlign: "right",
      writingDirection: "rtl",
      lineHeight: 20,
      padding: SPACING.md,
    },
    honest: {
      fontFamily: APP_FONT.regular,
      fontSize: TYPE.caption + 1,
      color: theme.textMuted,
      textAlign: "right",
      writingDirection: "rtl",
      lineHeight: 18,
    },
  });

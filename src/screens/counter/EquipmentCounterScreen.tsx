// src/screens/counter/EquipmentCounterScreen.tsx
//
// «كونتر المعدات» — بيلد داخل، وإيه اللي يكسر أرقامه بره.
//
// كل اللي الشاشة بتقوله جاي من عمود `countered_by` في جدول المعدات نفسه
// (items + heroes + effects). مفيش أي قاعدة مخترعة هنا: لو معدة معندهاش
// countered_by، بتتقال كده صريحة بدل ما نلفّق ليها خصم.

import React, { useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { useDispatch, useSelector } from "react-redux";
import { Ionicons } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { AppDispatch, RootState } from "../../store/store";
import { Equipment, fetchEquipment } from "../../store/slices/equipmentSlice";
import { useTheme } from "../../context/ThemeContext";
import { ThemeColors } from "../../theme/theme";
import { APP_FONT, TYPE } from "../../theme/typography";
import { BORDER, RADIUS, SPACING } from "../../theme/layout";
import ScreenContainer from "../../components/shared/ScreenContainer";
import CustomHeader from "../../components/shared/CustomHeader";
import ImageWithFallback from "../../components/shared/ImageWithFallback";
import SectionHead from "../../components/shared/SectionHead";
import { displayAttributeName } from "../../lib/attributeNames";
import { arabicDigits } from "../../lib/heroMatchups";

const MAX_ITEMS = 6;

const nameOf = (value: Equipment["name"]): string =>
  value ? value.ar || value.en || "" : "";

const itemName = (item: Equipment): string => nameOf(item.name) || "معدة";

const attributeLine = (item: Equipment): string =>
  (item.attributes ?? [])
    .map((attribute) => {
      const label = displayAttributeName(nameOf(attribute.name as never));
      return `${label} ${String(attribute.value ?? "")}`;
    })
    .filter(Boolean)
    .join(" · ");

interface CounterBucket {
  label: string;
  /** أسماء معدات البيلد اللي الحاجة دي بتكسرها. */
  answers: string[];
}

export default function EquipmentCounterScreen() {
  const { theme } = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);
  const insets = useSafeAreaInsets();
  const dispatch = useDispatch<AppDispatch>();

  const equipment = useSelector((state: RootState) => state.equipment.data);
  const status = useSelector((state: RootState) => state.equipment.status);

  const [picked, setPicked] = useState<string[]>([]);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [search, setSearch] = useState("");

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

  /** تجميع countered_by على كل معدات البيلد: مين بيكسر كام معدة فيه. */
  const counters = useMemo(() => {
    const effects = new Map<string, Set<string>>();
    const items = new Map<string, Set<string>>();
    const heroes = new Map<string, Set<string>>();

    const add = (map: Map<string, Set<string>>, key: string, owner: string) => {
      if (!key) return;
      const current = map.get(key) ?? new Set<string>();
      current.add(owner);
      map.set(key, current);
    };

    build.forEach((owner) => {
      const countered = owner.countered_by;
      if (!countered) return;
      const ownerName = itemName(owner);
      (countered.effects ?? []).forEach((effect) => add(effects, String(effect), ownerName));
      (countered.items ?? []).forEach((id) => add(items, String(id), ownerName));
      (countered.heroes ?? []).forEach((hero) => add(heroes, String(hero.name ?? ""), ownerName));
    });

    const toBuckets = (map: Map<string, Set<string>>): CounterBucket[] =>
      [...map.entries()]
        .map(([label, owners]) => ({ label, answers: [...owners] }))
        .sort((a, b) => b.answers.length - a.answers.length);

    return {
      effects: toBuckets(effects),
      items: toBuckets(items),
      heroes: toBuckets(heroes),
    };
  }, [build]);

  const withData = build.filter((item) => {
    const countered = item.countered_by;
    return Boolean(
      countered &&
        ((countered.effects?.length ?? 0) > 0 ||
          (countered.items?.length ?? 0) > 0 ||
          (countered.heroes?.length ?? 0) > 0),
    );
  }).length;

  const pickerList = useMemo(() => {
    const term = search.trim();
    const list = term
      ? equipment.filter((item) => itemName(item).includes(term))
      : equipment;
    return list.filter((item) => !picked.includes(String(item.id)));
  }, [equipment, search, picked]);

  const counterItemName = (id: string): string => {
    const item = byId.get(id);
    return item ? itemName(item) : id;
  };

  const bucketRow = (bucket: CounterBucket, label: (key: string) => string) => (
    <View key={bucket.label} style={styles.row}>
      <View style={styles.rowText}>
        <Text style={styles.rowName} numberOfLines={2}>
          {label(bucket.label)}
        </Text>
        <Text style={styles.rowMeta} numberOfLines={2}>
          {bucket.answers.join(" · ")}
        </Text>
      </View>
      <View style={styles.countChip}>
        <Text style={styles.countText}>{arabicDigits(bucket.answers.length)}</Text>
      </View>
    </View>
  );

  return (
    <ScreenContainer bare>
      <CustomHeader title="كونتر المعدات" canGoBack />
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <Text style={styles.lead}>
          {`حط بيلد الخصم (لحد ${arabicDigits(MAX_ITEMS)} معدات)، والشاشة تقول إيه اللي بيانات اللعبة بتقول إنه بيكسره.`}
        </Text>

        <View style={styles.card}>
          {build.length > 0 ? (
            build.map((item) => (
              <View key={item.id} style={styles.buildRow}>
                <ImageWithFallback uri={item.image_url} style={styles.buildArt} />
                <View style={styles.rowText}>
                  <Text style={styles.rowName} numberOfLines={1}>
                    {itemName(item)}
                  </Text>
                  <Text style={styles.rowMeta} numberOfLines={1}>
                    {attributeLine(item) || "من غير سمات مسجّلة"}
                  </Text>
                </View>
                <TouchableOpacity
                  accessibilityRole="button"
                  accessibilityLabel={`شيل ${itemName(item)}`}
                  onPress={() => setPicked((current) => current.filter((id) => id !== item.id))}
                  style={styles.removeButton}
                >
                  <Ionicons name="close" size={16} color={theme.textSecondary} />
                </TouchableOpacity>
              </View>
            ))
          ) : (
            <Text style={styles.empty}>البيلد فاضي — ضيف معدة عشان نحسب.</Text>
          )}

          {build.length < MAX_ITEMS ? (
            <TouchableOpacity
              accessibilityRole="button"
              accessibilityLabel="أضف معدة"
              style={styles.addButton}
              onPress={() => {
                setSearch("");
                setPickerOpen(true);
              }}
            >
              <Ionicons name="add" size={17} color={theme.primary} />
              <Text style={styles.addLabel}>أضف معدة</Text>
            </TouchableOpacity>
          ) : null}
        </View>

        {build.length > 0 ? (
          <>
            <SectionHead title="إيه اللي بيكسر البيلد" />
            {counters.effects.length === 0 && counters.items.length === 0 && counters.heroes.length === 0 ? (
              <Text style={styles.empty}>
                المعدات دي مالهاش بيانات «بيتكسر بإيه» في داتا اللعبة، فمفيش حاجة أقولها من غير تخمين.
              </Text>
            ) : (
              <>
                {counters.effects.length > 0 ? (
                  <View style={styles.card}>
                    {counters.effects.map((bucket) => bucketRow(bucket, (key) => key))}
                  </View>
                ) : null}
                {counters.items.length > 0 ? (
                  <>
                    <SectionHead title="معدات بتكسره" compact />
                    <View style={styles.card}>
                      {counters.items.map((bucket) =>
                        bucketRow(bucket, (key) => counterItemName(key)),
                      )}
                    </View>
                  </>
                ) : null}
                {counters.heroes.length > 0 ? (
                  <>
                    <SectionHead title="أبطال بيكسروه" compact />
                    <View style={styles.card}>
                      {counters.heroes.map((bucket) => bucketRow(bucket, (key) => key))}
                    </View>
                  </>
                ) : null}
                <Text style={styles.honest}>
                  {`${arabicDigits(withData)} من ${arabicDigits(build.length)} معدات في البيلد عندها countered_by مسجّل.`}
                </Text>
              </>
            )}
          </>
        ) : null}
      </ScrollView>

      <Modal
        visible={pickerOpen}
        animationType="slide"
        transparent
        onRequestClose={() => setPickerOpen(false)}
      >
        <View style={styles.overlay}>
          <View style={[styles.sheet, { paddingBottom: insets.bottom + SPACING.md }]}>
            <View style={styles.sheetHead}>
              <Text style={styles.sheetTitle}>أضف معدة</Text>
              <TouchableOpacity
                accessibilityRole="button"
                accessibilityLabel="إغلاق"
                onPress={() => setPickerOpen(false)}
              >
                <Ionicons name="close" size={20} color={theme.textSecondary} />
              </TouchableOpacity>
            </View>
            <TextInput
              value={search}
              onChangeText={setSearch}
              placeholder="دوّر على معدة"
              placeholderTextColor={theme.placeholder}
              style={styles.search}
            />
            {equipment.length === 0 ? (
              <View style={styles.loading}>
                <ActivityIndicator color={theme.primary} />
              </View>
            ) : (
              <FlatList
                data={pickerList}
                keyExtractor={(item) => String(item.id)}
                style={styles.sheetList}
                renderItem={({ item }) => (
                  <TouchableOpacity
                    style={styles.pickRow}
                    accessibilityRole="button"
                    accessibilityLabel={itemName(item)}
                    onPress={() => {
                      setPicked((current) => [...current, String(item.id)].slice(0, MAX_ITEMS));
                      setPickerOpen(false);
                    }}
                  >
                    <ImageWithFallback uri={item.image_url} style={styles.pickArt} />
                    <View style={styles.rowText}>
                      <Text style={styles.rowName} numberOfLines={1}>
                        {itemName(item)}
                      </Text>
                      <Text style={styles.rowMeta} numberOfLines={1}>
                        {attributeLine(item) || "من غير سمات مسجّلة"}
                      </Text>
                    </View>
                  </TouchableOpacity>
                )}
                ListEmptyComponent={
                  <Text style={styles.empty}>مفيش معدة بالاسم ده.</Text>
                }
              />
            )}
          </View>
        </View>
      </Modal>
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
    card: {
      borderRadius: RADIUS.card,
      borderWidth: BORDER.hairline,
      borderColor: theme.goldHairline,
      backgroundColor: theme.card,
      overflow: "hidden",
    },
    buildRow: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: SPACING.sm + 2,
      paddingHorizontal: SPACING.md,
      paddingVertical: SPACING.sm,
      minHeight: 56,
      borderBottomWidth: StyleSheet.hairlineWidth,
      borderBottomColor: theme.goldHairline,
    },
    buildArt: { width: 40, height: 40, borderRadius: RADIUS.sm },
    removeButton: {
      width: 32,
      height: 32,
      alignItems: "center",
      justifyContent: "center",
      borderRadius: 16,
    },
    addButton: {
      flexDirection: "row-reverse",
      alignItems: "center",
      justifyContent: "center",
      gap: 6,
      minHeight: 44,
    },
    addLabel: {
      fontFamily: APP_FONT.bold,
      fontSize: TYPE.label,
      color: theme.primary,
      writingDirection: "rtl",
    },
    row: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: SPACING.sm,
      paddingHorizontal: SPACING.md,
      paddingVertical: SPACING.sm,
      minHeight: 52,
      borderBottomWidth: StyleSheet.hairlineWidth,
      borderBottomColor: theme.goldHairline,
    },
    rowText: { flex: 1, alignItems: "flex-end" },
    rowName: {
      fontFamily: APP_FONT.bold,
      fontSize: TYPE.body,
      color: theme.textPrimary,
      textAlign: "right",
      writingDirection: "rtl",
    },
    rowMeta: {
      fontFamily: APP_FONT.regular,
      fontSize: TYPE.caption + 1,
      color: theme.textSecondary,
      textAlign: "right",
      writingDirection: "rtl",
      marginTop: 2,
      lineHeight: 16,
    },
    countChip: {
      minWidth: 26,
      height: 24,
      borderRadius: RADIUS.sm,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: theme.primaryFill,
      borderWidth: BORDER.hairline,
      borderColor: theme.primary,
    },
    countText: {
      fontFamily: APP_FONT.bold,
      fontSize: TYPE.caption + 1,
      color: theme.onPrimaryFill,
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
    overlay: { flex: 1, backgroundColor: theme.backdrop, justifyContent: "flex-end" },
    sheet: {
      maxHeight: "82%",
      backgroundColor: theme.navbar,
      borderTopLeftRadius: RADIUS.xl,
      borderTopRightRadius: RADIUS.xl,
      borderTopWidth: BORDER.hairline,
      borderColor: theme.goldHairline,
      paddingTop: SPACING.md,
    },
    sheetHead: {
      flexDirection: "row-reverse",
      alignItems: "center",
      justifyContent: "space-between",
      paddingHorizontal: SPACING.md,
    },
    sheetTitle: {
      fontFamily: APP_FONT.bold,
      fontSize: TYPE.sub,
      color: theme.textPrimary,
      writingDirection: "rtl",
    },
    search: {
      margin: SPACING.md,
      marginBottom: SPACING.sm,
      minHeight: 42,
      borderRadius: RADIUS.md,
      borderWidth: BORDER.hairline,
      borderColor: theme.inputBorder,
      backgroundColor: theme.inputBackground,
      paddingHorizontal: SPACING.md,
      color: theme.textPrimary,
      fontFamily: APP_FONT.regular,
      fontSize: TYPE.body,
      textAlign: "right",
      writingDirection: "rtl",
    },
    sheetList: { flexGrow: 0 },
    pickRow: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: SPACING.sm + 2,
      paddingHorizontal: SPACING.md,
      paddingVertical: SPACING.sm,
      minHeight: 56,
      borderBottomWidth: StyleSheet.hairlineWidth,
      borderBottomColor: theme.goldHairline,
    },
    pickArt: { width: 38, height: 38, borderRadius: RADIUS.sm },
    loading: { paddingVertical: SPACING.xl, alignItems: "center" },
  });

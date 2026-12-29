// src/screens/StorageManagementScreen.tsx
//
// «إدارة التخزين»: شاشة كاملة بتفتح من البروفايل (زي «عن التطبيق»).
//
// الفكرة (طارق، ٢٩ ديسمبر): المستخدم يشوف كل بند في التخزين بحجمه، ويختار
// هو اللي عايز يمسحه — مش زرار عام أعمى. الداتا الأساسية (المحتوى المخزن
// والحساب) ظاهرة للعلم بس ومفيش عليها سويتش، عشان محدش يمسحها بالغلط.
import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useSelector } from "react-redux";
import Toast from "react-native-toast-message";
import { useTheme } from "../context/ThemeContext";
import { ThemeColors } from "../theme/theme";
import { APP_FONT } from "../theme/typography";
import { RADIUS, SPACING } from "../theme/layout";
import CustomHeader from "../components/shared/CustomHeader";
import { RootState } from "../store/store";
import {
  clearStorageSelection,
  formatBytes,
  measureStorage,
  type StorageBreakdown,
} from "../lib/storageMaintenance";

type Bucket = "images" | "staleData" | "temp";

export default function StorageManagementScreen() {
  const { theme } = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);
  const insets = useSafeAreaInsets();
  const heroes = useSelector((state: RootState) => state.heroes.data);

  const [storage, setStorage] = useState<StorageBreakdown | null>(null);
  const [selected, setSelected] = useState<Record<Bucket, boolean>>({
    images: false,
    staleData: false,
    temp: false,
  });
  const [working, setWorking] = useState(false);
  const [lastFreed, setLastFreed] = useState<number | null>(null);

  const heroIds = useMemo(() => new Set((heroes ?? []).map((hero) => String(hero.id))), [heroes]);

  const refresh = useCallback(async () => {
    try {
      setStorage(await measureStorage(heroIds));
    } catch {
      // القياس فشل: منسيبش الشاشة فاضية، الأرقام هتفضل أصفار.
    }
  }, [heroIds]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const toggle = (bucket: Bucket) => setSelected((prev) => ({ ...prev, [bucket]: !prev[bucket] }));

  const anySelected = selected.images || selected.staleData || selected.temp;

  const handleClear = async () => {
    if (!anySelected || working) return;
    setWorking(true);
    try {
      const { after, freedBytes } = await clearStorageSelection(selected, heroIds);
      setStorage(after);
      setLastFreed(freedBytes);
      setSelected({ images: false, staleData: false, temp: false });
      Toast.show({
        type: "success",
        text1: "تم التنظيف",
        text2: `اتمسح ${formatBytes(freedBytes)}، فاضل ${formatBytes(after.clearableBytes)}.`,
      });
    } catch {
      Toast.show({ type: "error", text1: "التنظيف ماحصلش", text2: "حاول مرة أخرى." });
    } finally {
      setWorking(false);
    }
  };

  const rows: Array<{
    key: Bucket;
    title: string;
    hint: string;
    bytes: number;
    icon: keyof typeof Ionicons.glyphMap;
  }> = [
    {
      key: "images",
      title: "كاش الصور",
      hint: "لو مسحته، الصور هتنزّل تاني لما تفتح الشاشات.",
      bytes: storage?.imagesBytes ?? 0,
      icon: "images-outline",
    },
    {
      key: "staleData",
      title: "داتا متراكمة",
      hint: "صفوف مخزنة بقيت ملهاش لزمة (زي بطل اتشال من الداتا).",
      bytes: storage?.staleDataBytes ?? 0,
      icon: "layers-outline",
    },
    {
      key: "temp",
      title: "ملفات مؤقتة ويتيمة",
      hint: "ملفات مش مستخدمة وصور نزّلتها مؤقتًا.",
      bytes: storage?.tempBytes ?? 0,
      icon: "trash-outline",
    },
  ];

  return (
    <View style={styles.root}>
      <CustomHeader title="إدارة التخزين" canGoBack />
      <ScrollView
        contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + SPACING.xxl }]}
        showsVerticalScrollIndicator={false}
      >
        <Text style={styles.intro}>
          اختار اللي عايز تمسحه. الداتا الأساسية (المحتوى المخزن والحساب) مابتمسحش من هنا.
        </Text>

        {storage == null ? (
          <View style={styles.loading}>
            <ActivityIndicator color={theme.primary} />
            <Text style={styles.loadingText}>بنقيس المساحة…</Text>
          </View>
        ) : (
          <>
            {rows.map((row) => (
              <View key={row.key} style={styles.card}>
                <View style={styles.cardTop}>
                  <View style={styles.cardRight}>
                    <Ionicons name={row.icon} size={18} color={theme.primary} />
                    <Text style={styles.cardTitle}>{row.title}</Text>
                    <Text style={styles.cardSize}>{formatBytes(row.bytes)}</Text>
                  </View>
                  <Switch
                    value={selected[row.key]}
                    onValueChange={() => toggle(row.key)}
                    trackColor={{ false: theme.border, true: theme.primary }}
                    thumbColor="#fff"
                    accessibilityLabel={row.title}
                  />
                </View>
                <Text style={styles.cardHint}>{row.hint}</Text>
              </View>
            ))}

            <View style={[styles.card, styles.coreCard]}>
              <View style={styles.cardTop}>
                <View style={styles.cardRight}>
                  <Ionicons name="shield-checkmark-outline" size={18} color={theme.textMuted} />
                  <Text style={styles.cardTitle}>الداتا الأساسية</Text>
                  <Text style={styles.cardSize}>{formatBytes(storage.coreDataBytes)}</Text>
                </View>
                <Text style={styles.coreTag}>للعلم بس</Text>
              </View>
              <Text style={styles.cardHint}>
                المحتوى المخزن (الأبطال والمعدات والتفاصيل) وبيانات حسابك. مابتتمسحش من هنا.
              </Text>
            </View>

            <TouchableOpacity
              accessibilityRole="button"
              accessibilityLabel="مسح المحدد"
              disabled={!anySelected || working}
              onPress={() => void handleClear()}
              style={[styles.cleanButton, (!anySelected || working) && styles.cleanButtonOff]}
            >
              <Ionicons name="trash-outline" size={18} color={theme.primary} />
              <Text style={styles.cleanText}>{working ? "بيتمسح…" : "مسح المحدد"}</Text>
            </TouchableOpacity>

            {lastFreed != null ? (
              <Text style={styles.lastFreed}>
                {`اتمسح ${formatBytes(lastFreed)} — فاضل ${formatBytes(storage.clearableBytes)}.`}
              </Text>
            ) : null}

            {/* تفصيل كل حاجة على الجهاز: مجلدات documentDirectory + قاعدة
                AsyncStorage — عشان الأرقام اللي في إعدادات النظام تتفسّر. */}
            <View style={styles.card}>
              <Text style={styles.sectionTitle}>مجلدات التطبيق</Text>
              {storage.directories.length === 0 ? (
                <Text style={styles.cardHint}>مفيش مجلدات تانية.</Text>
              ) : (
                storage.directories.map((dir) => (
                  <View key={dir.name} style={styles.smallRow}>
                    <Text style={styles.smallLabel}>{dir.name}</Text>
                    <Text style={styles.smallValue}>{formatBytes(dir.bytes)}</Text>
                  </View>
                ))
              )}
              <View style={styles.smallRow}>
                <Text style={styles.smallLabel}>صور (مجلد images)</Text>
                <Text style={styles.smallValue}>
                  {formatBytes(storage.imagesBytes + storage.tempBytes)}
                </Text>
              </View>
            </View>

            <View style={styles.card}>
              <Text style={styles.sectionTitle}>قاعدة البيانات (AsyncStorage)</Text>
              <View style={styles.smallRow}>
                <Text style={styles.smallLabel}>{`${storage.asyncKeyCount} مفتاح`}</Text>
                <Text style={styles.smallValue}>{formatBytes(storage.asyncStorageBytes)}</Text>
              </View>
              {storage.asyncTopKeys.map((item) => (
                <View key={item.key} style={styles.smallRow}>
                  <Text style={styles.smallLabel} numberOfLines={1}>
                    {item.key}
                  </Text>
                  <Text style={styles.smallValue}>{formatBytes(item.bytes)}</Text>
                </View>
              ))}
              <Text style={styles.cardHint}>
                المساحة الفاضية في القاعدة بتترجع للاستخدام مع الكتابة الجديدة؛ ضغطها محتاج تحديث
                native.
              </Text>
            </View>

            <View style={[styles.card, styles.totalCard]}>
              <View style={styles.smallRow}>
                <Text style={styles.totalLabel}>إجمالي اللي اتقاس على الجهاز</Text>
                <Text style={styles.totalValue}>{formatBytes(storage.totalAppBytes)}</Text>
              </View>
            </View>
          </>
        )}
      </ScrollView>
    </View>
  );
}

const createStyles = (theme: ThemeColors) =>
  StyleSheet.create({
    root: { flex: 1, backgroundColor: theme.background },
    content: { paddingHorizontal: 15, paddingTop: 10, gap: 10 },
    intro: {
      fontFamily: APP_FONT.regular,
      fontSize: 13,
      lineHeight: 20,
      color: theme.textMuted,
      writingDirection: "rtl",
      textAlign: "right",
    },
    loading: { paddingVertical: 40, alignItems: "center", gap: 10 },
    loadingText: { fontFamily: APP_FONT.regular, fontSize: 13, color: theme.textMuted },
    card: {
      backgroundColor: theme.surface,
      borderRadius: 14,
      borderWidth: 1,
      borderColor: theme.border,
      padding: 12,
      gap: 6,
    },
    coreCard: { borderStyle: "dashed" },
    cardTop: {
      flexDirection: "row-reverse",
      alignItems: "center",
      justifyContent: "space-between",
      gap: 8,
    },
    cardRight: { flexDirection: "row-reverse", alignItems: "center", gap: 8, flexShrink: 1 },
    cardTitle: {
      fontFamily: APP_FONT.bold,
      fontSize: 14,
      color: theme.textPrimary,
      writingDirection: "rtl",
    },
    cardSize: { fontFamily: APP_FONT.semibold, fontSize: 13, color: theme.primary },
    cardHint: {
      fontFamily: APP_FONT.regular,
      fontSize: 12,
      lineHeight: 18,
      color: theme.textMuted,
      writingDirection: "rtl",
      textAlign: "right",
    },
    coreTag: {
      fontFamily: APP_FONT.semibold,
      fontSize: 11.5,
      color: theme.textMuted,
    },
    cleanButton: {
      flexDirection: "row-reverse",
      alignItems: "center",
      justifyContent: "center",
      gap: 6,
      paddingVertical: 12,
      borderRadius: RADIUS.md,
      borderWidth: 1,
      borderColor: theme.primary,
      backgroundColor: theme.surface,
    },
    cleanButtonOff: { opacity: 0.45 },
    cleanText: { fontFamily: APP_FONT.bold, fontSize: 14, color: theme.primary },
    sectionTitle: {
      fontFamily: APP_FONT.bold,
      fontSize: 13.5,
      color: theme.textPrimary,
      writingDirection: "rtl",
      textAlign: "right",
      marginBottom: 4,
    },
    smallRow: {
      flexDirection: "row-reverse",
      alignItems: "center",
      justifyContent: "space-between",
      gap: 8,
      paddingVertical: 3,
    },
    smallLabel: {
      flexShrink: 1,
      fontFamily: APP_FONT.regular,
      fontSize: 12,
      color: theme.textMuted,
      writingDirection: "rtl",
      textAlign: "right",
    },
    smallValue: { fontFamily: APP_FONT.semibold, fontSize: 12, color: theme.textPrimary },
    totalCard: { borderColor: theme.primary },
    totalLabel: {
      fontFamily: APP_FONT.bold,
      fontSize: 13,
      color: theme.primary,
      writingDirection: "rtl",
      textAlign: "right",
    },
    totalValue: { fontFamily: APP_FONT.bold, fontSize: 14, color: theme.primary },
    lastFreed: {
      fontFamily: APP_FONT.semibold,
      fontSize: 12.5,
      color: theme.textMuted,
      writingDirection: "rtl",
      textAlign: "right",
    },
  });

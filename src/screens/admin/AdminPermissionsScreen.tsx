// src/screens/admin/AdminPermissionsScreen.tsx
//
// «تعديل الصلاحيات»: تختار نوع حساب، تشوف كل مفتاح في permissions_catalog
// متجمّع بالكاتيجوري، وتشغّل/تقفل سويتش. كل سويتش بيتحفظ فورًا في
// account_type_permissions، فمفيش زرار حفظ ومفيش تغييرات معلّقة.
//
// الأدمن دايمًا عنده كل حاجة، فشاشته للعرض بس (كل السويتشات مفتوحة ومقفولة).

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
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import Toast from "react-native-toast-message";
import { useTheme } from "../../context/ThemeContext";
import { ThemeColors } from "../../theme/theme";
import { APP_FONT, TYPE, TYPOGRAPHY } from "../../theme/typography";
import { BORDER, MIN_TOUCH_TARGET, RADIUS, SPACING } from "../../theme/layout";
import CustomHeader from "../../components/shared/CustomHeader";
import {
  PERMISSION_ACCOUNT_TYPES,
  PermissionRow,
  fetchAccountTypePermissions,
  fetchPermissionsCatalog,
  permissionCategoryLabel,
  setAccountTypePermission,
} from "../../services/permissions";

interface Group {
  category: string;
  rows: PermissionRow[];
}

export default function AdminPermissionsScreen() {
  const { theme } = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);
  const insets = useSafeAreaInsets();

  const [accountType, setAccountType] = useState("USER");
  const [catalog, setCatalog] = useState<PermissionRow[]>([]);
  const [values, setValues] = useState<Record<string, boolean>>({});
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [savingKey, setSavingKey] = useState<string | null>(null);

  const isAdmin = accountType === "ADMIN";

  const load = useCallback(async (type: string) => {
    setLoading(true);
    setLoadError(null);
    try {
      const [rows, current] = await Promise.all([
        fetchPermissionsCatalog(),
        fetchAccountTypePermissions(type),
      ]);
      setCatalog(rows);
      setValues(current);
    } catch (error) {
      setCatalog([]);
      setValues({});
      setLoadError("مقدرتش أقرأ جدول الصلاحيات. جرّب تحديث الصفحة أو كلم المسؤول.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load(accountType);
  }, [accountType, load]);

  const groups: Group[] = useMemo(() => {
    const byCategory = new Map<string, PermissionRow[]>();
    for (const row of catalog) {
      const list = byCategory.get(row.category) ?? [];
      list.push(row);
      byCategory.set(row.category, list);
    }
    return [...byCategory.entries()].map(([category, rows]) => ({ category, rows }));
  }, [catalog]);

  const toggle = async (row: PermissionRow, next: boolean) => {
    if (isAdmin || savingKey) return;
    const previous = values[row.key] === true;
    setValues((current) => ({ ...current, [row.key]: next }));
    setSavingKey(row.key);
    try {
      await setAccountTypePermission(accountType, row.key, next);
    } catch (error) {
      setValues((current) => ({ ...current, [row.key]: previous }));
      Toast.show({ type: "error", text1: "مش اتحفظ", text2: "الصلاحية رجعت زي ما كانت." });
    } finally {
      setSavingKey(null);
    }
  };

  return (
    <View style={styles.container}>
      <CustomHeader title="تعديل الصلاحيات" subtitle="مين يقدر يعدّل إيه" canGoBack />

      <ScrollView
        contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + SPACING.xxl }]}
        showsVerticalScrollIndicator={false}
      >
        <Text style={styles.sectionLabel}>نوع الحساب</Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
          {PERMISSION_ACCOUNT_TYPES.map((option) => {
            const active = option.value === accountType;
            return (
              <TouchableOpacity
                key={option.value}
                onPress={() => setAccountType(option.value)}
                style={[styles.chip, active && styles.chipActive]}
                accessibilityRole="button"
                accessibilityState={{ selected: active }}
              >
                <Text style={[styles.chipText, active && styles.chipTextActive]}>{option.label}</Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>

        {isAdmin ? (
          <View style={styles.noteBanner}>
            <Ionicons name="shield-checkmark-outline" size={16} color={theme.primary} />
            <Text style={styles.noteText}>الإدارة عندها كل الصلاحيات دايمًا — السويتشات هنا للعرض بس.</Text>
          </View>
        ) : null}

        {loading ? (
          <View style={styles.center}>
            <ActivityIndicator color={theme.primary} />
          </View>
        ) : loadError ? (
          <View style={styles.emptyBox}>
            <Text style={styles.emptyText}>{loadError}</Text>
            <TouchableOpacity style={styles.retryButton} onPress={() => void load(accountType)}>
              <Text style={styles.retryText}>حاول تاني</Text>
            </TouchableOpacity>
          </View>
        ) : groups.length === 0 ? (
          <View style={styles.emptyBox}>
            <Text style={styles.emptyText}>مفيش صلاحيات متسجلة لسه.</Text>
          </View>
        ) : (
          groups.map((group) => (
            <View key={group.category} style={styles.group}>
              <Text style={styles.groupTitle}>{permissionCategoryLabel(group.category)}</Text>
              <View style={styles.groupCard}>
                {group.rows.map((row, index) => {
                  const enabled = isAdmin ? true : values[row.key] === true;
                  return (
                    <View
                      key={row.key}
                      style={[styles.row, index < group.rows.length - 1 && styles.rowDivider]}
                    >
                      <View style={styles.rowText}>
                        <Text style={styles.rowTitle}>{row.label_ar}</Text>
                        {!!row.description_ar && (
                          <Text style={styles.rowDesc}>{row.description_ar}</Text>
                        )}
                        <Text style={styles.rowKey}>{row.key}</Text>
                      </View>
                      <View style={styles.switchWrap}>
                        {savingKey === row.key ? (
                          <ActivityIndicator size="small" color={theme.primary} />
                        ) : (
                          <Switch
                            value={enabled}
                            disabled={isAdmin}
                            onValueChange={(next) => void toggle(row, next)}
                            trackColor={{ false: theme.surfaceElevated, true: theme.primary }}
                            thumbColor={theme.textPrimary}
                            ios_backgroundColor={theme.surfaceElevated}
                          />
                        )}
                      </View>
                    </View>
                  );
                })}
              </View>
            </View>
          ))
        )}
      </ScrollView>
    </View>
  );
}

const createStyles = (theme: ThemeColors) =>
  StyleSheet.create({
    container: { flex: 1, backgroundColor: theme.background },
    content: { padding: SPACING.lg, gap: SPACING.md },
    sectionLabel: {
      fontFamily: APP_FONT.semibold,
      fontSize: TYPE.body,
      color: theme.textSecondary,
      textAlign: "right",
      writingDirection: "rtl",
    },
    // الويب مش بيقلب ترتيب الصف مع RTL زي الموبايل، فبنكتب الاتجاه صريح عشان
    // أول نوع حساب (لاعب/عضو) يفضل على اليمين في الاتنين.
    chips: { flexDirection: "row", gap: SPACING.sm, paddingVertical: 2 },
    chip: {
      minHeight: MIN_TOUCH_TARGET,
      justifyContent: "center",
      paddingHorizontal: SPACING.md,
      borderRadius: RADIUS.pill,
      borderWidth: BORDER.hairline,
      borderColor: theme.goldBorder,
      backgroundColor: theme.surface,
    },
    chipActive: { backgroundColor: theme.primary, borderColor: theme.primary },
    chipText: {
      fontFamily: APP_FONT.semibold,
      fontSize: TYPE.body,
      color: theme.textSecondary,
      writingDirection: "rtl",
    },
    chipTextActive: { color: theme.onPrimaryFill },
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
    center: { paddingVertical: SPACING.xxl, alignItems: "center" },
    emptyBox: {
      borderRadius: RADIUS.card,
      borderWidth: BORDER.hairline,
      borderColor: theme.goldHairline,
      backgroundColor: theme.surface,
      padding: SPACING.lg,
      gap: SPACING.md,
      alignItems: "center",
    },
    emptyText: {
      fontFamily: APP_FONT.regular,
      fontSize: TYPE.body,
      lineHeight: 20,
      color: theme.textSecondary,
      textAlign: "center",
      writingDirection: "rtl",
    },
    retryButton: {
      minHeight: MIN_TOUCH_TARGET,
      justifyContent: "center",
      paddingHorizontal: SPACING.lg,
      borderRadius: RADIUS.pill,
      borderWidth: BORDER.hairline,
      borderColor: theme.goldBorder,
    },
    retryText: { fontFamily: APP_FONT.bold, fontSize: TYPE.body, color: theme.primary },
    group: { gap: SPACING.sm },
    groupTitle: {
      ...TYPOGRAPHY.h3,
      fontFamily: APP_FONT.bold,
      fontSize: TYPE.sub,
      color: theme.textHighlight,
      textAlign: "right",
      writingDirection: "rtl",
      marginTop: SPACING.sm,
    },
    groupCard: {
      borderRadius: RADIUS.card,
      borderWidth: BORDER.hairline,
      borderColor: theme.goldHairline,
      backgroundColor: theme.card,
      overflow: "hidden",
    },
    row: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: SPACING.md,
      paddingHorizontal: SPACING.md,
      paddingVertical: SPACING.md,
      minHeight: 56,
    },
    rowDivider: { borderBottomWidth: BORDER.hairline, borderBottomColor: theme.goldHairline },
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
    rowKey: {
      fontFamily: APP_FONT.regular,
      fontSize: TYPE.caption,
      color: theme.textMuted,
      textAlign: "right",
      writingDirection: "ltr",
    },
    switchWrap: { width: 52, alignItems: "center", justifyContent: "center" },
  });

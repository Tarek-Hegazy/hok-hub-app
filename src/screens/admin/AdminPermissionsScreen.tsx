// src/screens/admin/AdminPermissionsScreen.tsx
//
// «تعديل الصلاحيات» بشقين:
// ١) حسب نوع الحساب: تختار نوع، تشوف كل مفتاح في permissions_catalog متجمّع
//    بالكاتيجوري، وتشغّل/تقفل سويتش. كل سويتش بيتحفظ فورًا في
//    account_type_permissions، فمفيش زرار حفظ ولا يوجد تغييرات معلّقة.
// ٢) لمستخدم بعينه: تبحث باسم المستخدم، تختاره، وتفتح له مفتاح معيّن فوق نوع
//    حسابه في profile_permission_grants. المفتاح اللي بيتفتح هنا بيبان لصاحبه
//    في شاشته على طول (الشاشات بتسأل effective_permission).
//
// الأدمن دايمًا عنده كل حاجة، فشق نوع الحساب عنده للعرض بس.

import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import Toast from "react-native-toast-message";
import { useTheme } from "../../context/ThemeContext";
import { ThemeColors } from "../../theme/theme";
import { APP_FONT, TYPE, TYPOGRAPHY } from "../../theme/typography";
import { BORDER, MIN_TOUCH_TARGET, RADIUS, SPACING, SCREEN_TOP_GAP } from "../../theme/layout";
import { supabase } from "../../lib/supabaseClient";
import { contrastRatio, isValidHex, normalizeHex } from "../../utils/contrast";
import { darkColors, lightColors } from "../../theme/theme";
import CustomHeader from "../../components/shared/CustomHeader";
import {
  AccountTypeOption,
  PERMISSION_ACCOUNT_TYPES,
  PermissionRow,
  createAccountType,
  fetchAccountTypes,
  fetchAccountTypePermissions,
  fetchPermissionsCatalog,
  fetchProfilePermissionGrants,
  permissionCategoryLabel,
  setAccountTypePermission,
  setProfilePermissionGrant,
} from "../../services/permissions";

interface Group {
  category: string;
  rows: PermissionRow[];
}

interface GrantedUser {
  id: string;
  username: string;
  account_type: string | null;
}

export default function AdminPermissionsScreen() {
  const { theme } = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);
  const insets = useSafeAreaInsets();

  const [mode, setMode] = useState<"type" | "user">("type");
  // أنواع الحسابات من الداتابيز (account_type_styles). القايمة الثابتة احتياطي
  // لحد ما القراءة ترجع.
  const [types, setTypes] = useState<AccountTypeOption[]>(() =>
    PERMISSION_ACCOUNT_TYPES.map((option) => ({ ...option, labelEn: null })),
  );
  const [accountType, setAccountType] = useState("USER");
  const [showNewType, setShowNewType] = useState(false);
  const [newTypeAr, setNewTypeAr] = useState("");
  const [newTypeEn, setNewTypeEn] = useState("");
  // لون اسم النوع الجديد: بيتخزن مع النوع في account_type_styles، والتطبيق
  // بيقراه من هناك، فاللون يبان بعد الريلود من غير تحديث للتطبيق.
  const [newTypeDark, setNewTypeDark] = useState("#FFFFFF");
  const [newTypeLight, setNewTypeLight] = useState("#111111");
  const [savingType, setSavingType] = useState(false);
  const [catalog, setCatalog] = useState<PermissionRow[]>([]);
  const [values, setValues] = useState<Record<string, boolean>>({});
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [savingKey, setSavingKey] = useState<string | null>(null);

  // شق المستخدم الواحد
  const [userSearch, setUserSearch] = useState("");
  const [userResults, setUserResults] = useState<GrantedUser[]>([]);
  const [userSearching, setUserSearching] = useState(false);
  const [selectedUser, setSelectedUser] = useState<GrantedUser | null>(null);
  const [grants, setGrants] = useState<Record<string, boolean>>({});
  const [typeDefaults, setTypeDefaults] = useState<Record<string, boolean>>({});
  const [grantsLoading, setGrantsLoading] = useState(false);
  const [savingGrantKey, setSavingGrantKey] = useState<string | null>(null);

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
    } catch {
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

  useEffect(() => {
    fetchAccountTypes()
      .then(setTypes)
      .catch(() => undefined);
  }, []);

  const typeLabel = useCallback(
    (value: string | null): string => {
      const key = String(value ?? "USER")
        .trim()
        .toUpperCase();
      return types.find((option) => option.value === key)?.label ?? key;
    },
    [types],
  );

  // المفتاح اللي هيتخزن في الداتابيز بيتعمل من الاسم الإنجليزي.
  const newTypeKey = newTypeEn
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "");

  const saveNewType = useCallback(async () => {
    setSavingType(true);
    try {
      const key = await createAccountType({ labelAr: newTypeAr, labelEn: newTypeEn });
      // النوع بيتعمل بلون افتراضي من الدالة، ولو الأدمن اختار لون بنحفظه فوقه.
      const dark = normalizeHex(newTypeDark) ?? "#FFFFFF";
      const light = normalizeHex(newTypeLight) ?? "#111111";
      const { error: colorError } = await supabase
        .from("account_type_styles")
        .update({ name_color_dark: dark, name_color_light: light })
        .eq("account_type", key);
      const next = await fetchAccountTypes();
      setTypes(next);
      setAccountType(key);
      setShowNewType(false);
      setNewTypeAr("");
      setNewTypeEn("");
      setNewTypeDark("#FFFFFF");
      setNewTypeLight("#111111");
      Toast.show({
        type: colorError ? "info" : "success",
        text1: colorError ? "اتضاف النوع، واللون محتاج تظبيط" : "اتضاف نوع الحساب",
        text2: colorError ? "ظبّط اللون من قسم ألوان الحسابات" : key,
      });
    } catch (error) {
      Toast.show({
        type: "error",
        text1: "مقدرتش أضيف النوع",
        text2: error instanceof Error ? error.message : String(error),
      });
    } finally {
      setSavingType(false);
    }
  }, [newTypeAr, newTypeEn]);

  // بحث المستخدمين — بيستخدم نفس RPC شاشة المستخدمين.
  useEffect(() => {
    if (mode !== "user" || selectedUser) return;
    let alive = true;
    setUserSearching(true);
    const timer = setTimeout(() => {
      void (async () => {
        const { data, error } = await supabase.rpc("admin_list_users", {
          p_search: userSearch.trim(),
          p_limit: 20,
          p_offset: 0,
        });
        if (!alive) return;
        setUserResults(error ? [] : ((data ?? []) as GrantedUser[]));
        setUserSearching(false);
      })();
    }, 400);
    return () => {
      alive = false;
      clearTimeout(timer);
    };
  }, [mode, userSearch, selectedUser]);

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
    } catch {
      setValues((current) => ({ ...current, [row.key]: previous }));
      Toast.show({ type: "error", text1: "لم يتم الحفظ", text2: "أُعيدت الصلاحية كما كانت." });
    } finally {
      setSavingKey(null);
    }
  };

  const pickUser = async (user: GrantedUser) => {
    setSelectedUser(user);
    setGrantsLoading(true);
    const [grantMap, defaults] = await Promise.all([
      fetchProfilePermissionGrants(user.id),
      fetchAccountTypePermissions(
        String(user.account_type ?? "USER")
          .trim()
          .toUpperCase(),
      ),
    ]);
    setGrants(grantMap);
    setTypeDefaults(defaults);
    setGrantsLoading(false);
  };

  const toggleGrant = async (row: PermissionRow, next: boolean) => {
    if (!selectedUser || savingGrantKey) return;
    setSavingGrantKey(row.key);
    try {
      await setProfilePermissionGrant(selectedUser.id, row.key, next);
      setGrants((current) => {
        const copy = { ...current };
        if (next) copy[row.key] = true;
        else delete copy[row.key];
        return copy;
      });
      Toast.show({
        type: "success",
        text1: next ? "اتفتح له" : "اتقفل",
        text2: `${row.label_ar} — ${selectedUser.username}`,
      });
    } catch (error) {
      Toast.show({
        type: "error",
        text1: "لم يتم الحفظ",
        text2: String((error as { message?: string } | null)?.message ?? "").slice(0, 90),
      });
    } finally {
      setSavingGrantKey(null);
    }
  };

  // «تحديد الكل» لمجموعة: بيمشي على كل مفتاح فيها ويحفظه واحد واحد.
  const [bulkCategory, setBulkCategory] = useState<string | null>(null);
  const toggleCategory = useCallback(
    async (group: Group, next: boolean) => {
      if (isAdmin || bulkCategory) return;
      setBulkCategory(group.category);
      try {
        for (const row of group.rows) {
          if ((values[row.key] === true) === next) continue;
          setValues((current) => ({ ...current, [row.key]: next }));
          await setAccountTypePermission(accountType, row.key, next);
        }
      } catch (error) {
        Toast.show({
          type: "error",
          text1: "تعذّر تحديد المجموعة",
          text2: error instanceof Error ? error.message : undefined,
        });
        await load(accountType);
      } finally {
        setBulkCategory(null);
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [accountType, bulkCategory, isAdmin, values],
  );

  const renderSwitchList = (
    onToggle: (row: PermissionRow, next: boolean) => void,
    isOn: (row: PermissionRow) => boolean,
    busyKey: string | null,
    note?: (row: PermissionRow) => string | null,
    bulkEnabled?: boolean,
    onToggleGroup?: (group: Group, next: boolean) => void,
  ) =>
    groups.map((group) => (
      <View key={group.category} style={styles.group}>
        <View style={styles.groupHead}>
          <Text style={styles.groupTitle}>{permissionCategoryLabel(group.category)}</Text>
          {bulkEnabled ? (
            <View style={styles.groupBulk}>
              <Text style={styles.groupBulkText}>تحديد الكل</Text>
              {bulkCategory === group.category ? (
                <ActivityIndicator size="small" color={theme.primary} />
              ) : (
                <Switch
                  value={group.rows.every((row) => isOn(row))}
                  onValueChange={(next) => void onToggleGroup?.(group, next)}
                  disabled={isAdmin || !!bulkCategory}
                  trackColor={{ false: theme.surfaceElevated, true: theme.primary }}
                  thumbColor={theme.textPrimary}
                  ios_backgroundColor={theme.surfaceElevated}
                  accessibilityLabel={`تحديد كل ${permissionCategoryLabel(group.category)}`}
                />
              )}
            </View>
          ) : null}
        </View>
        <View style={styles.groupCard}>
          {group.rows.map((row, index) => {
            const noteText = note?.(row) ?? null;
            return (
              <View
                key={row.key}
                style={[styles.row, index < group.rows.length - 1 && styles.rowDivider]}
              >
                <View style={styles.rowText}>
                  <Text style={styles.rowTitle}>{row.label_ar}</Text>
                  {!!row.description_ar && <Text style={styles.rowDesc}>{row.description_ar}</Text>}
                  <Text style={styles.rowKey}>{row.key}</Text>
                  {!!noteText && <Text style={styles.rowNote}>{noteText}</Text>}
                </View>
                <View style={styles.switchWrap}>
                  {busyKey === row.key ? (
                    <ActivityIndicator size="small" color={theme.primary} />
                  ) : (
                    <Switch
                      value={isOn(row)}
                      onValueChange={(next) => onToggle(row, next)}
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
    ));

  return (
    <View style={styles.container}>
      <CustomHeader title="تعديل الصلاحيات" subtitle="مين يقدر يعدّل إيه" canGoBack />

      <ScrollView
        contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + SPACING.xxl }]}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.modeRow}>
          <TouchableOpacity
            onPress={() => setMode("type")}
            style={[styles.modeChip, mode === "type" && styles.modeChipActive]}
            accessibilityRole="button"
            accessibilityState={{ selected: mode === "type" }}
          >
            <Text style={[styles.modeChipText, mode === "type" && styles.modeChipTextActive]}>
              حسب نوع الحساب
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            onPress={() => setMode("user")}
            style={[styles.modeChip, mode === "user" && styles.modeChipActive]}
            accessibilityRole="button"
            accessibilityState={{ selected: mode === "user" }}
          >
            <Text style={[styles.modeChipText, mode === "user" && styles.modeChipTextActive]}>
              لمستخدم بعينه
            </Text>
          </TouchableOpacity>
        </View>

        {mode === "type" ? (
          <>
            <Text style={styles.sectionLabel}>نوع الحساب</Text>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.chips}
            >
              {types.map((option) => {
                const active = option.value === accountType;
                return (
                  <TouchableOpacity
                    key={option.value}
                    onPress={() => setAccountType(option.value)}
                    style={[styles.chip, active && styles.chipActive]}
                    accessibilityRole="button"
                    accessibilityState={{ selected: active }}
                  >
                    <Text style={[styles.chipText, active && styles.chipTextActive]}>
                      {option.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
              <TouchableOpacity
                onPress={() => setShowNewType((open) => !open)}
                style={[styles.chip, styles.addChip]}
                accessibilityRole="button"
                accessibilityLabel="إضافة نوع حساب جديد"
              >
                <Ionicons name="add" size={14} color={theme.textSecondary} />
                <Text style={styles.chipText}>نوع جديد</Text>
              </TouchableOpacity>
            </ScrollView>

            {showNewType ? (
              <View style={styles.typeForm}>
                <Text style={styles.sectionLabel}>نوع حساب جديد</Text>
                <TextInput
                  style={styles.typeInput}
                  value={newTypeAr}
                  onChangeText={setNewTypeAr}
                  placeholder="الاسم بالعربي (بيظهر كبادج)"
                  placeholderTextColor={theme.textMuted}
                  accessibilityLabel="اسم النوع بالعربي"
                />
                <TextInput
                  style={styles.typeInput}
                  value={newTypeEn}
                  onChangeText={setNewTypeEn}
                  placeholder="Name in English"
                  placeholderTextColor={theme.textMuted}
                  autoCapitalize="words"
                  accessibilityLabel="اسم النوع بالإنجليزي"
                />
                <Text style={styles.typeHint}>
                  {newTypeKey ? `هيتخزن باسم ${newTypeKey}` : "اكتب الاسم الإنجليزي"}
                </Text>

                <Text style={styles.typeHint}>لون الاسم — داكن وفاتح (اختياري)</Text>
                <View style={styles.colorRow}>
                  <View style={styles.colorField}>
                    <Text style={styles.colorLabel}>داكن</Text>
                    <View style={styles.colorInputWrap}>
                      <View
                        style={[
                          styles.colorSwatch,
                          {
                            backgroundColor: isValidHex(newTypeDark)
                              ? newTypeDark
                              : theme.surfaceElevated,
                          },
                        ]}
                      />
                      <TextInput
                        style={styles.colorInput}
                        value={newTypeDark}
                        onChangeText={setNewTypeDark}
                        placeholder="#FFFFFF"
                        placeholderTextColor={theme.textMuted}
                        autoCapitalize="none"
                        autoCorrect={false}
                        maxLength={7}
                        accessibilityLabel="لون الاسم في الداكن"
                      />
                    </View>
                  </View>
                  <View style={styles.colorField}>
                    <Text style={styles.colorLabel}>فاتح</Text>
                    <View style={styles.colorInputWrap}>
                      <View
                        style={[
                          styles.colorSwatch,
                          {
                            backgroundColor: isValidHex(newTypeLight)
                              ? newTypeLight
                              : theme.surfaceElevated,
                          },
                        ]}
                      />
                      <TextInput
                        style={styles.colorInput}
                        value={newTypeLight}
                        onChangeText={setNewTypeLight}
                        placeholder="#111111"
                        placeholderTextColor={theme.textMuted}
                        autoCapitalize="none"
                        autoCorrect={false}
                        maxLength={7}
                        accessibilityLabel="لون الاسم في الفاتح"
                      />
                    </View>
                  </View>
                </View>
                <View style={styles.colorPreviewRow}>
                  <View style={[styles.colorPreview, { backgroundColor: darkColors.card }]}>
                    <Text
                      style={[
                        styles.colorPreviewName,
                        { color: isValidHex(newTypeDark) ? newTypeDark : darkColors.textMuted },
                      ]}
                      numberOfLines={1}
                    >
                      {newTypeAr || "اسم تجريبي"}
                    </Text>
                  </View>
                  <View style={[styles.colorPreview, { backgroundColor: lightColors.card }]}>
                    <Text
                      style={[
                        styles.colorPreviewName,
                        { color: isValidHex(newTypeLight) ? newTypeLight : lightColors.textMuted },
                      ]}
                      numberOfLines={1}
                    >
                      {newTypeAr || "اسم تجريبي"}
                    </Text>
                  </View>
                </View>
                {(() => {
                  const darkRatio = isValidHex(newTypeDark)
                    ? contrastRatio(newTypeDark, darkColors.card)
                    : null;
                  const lightRatio = isValidHex(newTypeLight)
                    ? contrastRatio(newTypeLight, lightColors.card)
                    : null;
                  const weak = [
                    darkRatio !== null && darkRatio < 4.5
                      ? `الداكن ${darkRatio.toFixed(1)}:1`
                      : null,
                    lightRatio !== null && lightRatio < 4.5
                      ? `الفاتح ${lightRatio.toFixed(1)}:1`
                      : null,
                  ].filter(Boolean);
                  if (!weak.length) return null;
                  return (
                    <View style={styles.colorWarning}>
                      <Ionicons name="warning-outline" size={13} color={theme.warning} />
                      <Text style={styles.colorWarningText}>
                        اللون مش مقروء على {weak.join(" و ")} — أقل من 4.5:1
                      </Text>
                    </View>
                  );
                })()}
                <View style={styles.typeFormActions}>
                  <TouchableOpacity
                    style={styles.typeCancel}
                    onPress={() => setShowNewType(false)}
                    accessibilityRole="button"
                  >
                    <Text style={styles.typeCancelText}>إلغاء</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={styles.typeSave}
                    disabled={savingType}
                    onPress={() => void saveNewType()}
                    accessibilityRole="button"
                  >
                    {savingType ? (
                      <ActivityIndicator size="small" color={theme.onPrimaryFill} />
                    ) : (
                      <Text style={styles.typeSaveText}>إضافة النوع</Text>
                    )}
                  </TouchableOpacity>
                </View>
              </View>
            ) : null}

            {isAdmin ? (
              <View style={styles.noteBanner}>
                <Ionicons name="shield-checkmark-outline" size={16} color={theme.primary} />
                <Text style={styles.noteText}>
                  الإدارة عندها كل الصلاحيات دايمًا — السويتشات هنا للعرض بس.
                </Text>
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
                  <Text style={styles.retryText}>حاول مرة أخرى</Text>
                </TouchableOpacity>
              </View>
            ) : groups.length === 0 ? (
              <View style={styles.emptyBox}>
                <Text style={styles.emptyText}>لا توجد صلاحيات مسجلة بعد.</Text>
              </View>
            ) : (
              renderSwitchList(
                (row, next) => void toggle(row, next),
                (row) => (isAdmin ? true : values[row.key] === true),
                savingKey,
                undefined,
                true,
                (group, next) => void toggleCategory(group, next),
              )
            )}
          </>
        ) : (
          <>
            {!selectedUser ? (
              <>
                <Text style={styles.sectionLabel}>ابحث عن المستخدم</Text>
                <View style={styles.searchBox}>
                  <Ionicons name="search" size={15} color={theme.textMuted} />
                  <TextInput
                    value={userSearch}
                    onChangeText={setUserSearch}
                    placeholder="اسم المستخدم..."
                    placeholderTextColor={theme.textMuted}
                    style={styles.searchInput}
                    autoCapitalize="none"
                  />
                </View>
                {userSearching ? (
                  <View style={styles.center}>
                    <ActivityIndicator color={theme.primary} />
                  </View>
                ) : userResults.length === 0 ? (
                  <View style={styles.emptyBox}>
                    <Text style={styles.emptyText}>لا يوجد مستخدم مطابق.</Text>
                  </View>
                ) : (
                  userResults.map((user) => (
                    <TouchableOpacity
                      key={user.id}
                      style={styles.userRow}
                      onPress={() => void pickUser(user)}
                      accessibilityRole="button"
                    >
                      <View style={styles.userText}>
                        <Text style={styles.userName}>{user.username || "بدون اسم"}</Text>
                        <Text style={styles.userType}>{typeLabel(user.account_type)}</Text>
                      </View>
                      <Ionicons name="chevron-back" size={15} color={theme.textMuted} />
                    </TouchableOpacity>
                  ))
                )}
              </>
            ) : (
              <>
                <View style={styles.selectedCard}>
                  <View style={styles.userText}>
                    <Text style={styles.userName}>{selectedUser.username || "بدون اسم"}</Text>
                    <Text style={styles.userType}>
                      نوع حسابه: {typeLabel(selectedUser.account_type)}
                    </Text>
                  </View>
                  <TouchableOpacity
                    onPress={() => {
                      setSelectedUser(null);
                      setGrants({});
                      setTypeDefaults({});
                    }}
                    style={styles.changeButton}
                    accessibilityRole="button"
                  >
                    <Text style={styles.changeText}>تغيير</Text>
                  </TouchableOpacity>
                </View>
                <Text style={styles.hintText}>
                  اللي بتفتحه هنا لمستخدم واحد بس، فوق قيمة نوع حسابه. تحت كل مفتاح مكتوب مفتاح نوع
                  حسابه (مفتوح ولا مقفول).
                </Text>
                {grantsLoading ? (
                  <View style={styles.center}>
                    <ActivityIndicator color={theme.primary} />
                  </View>
                ) : groups.length === 0 ? (
                  <View style={styles.emptyBox}>
                    <Text style={styles.emptyText}>لا توجد صلاحيات مسجلة بعد.</Text>
                  </View>
                ) : (
                  renderSwitchList(
                    (row, next) => void toggleGrant(row, next),
                    (row) => grants[row.key] === true,
                    savingGrantKey,
                    (row) =>
                      typeDefaults[row.key] === true ? "نوع حسابه: مفتوح" : "نوع حسابه: مقفول",
                  )
                )}
              </>
            )}
          </>
        )}
      </ScrollView>
    </View>
  );
}

const createStyles = (theme: ThemeColors) =>
  StyleSheet.create({
    container: { flex: 1, backgroundColor: theme.background },
    content: { padding: SPACING.lg, gap: SPACING.md, paddingTop: SCREEN_TOP_GAP },
    modeRow: { flexDirection: "row-reverse", gap: SPACING.sm },
    modeChip: {
      flex: 1,
      minHeight: MIN_TOUCH_TARGET,
      alignItems: "center",
      justifyContent: "center",
      borderRadius: RADIUS.pill,
      borderWidth: BORDER.hairline,
      borderColor: theme.goldBorder,
      backgroundColor: theme.surface,
    },
    modeChipActive: { backgroundColor: theme.selectedFill, borderColor: theme.primary },
    modeChipText: {
      fontFamily: APP_FONT.semibold,
      fontSize: TYPE.body,
      color: theme.textSecondary,
      writingDirection: "rtl",
    },
    modeChipTextActive: { color: theme.onSelectedFill },
    sectionLabel: {
      fontFamily: APP_FONT.semibold,
      fontSize: TYPE.body,
      color: theme.textSecondary,
      textAlign: "right",
      writingDirection: "rtl",
    },
    // الويب مش بيقلب ترتيب الصف مع RTL زي الموبايل، فبنكتب الاتجاه صريح عشان
    // أول نوع حساب (لاعب/عضو) يفضل على اليمين في الاتنين.
    addChip: { flexDirection: "row-reverse", gap: 4, borderStyle: "dashed" },
    typeForm: {
      marginHorizontal: SPACING.md,
      marginTop: SPACING.sm,
      borderWidth: 1,
      borderColor: theme.border,
      borderRadius: RADIUS.md ?? 12,
      backgroundColor: theme.surface,
      padding: 12,
      gap: 8,
    },
    typeInput: {
      minHeight: MIN_TOUCH_TARGET,
      borderWidth: 1,
      borderColor: theme.border,
      borderRadius: RADIUS.sm ?? 10,
      backgroundColor: theme.background,
      paddingHorizontal: 10,
      color: theme.textPrimary,
      fontFamily: APP_FONT.regular,
      fontSize: 13,
      textAlign: "right",
      writingDirection: "rtl",
    },
    typeHint: {
      fontFamily: APP_FONT.regular,
      fontSize: 11,
      color: theme.textMuted,
      textAlign: "right",
      writingDirection: "rtl",
    },
    typeFormActions: { flexDirection: "row-reverse", gap: 8 },
    colorRow: { flexDirection: "row-reverse", gap: 8, minWidth: 0 },
    colorField: { flex: 1, minWidth: 0, gap: 4 },
    colorLabel: {
      fontFamily: APP_FONT.regular,
      fontSize: 11,
      color: theme.textSecondary,
      textAlign: "right",
      writingDirection: "rtl",
    },
    colorInputWrap: {
      flexDirection: "row-reverse",
      minWidth: 0,
      alignItems: "center",
      gap: 6,
      minHeight: MIN_TOUCH_TARGET - 6,
      borderWidth: 1,
      borderColor: theme.border,
      borderRadius: RADIUS.sm ?? 10,
      backgroundColor: theme.background,
      paddingHorizontal: 8,
    },
    colorSwatch: {
      width: 16,
      height: 16,
      borderRadius: 8,
      borderWidth: 1,
      borderColor: theme.border,
    },
    colorInput: {
      flex: 1,
      minWidth: 0,
      fontFamily: APP_FONT.regular,
      fontSize: 13,
      color: theme.textPrimary,
      writingDirection: "ltr",
      textAlign: "left",
      paddingVertical: 4,
    },
    colorPreviewRow: { flexDirection: "row-reverse", gap: 8 },
    colorPreview: {
      flex: 1,
      borderRadius: RADIUS.sm ?? 10,
      borderWidth: 1,
      borderColor: theme.border,
      paddingVertical: 8,
      paddingHorizontal: 10,
    },
    colorPreviewName: {
      fontFamily: APP_FONT.semibold,
      fontSize: 13,
      textAlign: "right",
      writingDirection: "rtl",
    },
    colorWarning: { flexDirection: "row-reverse", alignItems: "center", gap: 4 },
    colorWarningText: {
      flex: 1,
      fontFamily: APP_FONT.regular,
      fontSize: 11,
      color: theme.warning,
      textAlign: "right",
      writingDirection: "rtl",
    },
    typeSave: {
      flex: 1,
      minHeight: MIN_TOUCH_TARGET,
      borderRadius: RADIUS.sm ?? 10,
      backgroundColor: theme.primaryFill,
      alignItems: "center",
      justifyContent: "center",
    },
    typeSaveText: { fontFamily: APP_FONT.bold, fontSize: 13, color: theme.onPrimaryFill },
    typeCancel: {
      flex: 1,
      minHeight: MIN_TOUCH_TARGET,
      borderRadius: RADIUS.sm ?? 10,
      borderWidth: 1,
      borderColor: theme.border,
      alignItems: "center",
      justifyContent: "center",
    },
    typeCancelText: { fontFamily: APP_FONT.semibold, fontSize: 13, color: theme.textSecondary },
    chips: { flexDirection: "row-reverse", gap: SPACING.sm, paddingVertical: 2 },
    chip: {
      minHeight: MIN_TOUCH_TARGET,
      justifyContent: "center",
      paddingHorizontal: SPACING.md,
      borderRadius: RADIUS.pill,
      borderWidth: BORDER.hairline,
      borderColor: theme.goldBorder,
      backgroundColor: theme.surface,
    },
    chipActive: { backgroundColor: theme.selectedFill, borderColor: theme.primary },
    chipText: {
      fontFamily: APP_FONT.semibold,
      fontSize: TYPE.body,
      color: theme.textSecondary,
      writingDirection: "rtl",
    },
    chipTextActive: { color: theme.onSelectedFill },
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
    searchBox: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: 6,
      minHeight: MIN_TOUCH_TARGET,
      borderRadius: RADIUS.pill,
      borderWidth: BORDER.hairline,
      borderColor: theme.goldBorder,
      backgroundColor: theme.inputBackground,
      paddingHorizontal: SPACING.md,
    },
    searchInput: {
      flex: 1,
      fontFamily: APP_FONT.regular,
      fontSize: TYPE.body,
      color: theme.textPrimary,
      textAlign: "right",
      writingDirection: "rtl",
      paddingVertical: 6,
    },
    userRow: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: SPACING.sm,
      minHeight: 56,
      paddingHorizontal: SPACING.md,
      borderRadius: RADIUS.md,
      borderWidth: BORDER.hairline,
      borderColor: theme.goldHairline,
      backgroundColor: theme.card,
    },
    selectedCard: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: SPACING.sm,
      padding: SPACING.md,
      borderRadius: RADIUS.card,
      borderWidth: BORDER.hairline,
      borderColor: theme.goldBorder,
      backgroundColor: theme.card,
    },
    userText: { flex: 1, gap: 2 },
    userName: {
      fontFamily: APP_FONT.bold,
      fontSize: TYPE.sub,
      color: theme.textPrimary,
      textAlign: "right",
      writingDirection: "rtl",
    },
    userType: {
      fontFamily: APP_FONT.regular,
      fontSize: TYPE.label,
      color: theme.textSecondary,
      textAlign: "right",
      writingDirection: "rtl",
    },
    changeButton: {
      minHeight: MIN_TOUCH_TARGET,
      justifyContent: "center",
      paddingHorizontal: SPACING.md,
      borderRadius: RADIUS.pill,
      borderWidth: BORDER.hairline,
      borderColor: theme.goldBorder,
    },
    changeText: {
      fontFamily: APP_FONT.semibold,
      fontSize: TYPE.label,
      color: theme.primary,
      writingDirection: "rtl",
    },
    hintText: {
      fontFamily: APP_FONT.regular,
      fontSize: TYPE.label,
      lineHeight: 19,
      color: theme.textMuted,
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
    groupHead: {
      flexDirection: "row-reverse",
      alignItems: "center",
      justifyContent: "space-between",
      gap: 8,
      marginBottom: 6,
    },
    groupBulk: { flexDirection: "row-reverse", alignItems: "center", gap: 6 },
    groupBulkText: {
      fontFamily: APP_FONT.regular,
      fontSize: 11,
      color: theme.textMuted,
      writingDirection: "rtl",
    },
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
    rowNote: {
      fontFamily: APP_FONT.regular,
      fontSize: TYPE.caption,
      color: theme.primary,
      textAlign: "right",
      writingDirection: "rtl",
    },
    switchWrap: { width: 52, alignItems: "center", justifyContent: "center" },
  });

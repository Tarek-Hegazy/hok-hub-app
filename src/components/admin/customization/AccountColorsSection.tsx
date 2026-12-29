// src/components/admin/customization/AccountColorsSection.tsx
//
// قسم «ألوان الحسابات» جوه شاشة «التعديلات»: صف لكل نوع حساب فيه الاسم العربي،
// لون الاسم في الداكن والفاتح، معاينة حية على خلفية الثيمين، وحفظ مباشر في
// جدول public.account_type_styles. التحقق من hex والتباين بيحصل قبل الحفظ.

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { userErrorMessage } from "../../../lib/userMessages";
import {
  View,
  Text,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  ActivityIndicator,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import Toast from "react-native-toast-message";
import { useTheme } from "../../../context/ThemeContext";
import { darkColors, lightColors, ThemeColors } from "../../../theme/theme";
import { APP_FONT, TYPOGRAPHY } from "../../../theme/typography";
import { BORDER, RADIUS, SPACING } from "../../../theme/layout";
import { supabase } from "../../../lib/supabaseClient";
import {
  ACCOUNT_TYPE_STYLE_FALLBACK,
  AccountTypeStyleKey,
  refreshAccountTypeStyles,
} from "../../../services/accountTypeStyles";
import { getAccountTypeDisplayLabel } from "../../../constants/communityRoles";
import {
  contrastRatio,
  isValidHex,
  MIN_READABLE_CONTRAST,
  normalizeHex,
} from "../../../utils/contrast";
import AdminSection from "./AdminSection";

interface ColorRow {
  account_type: string;
  label_ar: string;
  dark: string;
  light: string;
  badge_bg: string | null;
  badge_fg: string | null;
  sort_order: number;
}

interface Props {
  onDirtyChange?: (dirty: boolean) => void;
}

const ORDER: AccountTypeStyleKey[] = [
  "USER",
  "ADMIN",
  "MODERATOR",
  "STREAMER",
  "CONTENT_CREATOR",
  "SHOP_OWNER",
];

const PRESETS = [
  "#FFFFFF",
  "#E0564C",
  "#B42332",
  "#4EA8DE",
  "#1B6CA8",
  "#B57BFF",
  "#6D28D9",
  "#4ADE80",
  "#15803D",
  "#F5B33C",
  "#A66A00",
  "#1A2230",
];

const SELECT_COLUMNS =
  "account_type,label_ar,name_color_dark,name_color_light,badge_bg,badge_fg,sort_order";

// النوع الوحيد لصاحب المتجر هو SHOP_OWNER. لو وصل صف قديم مكتوب STORE_OWNER
// بيتقرأ كأنه SHOP_OWNER، فاللوحة مايعرضش نوعين لنفس الحاجة.
const normKey = (value: string) =>
  String(value ?? "")
    .trim()
    .toUpperCase()
    .replace(/^STORE_OWNER$/, "SHOP_OWNER");

const fallbackRows = (): ColorRow[] =>
  ORDER.map((key, index) => ({
    account_type: key,
    label_ar: getAccountTypeDisplayLabel(key),
    dark: ACCOUNT_TYPE_STYLE_FALLBACK[key].dark[0],
    light: ACCOUNT_TYPE_STYLE_FALLBACK[key].light[0],
    badge_bg: null,
    badge_fg: null,
    sort_order: (index + 1) * 10,
  }));

const toRow = (raw: Record<string, unknown>, index: number): ColorRow => {
  const key = String(raw.account_type ?? "")
    .trim()
    .toUpperCase();
  const fallback = ACCOUNT_TYPE_STYLE_FALLBACK[key as AccountTypeStyleKey];
  const dark = normalizeHex(String(raw.name_color_dark ?? "")) ?? fallback?.dark[0] ?? "#FFFFFF";
  const light = normalizeHex(String(raw.name_color_light ?? "")) ?? fallback?.light[0] ?? "#1A2230";
  return {
    account_type: key,
    label_ar:
      typeof raw.label_ar === "string" && raw.label_ar.trim()
        ? raw.label_ar.trim()
        : getAccountTypeDisplayLabel(key),
    dark,
    light,
    badge_bg: normalizeHex(String(raw.badge_bg ?? "")),
    badge_fg: normalizeHex(String(raw.badge_fg ?? "")),
    sort_order: Number.isFinite(Number(raw.sort_order)) ? Number(raw.sort_order) : (index + 1) * 10,
  };
};

const signature = (rows: ColorRow[]) =>
  JSON.stringify(rows.map((row) => [row.account_type, row.label_ar, row.dark, row.light]));

export default function AccountColorsSection({ onDirtyChange }: Props) {
  const { theme } = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);
  const [rows, setRows] = useState<ColorRow[]>(fallbackRows);
  const [baseline, setBaseline] = useState<ColorRow[]>(fallbackRows);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [openPalette, setOpenPalette] = useState<string | null>(null);

  const load = useCallback(async () => {
    // نوع الحساب ممكن يكون موجود في الصلاحيات ولسه مالوش صف ألوان — بنجيبه من
    // الجدولين عشان يظهر هنا بلون افتراضي يتظبط، مش يختفي من الشاشة.
    const [{ data, error }, permissions] = await Promise.all([
      supabase
        .from("account_type_styles")
        .select(SELECT_COLUMNS)
        .order("sort_order", { ascending: true }),
      supabase.from("account_type_permissions").select("account_type"),
    ]);
    const permissionTypes = Array.from(
      new Set(
        ((permissions.data ?? []) as { account_type: string | null }[])
          .map((row) =>
            String(row.account_type ?? "")
              .trim()
              .toUpperCase(),
          )
          .filter(Boolean),
      ),
    );
    if (error) {
      setLoadError(userErrorMessage(error));
      setRows(fallbackRows());
      setBaseline(fallbackRows());
      return;
    }
    setLoadError(null);
    if (Array.isArray(data) && data.length) {
      const mapped = data.map((raw, index) => toRow(raw as Record<string, unknown>, index));
      // أي نوع في الصلاحيات ومفيش له صف ألوان: صف جديد بلون افتراضي مقروء
      // في الثيمين، وجاهز للتعديل والحفظ.
      const known = new Set(mapped.map((row) => normKey(row.account_type)));
      let extraOrder = mapped.reduce((max, row) => Math.max(max, row.sort_order), 0);
      permissionTypes.forEach((key) => {
        if (known.has(normKey(key))) return;
        known.add(normKey(key));
        extraOrder += 10;
        mapped.push({
          account_type: key,
          label_ar: getAccountTypeDisplayLabel(key),
          dark: ACCOUNT_TYPE_STYLE_FALLBACK.USER.dark[0],
          light: ACCOUNT_TYPE_STYLE_FALLBACK.USER.light[0],
          badge_bg: null,
          badge_fg: null,
          sort_order: extraOrder,
        });
      });
      ORDER.forEach((key, index) => {
        if (!mapped.some((row) => row.account_type === key)) {
          const fallback = ACCOUNT_TYPE_STYLE_FALLBACK[key];
          mapped.push({
            account_type: key,
            label_ar: getAccountTypeDisplayLabel(key),
            dark: fallback.dark[0],
            light: fallback.light[0],
            badge_bg: null,
            badge_fg: null,
            sort_order: (index + 1) * 10,
          });
        }
      });
      setRows(mapped);
      setBaseline(mapped);
    } else {
      setRows(fallbackRows());
      setBaseline(fallbackRows());
    }
  }, []);

  useEffect(() => {
    load().finally(() => setLoading(false));
  }, [load]);

  const dirty = useMemo(() => signature(rows) !== signature(baseline), [rows, baseline]);
  const hasInvalid = useMemo(
    () => rows.some((row) => !isValidHex(row.dark) || !isValidHex(row.light)),
    [rows],
  );
  const canSave = dirty && !hasInvalid && !saving;

  useEffect(() => {
    onDirtyChange?.(dirty);
  }, [dirty, onDirtyChange]);

  const updateRow = (accountType: string, patch: Partial<ColorRow>) => {
    setRows((current) =>
      current.map((row) => (row.account_type === accountType ? { ...row, ...patch } : row)),
    );
    setSaveError(null);
  };

  const save = async () => {
    if (!canSave) return;
    const changed = rows.filter((row) => {
      const original = baseline.find((item) => item.account_type === row.account_type);
      if (!original) return true;
      return (
        original.label_ar !== row.label_ar ||
        original.dark !== row.dark ||
        original.light !== row.light
      );
    });
    if (!changed.length) return;
    setSaving(true);
    setSaveError(null);
    const payload = changed.map((row) => ({
      account_type: row.account_type,
      label_ar: row.label_ar.trim() || getAccountTypeDisplayLabel(row.account_type),
      name_color_dark: normalizeHex(row.dark),
      name_color_light: normalizeHex(row.light),
      badge_bg: row.badge_bg,
      badge_fg: row.badge_fg,
      sort_order: row.sort_order,
      updated_at: new Date().toISOString(),
    }));
    const { error } = await supabase
      .from("account_type_styles")
      .upsert(payload, { onConflict: "account_type" });
    setSaving(false);
    if (error) {
      setSaveError(userErrorMessage(error));
      Toast.show({ type: "error", text1: "الحفظ فشل", text2: userErrorMessage(error) });
      return;
    }
    const normalized = rows.map((row) => ({
      ...row,
      label_ar: row.label_ar.trim() || getAccountTypeDisplayLabel(row.account_type),
      dark: normalizeHex(row.dark) ?? row.dark,
      light: normalizeHex(row.light) ?? row.light,
    }));
    setRows(normalized);
    setBaseline(normalized);
    await refreshAccountTypeStyles();
    Toast.show({ type: "success", text1: "تم الحفظ", text2: "الألوان اتحدّثت في التطبيق" });
  };

  const reset = () => {
    setRows(baseline);
    setSaveError(null);
    setOpenPalette(null);
  };

  const renderColorField = (row: ColorRow, mode: "dark" | "light") => {
    const value = mode === "dark" ? row.dark : row.light;
    const fieldKey = `${row.account_type}-${mode}`;
    const valid = isValidHex(value);
    const background = mode === "dark" ? darkColors.card : lightColors.card;
    const ratio = contrastRatio(value, background);
    const weak = ratio !== null && ratio < MIN_READABLE_CONTRAST;
    const swatch = normalizeHex(value);
    const iconColor = swatch
      ? (contrastRatio(swatch, "#FFFFFF") ?? 0) > 2.2
        ? "#1A2230"
        : "#FFFFFF"
      : theme.textMuted;
    return (
      <View style={styles.fieldBlock}>
        <View style={styles.fieldRow}>
          <Text style={styles.fieldLabel}>{mode === "dark" ? "داكن" : "فاتح"}</Text>
          <TextInput
            value={value}
            onChangeText={(next) =>
              updateRow(row.account_type, mode === "dark" ? { dark: next } : { light: next })
            }
            onFocus={() => setOpenPalette(fieldKey)}
            style={[styles.input, !valid && styles.inputInvalid]}
            autoCapitalize="none"
            autoCorrect={false}
            maxLength={7}
            placeholder="#RRGGBB"
            placeholderTextColor={theme.textMuted}
            accessibilityLabel={`لون الاسم ${mode === "dark" ? "الداكن" : "الفاتح"} لـ ${row.label_ar}`}
          />
          <TouchableOpacity
            style={[styles.swatchButton, swatch ? { backgroundColor: swatch } : null]}
            onPress={() => setOpenPalette((current) => (current === fieldKey ? null : fieldKey))}
            accessibilityRole="button"
            accessibilityLabel="اختيار لون من القائمة"
          >
            <Ionicons name="color-palette-outline" size={16} color={iconColor} />
          </TouchableOpacity>
        </View>
        {!valid ? (
          <Text style={styles.invalidText}>hex غير صحيح — مثال #E0564C</Text>
        ) : (
          <Text style={[styles.ratioText, weak && styles.ratioWeak]}>
            التباين على الخلفية {ratio !== null ? ratio.toFixed(1) : "-"}:1
            {weak ? " — ضعيف، الاسم لن يظهر بوضوح" : ""}
          </Text>
        )}
        {openPalette === fieldKey ? (
          <View style={styles.paletteRow}>
            {PRESETS.map((preset) => (
              <TouchableOpacity
                key={preset}
                style={[
                  styles.preset,
                  { backgroundColor: preset },
                  normalizeHex(value) === preset && styles.presetActive,
                ]}
                onPress={() =>
                  updateRow(
                    row.account_type,
                    mode === "dark" ? { dark: preset } : { light: preset },
                  )
                }
                accessibilityRole="button"
                accessibilityLabel={`لون ${preset}`}
              />
            ))}
          </View>
        ) : null}
      </View>
    );
  };

  return (
    <AdminSection
      title="ألوان الحسابات"
      description="لون اسم المستخدم حسب نوع حسابه، في الوضع الداكن والفاتح."
      icon="color-palette-outline"
    >
      {loading ? (
        <ActivityIndicator color={theme.primary} size="small" style={styles.loader} />
      ) : (
        <>
          {loadError ? (
            <View style={styles.errorRow}>
              <Ionicons name="alert-circle-outline" size={16} color={theme.error} />
              <Text style={styles.errorText}>قراءة الجدول فشلت: {loadError}</Text>
            </View>
          ) : null}

          {rows.map((row) => (
            <View key={row.account_type} style={styles.row}>
              <View style={styles.rowHeader}>
                <TextInput
                  value={row.label_ar}
                  onChangeText={(next) => updateRow(row.account_type, { label_ar: next })}
                  style={styles.labelInput}
                  placeholder="الاسم العربي"
                  placeholderTextColor={theme.textMuted}
                  accessibilityLabel={`الاسم العربي لنوع ${row.account_type}`}
                />
                <Text style={styles.typeKey}>{row.account_type}</Text>
              </View>

              <View style={styles.previews}>
                <View
                  style={[
                    styles.preview,
                    { backgroundColor: darkColors.card, borderColor: darkColors.goldHairline },
                  ]}
                >
                  <Text style={styles.previewCaption}>داكن</Text>
                  <Text
                    numberOfLines={1}
                    style={[
                      styles.previewName,
                      // الخلفية هنا لوحة داكنة ثابتة، فالاحتياطي لازم يكون من نفس اللوحة
                      // (theme.textMuted كان 2.96 على الكارت الداكن).
                      { color: isValidHex(row.dark) ? row.dark : darkColors.textMuted },
                    ]}
                  >
                    {row.label_ar || "اسم تجريبي"}
                  </Text>
                </View>
                <View
                  style={[
                    styles.preview,
                    { backgroundColor: lightColors.card, borderColor: lightColors.goldHairline },
                  ]}
                >
                  <Text style={[styles.previewCaption, { color: lightColors.textMuted }]}>
                    فاتح
                  </Text>
                  <Text
                    numberOfLines={1}
                    style={[
                      styles.previewName,
                      // ونفس الكلام للوحة الفاتحة (theme.textMuted كان 2.67).
                      { color: isValidHex(row.light) ? row.light : lightColors.textMuted },
                    ]}
                  >
                    {row.label_ar || "اسم تجريبي"}
                  </Text>
                </View>
              </View>

              {(() => {
                // تحذير جنب المعاينة نفسها: اللون اللي بيختفي على واحد من
                // الخلفيتين لازم يبان قبل الحفظ، مش بعده.
                const darkRatio = isValidHex(row.dark)
                  ? contrastRatio(row.dark, darkColors.card)
                  : null;
                const lightRatio = isValidHex(row.light)
                  ? contrastRatio(row.light, lightColors.card)
                  : null;
                const weakDark = darkRatio !== null && darkRatio < 4.5;
                const weakLight = lightRatio !== null && lightRatio < 4.5;
                if (!weakDark && !weakLight) return null;
                const parts = [
                  weakDark ? `الداكن ${darkRatio!.toFixed(1)}:1` : null,
                  weakLight ? `الفاتح ${lightRatio!.toFixed(1)}:1` : null,
                ].filter(Boolean);
                return (
                  <View style={styles.previewWarning}>
                    <Ionicons name="warning-outline" size={14} color={theme.warning} />
                    <Text style={styles.previewWarningText}>
                      اللون غير مقروء على {parts.join(" و ")} — أقل من 4.5:1
                    </Text>
                  </View>
                );
              })()}

              {renderColorField(row, "dark")}
              {renderColorField(row, "light")}
            </View>
          ))}

          {saveError ? (
            <View style={styles.errorRow}>
              <Ionicons name="alert-circle-outline" size={16} color={theme.error} />
              <Text style={styles.errorText}>الحفظ فشل: {saveError}</Text>
            </View>
          ) : null}

          {dirty ? (
            <View style={styles.footer}>
              <TouchableOpacity
                style={[styles.saveButton, !canSave && styles.saveButtonDisabled]}
                onPress={() => void save()}
                disabled={!canSave}
                accessibilityRole="button"
                accessibilityLabel="حفظ ألوان الحسابات"
              >
                {saving ? (
                  <ActivityIndicator color={theme.onPrimaryFill} size="small" />
                ) : (
                  <Text style={styles.saveButtonText}>حفظ</Text>
                )}
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.resetButton}
                onPress={reset}
                accessibilityRole="button"
              >
                <Text style={styles.resetButtonText}>تراجع</Text>
              </TouchableOpacity>
              <Text style={styles.dirtyHint}>توجد تغييرات غير محفوظة</Text>
            </View>
          ) : null}
        </>
      )}
    </AdminSection>
  );
}

const createStyles = (theme: ThemeColors) =>
  StyleSheet.create({
    loader: { paddingVertical: SPACING.lg },
    row: {
      borderTopWidth: BORDER.hairline,
      borderTopColor: theme.goldHairline,
      paddingTop: SPACING.md,
      gap: SPACING.sm,
    },
    rowHeader: { flexDirection: "row-reverse", alignItems: "center", gap: SPACING.sm },
    labelInput: {
      flex: 1,
      minHeight: 40,
      borderRadius: RADIUS.md,
      borderWidth: BORDER.hairline,
      borderColor: theme.goldHairline,
      backgroundColor: theme.surface,
      paddingHorizontal: SPACING.sm,
      color: theme.textPrimary,
      ...TYPOGRAPHY.body,
      textAlign: "right",
    },
    typeKey: { ...TYPOGRAPHY.caption, color: theme.textMuted, writingDirection: "ltr" },
    previewWarning: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: 6,
      paddingTop: 6,
    },
    previewWarningText: {
      fontFamily: APP_FONT.medium,
      fontSize: 11.5,
      lineHeight: 18,
      color: theme.warning,
      flexShrink: 1,
      textAlign: "right",
    },
    previews: { flexDirection: "row-reverse", gap: SPACING.sm },
    preview: {
      flex: 1,
      borderRadius: RADIUS.md,
      borderWidth: BORDER.hairline,
      paddingHorizontal: SPACING.sm,
      paddingVertical: 6,
      gap: 2,
    },
    previewCaption: { ...TYPOGRAPHY.caption, color: "#949494" },
    previewName: { ...TYPOGRAPHY.h4, textAlign: "right" },
    fieldBlock: { gap: 4 },
    fieldRow: { flexDirection: "row-reverse", alignItems: "center", gap: SPACING.sm },
    fieldLabel: {
      ...TYPOGRAPHY.caption,
      color: theme.textSecondary,
      width: 34,
      textAlign: "right",
    },
    input: {
      flex: 1,
      minHeight: 40,
      borderRadius: RADIUS.md,
      borderWidth: BORDER.hairline,
      borderColor: theme.goldHairline,
      backgroundColor: theme.surface,
      paddingHorizontal: SPACING.sm,
      color: theme.textPrimary,
      ...TYPOGRAPHY.body,
      writingDirection: "ltr",
      textAlign: "left",
    },
    inputInvalid: { borderColor: theme.error },
    swatchButton: {
      width: 40,
      height: 40,
      borderRadius: RADIUS.md,
      borderWidth: BORDER.hairline,
      borderColor: theme.goldHairline,
      alignItems: "center",
      justifyContent: "center",
    },
    invalidText: { ...TYPOGRAPHY.caption, color: theme.error, textAlign: "right" },
    ratioText: { ...TYPOGRAPHY.caption, color: theme.textMuted, textAlign: "right" },
    ratioWeak: { color: theme.warning },
    paletteRow: { flexDirection: "row-reverse", flexWrap: "wrap", gap: 8, paddingVertical: 4 },
    preset: {
      width: 30,
      height: 30,
      borderRadius: 15,
      borderWidth: BORDER.hairline,
      borderColor: theme.goldHairline,
    },
    presetActive: { borderWidth: 2, borderColor: theme.primary },
    errorRow: { flexDirection: "row-reverse", alignItems: "center", gap: 6 },
    errorText: { ...TYPOGRAPHY.caption, color: theme.error, flex: 1, textAlign: "right" },
    footer: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: SPACING.sm,
      paddingTop: SPACING.xs,
    },
    saveButton: {
      minHeight: 40,
      minWidth: 88,
      borderRadius: RADIUS.pill,
      backgroundColor: theme.primaryFill,
      alignItems: "center",
      justifyContent: "center",
      paddingHorizontal: SPACING.md,
    },
    saveButtonDisabled: { opacity: 0.5 },
    saveButtonText: { ...TYPOGRAPHY.button, color: theme.onPrimaryFill },
    resetButton: {
      minHeight: 40,
      borderRadius: RADIUS.pill,
      borderWidth: BORDER.hairline,
      borderColor: theme.goldHairline,
      alignItems: "center",
      justifyContent: "center",
      paddingHorizontal: SPACING.md,
    },
    resetButtonText: { ...TYPOGRAPHY.button, color: theme.textSecondary },
    dirtyHint: { ...TYPOGRAPHY.caption, color: theme.warning, flex: 1, textAlign: "right" },
  });

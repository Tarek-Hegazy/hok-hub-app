// اختيار الدولة من قائمة الدول العربية، بنفس لغة التصميم الذهبي/الأسود.
import React, { useMemo } from "react";
import { FlatList, Modal, Pressable, StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useBottomSafeAreaPadding } from "../../hooks/useBottomSafeAreaPadding";
import { useTheme } from "../../context/ThemeContext";
import { APP_FONT, TYPOGRAPHY } from "../../theme/typography";
import { ThemeColors } from "../../theme/theme";
import { BORDER } from "../../theme/layout";
import { ARAB_COUNTRIES } from "../../constants/countries";

interface Props {
  visible: boolean;
  selected: string | null;
  onSelect: (code: string | null) => void;
  onClose: () => void;
  title?: string;
  allowAll?: boolean;
  allLabel?: string;
}

export default function CountryPicker({
  visible,
  selected,
  onSelect,
  onClose,
  title = "اختر الدولة",
  allowAll = false,
  allLabel = "كل الدول",
}: Props) {
  const { theme } = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);
  const bottomInset = useBottomSafeAreaPadding();

  const pick = (code: string | null) => {
    onSelect(code);
    onClose();
  };

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} accessibilityLabel="إغلاق" />
        <View style={[styles.sheet, { paddingBottom: 18 + bottomInset }]}>
          <View style={styles.handle} />
          <Text style={styles.title}>{title}</Text>
          <FlatList
            data={ARAB_COUNTRIES}
            keyExtractor={(item) => item.code}
            style={styles.list}
            contentContainerStyle={{ paddingBottom: 12 }}
            ListHeaderComponent={
              allowAll ? (
                <TouchableOpacity
                  style={[styles.row, !selected && styles.rowActive]}
                  onPress={() => pick(null)}
                >
                  <Text style={[styles.rowText, !selected && styles.rowTextActive]}>
                    {allLabel}
                  </Text>
                  {!selected ? (
                    <Ionicons name="checkmark" size={18} color={theme.onPrimaryFill} />
                  ) : null}
                </TouchableOpacity>
              ) : null
            }
            renderItem={({ item }) => {
              const active = selected === item.code;
              return (
                <TouchableOpacity
                  style={[styles.row, active && styles.rowActive]}
                  onPress={() => pick(item.code)}
                >
                  <Text style={[styles.rowText, active && styles.rowTextActive]}>
                    {item.flag} {item.name}
                  </Text>
                  {active ? (
                    <Ionicons name="checkmark" size={18} color={theme.onPrimaryFill} />
                  ) : null}
                </TouchableOpacity>
              );
            }}
          />
          <TouchableOpacity style={styles.closeButton} onPress={onClose}>
            <Text style={styles.closeText}>إلغاء</Text>
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );
}

const createStyles = (theme: ThemeColors) =>
  StyleSheet.create({
    backdrop: { flex: 1, backgroundColor: "rgba(0,0,0,0.6)", justifyContent: "flex-end" },
    sheet: {
      backgroundColor: theme.background,
      borderTopLeftRadius: 24,
      borderTopRightRadius: 24,
      paddingTop: 10,
      paddingBottom: 18,
      maxHeight: "82%",
    },
    handle: {
      alignSelf: "center",
      width: 42,
      height: 4,
      borderRadius: 4,
      backgroundColor: theme.border,
      marginBottom: 10,
    },
    // نفس ستايل عنوان شيت الفلتر في الأبطال بالظبط (CustomPicker.modalTitle).
    title: {
      ...TYPOGRAPHY.modalTitle,
      color: theme.textPrimary,
      textAlign: "right",
      writingDirection: "rtl",
      padding: 20,
      borderBottomWidth: BORDER.hairline,
      borderBottomColor: theme.separator,
    },
    list: { paddingHorizontal: 16 },
    row: {
      flexDirection: "row-reverse",
      alignItems: "center",
      justifyContent: "space-between",
      minHeight: 46,
      paddingHorizontal: 14,
      borderRadius: 12,
      borderWidth: 1,
      borderColor: theme.border,
      backgroundColor: theme.surface,
      marginBottom: 8,
    },
    rowActive: { backgroundColor: theme.selectedFill, borderColor: theme.primary },
    rowText: {
      ...TYPOGRAPHY.body,
      color: theme.textPrimary,
      fontFamily: APP_FONT.semibold,
      textAlign: "right",
    },
    rowTextActive: { color: theme.onSelectedFill },
    closeButton: {
      marginHorizontal: 16,
      minHeight: 46,
      alignItems: "center",
      justifyContent: "center",
      borderRadius: 12,
      backgroundColor: theme.surfaceElevated,
    },
    closeText: { ...TYPOGRAPHY.body, color: theme.textSecondary, fontFamily: APP_FONT.semibold },
  });

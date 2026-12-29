// src/components/admin/DestinationPicker.tsx
//
// اختيار وجهة الزرار من قايمة، مش كتابة نص. بيستخدم useDestinations (شاشات +
// أبطال + معدات + تعويذات) وبيبحث بالاسم، والقيمة اللي بيرجّعها هي اللي
// resolveDestination بيفهمها.

import React, { useMemo, useState } from "react";
import {
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useBottomSafeAreaPadding } from "../../hooks/useBottomSafeAreaPadding";
import { useTheme } from "../../context/ThemeContext";
import { ThemeColors } from "../../theme/theme";
import { APP_FONT, TYPE } from "../../theme/typography";
import { BORDER, MIN_TOUCH_TARGET, RADIUS, SPACING } from "../../theme/layout";
import { Destination, useDestinations } from "../../services/destinations";

interface Props {
  visible: boolean;
  value: string | null;
  onClose: () => void;
  onPick: (destination: string) => void;
}

export default function DestinationPicker({ visible, value, onClose, onPick }: Props) {
  const { theme } = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);
  const destinations = useDestinations();
  const [search, setSearch] = useState("");

  const bottomInset = useBottomSafeAreaPadding();
  const filtered = useMemo(() => {
    const needle = search.trim();
    if (!needle) return destinations;
    return destinations.filter(
      (item) => item.label.includes(needle) || item.value.includes(needle),
    );
  }, [destinations, search]);

  const groups = useMemo(() => {
    const map = new Map<string, Destination[]>();
    for (const item of filtered) {
      const list = map.get(item.group) ?? [];
      list.push(item);
      map.set(item.group, list);
    }
    return [...map.entries()];
  }, [filtered]);

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <View style={[styles.sheet, { paddingBottom: SPACING.lg + bottomInset }]}>
          <View style={styles.head}>
            <Text style={styles.title}>اختر الوجهة</Text>
            <TouchableOpacity
              onPress={onClose}
              accessibilityRole="button"
              accessibilityLabel="إغلاق"
              hitSlop={8}
            >
              <Ionicons name="close" size={18} color={theme.textMuted} />
            </TouchableOpacity>
          </View>
          <View style={styles.searchBox}>
            <Ionicons name="search" size={14} color={theme.textMuted} />
            <TextInput
              value={search}
              onChangeText={setSearch}
              placeholder="ابحث عن شاشة أو بطل أو معدة..."
              placeholderTextColor={theme.textMuted}
              style={styles.searchInput}
            />
          </View>
          <ScrollView style={styles.list} keyboardShouldPersistTaps="handled">
            {groups.map(([group, items]) => (
              <View key={group} style={styles.group}>
                <Text style={styles.groupTitle}>{group}</Text>
                {items.map((item) => {
                  const active = value === item.value;
                  return (
                    <TouchableOpacity
                      key={item.value}
                      style={[styles.row, active && styles.rowActive]}
                      onPress={() => {
                        onPick(item.value);
                        onClose();
                      }}
                      accessibilityRole="button"
                      accessibilityState={{ selected: active }}
                    >
                      <Text
                        style={[styles.rowLabel, active && styles.rowLabelActive]}
                        numberOfLines={1}
                      >
                        {item.label}
                      </Text>
                      {active ? (
                        <Ionicons name="checkmark" size={14} color={theme.primary} />
                      ) : null}
                    </TouchableOpacity>
                  );
                })}
              </View>
            ))}
            {groups.length === 0 ? <Text style={styles.empty}>لا توجد نتيجة مطابقة.</Text> : null}
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

const createStyles = (theme: ThemeColors) =>
  StyleSheet.create({
    backdrop: { flex: 1, backgroundColor: "rgba(0,0,0,0.55)", justifyContent: "flex-end" },
    sheet: {
      maxHeight: "85%",
      backgroundColor: theme.background,
      borderTopLeftRadius: RADIUS.lg,
      borderTopRightRadius: RADIUS.lg,
      borderWidth: BORDER.hairline,
      borderColor: theme.goldBorder,
      padding: SPACING.lg,
      gap: SPACING.sm,
    },
    head: { flexDirection: "row-reverse", alignItems: "center", justifyContent: "space-between" },
    title: {
      fontFamily: APP_FONT.bold,
      fontSize: TYPE.sub,
      color: theme.textPrimary,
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
    list: { maxHeight: 420 },
    group: { gap: 4, marginBottom: SPACING.sm },
    groupTitle: {
      fontFamily: APP_FONT.bold,
      fontSize: TYPE.caption,
      color: theme.primary,
      textAlign: "right",
      writingDirection: "rtl",
      marginTop: SPACING.xs,
    },
    row: {
      flexDirection: "row-reverse",
      alignItems: "center",
      justifyContent: "space-between",
      minHeight: MIN_TOUCH_TARGET,
      paddingHorizontal: SPACING.sm,
      borderRadius: RADIUS.sm,
      borderWidth: BORDER.hairline,
      borderColor: theme.goldHairline,
      backgroundColor: theme.surface,
    },
    rowActive: { borderColor: theme.primary },
    rowLabel: {
      flex: 1,
      fontFamily: APP_FONT.regular,
      fontSize: TYPE.body,
      color: theme.textPrimary,
      textAlign: "right",
      writingDirection: "rtl",
    },
    rowLabelActive: { color: theme.primary, fontFamily: APP_FONT.semibold },
    empty: {
      fontFamily: APP_FONT.regular,
      fontSize: TYPE.label,
      color: theme.textMuted,
      textAlign: "center",
      paddingVertical: SPACING.lg,
    },
  });

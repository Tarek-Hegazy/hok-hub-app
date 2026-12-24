// src/screens/build/BuildSimulatorScreen.tsx
//
// «محاكي البيلد» — شاشة كاملة لوحدها. كانت تاب جوه «قارن البيلدين»، وطارق
// فصلها: كارت في تاب الأدوات بيفتحها، وكارت تاني بيفتح المقارنة، ومفيش شريط
// تابات فوق أي منهما (بياخد مساحة على الفاضي).
//
// تحميل المعدات هنا بنفس كاش المقارنة (CACHE_KEYS.buildCompareItems) ونفس
// دالة المجاميع، فالشاشتين بيقروا نفس الداتا بنفس الشكل.

import React, { useCallback, useEffect, useState } from "react";
import { StyleSheet, TouchableOpacity, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useNavigation } from "@react-navigation/native";

import ScreenContainer from "../../components/shared/ScreenContainer";
import PageHeader from "../../components/shared/PageHeader";
import BuildSimulatorTab from "./BuildSimulatorTab";
import { BuildItem } from "../../lib/buildTotals";
import { CACHE_KEYS } from "../../lib/offlineCache";
import { readVersionedCache, refreshVersionedCache } from "../../lib/datasetVersion";
import { supabase } from "../../lib/supabaseClient";
import { useTheme } from "../../context/ThemeContext";
import { ThemeColors } from "../../theme/theme";

export default function BuildSimulatorScreen() {
  const { theme } = useTheme();
  const navigation = useNavigation();
  const styles = createStyles(theme);
  const [items, setItems] = useState<BuildItem[]>([]);

  const loadItems = useCallback(async () => {
    const cached = await readVersionedCache<BuildItem>(CACHE_KEYS.buildCompareItems);
    if (cached?.rows.length) setItems(cached.rows);
    const result = await refreshVersionedCache<BuildItem>({
      key: CACHE_KEYS.buildCompareItems,
      table: "equipment",
      fetchRows: async () => {
        const { data } = await supabase
          .from("equipment")
          .select("id,name,image_url,cost,attributes,category,passives,short_description,item_level,build_priority");
        return (data as BuildItem[]) || [];
      },
    });
    if (!result.changed) return;
    setItems(result.rows);
  }, []);

  useEffect(() => {
    void loadItems();
  }, [loadItems]);

  return (
    <ScreenContainer bare>
      <PageHeader
        title="محاكي البيلد"
        leading={
          <TouchableOpacity
            onPress={() => navigation.goBack()}
            accessibilityRole="button"
            accessibilityLabel="رجوع"
            hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
          >
            <Ionicons name="chevron-forward" size={26} color={theme.primaryFill} />
          </TouchableOpacity>
        }
      />
      <View style={styles.body}>
        <BuildSimulatorTab items={items} onRetryItems={() => void loadItems()} />
      </View>
    </ScreenContainer>
  );
}

const createStyles = (_theme: ThemeColors) =>
  StyleSheet.create({
    body: { flex: 1 },
  });

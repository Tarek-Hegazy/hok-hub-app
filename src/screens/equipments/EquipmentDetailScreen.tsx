import React from "react";
import { View, Text, StyleSheet, ScrollView, StatusBar } from "react-native";
import { useSelector } from "react-redux";
import { useRoute, RouteProp } from "@react-navigation/native";
import { SafeAreaView } from "react-native-safe-area-context";
import { RootState } from "../../store/store";
import ScreenContainer from "../../components/shared/ScreenContainer";
import { TYPOGRAPHY } from "../../theme/typography";
import { useTheme } from "../../context/ThemeContext";
import { useMemo } from "react";
import { ThemeColors } from "../../theme/theme";
import { TAB_BAR_HEIGHT } from "../../theme/layout";
import { useBottomSafeAreaPadding } from "../../hooks/useBottomSafeAreaPadding";

// استيراد كل المكونات المفصولة
import EquipmentHeader from "../../components/equipments/EquipmentHeader";
import EquipmentAttributes from "../../components/equipments/EquipmentAttributes";
import EquipmentPassives from "../../components/equipments/EquipmentPassives";
import EquipmentTips from "../../components/equipments/EquipmentTips";
import EquipmentSuitableFor from "../../components/equipments/EquipmentSuitableFor";
import EquipmentGoodAgainst from "../../components/equipments/EquipmentGoodAgainst";
import EquipmentCounteredBy from "../../components/equipments/EquipmentCounteredBy";
import EquipmentActiveSkill from "../../components/equipments/EquipmentActiveSkill";
import EquipmentRecipe from "../../components/equipments/EquipmentRecipe";
import EquipmentTags from "../../components/equipments/EquipmentTags";

type EquipmentDetailRouteProp = RouteProp<
  { EquipmentDetail: { itemId: string } },
  "EquipmentDetail"
>;

const HEADER_HEIGHT = 98;

export default function EquipmentDetailScreen() {
  const route = useRoute<EquipmentDetailRouteProp>();
  const { itemId } = route.params;
  const { theme } = useTheme();
  const bottomPadding = useBottomSafeAreaPadding();
  const styles = useMemo(() => createStyles(theme), [theme]);

  const item = useSelector((state: RootState) =>
    state.equipment.data.find((i) => i.id === itemId),
  );

  if (!item) {
    return (
      <ScreenContainer withImage>
        <View style={styles.centered}>
          <Text style={styles.errorText}>لم يتم العثور على المعدة.</Text>
        </View>
      </ScreenContainer>
    );
  }

  return (
    <ScreenContainer withImage>
      {/* <StatusBar barStyle="light-content" /> */}

      <EquipmentHeader item={item} />

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[styles.scrollContent, { paddingBottom: TAB_BAR_HEIGHT + bottomPadding }]}
        style={{ paddingTop: HEADER_HEIGHT }}
      >
        <EquipmentAttributes attributes={item.attributes} cost={item.cost} />
        <EquipmentTags tags={item.tags} />
        <EquipmentPassives passives={item.passives} />
        <EquipmentActiveSkill activeSkill={item.active_skill} />
        <EquipmentRecipe recipe={item.recipe} />
        <EquipmentTips tips={item.tips} />
        <EquipmentSuitableFor
          suitableFor={item.suitable_for_heroes}
          withBox={false}
        />
        {/* --- 2. إضافة المكون الجديد هنا --- */}
        <EquipmentGoodAgainst
          goodAgainst={item.good_against_heroes}
          withBox={false}
        />
        <EquipmentCounteredBy
          counteredBy={item.countered_by}
          counterNotes={item.counter_notes}
        />
      </ScrollView>
    </ScreenContainer>
  );
}

const createStyles = (theme: ThemeColors) =>
  StyleSheet.create({
    centered: { flex: 1, justifyContent: "center", alignItems: "center" },
    errorText: { ...TYPOGRAPHY.h2, color: theme.textSecondary },
    scrollContent: {
      // --- 👇 التعديل هنا 👇 ---
      // تم زيادة القيمة لتكون أكبر من ارتفاع الـ Tab Bar
      paddingBottom: 0,
    },
  });

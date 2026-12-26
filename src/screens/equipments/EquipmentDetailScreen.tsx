import React, { useState } from "react";
import { View, Text, StyleSheet, ScrollView } from "react-native";
import { useSelector } from "react-redux";
import { useRoute, RouteProp } from "@react-navigation/native";
import { RootState } from "../../store/store";
import ScreenContainer from "../../components/shared/ScreenContainer";
import { TYPOGRAPHY } from "../../theme/typography";
import { useTheme } from "../../context/ThemeContext";
import { useMemo } from "react";
import { ThemeColors } from "../../theme/theme";
import { TAB_BAR_HEIGHT } from "../../theme/layout";
import { useBottomSafeAreaPadding } from "../../hooks/useBottomSafeAreaPadding";

// استيراد كل المكونات المفصولة
import EquipmentHeader, {
  EQUIPMENT_HEADER_BASE_HEIGHT,
} from "../../components/equipments/EquipmentHeader";
import { useSafeAreaInsets } from "react-native-safe-area-context";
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

export default function EquipmentDetailScreen() {
  const route = useRoute<EquipmentDetailRouteProp>();
  const { itemId } = route.params;
  const { theme } = useTheme();
  const bottomPadding = useBottomSafeAreaPadding();
  const insets = useSafeAreaInsets();
  // بادينج المحتوى = ارتفاع الهيدر الحقيقي اللي اتقاس بالرسم، مش رقم مخمّن.
  // القيمة الأولية هي أقل ارتفاع ممكن (الأساس + شريط الحالة) لحد أول onLayout.
  const [headerHeight, setHeaderHeight] = useState(EQUIPMENT_HEADER_BASE_HEIGHT + insets.top);
  const styles = useMemo(() => createStyles(theme), [theme]);

  const item = useSelector((state: RootState) => state.equipment.data.find((i) => i.id === itemId));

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

      {/* الهيدر والاسكرول جوّه نفس الحاوية عشان الاتنين يبدأوا من نفس النقطة،
          فبادينج المحتوى = ارتفاع الهيدر بالظبط على أي منصة. */}
      <View style={styles.root}>
        <EquipmentHeader item={item} onHeight={setHeaderHeight} />

        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={[
            styles.scrollContent,
            { paddingBottom: TAB_BAR_HEIGHT + bottomPadding },
          ]}
          style={{ paddingTop: headerHeight }}
        >
          <EquipmentAttributes attributes={item.attributes} cost={item.cost} />
          <EquipmentTags tags={item.tags} />
          <EquipmentPassives passives={item.passives} />
          <EquipmentActiveSkill activeSkill={item.active_skill} />
          <EquipmentRecipe recipe={item.recipe} />
          <EquipmentTips tips={item.tips} />
          <EquipmentSuitableFor suitableFor={item.suitable_for_heroes} withBox={false} />
          {/* --- 2. إضافة المكون الجديد هنا --- */}
          <EquipmentGoodAgainst goodAgainst={item.good_against_heroes} withBox={false} />
          <EquipmentCounteredBy counteredBy={item.countered_by} counterNotes={item.counter_notes} />
        </ScrollView>
      </View>
    </ScreenContainer>
  );
}

const createStyles = (theme: ThemeColors) =>
  StyleSheet.create({
    root: { flex: 1 },
    centered: { flex: 1, justifyContent: "center", alignItems: "center" },
    errorText: { ...TYPOGRAPHY.h2, color: theme.textSecondary },
    scrollContent: {
      // --- 👇 التعديل هنا 👇 ---
      // تم زيادة القيمة لتكون أكبر من ارتفاع الـ Tab Bar
      paddingBottom: 0,
    },
  });

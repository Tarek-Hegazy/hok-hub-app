import React from "react";
import { View, Text, StyleSheet, ScrollView, TouchableOpacity } from "react-native";
import { useSelector } from "react-redux";
import { useNavigation, useRoute, RouteProp } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import type { RootStackParamList } from "../../navigation/types";
import { Ionicons } from "@expo/vector-icons";
import { RootState } from "../../store/store";
import ScreenContainer from "../../components/shared/ScreenContainer";
import { TYPOGRAPHY } from "../../theme/typography";
import { useTheme } from "../../context/ThemeContext";
import { useMemo } from "react";
import { ThemeColors } from "../../theme/theme";
import { BORDER, RADIUS, SCREEN_TOP_GAP, SPACING, TAB_BAR_HEIGHT } from "../../theme/layout";
import { useBottomSafeAreaPadding } from "../../hooks/useBottomSafeAreaPadding";

// استيراد كل المكونات المفصولة
import PageHeader from "../../components/shared/PageHeader";
import ImageWithFallback from "../../components/shared/ImageWithFallback";
import { decodeUnicodeEscapes } from "../../components/heroes/heroData";
import EquipmentAttributes from "../../components/equipments/EquipmentAttributes";
import EquipmentPassives from "../../components/equipments/EquipmentPassives";
import EquipmentTips from "../../components/equipments/EquipmentTips";
import EquipmentSuitableFor from "../../components/equipments/EquipmentSuitableFor";
import EquipmentGoodAgainst from "../../components/equipments/EquipmentGoodAgainst";
import EquipmentCounteredBy from "../../components/equipments/EquipmentCounteredBy";
import EquipmentActiveSkill from "../../components/equipments/EquipmentActiveSkill";
import EquipmentRecipe from "../../components/equipments/EquipmentRecipe";
import EquipmentTags from "../../components/equipments/EquipmentTags";
import EquipmentDescription from "../../components/equipments/EquipmentDescription";
import SeasonalItemHeader from "../../components/equipments/SeasonalItemHeader";
import SeasonVariantCards from "../../components/equipments/SeasonVariantCards";
import { isSeasonal } from "../../lib/seasonal";

type EquipmentDetailRouteProp = RouteProp<
  { EquipmentDetail: { itemId: string } },
  "EquipmentDetail"
>;

export default function EquipmentDetailScreen() {
  const route = useRoute<EquipmentDetailRouteProp>();
  const { itemId } = route.params;
  const { theme } = useTheme();
  const bottomPadding = useBottomSafeAreaPadding();
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const styles = useMemo(() => createStyles(theme), [theme]);

  const item = useSelector((state: RootState) => state.equipment.data.find((i) => i.id === itemId));
  // المعدة الموسمية صف واحد، والنسخ الستة جواه: بنعرض كارت لكل فئة تحت بعضه.
  const variants = item?.season_variants ?? [];
  // أسماء مكوّنات الوصفة بالعربي: الوصفة متخزنة بالـid، والترجمة في نفس الداتا.
  const allItems = useSelector((state: RootState) => state.equipment.data);
  const componentNames = useMemo(() => {
    const names: Record<string, string> = {};
    for (const row of allItems) {
      const arabic = row.name?.ar;
      if (arabic) names[row.id] = decodeUnicodeEscapes(arabic);
    }
    return names;
  }, [allItems]);
  const seasonal = isSeasonal(item);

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
      {/* هيدر الشاشة هو نفس الهيدر الموحّد بتاع باقي التطبيق (PageHeader):
          سهم الرجوع في مكانه، الاسم عربي وتحته الإنجليزي في النص، وصورة
          المعدة على الشمال. الهيدر في مسار الصفحة (مش absolute) فالمحتوى
          بيمشي وراه طبيعي — مفيش بادينج مخمّن ولا ارتفاع محتاج يتقاس. */}
      <PageHeader
        title={decodeUnicodeEscapes(item.name?.ar)}
        subtitle={decodeUnicodeEscapes(item.name?.en)}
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
        right={<ImageWithFallback uri={item.image_url} style={styles.headerImage} />}
      />

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[
          styles.scrollContent,
          // ١٦px زيادة فوق المساحة المعتادة: آخر سطر كان بيتقطع شوية ورا
          // أزرار النظام (طلب طارق ٢٦ ديسمبر).
          { paddingBottom: TAB_BAR_HEIGHT + bottomPadding + SPACING.lg },
        ]}
      >
        {seasonal ? <SeasonalItemHeader {...item} /> : null}
        {seasonal ? null : <EquipmentAttributes attributes={item.attributes} cost={item.cost} />}
        <EquipmentTags tags={item.tags} category={item.category} />
        {/* الوصف بعد الإحصائيات والتصنيفات وقبل القدرات — أقرب مكان لطبيعي
            في القراءة، والمكوّن نفسه بيختفي لو مفيش وصف. */}
        <EquipmentDescription description={item.short_description} />
        {seasonal ? null : <EquipmentPassives passives={item.passives} />}
        <EquipmentActiveSkill activeSkill={item.active_skill} />
        {seasonal ? null : <EquipmentRecipe recipe={item.recipe} />}
        {seasonal ? (
          <SeasonVariantCards variants={variants} componentNames={componentNames} />
        ) : null}
        <EquipmentTips tips={item.tips} />
        <EquipmentSuitableFor suitableFor={item.suitable_for_heroes} withBox={false} />
        {/* --- 2. إضافة المكون الجديد هنا --- */}
        <EquipmentGoodAgainst goodAgainst={item.good_against_heroes} withBox={false} />
        <EquipmentCounteredBy counteredBy={item.countered_by} counterNotes={item.counter_notes} />
      </ScrollView>
    </ScreenContainer>
  );
}

const createStyles = (theme: ThemeColors) =>
  StyleSheet.create({
    centered: { flex: 1, justifyContent: "center", alignItems: "center" },
    errorText: { ...TYPOGRAPHY.h2, color: theme.textSecondary },
    headerImage: {
      width: 40,
      height: 40,
      borderRadius: RADIUS.pill,
      borderWidth: BORDER.control,
      borderColor: theme.primary,
      backgroundColor: theme.surface,
    },
    scrollContent: {
      // نفس المسافة الموحّدة تحت الهيدر في كل الشاشات — صف البدجات مكانش
      // ملزوق في الخط الذهبي (طلب طارق ٢٦ ديسمبر).
      paddingTop: SCREEN_TOP_GAP,
      // --- 👇 التعديل هنا 👇 ---
      // تم زيادة القيمة لتكون أكبر من ارتفاع الـ Tab Bar
      paddingBottom: 0,
    },
  });

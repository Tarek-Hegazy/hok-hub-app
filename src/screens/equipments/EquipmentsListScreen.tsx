import React, { useEffect, useState, useMemo } from "react";
import { View, Text, StyleSheet, TouchableOpacity, FlatList } from "react-native";
import { useDispatch, useSelector } from "react-redux"; // 1. استيراد useDispatch
import { useNavigation } from "@react-navigation/native";
import { AppDispatch, RootState } from "../../store/store"; // 1. استيراد AppDispatch
import { fetchEquipment } from "../../store/slices/equipmentSlice"; // 1. استيراد fetchEquipment
import { fetchRecipeComponents } from "../../store/slices/recipeComponentsSlice";
import ScreenContainer from "../../components/shared/ScreenContainer";
import ShareFloatingButton from "../../components/share/ShareFloatingButton";
import SharePosterModal from "../../share/SharePosterModal";
import { useSharePoster } from "../../share/useSharePoster";
import LoadErrorState from "../../components/shared/LoadErrorState";
import FilterControls from "../../components/shared/FilterControls";
import FilterSheetButton from "../../components/shared/FilterSheetButton";
import ImageWithFallback from "../../components/shared/ImageWithFallback";
import { useTheme } from "../../context/ThemeContext";
import { useNetworkStatus } from "../../hooks/useNetworkStatus";
import { ThemeColors } from "../../theme/theme";
import { TYPOGRAPHY, APP_FONT, SECTION_TYPE } from "../../theme/typography";
import { SPACING, GRID_CARD } from "../../theme/layout";
import { AppNavigationProp } from "../../navigation/types";
import CustomHeader from "../../components/shared/CustomHeader";
import SkeletonPlaceholder from "../../components/shared/SkeletonPlaceholder";
import { decodeUnicodeEscapes } from "../../components/heroes/heroData";
import SeasonalBadge from "../../components/equipments/SeasonalBadge";
import { isSeasonal } from "../../lib/seasonal";

type LocalizedField = string | { ar?: string; en?: string } | null | undefined;

const getArabicName = (field: LocalizedField): string => {
  if (!field) return "";
  if (typeof field === "object" && field.ar) return decodeUnicodeEscapes(field.ar);
  if (typeof field === "string") return decodeUnicodeEscapes(field);
  return "";
};
const getEnglishName = (field: LocalizedField): string => {
  if (!field) return "";
  if (typeof field === "object" && field.en) return decodeUnicodeEscapes(field.en);
  return "";
};
const getArabicCategories = (field: unknown): string[] => {
  if (!Array.isArray(field)) return [];

  return (field as { ar?: unknown }[])
    .filter((item) => item && typeof item === "object" && typeof item.ar === "string")
    .map((item) => decodeUnicodeEscapes(item.ar as string));
};

// const groupItemsByCategory = (
//   items: Equipment[],
// ): Record<string, Equipment[]> => {
//   return items.reduce(
//     (acc, item) => {
//       const category = getArabicCategories(item.category);
//       if (category) {
//         if (!acc[category]) acc[category] = [];
//         acc[category].push(item);
//       }
//       return acc;
//     },
//     {} as Record<string, Equipment[]>,
//   );
// };

export default function EquipmentsListScreen() {
  // مشاركة القايمة: صورة الشاشة زي ما هي في بوستر (الزرار مخفي ورا فلاج).
  const share = useSharePoster({
    title: "المعدات",
    subtitle: "دليل معدات هوك هاب",
    tagline: "جرّب دليل المعدات من تطبيق هوك هاب",
  });
  const { theme } = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);
  const dispatch = useDispatch<AppDispatch>(); // 2. تعريف dispatch
  const isConnected = useNetworkStatus();
  const navigation = useNavigation<AppNavigationProp>();

  const [searchQuery, setSearchQuery] = useState("");
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);

  const {
    data: allItems,
    status,
    // lastSync,
  } = useSelector((state: RootState) => state.equipment);

  // الشاشة بتسأل عن نسخة المعدات (والوصفات اللي بتيجي جواها) أول ما تفتح:
  // لو مفيش تغيير على السيرفر مفيش تنزيل، ولو فيه بنستبدل في المخزن المشترك.
  // قبل كده السحب كان معلّق على فتح الرئيسية، فالمعدة الجديدة ماكانتش توصل
  // غير لما المستخدم يفتح الرئيسية الأول.
  useEffect(() => {
    void dispatch(fetchEquipment(null));
    void dispatch(fetchRecipeComponents(null));
  }, [dispatch]);

  const categories = useMemo(() => {
    const allCategoryNames = allItems.flatMap((item) => getArabicCategories(item.category));
    return [...new Set(allCategoryNames)];
  }, [allItems]);

  // الافتراضي «الكل» زي باقي شاشات الفلترة، مش أول نوع في القايمة.

  // شرائح النوع ظاهرة على طول تحت البحث — نفس صف الأبطال. (البوتوم شيت
  // القديم كان بيحجز ١٢٠px وبيسيب فراغ كبير تحت البحث، والشرائح اختفت.)

  const filteredItems = useMemo(() => {
    let items = allItems;

    if (selectedCategory) {
      items = items.filter((item) => getArabicCategories(item.category).includes(selectedCategory));
    }

    if (searchQuery.trim()) {
      const query = decodeUnicodeEscapes(searchQuery).toLowerCase().trim();

      items = items.filter(
        (item) =>
          getArabicName(item.name).toLowerCase().includes(query) ||
          getEnglishName(item.name).toLowerCase().includes(query),
      );
    }

    return items;
  }, [allItems, selectedCategory, searchQuery]);

  // دفعات: أول ٢٤ معدة، وبعدها ٢٤ كل ما تنزل.
  const [visibleCount, setVisibleCount] = useState(24);
  const shownItems = useMemo(
    () => filteredItems.slice(0, visibleCount),
    [filteredItems, visibleCount],
  );
  const loadMore = () => {
    setVisibleCount((count) =>
      count >= filteredItems.length ? count : Math.min(count + 24, filteredItems.length),
    );
  };

  // const displayedGroupedItems = useMemo(
  //   () => groupItemsByCategory(filteredItems),
  //   [filteredItems],
  // );
  // const categoriesToDisplay = Object.keys(displayedGroupedItems);

  // const filterConfigs: FilterConfig[] = [
  //   {
  //     placeholder: "الكل",
  //     items: [
  //       { label: "الكل", value: null },
  //       ...categories.map((cat) => ({ label: cat, value: cat })),
  //     ],
  //     selectedValue: selectedCategory,
  //     onValueChange: (value: string | null) => setSelectedCategory(value),
  //     modalTitle: "تصفية المعدات حسب",
  //   },
  // ];

  if (allItems.length === 0) {
    return (
      <ScreenContainer withImage>
        <CustomHeader
          title="المعدات"
          subtitle="تصفح المعدات حسب النوع"
          canGoBack={navigation.canGoBack()}
        />
        {status === "failed" ? (
          <LoadErrorState
            message="تعذر تحميل المعدات. حاول مرة أخرى."
            offline={isConnected === false}
            onRetry={() => void dispatch(fetchEquipment(null))}
          />
        ) : status === "succeeded" ? (
          <LoadErrorState
            message="لا توجد معدات متاحة حاليًا."
            onRetry={() => void dispatch(fetchEquipment(null))}
          />
        ) : (
          <SkeletonPlaceholder variant="grid" columns={4} rows={8} />
        )}
      </ScreenContainer>
    );
  }
  const HeaderSection = (
    <View style={styles.stickySection}>
      {/* صف واحد: البحث + زرار «فلترة» اللي بيفتح شيت بالأنواع. */}
      <View style={styles.searchRow}>
        <View style={styles.searchField}>
          <FilterControls
            searchQuery={searchQuery}
            setSearchQuery={setSearchQuery}
            filters={[]}
            alwaysVisible
            showClearButton={false}
          />
        </View>
        <FilterSheetButton
          groups={[
            {
              key: "category",
              label: "الأنواع",
              options: [
                { value: null, label: "كل الأنواع" },
                ...categories.map((category) => ({ value: category as string, label: category })),
              ],
            },
          ]}
          values={{ category: selectedCategory }}
          onChange={(_key, value) => setSelectedCategory(value)}
        />
      </View>

      <View style={styles.sectionHead}>
        <View style={styles.sectionHeadRight}>
          <View style={styles.sectionRule} />
          <View>
            <Text style={styles.sectionTitle}>
              {selectedCategory ? `معدات ${selectedCategory}` : "المعدات"}
            </Text>
            <Text style={styles.sectionSub}>اضغط على أي معدة لعرض تفاصيلها</Text>
          </View>
        </View>
        <View style={styles.countPill}>
          <Text style={styles.countText}>{filteredItems.length} معدة</Text>
        </View>
      </View>
    </View>
  );

  return (
    <ScreenContainer withImage edges={["left", "right", "bottom"]}>
      {/* {filtersVisible && ( */}
      <View
        ref={share.contentRef}
        collapsable={false}
        onLayout={share.onContentLayout}
        style={styles.shareHost}
      >
        <FlatList
          data={shownItems}
          onEndReached={loadMore}
          onEndReachedThreshold={0.4}
          numColumns={4}
          keyExtractor={(item) => item.id}
          renderItem={({ item }) => (
            <TouchableOpacity
              style={styles.itemCard}
              onPress={() =>
                navigation.navigate("EquipmentDetail", {
                  itemId: item.id,
                })
              }
            >
              <View style={styles.itemImageWrap}>
                <ImageWithFallback
                  uri={item.image_url}
                  fallbackUris={item.image_url_fallback ? [item.image_url_fallback] : undefined}
                  style={styles.itemImage}
                />
              </View>

              {/* الشارة تحت الصورة مش فوقها (شكوى طارق ٣٠ ديسمبر: كانت راكبة على
                صورة المعدة وبتغطيها). الصف محجوز لكل الكروت — فاضي لغير
                الموسمي — عشان صفوف الشبكة تفضل مستوية. */}
              <View style={styles.seasonBadgeRow}>
                {isSeasonal(item) ? <SeasonalBadge size="small" /> : null}
              </View>

              {/* سطرين بدل سطر: في الشبكة الرباعية أسماء المعدات كانت بتتقص
                بـ«...» على طول. السطر التاني بيكمّل الاسم، والارتفاع ثابت
                عشان الصفوف تفضل مستوية. */}
              <Text
                style={styles.itemName}
                numberOfLines={2}
                adjustsFontSizeToFit
                minimumFontScale={0.85}
              >
                {getArabicName(item.name) || getEnglishName(item.name)}
              </Text>
              {item.cost != null ? (
                <View style={styles.costRow}>
                  <View style={styles.coin} />
                  <Text style={styles.costText}>{item.cost}</Text>
                </View>
              ) : null}
            </TouchableOpacity>
          )}
          ListHeaderComponent={HeaderSection}
          stickyHeaderIndices={[0]}
          showsVerticalScrollIndicator={false}
          columnWrapperStyle={styles.columnWrapper}
          contentContainerStyle={styles.scrollContent}
          ListEmptyComponent={
            <View style={styles.noResultsContainer}>
              <Text style={styles.noResultsText}>لا توجد نتائج مطابقة للبحث</Text>
            </View>
          }
        />
      </View>
      <ShareFloatingButton onPress={share.capture} busy={share.preparing} />
      <SharePosterModal data={share.posterData} onClose={share.closePoster} />
    </ScreenContainer>
  );
}

const createStyles = (theme: ThemeColors) =>
  StyleSheet.create({
    shareHost: { flex: 1 },
    scrollContent: {
      // paddingHorizontal: 15,
      // 8px تحت خط الهيدر — نفس المسافة في كل شاشات القوايم.
      paddingTop: 8,
      paddingBottom: 20,
      flexGrow: 1,
    },

    noResultsContainer: {
      flex: 1,
      justifyContent: "center",
      alignItems: "center",
      paddingTop: 50,
    },
    noResultsText: { ...TYPOGRAPHY.h2, color: theme.textSecondary },
    tabsContainer: {
      paddingVertical: 10,
      gap: 8,
    },

    tabChip: {
      flexShrink: 0,
      height: 32,
      justifyContent: "center",
      paddingHorizontal: 15,
      borderRadius: 999,
      backgroundColor: theme.backgroundSecondary,
      borderWidth: 1,
      borderColor: theme.goldHairline,
    },

    tabChipActive: {
      backgroundColor: theme.goldWash,
      borderColor: theme.goldBorder,
    },

    tabChipText: {
      fontFamily: APP_FONT.semibold,
      fontSize: 12.5,
      lineHeight: 18,
      color: theme.textSecondary,
    },

    tabChipTextActive: {
      color: theme.goldBright,
    },

    columnWrapper: {
      justifyContent: "center",
      gap: GRID_CARD.gap,
      paddingHorizontal: 15,
    },

    itemCard: {
      width: GRID_CARD.width,
      alignItems: "center",
      marginBottom: 12,
      paddingVertical: 8,
      paddingHorizontal: 2,
      borderRadius: GRID_CARD.radius,
      borderWidth: 1,
      borderColor: theme.goldHairline,
      backgroundColor: theme.card,
    },

    itemImage: {
      width: GRID_CARD.image,
      height: GRID_CARD.image,
      borderRadius: GRID_CARD.image / 2,
      borderWidth: 1.5,
      borderColor: `${theme.primary}BF`,
      backgroundColor: theme.surfaceElevated,
    },
    itemImageWrap: { width: 64, alignItems: "center" },
    seasonBadgeRow: {
      minHeight: 15,
      marginTop: 6,
      marginBottom: 1,
      alignItems: "center",
      justifyContent: "center",
    },

    itemName: {
      fontFamily: APP_FONT.semibold,
      fontSize: 11,
      lineHeight: 15,
      minHeight: 30,
      color: theme.textPrimary,
      textAlign: "center",
      writingDirection: "rtl",
      marginTop: 6,
    },
    costRow: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: 4,
      marginTop: 2,
    },
    coin: {
      width: 9,
      height: 9,
      borderRadius: 5,
      backgroundColor: theme.primaryFill,
    },
    costText: {
      fontFamily: APP_FONT.bold,
      fontSize: 10.5,
      lineHeight: 14,
      color: theme.barActive,
    },
    // نفس مسافة شاشة الأبطال بالظبط (٥ فوق، والبحث بيلغي الـ٥ الداخلية).
    searchRow: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: 8,
      paddingHorizontal: 15,
      marginTop: 5,
    },
    searchField: { flex: 1, marginHorizontal: -15, marginTop: -5 },
    filterRow: {
      flexDirection: "row-reverse",
      alignItems: "center",
      paddingHorizontal: 15,
      paddingTop: 2,
      paddingBottom: SPACING.xs,
    },
    sectionHead: {
      flexDirection: "row-reverse",
      alignItems: "center",
      justifyContent: "space-between",
      // نفس صف التييرات في شاشة الأبطال: ٤ فوق و٣ تحت، عشان المسافة بين
      // البحث والهيدر وبين الهيدر وأول صف تبقى متطابقة في الشاشتين.
      marginTop: 4,
      marginBottom: 3,
      paddingHorizontal: 15,
    },
    sectionHeadRight: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: 8,
    },
    sectionRule: { ...SECTION_TYPE.rule, backgroundColor: theme.primary },
    sectionTitle: {
      ...SECTION_TYPE.title,
      color: theme.textPrimary,
      writingDirection: "rtl",
      textAlign: "right",
    },
    sectionSub: {
      ...SECTION_TYPE.subtitle,
      color: theme.sectionSubtitle,
      writingDirection: "rtl",
      textAlign: "right",
      marginTop: -1,
    },
    countPill: {
      flexDirection: "row-reverse",
      alignItems: "center",
      paddingHorizontal: 9,
      borderRadius: 999,
      backgroundColor: theme.goldWash,
      borderWidth: 1,
      borderColor: theme.goldBorder,
    },
    countText: {
      fontFamily: APP_FONT.bold,
      fontSize: 11,
      lineHeight: 20,
      color: theme.goldBright,
    },
    // 2px بين خانة البحث وصف فلتر النوع — كانوا لازقين في بعض.
    chipBarWrap: { paddingHorizontal: 15, marginTop: 2 },
    stickySection: {
      backgroundColor: theme.navbar,
      // مفيش هوامش تحت: المسافة لأول صف بتيجي من paddingTop بتاع القايمة (٨)
      // + marginBottom الهيدر (٣) = ١١، نفس شاشة الأبطال.
      paddingBottom: 0,
      marginBottom: 0,
    },

    chipsWrap: { position: "relative" },
    chipFade: {
      position: "absolute",
      top: 0,
      bottom: 0,
      left: 0,
      width: 42,
      zIndex: 2,
    },
    tabsScroll: { flexGrow: 0, marginHorizontal: 15 },
    tabsWrap: {
      flexDirection: "row-reverse",
      gap: 8,
      paddingHorizontal: 0,
      paddingTop: 11,
      paddingBottom: 2,
    },
  });

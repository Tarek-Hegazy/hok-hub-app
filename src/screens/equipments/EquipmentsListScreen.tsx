import React, {
  useState,
  useMemo,
  useLayoutEffect,
  useRef,
  useEffect,
} from "react";
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  FlatList,
  Animated,
  ScrollView,
  I18nManager,
} from "react-native";
import { useDispatch, useSelector } from "react-redux"; // 1. استيراد useDispatch
import { useNavigation } from "@react-navigation/native";
import { AppDispatch, RootState } from "../../store/store"; // 1. استيراد AppDispatch
import { Equipment, fetchEquipment } from "../../store/slices/equipmentSlice"; // 1. استيراد fetchEquipment
import ScreenContainer from "../../components/shared/ScreenContainer";
import LoadErrorState from "../../components/shared/LoadErrorState";
import FilterControls, {
  FilterConfig,
} from "../../components/shared/FilterControls";
import ImageWithFallback from "../../components/shared/ImageWithFallback";
import { useTheme } from "../../context/ThemeContext";
import { useNetworkStatus } from "../../hooks/useNetworkStatus";
import { ThemeColors } from "../../theme/theme";
import { TYPOGRAPHY, APP_FONT, SECTION_TYPE } from "../../theme/typography";
import { AppNavigationProp } from "../../navigation/types";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import CustomHeader from "../../components/shared/CustomHeader";
import { LinearGradient } from "expo-linear-gradient";
import SkeletonPlaceholder from "../../components/shared/SkeletonPlaceholder";
import { decodeUnicodeEscapes } from "../../components/heroes/heroData";

const getArabicName = (field: any): string => {
  if (!field) return "";
  if (typeof field === "object" && field.ar) return decodeUnicodeEscapes(field.ar);
  if (typeof field === "string") return decodeUnicodeEscapes(field);
  return "";
};
const getEnglishName = (field: any): string => {
  if (!field) return "";
  if (typeof field === "object" && field.en) return decodeUnicodeEscapes(field.en);
  return "";
};
const getArabicCategories = (field: any): string[] => {
  if (!Array.isArray(field)) return [];

  return field
    .filter(
      (item) => item && typeof item === "object" && typeof item.ar === "string",
    )
    .map((item) => decodeUnicodeEscapes(item.ar));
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

// A colour at zero alpha, so a fade ends in its own backdrop rather than in
// transparent black, which reads as a smudge on a light ground.
const fadeOut = (color: string) =>
  /^#[0-9a-fA-F]{6}$/.test(color) ? `${color}00` : "transparent";

export default function EquipmentsListScreen() {
  const { theme } = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);
  const insets = useSafeAreaInsets();
  const dispatch = useDispatch<AppDispatch>(); // 2. تعريف dispatch
  const isConnected = useNetworkStatus();
  const navigation = useNavigation<AppNavigationProp>();

  const chipsRef = useRef<ScrollView | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);

  const {
    data: allItems,
    status,
    // lastSync,
  } = useSelector((state: RootState) => state.equipment);

  // // 3. إضافة useEffect لتحميل البيانات
  // useEffect(() => {
  //   dispatch(fetchEquipment(lastSync));
  // }, [dispatch]);

  useLayoutEffect(() => {
    navigation.setOptions({
      header: () => (
        <CustomHeader title="المعدات" subtitle="تصفح المعدات حسب النوع" canGoBack={navigation.canGoBack()} />
      ),
    });
  }, [navigation]);

  const categories = useMemo(() => {
    const allCategoryNames = allItems.flatMap((item) =>
      getArabicCategories(item.category),
    );
    return [...new Set(allCategoryNames)];
  }, [allItems]);

  useEffect(() => {
    if (!selectedCategory && categories.length > 0) {
      setSelectedCategory(categories[0]);
    }
  }, [categories]);

  const filteredItems = useMemo(() => {
    let items = allItems;

    if (selectedCategory) {
      items = items.filter((item) =>
        getArabicCategories(item.category).includes(selectedCategory),
      );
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
        <CustomHeader title="المعدات" subtitle="تصفح المعدات حسب النوع" canGoBack={navigation.canGoBack()} />
        {status === "failed" ? (
          <LoadErrorState
            message="تعذر تحميل المعدات. جرّب تاني."
            offline={isConnected === false}
            onRetry={() => void dispatch(fetchEquipment(null))}
          />
        ) : status === "succeeded" ? (
          <LoadErrorState message="لا توجد معدات متاحة حاليًا." onRetry={() => void dispatch(fetchEquipment(null))} />
        ) : (
          <SkeletonPlaceholder variant="grid" columns={4} rows={8} />
        )}
      </ScreenContainer>
    );
  }
  const HeaderSection = (
    <View style={styles.stickySection}>
      <FilterControls
        searchQuery={searchQuery}
        setSearchQuery={setSearchQuery}
        filters={[]}
        alwaysVisible
        showClearButton={false}
      />

      <View style={styles.chipsWrap}>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.tabsWrap}
        style={styles.tabsScroll}
        // The web build lays a horizontal row out from the left, so the row is
        // parked at its end: the first category then sits on the right edge and
        // the rest run off to the left, which is how the mockup reads.
        onContentSizeChange={(w) => {
          if (!I18nManager.isRTL) chipsRef.current?.scrollToEnd({ animated: false });
        }}
        ref={chipsRef}
      >
        {categories.map((cat) => {
          const active = selectedCategory === cat;

          return (
            <TouchableOpacity
              key={cat}
              activeOpacity={0.85}
              style={[styles.tabChip, active && styles.tabChipActive]}
              onPress={() => setSelectedCategory(cat)}
            >
              <Text
                style={[styles.tabChipText, active && styles.tabChipTextActive]}
              >
                {cat}
              </Text>
            </TouchableOpacity>
          );
        })}
      </ScrollView>

        {/* The row is parked at its end, so only the left edge runs on past the
            margin. This fades that edge out instead of leaving half a chip
            pressed against the screen. */}
        <LinearGradient
          pointerEvents="none"
          colors={[theme.navbar, fadeOut(theme.navbar)]}
          start={{ x: 0, y: 0.5 }}
          end={{ x: 1, y: 0.5 }}
          style={styles.chipFade}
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
      <FlatList
        data={filteredItems}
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
            <ImageWithFallback uri={item.image_url} style={styles.itemImage} />

            {/* سطرين بدل سطر: في الشبكة الرباعية أسماء المعدات كانت بتتقص
                بـ«...» على طول. السطر التاني بيكمّل الاسم، والارتفاع ثابت
                عشان الصفوف تفضل مستوية. */}
            <Text style={styles.itemName} numberOfLines={2} adjustsFontSizeToFit minimumFontScale={0.85}>
              {getArabicName(item.name)}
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
    </ScreenContainer>
  );
}

const createStyles = (theme: ThemeColors) =>
  StyleSheet.create({
    scrollContent: {
      // paddingHorizontal: 15,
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
      gap: 6,
      paddingHorizontal: 15,
    },

    itemCard: {
      width: "23%",
      alignItems: "center",
      marginBottom: 12,
      paddingVertical: 8,
      paddingHorizontal: 2,
      borderRadius: 12,
      borderWidth: 1,
      borderColor: theme.goldHairline,
      backgroundColor: theme.card,
    },

    itemImage: {
      width: 60,
      height: 60,
      borderRadius: 30,
      borderWidth: 1.5,
      borderColor: `${theme.primary}BF`,
      backgroundColor: theme.surfaceElevated,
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
      backgroundColor: theme.primary,
    },
    costText: {
      fontFamily: APP_FONT.bold,
      fontSize: 10.5,
      lineHeight: 14,
      color: theme.barActive,
    },
    sectionHead: {
      flexDirection: I18nManager.isRTL ? "row" : "row-reverse",
      alignItems: "center",
      justifyContent: "space-between",
      marginTop: 14,
      marginBottom: 9,
      paddingHorizontal: 15,
    },
    sectionHeadRight: {
      flexDirection: I18nManager.isRTL ? "row" : "row-reverse",
      alignItems: "center",
      gap: 8,
    },
    sectionRule: { ...SECTION_TYPE.rule, backgroundColor: theme.primary },
    sectionTitle: { ...SECTION_TYPE.title, color: theme.textPrimary, writingDirection: "rtl", textAlign: "right" },
    sectionSub: { ...SECTION_TYPE.subtitle, color: theme.sectionSubtitle, writingDirection: "rtl", textAlign: "right", marginTop: -1 },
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
    stickySection: {
      backgroundColor: theme.navbar,

      // paddingTop: 4,

      paddingBottom: 8,

      marginBottom: 8,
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
      flexDirection: I18nManager.isRTL ? "row" : "row-reverse",
      gap: 8,
      paddingHorizontal: 0,
      paddingTop: 11,
      paddingBottom: 2,
    },
  });

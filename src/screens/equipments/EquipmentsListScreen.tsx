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
  ActivityIndicator,
  FlatList,
  Animated,
} from "react-native";
import { useSelector } from "react-redux"; // 1. استيراد useDispatch
import { useNavigation } from "@react-navigation/native";
import { RootState } from "../../store/store"; // 1. استيراد AppDispatch
import { Equipment } from "../../store/slices/equipmentSlice"; // 1. استيراد fetchEquipment
import ScreenContainer from "../../components/shared/ScreenContainer";
import FilterControls, {
  FilterConfig,
} from "../../components/shared/FilterControls";
import ImageWithFallback from "../../components/shared/ImageWithFallback";
import { useTheme } from "../../context/ThemeContext";
import { ThemeColors } from "../../theme/theme";
import { TYPOGRAPHY } from "../../theme/typography";
import { AppNavigationProp } from "../../navigation/types";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import CustomHeader from "../../components/shared/CustomHeader";
import AppLoader from "../../components/shared/AppLoader"; // 1. استيراد AppLoader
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

export default function EquipmentsListScreen() {
  const { theme } = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);
  const insets = useSafeAreaInsets();
  // const dispatch = useDispatch<AppDispatch>(); // 2. تعريف dispatch
  const navigation = useNavigation<AppNavigationProp>();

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
        <CustomHeader title="المعدات" canGoBack={navigation.canGoBack()} />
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

  if (status !== "succeeded" && allItems.length === 0) {
    return (
      <ScreenContainer withImage>
        <CustomHeader title="المعدات" canGoBack={navigation.canGoBack()} />
        <AppLoader
          visible={true}
          mode="fullscreen"
          text="جاري تحميل المعدات..."
        />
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

      <View style={styles.tabsWrap}>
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

            <Text style={styles.itemName} numberOfLines={2}>
              {getArabicName(item.name)}
            </Text>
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
      backgroundColor: theme.surface,

      borderWidth: 1,
      borderColor: theme.border,

      borderRadius: 999,

      paddingHorizontal: 12,
      paddingVertical: 7,
    },

    tabChipActive: {
      backgroundColor: theme.badgeBackground,
      borderColor: theme.primary,
    },

    tabChipText: {
      ...TYPOGRAPHY.chip,
      color: theme.textSecondary,
    },

    tabChipTextActive: {
      color: theme.textPrimary,
    },

    columnWrapper: {
      justifyContent: "center",
      gap: 6,
    },

    itemCard: {
      width: "23%",

      alignItems: "center",

      marginBottom: 18,
    },

    itemImage: {
      width: 60,
      height: 60,

      borderRadius: 30,

      borderWidth: 1.5,
      borderColor: theme.primary,
    },

    itemName: {
      ...TYPOGRAPHY.caption,

      color: theme.textPrimary,

      textAlign: "center",
      writingDirection: "rtl",
      lineHeight: 18,

      marginTop: 6,
    },
    stickySection: {
      backgroundColor: theme.navbar,

      // paddingTop: 4,

      paddingBottom: 8,

      marginBottom: 8,
    },

    tabsWrap: {
      flexDirection: "row",

      flexWrap: "wrap",

      gap: 8,

      paddingHorizontal: 15,

      paddingTop: 4,
    },
  });

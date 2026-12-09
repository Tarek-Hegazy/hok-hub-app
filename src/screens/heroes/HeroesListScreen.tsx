import React, { useState, useMemo, useLayoutEffect } from "react";
import { View, StyleSheet, FlatList } from "react-native";
import { useNavigation } from "@react-navigation/native";
import { useSelector } from "react-redux";
import { RootState } from "../../store/store";
import { Hero } from "../../store/slices/heroesSlice";
import ScreenContainer from "../../components/shared/ScreenContainer";
import FilterControls, {
  FilterConfig,
} from "../../components/shared/FilterControls";
import HeroListRow from "../../components/heroes/HeroListRow";
import { AppNavigationProp } from "../../navigation/types";
import { TYPOGRAPHY } from "../../theme/typography";
import { useTheme } from "../../context/ThemeContext";
import { ThemeColors } from "../../theme/theme";
import CustomHeader from "../../components/shared/CustomHeader";
import AppLoader from "../../components/shared/AppLoader";
import TierFilter from "../../components/heroes/TierFilter";
import { decodeUnicodeEscapes, localizedText } from "../../components/heroes/heroData";

const normalizeArabic = (text: string): string => {
  if (!text) return "";
  return decodeUnicodeEscapes(text)
    .normalize("NFKC")
    .replace(/[أإآ]/g, "ا")
    .replace(/[\u064B-\u0652\u0670\u0640]/g, "");
};

const parseJsonIfNeeded = (val: unknown): unknown => {
  if (typeof val !== "string") return val;
  const trimmed = val.trim();
  if (!trimmed.startsWith("{") && !trimmed.startsWith("[")) return val;
  try {
    return JSON.parse(trimmed);
  } catch {
    return val;
  }
};

const extractRoleValues = (rawRole: unknown): string[] => {
  const role = parseJsonIfNeeded(rawRole);
  if (!role) return [];

  if (Array.isArray(role)) {
    return role
      .map((item: unknown) => {
        if (typeof item === "string") return decodeUnicodeEscapes(item);
        if (item && typeof item === "object" && ("ar" in item || "en" in item)) {
          return localizedText(item);
        }
        return "";
      })
      .filter((v): v is string => Boolean(v));
  }

  if (typeof role === "object") {
    const roleObj = role as { ar?: unknown; all?: unknown };
    if (typeof roleObj.ar === "string" && roleObj.ar.trim()) return [decodeUnicodeEscapes(roleObj.ar)];
    return Array.isArray(roleObj.all)
      ? roleObj.all
          .filter((value): value is string => typeof value === "string" && !!value.trim())
          .map((value) => decodeUnicodeEscapes(value))
      : [];
  }

  return [];
};

const extractLaneValues = (rawLane: unknown): string[] => {
  const lane = parseJsonIfNeeded(rawLane);
  if (!lane) return [];

  if (Array.isArray(lane)) {
    return lane
      .map((item: unknown) => {
        if (typeof item === "string") return decodeUnicodeEscapes(item);
        if (item && typeof item === "object" && ("ar" in item || "en" in item)) {
          return localizedText(item);
        }
        return "";
      })
      .filter((v): v is string => Boolean(v));
  }

  if (typeof lane === "object" && ("ar" in lane || "en" in lane)) {
    const laneLabel = localizedText(lane);
    return laneLabel ? [laneLabel] : [];
  }

  return [];
};

const getUniqueValues = (items: Hero[], key: "role" | "lane"): string[] => {
  const values = items.flatMap((item) =>
    key === "role"
      ? extractRoleValues(item.role)
      : extractLaneValues(item.lane),
  );
  return [...new Set(values)];
};

export default function HeroesListScreen() {
  const { theme } = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);
  const navigation = useNavigation<AppNavigationProp>();

  const [searchQuery, setSearchQuery] = useState("");
  const [selectedRole, setSelectedRole] = useState<string | null>(null);
  const [selectedLane, setSelectedLane] = useState<string | null>(null);
  const [selectedTier, setSelectedTier] = useState<string | null>(null);

  const { data: allHeroes, status } = useSelector(
    (state: RootState) => state.heroes,
  );

  useLayoutEffect(() => {
    navigation.setOptions({
      header: () => (
        <CustomHeader title="الأبطال" canGoBack={navigation.canGoBack()} />
      ),
    });
  }, [navigation]);

  const roles = useMemo(() => getUniqueValues(allHeroes, "role"), [allHeroes]);
  const lanes = useMemo(() => getUniqueValues(allHeroes, "lane"), [allHeroes]);
  const tiers = useMemo(() => {
    const values = allHeroes
      .map((hero) => decodeUnicodeEscapes(hero.tier))
      .filter((tier): tier is string => Boolean(tier));

    return [...new Set(values)];
  }, [allHeroes]);

  const filteredHeroes = useMemo(() => {
    let heroes = allHeroes;
    if (selectedRole) {
      heroes = heroes.filter((hero) =>
        extractRoleValues(hero.role).includes(selectedRole),
      );
    }
    if (selectedLane) {
      heroes = heroes.filter((hero) =>
        extractLaneValues(hero.lane).includes(selectedLane),
      );
    }
    if (searchQuery.trim() !== "") {
      const normalizedQuery = normalizeArabic(searchQuery.toLowerCase().trim());
      heroes = heroes.filter(
        (hero) =>
          normalizeArabic(localizedText(hero.name, ""))
            .toLowerCase()
            .includes(normalizedQuery) ||
          normalizeArabic(decodeUnicodeEscapes(hero.name?.en))
            .toLowerCase()
            .includes(normalizedQuery),
      );
    }
    if (selectedTier) {
      heroes = heroes.filter((hero) => decodeUnicodeEscapes(hero.tier) === selectedTier);
    }
    return heroes;
  }, [allHeroes, searchQuery, selectedRole, selectedLane, selectedTier]);

  const filterConfigs: FilterConfig[] = [
    {
      placeholder: "الدور",
      items: [
        { label: "كل الأدوار", value: null },
        ...roles.map((r) => ({ label: r, value: r })),
      ],
      selectedValue: selectedRole,
      onValueChange: (value: string | null) => setSelectedRole(value),
      modalTitle: "تصفية حسب الدور",
    },
    {
      placeholder: "المسار",
      items: [
        { label: "كل المسارات", value: null },
        ...lanes.map((l) => ({ label: l, value: l })),
      ],
      selectedValue: selectedLane,
      onValueChange: (value: string | null) => setSelectedLane(value),
      modalTitle: "تصفية حسب المسار",
    },
  ];

  if (status !== "succeeded" && allHeroes.length === 0) {
    return (
      <ScreenContainer withImage>
        <CustomHeader title="الأبطال" canGoBack={navigation.canGoBack()} />
        <AppLoader
          visible={true}
          mode="fullscreen"
          text="جاري تحميل الأبطال..."
        />
      </ScreenContainer>
    );
  }

  return (
    <ScreenContainer withImage edges={["left", "right", "bottom"]}>
      <FilterControls
        searchQuery={searchQuery}
        setSearchQuery={setSearchQuery}
        filters={filterConfigs}
        onClear={() => {
          setSearchQuery("");
          setSelectedRole(null);
          setSelectedLane(null);
          setSelectedTier(null);
        }}
        alwaysVisible
      />
      <TierFilter
        tiers={tiers}
        selectedTier={selectedTier}
        onSelect={setSelectedTier}
      />
      <View
        style={{
          flex: 1,
          minHeight: 0,
          marginHorizontal: 6,
          marginTop: 6,
          borderRadius: 20,
          overflow: "hidden",
          backgroundColor: theme.surface,
          borderWidth: 1,
          borderColor: theme.border,
        }}
      >
        <FlatList
          style={{ flex: 1, minHeight: 0 }}
          data={filteredHeroes}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.listContent}
          keyboardShouldPersistTaps="handled"
          renderItem={({ item }) => (
            <HeroListRow
              hero={item}
              onPress={() =>
                navigation.navigate("HeroDetail", {
                  heroId: item.id,
                })
              }
            />
          )}
        />
      </View>
    </ScreenContainer>
  );
}

const createStyles = (theme: ThemeColors) =>
  StyleSheet.create({
    listContent: {
      paddingTop: 8,
      paddingBottom: 24,
      flexGrow: 1,
    },

    row: {
      gap: 12,
      marginBottom: 12,
    },

    cardWrapper: {},

    resultHeader: {
      paddingHorizontal: 16,
      marginTop: 4,
      marginBottom: 10,
      flexDirection: "row-reverse",
      alignItems: "center",
      justifyContent: "space-between",
    },

    resultText: {
      ...TYPOGRAPHY.caption,
      color: theme.textSecondary,
    },

    noResultsContainer: {
      flex: 1,
      justifyContent: "center",
      alignItems: "center",
      paddingHorizontal: 30,
      paddingTop: 80,
    },

    noResultsTitle: {
      ...TYPOGRAPHY.h3,
      color: theme.textPrimary,
      marginBottom: 6,
      textAlign: "center",
    },

    noResultsText: {
      ...TYPOGRAPHY.caption,
      color: theme.textSecondary,
      textAlign: "center",
    },

    centered: {
      flex: 1,
      justifyContent: "center",
      alignItems: "center",
    },
  });

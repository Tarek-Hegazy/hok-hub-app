// src/screens/HomeScreen.tsx

import React, { useEffect, useMemo } from "react";
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
} from "react-native";
import { useTheme } from "../context/ThemeContext";
import { ThemeColors } from "../theme/theme";
import { TYPOGRAPHY, APP_FONT } from "../theme/typography";
import ScreenContainer from "../components/shared/ScreenContainer";
import NeonCard from "../components/shared/NeonCard";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useSelector, useDispatch } from "react-redux";
import { RootState, AppDispatch } from "../store/store";
import { fetchSections } from "../store/slices/sectionsSlice";
import QuickAccessCard from "../components/home/QuickAccessCard";
import SectionTile from "../components/home/SectionTile";
import ToolCard from "../components/home/ToolCard";
import { useNavigation } from "@react-navigation/native";
import { AppNavigationProp } from "../navigation/types";
import SkeletonPlaceholder from "../components/shared/SkeletonPlaceholder";
import { supabase } from "../lib/supabaseClient";

// استيراد كل الـ actions بتاعة التحميل
import { fetchHeroes } from "../store/slices/heroesSlice";
import { fetchEmblems } from "../store/slices/emblemsSlice";
import { fetchEquipment } from "../store/slices/equipmentSlice";
import { fetchRecipeComponents } from "../store/slices/recipeComponentsSlice";
import { fetchSpells } from "../store/slices/spellsSlice";
import { fetchTalents } from "../store/slices/talentsSlice";
import { fetchCarousel } from "../store/slices/carouselSlice";
import FeaturedCarousel from "../components/home/FeaturedCarousel";
import { fetchHokFeed } from "../store/slices/hokFeedSlice";
import { fetchSectionViews } from "../store/slices/sectionViewsSlice";
import { decodeUnicodeEscapes } from "../components/heroes/heroData";

const CARD_IMAGES: Record<string, any> = {
  heroes: require("../assets/images/cards/heroes.jpg"),
  items: require("../assets/images/cards/items.jpg"),
  emblems: require("../assets/images/cards/emblems.jpg"),
  spells: require("../assets/images/cards/spells.jpg"),
};

export default function HomeScreen() {
  const { theme } = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);
  const insets = useSafeAreaInsets();
  const navigation = useNavigation<AppNavigationProp>();
  const dispatch = useDispatch<AppDispatch>();

  // سحب كل تواريخ المزامنة
  const { lastSync: heroesLastSync } = useSelector(
    (state: RootState) => state.heroes,
  );
  const { lastSync: emblemsLastSync } = useSelector(
    (state: RootState) => state.emblems,
  );
  const { lastSync: equipmentLastSync } = useSelector(
    (state: RootState) => state.equipment,
  );

  const { lastSync: recipeComponentsLastSync } = useSelector(
    (state: RootState) => state.recipeComponents,
  );

  const { lastSync: spellsLastSync } = useSelector(
    (state: RootState) => state.spells,
  );
  const { lastSync: talentsLastSync } = useSelector(
    (state: RootState) => state.talents,
  );
  const { data: sections, lastSync: sectionsLastSync } = useSelector(
    (state: RootState) => state.sections,
  );
  const { lastSync: carouselLastSync } = useSelector(
    (state: RootState) => state.carousel,
  );
  const { lastSync: feedLastSync } = useSelector(
    (state: RootState) => state.hokFeed,
  );
  const { views: sectionViews, status: sectionViewsStatus } = useSelector(
    (state: RootState) => state.sectionViews,
  );

  useEffect(() => {
    if (sectionViewsStatus === "idle" || sectionViewsStatus === "failed") {
      void dispatch(fetchSectionViews());
    }
  }, [dispatch, sectionViewsStatus]);

  useEffect(() => {
    console.log("Central Sync Point: Firing all fetch actions...");
    dispatch(fetchHeroes(heroesLastSync));
    dispatch(fetchEmblems(emblemsLastSync));
    dispatch(fetchEquipment(equipmentLastSync));
    dispatch(fetchRecipeComponents(recipeComponentsLastSync));
    dispatch(fetchSpells(spellsLastSync));
    dispatch(fetchTalents(talentsLastSync));
    dispatch(fetchSections(sectionsLastSync));
    dispatch(fetchCarousel(carouselLastSync));
    dispatch(fetchHokFeed(feedLastSync));
  }, [dispatch]);

  const isInitialLoading =
    !heroesLastSync ||
    !emblemsLastSync ||
    !equipmentLastSync ||
    !recipeComponentsLastSync ||
    !spellsLastSync ||
    !talentsLastSync ||
    !sectionsLastSync ||
    !carouselLastSync;

  return (
    <ScreenContainer withImage>
      {isInitialLoading ? (
        <ScrollView contentContainerStyle={styles.container}>
          <View style={styles.skeletonCarousel} />
          <Text style={styles.loadingText}>جاري التحميل...</Text>
          <View style={styles.skeletonTitle} />
          <SkeletonPlaceholder variant="grid" columns={2} rows={4} />
        </ScrollView>
      ) : (
        <ScrollView
          contentContainerStyle={[
            styles.container,
            {
              paddingBottom: 110 + insets.bottom,
            },
          ]}
        >
          <View style={{ marginTop: 10 }}><FeaturedCarousel /></View>
          <View style={styles.sectionHead}>
            <View style={styles.sectionHeadRight}>
              <View style={styles.sectionRule} />
              <View>
                <Text style={styles.sectionTitle}>استكشف الأقسام</Text>
                <Text style={styles.sectionSub}>كل ما تحتاجه للاحتراف</Text>
              </View>
            </View>
            <View style={styles.viewAll}>
              <Text style={styles.viewAllText}>عرض الكل</Text>
              <Text style={styles.viewAllChevron}>‹</Text>
            </View>
          </View>
          <View style={styles.gridContainer}>
            {sections.map((section) => {
              const viewCount = sectionViews[section.key] || 0;
              return (
                <View key={section.id} style={styles.cardWrapper}>
                  <SectionTile
                    title={decodeUnicodeEscapes(section.title.ar)}
                    imageSource={CARD_IMAGES[section.key]}
                    subtitle={{ heroes: "تعرف على جميع الأبطال", items: "ابنِ أقوى العتاد", emblems: "خصص قدراتك", spells: "اختر تعويذتك المثالية" }[section.key]}
                    onPress={() => {
                      void supabase
                        .rpc("increment_section_view", { p_section_key: section.key })
                        .then(() => undefined, () => undefined);
                      navigation.navigate(section.navigateto as any);
                    }}
                  />
                </View>
              );
            })}
          </View>
          <View style={{ flexDirection: "row-reverse", gap: 10, marginTop: 12 }}>
            {[
              { title: "تيير ليست موسم 16", caption: "TIER LIST", img: require("../assets/images/cards/tier.jpg"), route: "TierList" },
              { title: "أكواد الاسترداد", caption: "REDEEM CODES", img: require("../assets/images/cards/codes.jpg"), route: "RedeemCodes" },
              { title: "مقارنة البيلدات", caption: "BUILD VS", img: require("../assets/images/cards/compare.jpg"), route: "BuildCompare" },
            ].map((c) => (
              <ToolCard
                key={c.route}
                title={c.title}
                caption={c.caption}
                imageSource={c.img}
                onPress={() => navigation.navigate(c.route as any)}
              />
            ))}
          </View>
        </ScrollView>
      )}

    </ScreenContainer>
  );
}

const createStyles = (theme: ThemeColors) =>
  StyleSheet.create({
    container: { paddingHorizontal: 15 },
    title: {
      ...TYPOGRAPHY.h1,
      color: theme.textHighlight,
      writingDirection: "rtl",
      marginBottom: 10,
    },
    sectionHead: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      marginTop: 14,
      marginBottom: 8,
    },
    sectionHeadRight: {
      flexDirection: "row",
      alignItems: "center",
      gap: 8,
    },
    sectionRule: {
      width: 3,
      height: 34,
      borderRadius: 2,
      backgroundColor: theme.primary,
    },
    sectionTitle: {
      fontFamily: APP_FONT.bold,
      fontSize: 17,
      color: theme.textPrimary,
      writingDirection: "rtl",
      textAlign: "right",
    },
    sectionSub: {
      fontFamily: APP_FONT.semibold,
      fontSize: 12.5,
      color: "#CBBFA6",
      writingDirection: "rtl",
      textAlign: "right",
      marginTop: 1,
    },
    viewAll: {
      flexDirection: "row",
      alignItems: "center",
      gap: 4,
    },
    viewAllText: {
      fontFamily: APP_FONT.semibold,
      fontSize: 11.5,
      color: theme.primaryLight,
    },
    viewAllChevron: {
      fontFamily: APP_FONT.bold,
      fontSize: 12,
      color: theme.primaryLight,
    },

    gridContainer: {
      flexDirection: "row-reverse",
      flexWrap: "wrap",
      marginHorizontal: -5,
    },
    cardWrapper: { width: "50%", padding: 5 },
    skeletonCarousel: {
      height: 190,
      borderRadius: 20,
      backgroundColor: theme.skeletonBase ?? theme.surfaceElevated,
      marginTop: 12,
    },
    skeletonTitle: {
      width: 130,
      height: 20,
      borderRadius: 8,
      backgroundColor: theme.skeletonBase ?? theme.surfaceElevated,
      alignSelf: "flex-end",
      marginVertical: 15,
    },
    tierCard: { backgroundColor: theme.surface, borderRadius: 16, borderWidth: 1, borderColor: theme.primary, padding: 16, marginTop: 5 },
    tierCardTitle: { ...TYPOGRAPHY.h4, color: theme.primary, writingDirection: "rtl" },
    tierCardSub: { ...TYPOGRAPHY.bodySmall, color: theme.textSecondary, writingDirection: "rtl", marginTop: 4 },
    loadingText: {
      ...TYPOGRAPHY.bodySmall,
      color: theme.textSecondary,
      textAlign: "center",
      marginTop: 10,
    },
  });

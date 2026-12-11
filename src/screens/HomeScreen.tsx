// src/screens/HomeScreen.tsx

import React, { useEffect, useMemo, useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
} from "react-native";
import { useTheme } from "../context/ThemeContext";
import { ThemeColors } from "../theme/theme";
import { TYPOGRAPHY } from "../theme/typography";
import ScreenContainer from "../components/shared/ScreenContainer";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useSelector, useDispatch } from "react-redux";
import { RootState, AppDispatch } from "../store/store";
import { fetchSections } from "../store/slices/sectionsSlice";
import QuickAccessCard from "../components/home/QuickAccessCard";
import { useNavigation } from "@react-navigation/native";
import { AppNavigationProp } from "../navigation/types";
import AppLoader from "../components/shared/AppLoader";
import { Ionicons } from "@expo/vector-icons";
import Toast from "react-native-toast-message";
import { supabase } from "../lib/supabaseClient";

// استيراد كل الـ actions بتاعة التحميل
import { fetchHeroes } from "../store/slices/heroesSlice";
import { fetchEmblems } from "../store/slices/emblemsSlice";
import { fetchEquipment } from "../store/slices/equipmentSlice";
import { fetchRecipeComponents } from "../store/slices/recipeComponentsSlice";
import { fetchSpells } from "../store/slices/spellsSlice";
import { fetchTalents } from "../store/slices/talentsSlice";
import DailyRewardModal from "../components/home/DailyRewardModal"; // ✨ 1. استيراد المودال الجديد
import { fetchCarousel } from "../store/slices/carouselSlice";
import FeaturedCarousel from "../components/home/FeaturedCarousel";
import { fetchHokFeed } from "../store/slices/hokFeedSlice";
import { decodeUnicodeEscapes } from "../components/heroes/heroData";

export default function HomeScreen() {
  const { theme } = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);
  const insets = useSafeAreaInsets();
  const navigation = useNavigation<AppNavigationProp>();
  const dispatch = useDispatch<AppDispatch>();
  const [isRewardModalVisible, setRewardModalVisible] = useState(false);

  const { session } = useSelector((state: RootState) => state.auth);

  // ✨ 2. سحب بيانات الحدث من Redux
  const dailyEvent = useSelector((state: RootState) =>
    state.events.activeEvents.find((e) => e.event_key === "daily_reward"),
  );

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
  const sectionViews = useSelector(
    (state: RootState) => state.sectionViews.views,
  );

  const recipeState = useSelector((state: RootState) => state.recipeComponents);

  // console.log("Recipe State:", recipeState);

  const handleDailyRewardPress = () => {
    if (session) {
      setRewardModalVisible(true);
    } else {
      Toast.show({
        type: "error",
        text1: "ميزة حصرية للأعضاء",
        text2: "يرجى تسجيل الدخول للحصول على مكافأتك اليومية.",
      });
    }
  };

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
      <AppLoader
        visible={isInitialLoading}
        mode="fullscreen"
        text="جاري تحميل بيانات اللعبة..."
      />

      {!isInitialLoading && (
        <ScrollView
          contentContainerStyle={[
            styles.container,
            {
              paddingBottom: 30 + insets.bottom,
            },
          ]}
        >
          <FeaturedCarousel />
          {/* <Text style={styles.sectionTitle}>المكافأة اليومية</Text> */}
          <TouchableOpacity
            style={styles.rewardCard}
            onPress={handleDailyRewardPress}
          >
            {/* ✨ 3. إضافة البادج الخاص بالحدث */}
            {dailyEvent && (
              <View style={styles.eventBadge}>
                <Text style={styles.eventBadgeText}>
                  {decodeUnicodeEscapes(dailyEvent.badge_text)}
                </Text>
              </View>
            )}
            <Ionicons name="gift" size={35} color={theme.accent} />
            <View style={styles.rewardTextContainer}>
              <Text style={styles.rewardCardText}>
                اضغط هنا للحصول على مكافأتك اليومية
              </Text>
            </View>
          </TouchableOpacity>
          <Text style={styles.sectionTitle}>استكشف اللعبة</Text>
          <View style={styles.gridContainer}>
            {sections.map((section) => {
              const viewCount = sectionViews[section.key] || 0;
              return (
                <View key={section.id} style={styles.cardWrapper}>
                  <QuickAccessCard
                    title={decodeUnicodeEscapes(section.title.ar)}
                    imageUri={section.image_url}
                    viewCount={viewCount}
                    onPress={() => {
                      console.log("▶️ Incrementing view for key:", section.key);
                      supabase
                        .rpc("increment_section_view", {
                          p_section_key: section.key,
                        })
                        .then(({ data, error }) => {
                          if (error) {
                            console.error(
                              "❌ RPC Error increment_section_view:",
                              error,
                            );
                          } else {
                            console.log(
                              "✅ RPC Success: increment_section_view",
                            );
                          }
                        });
                      navigation.navigate(section.navigateto as any);
                    }}
                  />
                </View>
              );
            })}
          </View>
        </ScrollView>
      )}

      {/* ✨ 4. استدعاء المودال الجديد في النهاية */}
      <DailyRewardModal
        visible={isRewardModalVisible}
        onClose={() => setRewardModalVisible(false)}
      />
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
    sectionTitle: {
      ...TYPOGRAPHY.h4,
      color: theme.textPrimary,
      writingDirection: "rtl",
      marginVertical: 15,
    },
    rewardCard: {
      backgroundColor: theme.surface,
      borderRadius: 8,
      padding: 10,
      flexDirection: "row-reverse",
      alignItems: "center",
      borderWidth: 1,
      borderColor: theme.border,
      marginBottom: 15,
      elevation: 2,
      position: "relative", // ✨ للسماح بوضع البادج
    },
    rewardTextContainer: { flex: 1, marginRight: 15 },
    rewardCardText: {
      ...TYPOGRAPHY.h5,
      color: theme.textSecondary,
      // textAlign: "right",
      marginTop: 2,
    },

    // ✨ 5. إضافة ستايلات البادج
    eventBadge: {
      position: "absolute",
      top: -10,
      left: 10,
      backgroundColor: theme.error, // لون أحمر مميز
      paddingHorizontal: 8,
      paddingVertical: 3,
      borderRadius: 12,
      transform: [{ rotate: "-10deg" }],
    },
    eventBadgeText: {
      ...TYPOGRAPHY.caption,
      color: "#FFF",
    },

    gridContainer: {
      flexDirection: "row-reverse",
      flexWrap: "wrap",
      marginHorizontal: -5,
    },
    cardWrapper: { width: "50%", padding: 5 },
  });

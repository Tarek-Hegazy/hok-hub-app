import React, { useEffect, useMemo, useRef } from "react";
import { View, StyleSheet, Text, Animated, FlatList } from "react-native";
import { useNavigation } from "@react-navigation/native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useSelector, useDispatch } from "react-redux";

import { useTheme } from "../context/ThemeContext";
import { ThemeColors } from "../theme/theme";
import SectionCard from "../components/shared/SectionCard";
import { AppNavigationProp } from "../navigation/types";
import { RootState, AppDispatch } from "../store/store";
import ScreenContainer from "../components/shared/ScreenContainer";
import { TYPOGRAPHY } from "../theme/typography";
import AppLoader from "../components/shared/AppLoader";

// استيراد كل الـ actions
import { fetchHeroes } from "../store/slices/heroesSlice";
import { fetchEmblems } from "../store/slices/emblemsSlice";
import { fetchEquipment } from "../store/slices/equipmentSlice";
import { fetchSpells } from "../store/slices/spellsSlice";
import { fetchTalents } from "../store/slices/talentsSlice";
import { fetchSections } from "../store/slices/sectionsSlice";

const HeroesScreen = () => {
  const navigation = useNavigation<AppNavigationProp>();
  const insets = useSafeAreaInsets();
  const dispatch = useDispatch<AppDispatch>();
  const { theme } = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);

  const scrollY = useRef(new Animated.Value(0)).current;
  const handleScroll = Animated.event(
    [{ nativeEvent: { contentOffset: { y: scrollY } } }],
    { useNativeDriver: true },
  );

  const { lastSync: heroesLastSync } = useSelector(
    (state: RootState) => state.heroes,
  );
  const { lastSync: emblemsLastSync } = useSelector(
    (state: RootState) => state.emblems,
  );
  const { lastSync: equipmentLastSync } = useSelector(
    (state: RootState) => state.equipment,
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

  useEffect(() => {
    dispatch(fetchHeroes(heroesLastSync));
    dispatch(fetchEmblems(emblemsLastSync));
    dispatch(fetchEquipment(equipmentLastSync));
    dispatch(fetchSpells(spellsLastSync));
    dispatch(fetchTalents(talentsLastSync));
    dispatch(fetchSections(sectionsLastSync));
  }, [dispatch]);

  const isInitialLoading = !heroesLastSync || !sectionsLastSync;

  return (
    <ScreenContainer withImage>
      <AppLoader
        visible={isInitialLoading}
        mode="fullscreen"
        text="جاري تحميل بيانات اللعبة..."
      />

      {!isInitialLoading && (
        <Animated.FlatList
          data={sections}
          keyExtractor={(item) => item.id}
          onScroll={handleScroll}
          scrollEventThrottle={16}
          contentContainerStyle={[
            styles.container,
            { paddingTop: insets.top, paddingBottom: insets.bottom + 80 },
          ]}
          renderItem={({ item, index }) => (
            <SectionCard
              title={item.title.ar}
              imageUri={item.image_url}
              onPress={() => navigation.navigate(item.navigateto as any)}
              index={index}
              scrollY={scrollY}
            />
          )}
        />
      )}
    </ScreenContainer>
  );
};

export default HeroesScreen;

const createStyles = (theme: ThemeColors) =>
  StyleSheet.create({
    container: {
      flexGrow: 1,
      paddingHorizontal: 20,
    },
  });

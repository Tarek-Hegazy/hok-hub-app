// src/screens/ExploreMoreScreen.tsx
//
// «استكشف المزيد»: الصفحة الكاملة اللي بيوصلها سهم «عرض المزيد» من الرئيسية.
// فيها الأربعة الأساسيين (الأبطال، المعدات، التحديثات، تصويت الأبطال) بنفس
// شكل كروت الرئيسية، وبعدهم كارت «اللعبة» اللي بيتحمّل من ملفه المستقل.
//
// أي ميزة جديدة في التطبيق المفروض تظهر هنا: ضيفها في EXPLORE_ITEMS تحت وخلاص.

import React, { useMemo } from "react";
import { ScrollView, StyleSheet, Text, View } from "react-native";
import { useNavigation } from "@react-navigation/native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useTheme } from "../context/ThemeContext";
import { ThemeColors } from "../theme/theme";
import { APP_FONT, TYPE } from "../theme/typography";
import { SPACING } from "../theme/layout";
import CustomHeader from "../components/shared/CustomHeader";
import SectionTile from "../components/home/SectionTile";
import GameInfoPlaceholder from "../components/explore/GameInfoPlaceholder";

// الأربعة الأساسيين. الترتيب هو ترتيب العرض (يمين لليسار، اتنين في السطر).
const EXPLORE_ITEMS = [
  {
    key: "heroes",
    title: "الأبطال",
    subtitle: "تعرف على جميع الأبطال",
    route: "HeroesList",
    img: require("../assets/images/cards/heroes.jpg"),
  },
  {
    key: "items",
    title: "المعدات",
    subtitle: "ابنِ أقوى العتاد",
    route: "ItemsList",
    img: require("../assets/images/cards/items.jpg"),
  },
  {
    key: "updates",
    title: "التحديثات",
    subtitle: "جديد الموسم",
    route: "Updates",
    img: require("../assets/images/cards/season.jpg"),
  },
  {
    key: "vote",
    title: "تصويت الأبطال",
    subtitle: "صوّت لأبطالك",
    route: "HeroRanking",
    img: require("../assets/images/cards/tier.jpg"),
  },
];

export default function ExploreMoreScreen() {
  const { theme } = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);
  const insets = useSafeAreaInsets();
  const navigation = useNavigation<any>();

  return (
    <View style={styles.root}>
      <CustomHeader title="استكشف المزيد" subtitle="كل حاجة في التطبيق" canGoBack />
      <ScrollView
        contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + SPACING.xxl }]}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.grid}>
          {EXPLORE_ITEMS.map((item) => (
            <View key={item.key} style={styles.cell}>
              <SectionTile
                title={item.title}
                subtitle={item.subtitle}
                imageSource={item.img}
                onPress={() => navigation.navigate(item.route)}
              />
            </View>
          ))}
        </View>

        <Text style={styles.sectionLabel}>اللعبة</Text>
        <GameInfoPlaceholder />
      </ScrollView>
    </View>
  );
}

const createStyles = (theme: ThemeColors) =>
  StyleSheet.create({
    root: { flex: 1, backgroundColor: theme.background },
    content: { paddingHorizontal: SPACING.md, gap: SPACING.md },
    grid: { flexDirection: "row-reverse", flexWrap: "wrap", marginHorizontal: -5 },
    cell: { width: "50%", padding: 5 },
    sectionLabel: {
      fontFamily: APP_FONT.bold,
      fontSize: TYPE.sub,
      color: theme.textPrimary,
      writingDirection: "rtl",
      textAlign: "right",
      marginTop: SPACING.xs,
    },
  });

// src/screens/ExploreMoreScreen.tsx
//
// «استكشف المزيد»: الصفحة الكاملة اللي بيوصلها سهم «عرض المزيد» من الرئيسية.
// فيها الأربعة الأساسيين (الأبطال، المعدات، التحديثات، تصويت الأبطال) بنفس
// شكل كروت الرئيسية، وبعدهم كارت «اللعبة» اللي بيتحمّل من ملفه المستقل.
//
// أي ميزة جديدة في التطبيق المفروض تظهر هنا: ضيفها في EXPLORE_ITEMS تحت وخلاص.

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { ScrollView, StyleSheet, Text, View, ImageSourcePropType } from "react-native";
import { useNavigation } from "@react-navigation/native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useTheme } from "../context/ThemeContext";
import { ThemeColors } from "../theme/theme";
import { APP_FONT, TYPE } from "../theme/typography";
import { SPACING } from "../theme/layout";
import CustomHeader from "../components/shared/CustomHeader";
import SectionTile from "../components/home/SectionTile";
import { fetchHomeSections, HomeSection } from "../services/homeSections";
import { getItem, setItem } from "../lib/offlineStore";
import { useNetworkStatus } from "../hooks/useNetworkStatus";
import useUiStrings from "../hooks/useUiStrings";
import LoadErrorState from "../components/shared/LoadErrorState";

// الأربعة الأساسيين. الترتيب هو ترتيب العرض (يمين لليسار، اتنين في السطر).
const EXPLORE_ITEMS = [
  {
    key: "heroes",
    title: "الأبطال",
    subtitle: "تعرف على الأبطال",
    route: "HeroesList",
    img: require("../assets/images/cards/heroes.webp"),
  },
  {
    key: "items",
    title: "المعدات",
    subtitle: "ابنِ أقوى العتاد",
    route: "ItemsList",
    img: require("../assets/images/cards/items.webp"),
  },
  {
    key: "spells",
    title: "التعويذات",
    subtitle: "اختر تعويذاتك",
    route: "SpellsList",
    img: require("../assets/images/cards/spells.jpg"),
  },
  {
    key: "emblems",
    title: "الأركانا",
    subtitle: "خصص قدراتك",
    route: "EmblemsList",
    img: require("../assets/images/cards/emblems.webp"),
  },
  {
    key: "counter",
    title: "كونتر التيم",
    subtitle: "مين يغلب تيم الخصم",
    route: "Counter",
    img: require("../assets/images/cards/counter.webp"),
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

// صور كروت «استكشف المزيد» مربوطة بمفتاح القسم (الظهور والترتيب من home_sections).
const EXPLORE_ART: Record<string, ImageSourcePropType> = {
  heroes: require("../assets/images/cards/heroes.webp"),
  items: require("../assets/images/cards/items.webp"),
  spells: require("../assets/images/cards/spells.jpg"),
  emblems: require("../assets/images/cards/emblems.webp"),
  updates: require("../assets/images/cards/season.jpg"),
  vote: require("../assets/images/cards/tier.jpg"),
  counter: require("../assets/images/cards/counter.webp"),
  // «شحن»: لحد ما طارق يبعت صورة الكارت، بنستخدم فن الأكواد الموجود
  // (نفس عيلة الكروت) — مش صورة جديدة ومش اختراع.
  store: require("../assets/images/cards/codes.webp"),
  // تير ليست وأكواد الاسترداد نزلوا من الرئيسية لأرشيف «عرض المزيد».
  tier: require("../assets/images/cards/tier.jpg"),
  codes: require("../assets/images/cards/codes.webp"),
  patches: require("../assets/images/cards/season.jpg"),
};

const HOME_SECTIONS_CACHE_KEY = "home:sections";

const EXPLORE_STRINGS: Record<string, string> = {
  "explore.title": "استكشف المزيد",
  "explore.sub": "كل حاجة في التطبيق",
  "explore.more_soon": "سيتم إضافة المزيد مع الوقت",
};

export default function ExploreMoreScreen() {
  const { theme } = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);
  const insets = useSafeAreaInsets();
  const navigation = useNavigation<{ navigate: (name: string, params?: object) => void }>();
  const strings = useUiStrings(EXPLORE_STRINGS);
  const [rows, setRows] = useState<HomeSection[]>([]);
  const [loadError, setLoadError] = useState<string | null>(null);
  const isConnected = useNetworkStatus();

  // كاش-فيرست: نفس كاش أقسام الرئيسية. الشاشة عندها قايمة افتراضية مدمجة
  // أصلًا، فمفيش سبب تعرض «تعذر التحميل» أوفلاين — بتعرض المحفوظ أو الافتراضي.
  const load = useCallback(async () => {
    const cached = await getItem<HomeSection[]>(HOME_SECTIONS_CACHE_KEY);
    if (cached && cached.length > 0) setRows((current) => (current.length ? current : cached));
    const result = await fetchHomeSections();
    if (!result.error) {
      setRows(result.data);
      setLoadError(null);
      if (result.data.length > 0) void setItem(HOME_SECTIONS_CACHE_KEY, result.data);
      return;
    }
    // فشل الشبكة: بنسيب المحفوظ/الافتراضي زي ما هو، ومفيش شاشة خطأ.
    setLoadError(null);
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  // اللي جاي من الجدول الأول؛ لو الجدول لسه فاضي بنعرض القايمة الافتراضية.
  const items = useMemo(() => {
    const fromDb = rows.filter((section) => section.scope === "explore" && section.is_visible);
    if (fromDb.length > 0) {
      const list = fromDb.map((section) => ({
        key: section.key,
        title: section.title_ar,
        subtitle: section.subtitle_ar ?? "",
        route: section.route,
        img: EXPLORE_ART[section.key.replace("explore.", "")] ?? EXPLORE_ART.heroes,
      }));
      // كل كارت هنا من home_sections (ظهور + ترتيب)، مفيش كارت ثابت في الكود.
      return list;
    }
    return EXPLORE_ITEMS;
  }, [rows]);

  return (
    <View style={styles.root}>
      <CustomHeader title={strings["explore.title"]} subtitle={strings["explore.sub"]} canGoBack />
      <ScrollView
        contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + SPACING.xxl }]}
        showsVerticalScrollIndicator={false}
      >
        {loadError ? (
          <LoadErrorState
            message="تعذر تحميل الأقسام."
            offline={isConnected === false}
            onRetry={() => void load()}
          />
        ) : (
          <View style={styles.grid}>
            {items.map((item) => (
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
        )}

        <View style={styles.divider} />
        <Text style={styles.moreSoon}>{strings["explore.more_soon"]}</Text>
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
    divider: { height: 1, marginTop: 6, marginBottom: 2, backgroundColor: theme.goldHairline },
    sectionHead: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: SPACING.sm,
      marginTop: SPACING.sm,
    },
    sectionRule: { width: 3, height: 26, borderRadius: 2, backgroundColor: theme.primary },
    moreSoon: {
      fontFamily: APP_FONT.regular,
      fontSize: TYPE.label,
      color: theme.textSecondary,
      textAlign: "center",
      writingDirection: "rtl",
      marginTop: SPACING.sm,
    },
    sectionTitle: {
      fontFamily: APP_FONT.bold,
      fontSize: TYPE.sub,
      color: theme.textPrimary,
      writingDirection: "rtl",
      textAlign: "right",
    },
    sectionLabel: {
      fontFamily: APP_FONT.bold,
      fontSize: TYPE.sub,
      color: theme.textPrimary,
      writingDirection: "rtl",
      textAlign: "right",
      marginTop: SPACING.xs,
    },
  });

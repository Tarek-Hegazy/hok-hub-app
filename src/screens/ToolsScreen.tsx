// src/screens/ToolsScreen.tsx
//
// تاب «الأدوات» — «أدوات المحترفين»: كروت، كل كارت فيه صورة من اللعبة نفسها،
// واسم الأداة، وسطر واحد بيقول بتعمل إيه. الضغط بيفتح الأداة.
//
// الصور مش رسوم: بورتريهات أبطال ومعدات وأركانا حقيقية من نفس الداتا اللي
// الشاشات بتقرا منها. الكارت اللي مالوش صورة صادقة بيبان بخلفية سادة بدل
// ما نحطّ صورة تزويق.
//
// الشحن مش هنا — بقى صف في «استكشف الأقسام».

import React, { useEffect, useMemo } from "react";
import { ScrollView, StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { useDispatch, useSelector } from "react-redux";
import { useNavigation } from "@react-navigation/native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";

import { AppNavigationProp } from "../navigation/types";
import { AppDispatch, RootState } from "../store/store";
import { fetchHeroes } from "../store/slices/heroesSlice";
import { fetchEquipment } from "../store/slices/equipmentSlice";
import { fetchEmblems } from "../store/slices/emblemsSlice";
import { fetchTalents } from "../store/slices/talentsSlice";
import { APP_FONT, TYPE } from "../theme/typography";
import { BORDER, RADIUS, SPACING, TAB_BAR_HEIGHT } from "../theme/layout";
import { ThemeColors } from "../theme/theme";
import { useTheme } from "../context/ThemeContext";
import PageHeader from "../components/shared/PageHeader";
import ToolArt from "../components/tools/ToolArt";
import useUiStrings from "../hooks/useUiStrings";

type ToolCard = {
  key: string;
  title: string;
  subtitle: string;
  route: string;
  params?: object;
};

/** الترتيب اللي طارق كتبه بالحرف. */
const TOOLS: ToolCard[] = [
  {
    key: "hero",
    title: "كونتر الهيرو",
    subtitle: "اختر بطل تعرف مين يغلبه وإزاي تلعب ضده.",
    route: "HeroCounter",
  },
  {
    key: "team",
    title: "كونتر التيم",
    subtitle: "اختر تيم تعرف إزاي تكونتره.",
    route: "Counter",
    params: { mode: "one" },
  },
  {
    key: "versus",
    title: "المواجهة",
    subtitle: "اختر فريقين تعرف مين نسبته أعلى وإيه النصايح.",
    route: "Counter",
    params: { mode: "two" },
  },
  {
    key: "equip",
    title: "كونتر المعدات",
    subtitle: "اختر بيلد تعرف إيه اللي بيكسره.",
    route: "EquipmentCounter",
  },
  {
    key: "sim",
    title: "محاكاة البيلد",
    subtitle: "اختر بطل ومعدات تعرف تأثيرها عليه وعلى إحصائياته.",
    route: "BuildCompare",
    params: { initialTab: "sim" },
  },
  {
    key: "compare",
    title: "مقارنة البيلدات",
    subtitle: "اختر بيلدين تعرف أيهما أفضل وأنسب.",
    route: "BuildCompare",
    params: { initialTab: "compare" },
  },
  {
    key: "arcana",
    title: "حاسبة الأركانا",
    subtitle: "ركّب صفحة أركانا وشوف مجموع الستات وإيه اللي ضايع على الفاضي.",
    route: "EmblemCalculator",
  },
];

const TOOLS_STRINGS: Record<string, string> = {
  "tools.title": "الأدوات",
  "tools.head": "أدوات المحترفين",
  "tools.sub": "كل أداة بتفتح على شاشتها",
};

export default function ToolsScreen() {
  const { theme } = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);
  const insets = useSafeAreaInsets();
  const navigation = useNavigation<AppNavigationProp>();
  // كل كارت بيحمل شاشته وباراميترزها مع بعض، فبنستخدم نداءً واحد عام.
  const open = navigation as unknown as { navigate: (route: string, params?: object) => void };
  const strings = useUiStrings(TOOLS_STRINGS);
  const dispatch = useDispatch<AppDispatch>();

  const heroes = useSelector((state: RootState) => state.heroes.data);
  const equipment = useSelector((state: RootState) => state.equipment.data);
  const talents = useSelector((state: RootState) => state.talents.data);
  const emblems = useSelector((state: RootState) => state.emblems.data);

  useEffect(() => {
    if (heroes.length === 0) void dispatch(fetchHeroes(null));
    if (equipment.length === 0) void dispatch(fetchEquipment(null));
    if (talents.length === 0) void dispatch(fetchTalents(null));
    if (emblems.length === 0) void dispatch(fetchEmblems(null));
  }, [dispatch, heroes.length, equipment.length, talents.length, emblems.length]);

  const heroArt = useMemo(
    () => heroes.map((hero) => hero.image_url).filter((uri): uri is string => Boolean(uri)),
    [heroes],
  );
  const itemArt = useMemo(
    () => equipment.map((item) => item.image_url).filter((uri): uri is string => Boolean(uri)),
    [equipment],
  );
  const arcanaArt = useMemo(() => {
    const talentIcons = talents
      .filter((talent) => Boolean(talent.arcana_color))
      .map((talent) => talent.icon_url)
      .filter((uri): uri is string => Boolean(uri));
    if (talentIcons.length > 0) return talentIcons;
    return emblems.map((emblem) => emblem.icon_url).filter((uri): uri is string => Boolean(uri));
  }, [talents, emblems]);

  /** شكل صورة كل كارت: صفوف من صور حقيقية. */
  const artFor = (key: string): (string | null | undefined)[][] => {
    const hero = (index: number) => heroArt[index % Math.max(1, heroArt.length)];
    const item = (index: number) => itemArt[index % Math.max(1, itemArt.length)];
    const arcana = (index: number) => arcanaArt[index % Math.max(1, arcanaArt.length)];
    switch (key) {
      case "hero":
        // بطل قدام بطل.
        return [[hero(0), hero(1)]];
      case "team":
        // تشكيلة خماسية.
        return [[hero(2), hero(3), hero(4)], [hero(5), hero(6)]];
      case "versus":
        // فريقين: تلاتة فوق وتلاتة تحت.
        return [[hero(7), hero(8), hero(9)], [hero(10), hero(11), hero(12)]];
      case "equip":
        // معدات بتكسّر معدات.
        return [[item(6), item(7)], [item(8), item(9)]];
      case "sim":
        // بطل + معدات.
        return [[hero(13), item(0), item(1)]];
      case "compare":
        // معدات قدام معدات.
        return [[item(2), item(3)], [item(4), item(5)]];
      case "arcana":
        return [[arcana(0), arcana(1)], [arcana(2), arcana(3)]];
      default:
        return [];
    }
  };

  return (
    <View style={styles.root}>
      <PageHeader title={strings["tools.title"]} />

      <ScrollView
        contentContainerStyle={[
          styles.content,
          { paddingBottom: insets.bottom + TAB_BAR_HEIGHT + 24 },
        ]}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.sectionHead}>
          <View style={styles.sectionRule} />
          <View style={styles.sectionText}>
            <Text style={styles.sectionTitle}>{strings["tools.head"]}</Text>
            <Text style={styles.sectionSub}>{strings["tools.sub"]}</Text>
          </View>
        </View>

        {TOOLS.map((tool) => (
          <TouchableOpacity
            key={tool.key}
            activeOpacity={0.88}
            accessibilityRole="button"
            accessibilityLabel={tool.title}
            style={styles.card}
            onPress={() => open.navigate(tool.route, tool.params)}
          >
            <ToolArt rows={artFor(tool.key)} />
            <View style={styles.cardText}>
              <Text style={styles.cardTitle} numberOfLines={1}>
                {tool.title}
              </Text>
              <Text style={styles.cardSubtitle} numberOfLines={2}>
                {tool.subtitle}
              </Text>
            </View>
            <Ionicons name="chevron-back" size={15} color={theme.textMuted} />
          </TouchableOpacity>
        ))}
      </ScrollView>
    </View>
  );
}

const createStyles = (theme: ThemeColors) =>
  StyleSheet.create({
    root: { flex: 1, backgroundColor: theme.background },
    content: { paddingHorizontal: SPACING.md + 3, gap: SPACING.sm + 2 },
    sectionHead: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: SPACING.sm,
      marginTop: SPACING.xs,
      marginBottom: 2,
    },
    sectionRule: { width: 3, height: 30, borderRadius: 2, backgroundColor: theme.primary },
    sectionText: { flex: 1, alignItems: "flex-end" },
    sectionTitle: {
      fontFamily: APP_FONT.bold,
      fontSize: TYPE.sub,
      color: theme.textPrimary,
      textAlign: "right",
      writingDirection: "rtl",
    },
    sectionSub: {
      fontFamily: APP_FONT.regular,
      fontSize: TYPE.label,
      color: theme.textSecondary,
      textAlign: "right",
      writingDirection: "rtl",
      marginTop: 2,
    },
    card: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: SPACING.md,
      padding: SPACING.sm + 2,
      minHeight: 108,
      borderRadius: RADIUS.card,
      borderWidth: BORDER.hairline,
      borderColor: theme.goldHairline,
      backgroundColor: theme.card,
    },
    cardText: { flex: 1, alignItems: "flex-end" },
    cardTitle: {
      fontFamily: APP_FONT.bold,
      fontSize: TYPE.sub,
      color: theme.textPrimary,
      textAlign: "right",
      writingDirection: "rtl",
    },
    cardSubtitle: {
      fontFamily: APP_FONT.regular,
      fontSize: TYPE.label,
      color: theme.textSecondary,
      textAlign: "right",
      writingDirection: "rtl",
      marginTop: 4,
      lineHeight: 19,
    },
  });

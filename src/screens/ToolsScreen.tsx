// src/screens/ToolsScreen.tsx
//
// تاب «الأدوات» — هيدر ثابت «أدوات المحترفين» + وصفه، وتحته كروت قصيرة
// (صورة فوق، اسم، وصف في سطرين) في شبكة اتنين في السطر، والستة/السبعة
// كروت يبانوا من غير سكرول.
//
// الصور من أصول اللعبة نفسها (بورتريهات أبطال، أيقونات معدات، أيقونات
// أركانا) — مفيش رسوم.

import React, { useEffect, useMemo } from "react";
import { ScrollView, StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { useDispatch, useSelector } from "react-redux";
import { useNavigation } from "@react-navigation/native";
import { incrementView } from "../lib/viewCounters";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { AppNavigationProp } from "../navigation/types";
import { AppDispatch, RootState } from "../store/store";
import { fetchHeroes } from "../store/slices/heroesSlice";
import { fetchEquipment } from "../store/slices/equipmentSlice";
import { fetchEmblems } from "../store/slices/emblemsSlice";
import { fetchTalents } from "../store/slices/talentsSlice";
import { APP_FONT, TYPE } from "../theme/typography";
import { RADIUS, SPACING, TAB_BAR_HEIGHT } from "../theme/layout";
import { ThemeColors } from "../theme/theme";
import { useTheme } from "../context/ThemeContext";
import ToolArtMark, { ToolArtKey } from "../components/tools/ToolArtMark";
import PageHeader from "../components/shared/PageHeader";
import useUiStrings from "../hooks/useUiStrings";

type ToolCard = {
  key: string;
  title: string;
  subtitle: string;
  route: string;
  params?: object;
};

/** الترتيب اللي طارق كتبه بالحرف. */
/** مسمّاة كمان لشاشة الأدمن (عدادات الأدوات). */
export const TOOLS: ToolCard[] = [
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
    route: "CounterTeam",
  },
  {
    key: "versus",
    title: "المواجهة",
    subtitle: "اختر فريقين تعرف مين نسبته أعلى.",
    route: "CounterVersusPicker",
  },
  {
    key: "equip",
    title: "كونتر المعدات",
    subtitle: "اختر بيلد تعرف إيه اللي بيكسره.",
    route: "EquipmentCounter",
  },
  {
    key: "sim",
    title: "محاكي البيلد",
    subtitle: "اختر بطل ومعدات تعرف تأثيرها عليه.",
    route: "BuildSimulator",
  },
  {
    key: "compare",
    title: "مقارنة البيلدات",
    subtitle: "اختر بيلدين تعرف أيهما أفضل.",
    route: "BuildCompare",
  },
  {
    key: "arcana",
    title: "حاسبة الأركانا",
    subtitle: "ركّب صفحة أركانا وشوف المجاميع.",
    route: "EmblemCalculator",
  },
];

const TOOLS_STRINGS: Record<string, string> = {
  "tools.title": "أدوات المحترفين",
  "tools.sub": "كل أداة بتفتح على شاشتها",
};

export default function ToolsScreen() {
  const { theme } = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);
  const insets = useSafeAreaInsets();
  const navigation = useNavigation<AppNavigationProp>();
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

  return (
    <View style={styles.root}>
      {/* هيدر الشاشة الفعلي — نفس PageHeader بتاع تاب الأحداث: عنوان + سطر
          فرعي، ثابتين فوق ومش بيسكرولوا مع الكروت، ومفيش شرطة ذهبية جانبه. */}
      <PageHeader title={strings["tools.title"]} subtitle={strings["tools.sub"]} />

      <ScrollView
        contentContainerStyle={[
          styles.content,
          { paddingBottom: insets.bottom + TAB_BAR_HEIGHT + SPACING.md },
        ]}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.grid}>
          {TOOLS.map((tool) => {
            // محاكي البيلد هو الكارت اللي العنوان فيه على الصورة (اتجاه اتوافق
            // عليه ٢٥ ديسمبر) — الباقي على نفس الشكل لحد ما يتعمّم.
            const floatingTitle = true;
            return (
              <TouchableOpacity
                key={tool.key}
                activeOpacity={0.9}
                accessibilityRole="button"
                accessibilityLabel={tool.title}
                style={styles.cardCell}
                onPress={() => {
                  // كل أداة ليها عدادها، محلي وبيتبعت مع الطلب اليومي.
                  incrementView(`tool_${tool.key}`);
                  open.navigate(tool.route, tool.params);
                }}
              >
                {/* كارت حقيقي: سطح أفتح من خلفية الشاشة + بوردر هايرلاين + حواف
                  مدورة، والصورة محبوسة جوه حدوده. */}
                <View style={styles.card}>
                  <View style={styles.artWrap}>
                    <ToolArtMark tool={tool.key as ToolArtKey} aspect={1000 / 750} />
                    {/* العنوان على الصورة نفسها (زي كروت الأقسام): الكارت بيقصر
                      ومفيش شريط عنوان لوحده تحت الصورة. */}
                    {floatingTitle ? (
                      <View pointerEvents="none" style={styles.artTitleWrap}>
                        <Text style={styles.artTitle} numberOfLines={1}>
                          {tool.title}
                        </Text>
                      </View>
                    ) : null}
                  </View>
                  {/* هايلايت داخلي رفيع من فوق = إحساس بالعمق من غير شادو تقيل. */}
                  <View pointerEvents="none" style={styles.cardInnerLight} />
                  <View style={styles.cardText}>
                    {floatingTitle ? null : (
                      <Text style={styles.cardTitle} numberOfLines={1}>
                        {tool.title}
                      </Text>
                    )}
                    <Text style={styles.cardSubtitle} numberOfLines={2}>
                      {tool.subtitle}
                    </Text>
                  </View>
                </View>
              </TouchableOpacity>
            );
          })}
        </View>
      </ScrollView>
    </View>
  );
}

const createStyles = (theme: ThemeColors) =>
  StyleSheet.create({
    root: { flex: 1, backgroundColor: theme.background },
    content: { paddingHorizontal: SPACING.lg + 4, paddingTop: SPACING.sm },
    // ٣ في السطر: ٧ كروت = ٣ صفوف، فكلهم يبانوا من غير سكرول (طلب طارق).
    grid: { flexDirection: "row-reverse", flexWrap: "wrap", marginHorizontal: -7 },
    // نسخة (ب): ٢ في السطر لكل السبعة، والسابع (حاسبة الأركانا) يقعد لوحده
    // في الصف الأخير بنفس عرض أي كارت — مش بعرض كامل ومش كارت أفقي.
    cardCell: {
      width: "50%",
      // حشو رأسي ٢ بدل ٤: ٤ صفوف × ٤px = ١٦px اتوفّرت عشان الكارت السابع
      // يدخل جوّه شاشة ٨٤٤ من غير سكرول (قياس ٢٥ ديسمبر).
      paddingVertical: 7,
      paddingHorizontal: 7,
    },
    card: {
      backgroundColor: theme.surfaceElevated,
      borderRadius: RADIUS.md,
      // نفس حدود كارت «استكشف الأقسام» بالحرف: 1px بلون goldRim ونفس الاستدارة.
      borderWidth: 1,
      borderColor: theme.goldRim,
      overflow: "hidden",
    },
    cardInnerLight: {
      position: "absolute",
      top: 0,
      left: 0,
      right: 0,
      height: 1,
      backgroundColor: theme.goldHairline,
    },
    artWrap: { position: "relative" },

    artTitleWrap: {
      position: "absolute",
      left: 8,
      right: 8,
      bottom: 4,
      alignItems: "flex-end",
    },

    artTitle: {
      // نص فوق فن: لون فاتح ثابت في الوضعين. goldBright في اللايت بني غامق
      // فالعنوان كان بيختفي على الصورة (شكوى طارق ٢٥ ديسمبر).
      color: theme.onImageBright,
      fontFamily: APP_FONT.bold,
      fontSize: TYPE.label + 2,
      textAlign: "right",
      writingDirection: "rtl",
      textShadowColor: "rgba(0,0,0,0.85)",
      textShadowOffset: { width: 0, height: 1 },
      textShadowRadius: 7,
    },

    cardText: {
      paddingHorizontal: SPACING.sm,
      paddingTop: SPACING.xs,
      paddingBottom: SPACING.sm - 2,
    },
    cardTitle: {
      fontFamily: APP_FONT.bold,
      fontSize: 12.5,
      color: theme.textPrimary,
      textAlign: "right",
      writingDirection: "rtl",
    },
    cardSubtitle: {
      marginTop: 4,
      minHeight: 36,
      fontFamily: APP_FONT.regular,
      fontSize: 12.5,
      lineHeight: 18,
      color: theme.textSecondary,
      textAlign: "right",
      writingDirection: "rtl",
    },
  });

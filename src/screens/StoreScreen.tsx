// src/screens/StoreScreen.tsx
//
// تاب «الشحن»: شاشة دخول بكروت — مواقع معتمدة، وموزعين معتمدين.
// مفيش أي حاجة عن بيع أو عرض الحسابات هنا، ومفيش أي دفع جوه التطبيق:
// الزرار بيفتح الموقع الرسمي في المتصفح الخارجي.

import React, { useMemo } from "react";
import { ScrollView, StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { useNavigation } from "@react-navigation/native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { LinearGradient } from "expo-linear-gradient";
import { Ionicons } from "@expo/vector-icons";

import { AppNavigationProp } from "../navigation/types";
import { APP_FONT } from "../theme/typography";
import { BORDER, RADIUS, SPACING, TAB_BAR_HEIGHT } from "../theme/layout";
import { ThemeColors } from "../theme/theme";
import { useTheme } from "../context/ThemeContext";
import PageHeader from "../components/shared/PageHeader";
import useUiStrings from "../hooks/useUiStrings";
import { TOP_UP_SITES } from "../lib/topUpLinks";

const STORE_STRINGS: Record<string, string> = {
  "store.title": "الشحن",
  "store.lead": "اشحن شداتك من مصادر معتمدة، من غير ما تسيب التطبيق.",
  "store.sites_title": "عروض الشحن من المواقع المعتمدة",
  "store.sites_desc": "مواقع رسمية موثوقة — بتتفتح في المتصفح بره التطبيق",
  "store.dist_title": "عروض الشحن من الموزعين المعتمدين",
  "store.dist_desc": "موزعين عرب بنراجعهم واحد واحد قبل ما يظهروا هنا",
  "store.dist_note": "فاضية دلوقتي — بنستقبل طلبات الاعتماد",
  "store.how_title": "إزاي بتشحن؟",
  "store.disclaimer": "تطبيق مجتمع غير رسمي وغير تابع لـ Tencent",
};

export default function StoreScreen() {
  const { theme } = useTheme();
  const strings = useUiStrings(STORE_STRINGS);
  const navigation = useNavigation<AppNavigationProp>();
  const insets = useSafeAreaInsets();
  const styles = useMemo(() => createStyles(theme), [theme]);

  return (
    <View style={styles.safeArea}>
      <PageHeader
        title={strings["store.title"]}
        leading={
          <TouchableOpacity
            onPress={() => navigation.goBack()}
            accessibilityRole="button"
            accessibilityLabel="رجوع"
            hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
          >
            <Ionicons name="chevron-forward" size={26} color={theme.primaryFill} />
          </TouchableOpacity>
        }
      />

      <ScrollView
        contentContainerStyle={[
          styles.content,
          { paddingBottom: insets.bottom + TAB_BAR_HEIGHT + 28 },
        ]}
        showsVerticalScrollIndicator={false}
      >
        <Text style={styles.lead}>{strings["store.lead"]}</Text>

        <TouchableOpacity
          style={styles.tile}
          activeOpacity={0.9}
          onPress={() => navigation.navigate("TopUpSites")}
        >
          <LinearGradient
            colors={[theme.primary + "3D", theme.card]}
            start={{ x: 0.9, y: 0 }}
            end={{ x: 0.15, y: 1 }}
            style={StyleSheet.absoluteFillObject}
            pointerEvents="none"
          />
          <View style={styles.tileHead}>
            <View style={styles.ring}>
              <Ionicons name="globe-outline" size={23} color={theme.primary} />
            </View>
            <View style={styles.tileInfo}>
              <Text style={styles.tileTitle}>{strings["store.sites_title"]}</Text>
            </View>
            <Ionicons name="chevron-back" size={15} color={theme.primary} />
          </View>
          <Text style={styles.tileDesc}>{strings["store.sites_desc"]}</Text>
          <View style={styles.badges}>
            {TOP_UP_SITES.map((site) => (
              <View key={site.id} style={styles.badge}>
                <Text style={styles.badgeText}>{site.name}</Text>
              </View>
            ))}
          </View>
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.tile}
          activeOpacity={0.9}
          onPress={() => navigation.navigate("TopUpSites", { initialTab: "distributors" })}
        >
          <View style={styles.tileHead}>
            <View style={styles.ring}>
              <Ionicons name="bag-handle-outline" size={23} color={theme.primary} />
            </View>
            <View style={styles.tileInfo}>
              <Text style={styles.tileTitle}>{strings["store.dist_title"]}</Text>
            </View>
            <Ionicons name="chevron-back" size={15} color={theme.primary} />
          </View>
          <Text style={styles.tileDesc}>{strings["store.dist_desc"]}</Text>
          <View style={styles.rowNote}>
            <View style={styles.dot} />
            <Text style={styles.rowNoteText}>{strings["store.dist_note"]}</Text>
          </View>
        </TouchableOpacity>

        <View style={styles.card}>
          <Text style={styles.cardTitle}>{strings["store.how_title"]}</Text>
          <View style={styles.stepRow}>
            <View style={styles.stepNumber}>
              <Text style={styles.stepNumberText}>1</Text>
            </View>
            <Text style={styles.stepText}>اختار الموقع المعتمد اللي يناسبك.</Text>
          </View>
          <View style={styles.stepRow}>
            <View style={styles.stepNumber}>
              <Text style={styles.stepNumberText}>2</Text>
            </View>
            <Text style={styles.stepText}>بتتفتح صفحة الموقع في المتصفح بره التطبيق.</Text>
          </View>
          <View style={styles.stepRow}>
            <View style={styles.stepNumber}>
              <Text style={styles.stepNumberText}>3</Text>
            </View>
            <Text style={styles.stepText}>
              بتدخل ID بتاعك وتشحن من عندهم — مفيش أي دفع جوه التطبيق.
            </Text>
          </View>
        </View>

        <View style={styles.info}>
          <Text style={styles.infoTitle}>إزاي بنختار المواقع؟</Text>
          <Text style={styles.infoLine}>
            موقع رسمي أو موزّع معتمد بس، وبنراجع أي موزّع قبل ما يظهر هنا.
          </Text>
        </View>

        <Text style={styles.disclaimer}>{strings["store.disclaimer"]}</Text>
      </ScrollView>
    </View>
  );
}

const createStyles = (theme: ThemeColors) =>
  StyleSheet.create({
    safeArea: { flex: 1, backgroundColor: theme.background },
    content: { paddingHorizontal: SPACING.md, paddingTop: SPACING.sm, gap: 12 },
    lead: {
      fontFamily: APP_FONT.regular,
      fontSize: 13,
      lineHeight: 22,
      color: theme.sectionSubtitle,
      textAlign: "right",
    },
    tile: {
      borderRadius: 18,
      padding: 16,
      backgroundColor: theme.card,
      borderWidth: 1,
      borderColor: theme.primary + "66",
      overflow: "hidden",
    },
    tileHead: { flexDirection: "row-reverse", alignItems: "center", gap: 12 },
    ring: {
      width: 52,
      height: 52,
      borderRadius: 26,
      alignItems: "center",
      justifyContent: "center",
      borderWidth: 1.5,
      borderColor: theme.primary + "38",
      backgroundColor: theme.surfaceElevated,
    },
    tileInfo: { flex: 1, minWidth: 0 },
    tileTitle: {
      fontFamily: APP_FONT.bold,
      fontSize: 14.5,
      color: theme.textPrimary,
      textAlign: "right",
    },
    tileDesc: {
      fontFamily: APP_FONT.regular,
      fontSize: 11.5,
      lineHeight: 19,
      color: theme.sectionSubtitle,
      textAlign: "right",
      marginTop: 8,
    },
    badges: { flexDirection: "row-reverse", flexWrap: "wrap", gap: 6, marginTop: 10 },
    badge: {
      paddingHorizontal: 9,
      paddingVertical: 3,
      borderRadius: RADIUS.pill,
      backgroundColor: theme.surfaceElevated,
      borderWidth: BORDER.hairline,
      borderColor: theme.goldHairline,
    },
    badgeText: { fontFamily: APP_FONT.regular, fontSize: 10.5, color: theme.sectionSubtitle },
    rowNote: { flexDirection: "row-reverse", alignItems: "center", gap: 6, marginTop: 10 },
    rowNoteText: { fontFamily: APP_FONT.regular, fontSize: 11, color: theme.textMuted },
    dot: { width: 6, height: 6, borderRadius: 3, backgroundColor: theme.primary },
    card: {
      borderRadius: 16,
      borderWidth: BORDER.hairline,
      borderColor: theme.goldHairline,
      backgroundColor: theme.card,
      padding: 14,
      gap: 8,
    },
    cardTitle: {
      fontFamily: APP_FONT.bold,
      fontSize: 13.5,
      color: theme.textPrimary,
      textAlign: "right",
      marginBottom: 2,
    },
    stepRow: { flexDirection: "row-reverse", alignItems: "flex-start", gap: 8 },
    stepNumber: {
      width: 18,
      height: 18,
      borderRadius: 9,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: theme.primaryFill + "1A",
      marginTop: 2,
    },
    stepNumberText: { fontFamily: APP_FONT.bold, fontSize: 10.5, color: theme.primary },
    stepText: {
      fontFamily: APP_FONT.regular,
      flex: 1,
      fontSize: 11.5,
      lineHeight: 20,
      color: theme.sectionSubtitle,
      textAlign: "right",
    },
    info: {
      borderRadius: 14,
      borderWidth: BORDER.hairline,
      borderStyle: "dashed",
      borderColor: theme.goldHairline,
      backgroundColor: theme.surfaceElevated,
      padding: 12,
      gap: 4,
    },
    infoTitle: { fontFamily: APP_FONT.bold, fontSize: 12.5, color: theme.textPrimary, textAlign: "right" },
    infoLine: {
      fontFamily: APP_FONT.regular,
      fontSize: 11.5,
      lineHeight: 19,
      color: theme.sectionSubtitle,
      textAlign: "right",
    },
    disclaimer: {
      fontFamily: APP_FONT.medium,
      fontSize: 12.5,
      lineHeight: 19,
      color: theme.textSecondary,
      textAlign: "center",
      marginTop: 8,
      paddingHorizontal: 12,
      paddingVertical: 10,
      borderRadius: RADIUS.sm,
      borderWidth: 1,
      borderColor: theme.border,
      backgroundColor: theme.card,
    },
  });

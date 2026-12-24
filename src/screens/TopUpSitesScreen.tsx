// src/screens/TopUpSitesScreen.tsx
//
// شاشة «الشحن» الداخلية: تابين — مواقع معتمدة (الافتراضي) وموزعين معتمدين.
// الزرار بيفتح الموقع الرسمي في المتصفح الخارجي (Linking.openURL) — ممنوع
// أي WebView جوه التطبيق، ومفيش أي دفع جوه التطبيق.
//
// تاب الموزعين فاضي عن قصد: نظام إضافة العروض (owner shop) تحت التطوير ومش
// بيتفتح لحد.

import React, { useMemo, useState } from "react";
import { Linking, ScrollView, StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { useNavigation, useRoute, type RouteProp } from "@react-navigation/native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";

import CustomHeader from "../components/shared/CustomHeader";
import { useTheme } from "../context/ThemeContext";
import { ThemeColors } from "../theme/theme";
import { APP_FONT } from "../theme/typography";
import { BORDER, RADIUS, SPACING, TAB_BAR_HEIGHT } from "../theme/layout";
import type { RootStackParamList } from "../navigation/types";
import {
  TENcent_DISCLAIMER,
  TOP_UP_DISTRIBUTORS,
  TOP_UP_SITES,
  type TopUpSite,
} from "../lib/topUpLinks";

type TabKey = "sites" | "distributors";

export default function TopUpSitesScreen() {
  const { theme } = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);
  const navigation = useNavigation();
  const route = useRoute<RouteProp<RootStackParamList, "TopUpSites">>();
  const insets = useSafeAreaInsets();
  const [tab, setTab] = useState<TabKey>(route.params?.initialTab ?? "sites");

  const openSite = (url: string) => {
    // المتصفح الخارجي بس — مفيش أي عرض جوه التطبيق.
    void Linking.openURL(url).catch(() => undefined);
  };

  const renderSite = (site: TopUpSite) => (
    <View key={site.id} style={styles.card}>
      <View style={styles.cardHead}>
        <View style={styles.cardInfo}>
          <Text style={styles.cardTitle}>{site.name}</Text>
          <Text style={styles.cardSub}>{site.description}</Text>
        </View>
        <View style={styles.verified}>
          <Text style={styles.verifiedText}>موثّق</Text>
        </View>
      </View>

      {site.payments.length > 0 ? (
        <View style={styles.badges}>
          {site.payments.map((payment) => (
            <View key={payment} style={styles.badge}>
              <Text style={styles.badgeText}>{payment}</Text>
            </View>
          ))}
        </View>
      ) : null}

      <TouchableOpacity
        style={styles.browse}
        activeOpacity={0.9}
        onPress={() => openSite(site.url)}
        accessibilityRole="button"
        accessibilityLabel={`تصفح ${site.name} في المتصفح`}
      >
        <Text style={styles.browseText}>تصفح الآن</Text>
        <Ionicons name="open-outline" size={15} color={theme.onPrimaryFill} />
      </TouchableOpacity>
    </View>
  );

  return (
    <View style={styles.screen}>
      <CustomHeader title="الشحن" canGoBack />

      <View style={styles.segment}>
        <TouchableOpacity
          style={[styles.segmentItem, tab === "sites" && styles.segmentItemActive]}
          onPress={() => setTab("sites")}
          accessibilityRole="tab"
          accessibilityState={{ selected: tab === "sites" }}
        >
          <Text style={[styles.segmentText, tab === "sites" && styles.segmentTextActive]}>
            مواقع معتمدة
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.segmentItem, tab === "distributors" && styles.segmentItemActive]}
          onPress={() => setTab("distributors")}
          accessibilityRole="tab"
          accessibilityState={{ selected: tab === "distributors" }}
        >
          <Text style={[styles.segmentText, tab === "distributors" && styles.segmentTextActive]}>
            موزعين معتمدين
          </Text>
        </TouchableOpacity>
      </View>

      {tab === "sites" ? (
        <ScrollView
          contentContainerStyle={[styles.list, { paddingBottom: insets.bottom + TAB_BAR_HEIGHT + 24 }]}
          showsVerticalScrollIndicator={false}
        >
          <Text style={styles.hint}>الزرار بيفتح الموقع في المتصفح — مفيش شراء جوه التطبيق.</Text>
          {TOP_UP_SITES.map(renderSite)}
          <Text style={styles.disclaimer}>{TENcent_DISCLAIMER}</Text>
        </ScrollView>
      ) : (
        <View style={[styles.emptyWrap, { paddingBottom: insets.bottom + TAB_BAR_HEIGHT + 24 }]}>
          {TOP_UP_DISTRIBUTORS.length === 0 ? (
            <>
              <View style={styles.emptyIcon}>
                <Ionicons name="bag-handle-outline" size={26} color={theme.primary} />
              </View>
              <Text style={styles.emptyTitle}>مفيش موزّع معتمد لسه</Text>
              <Text style={styles.emptySub}>
                بنراجع أي موزّع قبل ما يظهر هنا — الأمان أهم من السرعة.
              </Text>
              <Text style={styles.emptyNote}>
                نظام الموزعين (إضافة وتعديل العروض) تحت التطوير، ومش هيتفتح لحد قبل ما نتأكد إنه آمن.
              </Text>
              <TouchableOpacity
                style={styles.emptyAction}
                activeOpacity={0.9}
                onPress={() => navigation.navigate("Contact" as never)}
                accessibilityRole="button"
                accessibilityLabel="اقترح موزّع معتمد"
              >
                <Ionicons name="chatbubble-ellipses-outline" size={16} color={theme.onPrimaryFill} />
                <Text style={styles.emptyActionText}>اقترح موزّع معتمد</Text>
              </TouchableOpacity>
            </>
          ) : null}
          <Text style={styles.disclaimer}>{TENcent_DISCLAIMER}</Text>
        </View>
      )}
    </View>
  );
}

const createStyles = (theme: ThemeColors) =>
  StyleSheet.create({
    screen: { flex: 1, backgroundColor: theme.background },
    segment: {
      flexDirection: "row-reverse",
      marginHorizontal: SPACING.md,
      marginTop: SPACING.sm,
      padding: 4,
      borderRadius: RADIUS.pill,
      backgroundColor: theme.surfaceElevated,
      borderWidth: BORDER.hairline,
      borderColor: theme.goldHairline,
      gap: 4,
    },
    segmentItem: {
      flex: 1,
      paddingVertical: 9,
      borderRadius: RADIUS.pill,
      alignItems: "center",
    },
    segmentItemActive: { backgroundColor: theme.selectedFill },
    segmentText: { fontFamily: APP_FONT.semibold, fontSize: 13, color: theme.sectionSubtitle },
    segmentTextActive: { color: theme.onSelectedFill },
    list: { paddingHorizontal: SPACING.md, paddingTop: SPACING.sm, gap: 12 },
    hint: { fontFamily: APP_FONT.regular, fontSize: 11.5, color: theme.textMuted, textAlign: "right" },
    card: {
      borderRadius: RADIUS.card,
      borderWidth: BORDER.hairline,
      borderColor: theme.goldHairline,
      backgroundColor: theme.card,
      padding: 13,
    },
    cardHead: { flexDirection: "row-reverse", alignItems: "center", gap: 10 },
    cardInfo: { flex: 1, minWidth: 0 },
    cardTitle: { fontFamily: APP_FONT.bold, fontSize: 14.5, color: theme.textPrimary, textAlign: "right" },
    cardSub: {
      fontFamily: APP_FONT.regular,
      fontSize: 11.5,
      lineHeight: 18,
      color: theme.sectionSubtitle,
      textAlign: "right",
      marginTop: 2,
    },
    verified: {
      paddingHorizontal: 8,
      paddingVertical: 3,
      borderRadius: RADIUS.pill,
      borderWidth: BORDER.hairline,
      borderColor: theme.goldHairline,
      backgroundColor: theme.primaryFill + "1A",
    },
    verifiedText: { fontFamily: APP_FONT.semibold, fontSize: 10, color: theme.primary },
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
    browse: {
      marginTop: 12,
      minHeight: 44,
      borderRadius: 12,
      backgroundColor: theme.primaryFill,
      flexDirection: "row-reverse",
      alignItems: "center",
      justifyContent: "center",
      gap: 6,
    },
    browseText: { fontFamily: APP_FONT.bold, fontSize: 13.5, color: theme.onPrimaryFill },
    emptyWrap: {
      flex: 1,
      alignItems: "center",
      justifyContent: "center",
      paddingHorizontal: 28,
      gap: 8,
    },
    emptyIcon: {
      width: 62,
      height: 62,
      borderRadius: 20,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: theme.card,
      borderWidth: BORDER.hairline,
      borderColor: theme.goldHairline,
    },
    emptyTitle: { fontFamily: APP_FONT.bold, fontSize: 15, color: theme.textPrimary, textAlign: "center" },
    emptySub: {
      fontFamily: APP_FONT.regular,
      fontSize: 12,
      lineHeight: 20,
      color: theme.sectionSubtitle,
      textAlign: "center",
    },
    emptyAction: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: 6,
      marginTop: 14,
      paddingHorizontal: 16,
      paddingVertical: 10,
      borderRadius: RADIUS.pill,
      backgroundColor: theme.primaryFill,
    },
    emptyActionText: { fontFamily: APP_FONT.bold, fontSize: 13, color: theme.onPrimaryFill },
    emptyNote: {
      fontFamily: APP_FONT.regular,
      fontSize: 11,
      lineHeight: 19,
      color: theme.textMuted,
      textAlign: "center",
      marginTop: 6,
      paddingTop: 10,
      borderTopWidth: BORDER.hairline,
      borderTopColor: theme.goldHairline,
    },
    disclaimer: {
      fontFamily: APP_FONT.regular,
      fontSize: 10,
      color: theme.textMuted,
      textAlign: "center",
      marginTop: 10,
    },
  });

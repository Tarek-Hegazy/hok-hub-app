// src/screens/TopUpSitesScreen.tsx
//
// صفحة «الشحن»: المواقع المعتمدة فوق كصفوف كبيرة — كل صف بيفتح الموقع في
// المتصفح الخارجي (Linking.openURL). مفيش أي WebView جوه التطبيق، ومفيش أي
// دفع جوه التطبيق.
//
// الموزعين في صف واحد بدل تاب فاضي، والشرح جوه أكونورديون مقفول عشان ميوكلش
// نص الشاشة قبل ما حد يحتاجه.
//
// من غير لوجوهات: شروط Midasbuy بتمنع استخدام العلامة، فالاسم بيتكتب نص عادي.

import React, { useMemo, useState } from "react";
import { Linking, ScrollView, StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { useNavigation } from "@react-navigation/native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";

import CustomHeader from "../components/shared/CustomHeader";
import { useTheme } from "../context/ThemeContext";
import { ThemeColors } from "../theme/theme";
import { APP_FONT } from "../theme/typography";
import { BORDER, MIN_TOUCH_TARGET, RADIUS, SPACING, TAB_BAR_HEIGHT, SCREEN_TOP_GAP } from "../theme/layout";
import {
  TENcent_DISCLAIMER,
  TOP_UP_DISTRIBUTORS,
  TOP_UP_SITES,
  type TopUpSite,
} from "../lib/topUpLinks";

const HELP_ROWS: { id: string; title: string; lines: string[] }[] = [
  {
    id: "how",
    title: "إزاي بيتم الشحن؟",
    lines: [
      "اختار الموقع المعتمد اللي يناسبك.",
      "بتتفتح صفحة الموقع في المتصفح بره التطبيق.",
      "بتدخل ID بتاعك وتشحن من عندهم — مفيش أي دفع جوه التطبيق.",
    ],
  },
  {
    id: "pick",
    title: "إزاي بنختار المواقع؟",
    lines: ["موقع رسمي أو موزّع معتمد بس، وبنراجع أي موزّع قبل ما يظهر هنا."],
  },
];

export default function TopUpSitesScreen() {
  const { theme } = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);
  const navigation = useNavigation();
  const insets = useSafeAreaInsets();
  const [openHelp, setOpenHelp] = useState<string | null>(null);

  const openSite = (url: string) => {
    // المتصفح الخارجي بس — مفيش أي عرض جوه التطبيق.
    void Linking.openURL(url).catch(() => undefined);
  };

  const renderSite = (site: TopUpSite) => (
    <TouchableOpacity
      key={site.id}
      style={styles.row}
      activeOpacity={0.9}
      onPress={() => openSite(site.url)}
      accessibilityRole="button"
      accessibilityLabel={`تصفح ${site.name} في المتصفح`}
    >
      <View style={styles.rowIcon}>
        <Ionicons name="globe-outline" size={18} color={theme.primary} />
      </View>
      <View style={styles.rowBody}>
        <Text style={styles.rowTitle}>{site.name}</Text>
        <Text style={styles.rowSub}>{site.description}</Text>
        {site.payments.length > 0 ? (
          <Text style={styles.rowPayments}>الدفع: {site.payments.join(" · ")}</Text>
        ) : null}
      </View>
      <Ionicons name="open-outline" size={16} color={theme.textMuted} />
    </TouchableOpacity>
  );

  const renderDistributors = () => {
    if (TOP_UP_DISTRIBUTORS.length === 0) {
      return (
        <TouchableOpacity
          style={styles.row}
          activeOpacity={0.9}
          onPress={() => navigation.navigate("Contact" as never)}
          accessibilityRole="button"
          accessibilityLabel="اقترح موزّع معتمد"
        >
          <View style={styles.rowIcon}>
            <Ionicons name="bag-handle-outline" size={18} color={theme.primary} />
          </View>
          <View style={styles.rowBody}>
            <Text style={styles.rowTitle}>مفيش موزّع معتمد لحد دلوقتي</Text>
            <Text style={styles.rowSub}>
              بنراجع كل طلب واحد واحد قبل ما يظهر هنا — تقدر تقترح موزّع.
            </Text>
          </View>
          <Ionicons name="chevron-back-outline" size={16} color={theme.textMuted} />
        </TouchableOpacity>
      );
    }
    return TOP_UP_DISTRIBUTORS.map((item) => (
      <TouchableOpacity
        key={item.id}
        style={styles.row}
        activeOpacity={0.9}
        onPress={() => openSite(item.url)}
        accessibilityRole="button"
        accessibilityLabel={`تصفح ${item.name} في المتصفح`}
      >
        <View style={styles.rowIcon}>
          <Ionicons name="bag-handle-outline" size={18} color={theme.primary} />
        </View>
        <View style={styles.rowBody}>
          <Text style={styles.rowTitle}>{item.name}</Text>
          <Text style={styles.rowSub}>{item.description}</Text>
        </View>
        <Ionicons name="open-outline" size={16} color={theme.textMuted} />
      </TouchableOpacity>
    ));
  };

  return (
    <View style={styles.screen}>
      <CustomHeader title="الشحن" canGoBack />

      <ScrollView
        contentContainerStyle={[
          styles.content,
          { paddingBottom: insets.bottom + TAB_BAR_HEIGHT + 24 },
        ]}
        showsVerticalScrollIndicator={false}
      >
        <Text style={styles.hint}>اشحن شداتك من مصادر معتمدة، من غير ما تسيب التطبيق.</Text>

        {TOP_UP_SITES.map(renderSite)}

        <View style={styles.sectionHead}>
          <Text style={styles.sectionTitle}>موزعين معتمدين</Text>
        </View>
        {renderDistributors()}

        <View style={styles.sectionHead}>
          <Text style={styles.sectionTitle}>مساعدة</Text>
        </View>

        {HELP_ROWS.map((item) => {
          const isOpen = openHelp === item.id;
          return (
            <View key={item.id} style={styles.helpWrap}>
              <TouchableOpacity
                style={styles.helpRow}
                activeOpacity={0.85}
                onPress={() => setOpenHelp(isOpen ? null : item.id)}
                accessibilityRole="button"
                accessibilityState={{ expanded: isOpen }}
                accessibilityLabel={item.title}
              >
                <Text style={styles.helpTitle}>{item.title}</Text>
                <Ionicons
                  name={isOpen ? "chevron-up-outline" : "chevron-down-outline"}
                  size={16}
                  color={theme.textMuted}
                />
              </TouchableOpacity>
              {isOpen ? (
                <View style={styles.helpBody}>
                  {item.lines.map((line) => (
                    <Text key={line} style={styles.helpLine}>
                      {line}
                    </Text>
                  ))}
                </View>
              ) : null}
            </View>
          );
        })}

        <Text style={styles.disclaimer}>{TENcent_DISCLAIMER}</Text>
      </ScrollView>
    </View>
  );
}

const createStyles = (theme: ThemeColors) =>
  StyleSheet.create({
    screen: { flex: 1, backgroundColor: theme.background },
    content: { paddingHorizontal: SPACING.md, paddingTop: SPACING.sm, gap: 8 },
    hint: {
      fontFamily: APP_FONT.regular,
      fontSize: 11.5,
      lineHeight: 18,
      color: theme.textMuted,
      textAlign: "right",
      writingDirection: "rtl",
    },
    row: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: 11,
      padding: 12,
      minHeight: MIN_TOUCH_TARGET + 12,
      borderRadius: RADIUS.card,
      borderWidth: BORDER.hairline,
      borderColor: theme.goldHairline,
      backgroundColor: theme.card,
    },
    rowIcon: {
      width: 38,
      height: 38,
      borderRadius: 11,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: theme.surfaceElevated,
      borderWidth: BORDER.hairline,
      borderColor: theme.goldHairline,
    },
    rowBody: { flex: 1, minWidth: 0 },
    rowTitle: {
      fontFamily: APP_FONT.bold,
      fontSize: 13.5,
      color: theme.textPrimary,
      textAlign: "right",
      writingDirection: "rtl",
    },
    rowSub: {
      fontFamily: APP_FONT.regular,
      fontSize: 11,
      lineHeight: 17,
      color: theme.sectionSubtitle,
      textAlign: "right",
      writingDirection: "rtl",
      marginTop: 2,
    },
    rowPayments: {
      fontFamily: APP_FONT.regular,
      fontSize: 10,
      lineHeight: 16,
      color: theme.textMuted,
      textAlign: "right",
      writingDirection: "rtl",
      marginTop: 4,
    },
    sectionHead: { marginTop: 10, paddingHorizontal: 2 },
    sectionTitle: {
      fontFamily: APP_FONT.bold,
      fontSize: 12.5,
      color: theme.textPrimary,
      textAlign: "right",
      writingDirection: "rtl",
    },
    helpWrap: {
      borderRadius: RADIUS.card,
      borderWidth: BORDER.hairline,
      borderColor: theme.goldHairline,
      backgroundColor: theme.card,
      overflow: "hidden",
    },
    helpRow: {
      flexDirection: "row-reverse",
      alignItems: "center",
      justifyContent: "space-between",
      gap: 10,
      paddingHorizontal: 12,
      minHeight: MIN_TOUCH_TARGET,
    },
    helpTitle: {
      fontFamily: APP_FONT.semibold,
      fontSize: 12,
      color: theme.textPrimary,
      textAlign: "right",
      writingDirection: "rtl",
      flex: 1,
    },
    helpBody: {
      paddingHorizontal: 12,
      paddingBottom: 12,
      paddingTop: 2,
      gap: 6,
      borderTopWidth: BORDER.hairline,
      borderTopColor: theme.goldHairline,
    },
    helpLine: {
      fontFamily: APP_FONT.regular,
      fontSize: 11,
      lineHeight: 19,
      color: theme.sectionSubtitle,
      textAlign: "right",
      writingDirection: "rtl",
    },
    disclaimer: {
      fontFamily: APP_FONT.regular,
      fontSize: 10,
      color: theme.textMuted,
      textAlign: "center",
      marginTop: 10,
    },
  });

import React, { useMemo } from "react";
import { View, Text, StyleSheet, TouchableOpacity, Platform, StatusBar } from "react-native";
import { useNavigation } from "@react-navigation/native";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import { LinearGradient } from "expo-linear-gradient";
import { AppNavigationProp } from "../navigation/types";
import { PAGE_TYPE, APP_FONT } from "../theme/typography";
import { TAB_BAR_HEIGHT } from "../theme/layout";
import { ThemeColors } from "../theme/theme";
import { useTheme } from "../context/ThemeContext";
import useUiStrings from "../hooks/useUiStrings";
import { Ionicons } from "@expo/vector-icons";

interface ServiceCard {
  key: string;
  icon: React.ComponentProps<typeof Ionicons>["name"];
  title: string;
  description: string;
  onPress: () => void;
}

// نصوص الشاشة بقت من ui_strings: الأدمن يعدّلها من اللوحة من غير كود.
// اللي هنا هو الافتراضي اللي بيظهر لو الجدول لسه مفيهوش الصف.
const STORE_STRINGS: Record<string, string> = {
  "store.title": "المتجر",
  "store.subtitle": "اختر الخدمة التي تريدها",
  "store.offers.title": "عروض شركاء",
  "store.offers.desc": "عروض من شركاء — التواصل والدفع برّه التطبيق.",
  "store.accounts.title": "عروض شركاء — حسابات",
  "store.accounts.desc": "عروض حسابات من مستخدمين — الاتفاق والدفع برّه التطبيق.",
};

export default function StoreScreen() {
  const { theme } = useTheme();
  const navigation = useNavigation<AppNavigationProp>();
  const insets = useSafeAreaInsets();
  const styles = useMemo(() => createStyles(theme), [theme]);
  const strings = useUiStrings(STORE_STRINGS);

  const services: ServiceCard[] = [
    {
      key: "offers",
      icon: "diamond-outline",
      title: strings["store.offers.title"],
      description: strings["store.offers.desc"],
      onPress: () => navigation.navigate("OffersList"),
    },
    {
      key: "accounts",
      icon: "people-outline",
      title: strings["store.accounts.title"],
      description: strings["store.accounts.desc"],
      onPress: () => navigation.navigate("AccountMarket"),
    },
  ];

  return (
    <SafeAreaView style={styles.safeArea}>
      <View style={styles.topbar}>
        <Text style={styles.title}>{strings["store.title"]}</Text>
        <Text style={styles.subtitle}>{strings["store.subtitle"]}</Text>
      </View>

      <View style={styles.tiles}>
        {services.map((service) => (
          <TouchableOpacity
            key={service.key}
            style={styles.tile}
            activeOpacity={0.9}
            onPress={service.onPress}
          >
            <LinearGradient
              colors={[theme.primary + "24", theme.card + "00"]}
              start={{ x: 0.84, y: 0 }}
              end={{ x: 0.2, y: 1 }}
              style={StyleSheet.absoluteFill as any}
              pointerEvents="none"
            />
            <View style={styles.tileHead}>
              <View style={styles.ring}>
                <Ionicons name={service.icon} size={24} color={theme.primary} />
              </View>
              <View style={styles.tileInfo}>
                <Text style={styles.tileTitle}>{service.title}</Text>
              </View>
              <View style={styles.tileChevron}>
                <Ionicons name="chevron-back" size={15} color={theme.primary} />
              </View>
            </View>
            <Text style={styles.tileDesc}>{service.description}</Text>
          </TouchableOpacity>
        ))}
      </View>

      {/* توضيح لجوجل بلاي وللمستخدم: التطبيق عرض بس، مفيش دفع جواه. */}
      {/* الملاحظة كانت بتقع تحت التاب بار العائم وزرّ الأحداث الداير فوقه. */}
      <Text style={[styles.note, { paddingBottom: insets.bottom + TAB_BAR_HEIGHT + 44 }]}>
        التطبيق عرض ومرجع فقط: مفيش أي بيع أو شراء أو دفع جوه التطبيق. أي اتفاق بين المستخدمين بيحصل
        على واتساب برّه التطبيق، والتطبيق مش طرف فيه.
      </Text>
    </SafeAreaView>
  );
}

const createStyles = (theme: ThemeColors) =>
  StyleSheet.create({
    safeArea: {
      flex: 1,
      backgroundColor: theme.background,
      paddingTop: Platform.OS === "android" ? StatusBar.currentHeight : 0,
    },
    topbar: { paddingHorizontal: 20, paddingTop: 16 },
    title: { ...PAGE_TYPE.title, color: theme.textPrimary, textAlign: "right" },
    subtitle: {
      ...PAGE_TYPE.subtitle,
      color: theme.sectionSubtitle,
      textAlign: "right",
      marginTop: 1,
    },
    // الكروت بتبدأ من تحت العنوان على طول. التوسيط الرأسي كان بيسيب ~٢٥٠px
    // فراغ فوق الكروت (مع paddingBottom 94) فالشاشة بتبان فاضية من فوق.
    tiles: {
      flex: 1,
      justifyContent: "flex-start",
      gap: 14,
      paddingHorizontal: 16,
      paddingTop: 8,
      paddingBottom: 94,
    },
    tile: {
      borderRadius: 18,
      padding: 16,
      backgroundColor: theme.card,
      borderWidth: 1,
      borderColor: theme.primary + "33",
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
    tileInfo: { flex: 1, minWidth: 0, alignItems: "flex-end" },
    tileTitle: {
      fontFamily: APP_FONT.bold,
      fontSize: 18,
      lineHeight: 26,
      color: theme.textPrimary,
      textAlign: "right",
    },
    tileChevron: {
      width: 30,
      height: 30,
      borderRadius: 15,
      alignItems: "center",
      justifyContent: "center",
      borderWidth: 1,
      borderColor: theme.primary + "24",
      backgroundColor: theme.primary + "14",
    },
    note: {
      paddingHorizontal: 22,
      // تحت الكروت وفوق التاب بار.
      paddingBottom: 78,
      fontFamily: APP_FONT.regular,
      fontSize: 11.5,
      lineHeight: 18,
      color: theme.textMuted,
      textAlign: "center",
      writingDirection: "rtl",
    },
    tileDesc: {
      marginTop: 10,
      fontFamily: APP_FONT.medium,
      fontSize: 12.5,
      lineHeight: 20,
      color: theme.textSecondary,
      textAlign: "right",
    },
  });

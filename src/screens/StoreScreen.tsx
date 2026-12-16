import React, { useMemo } from "react";
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Platform,
  StatusBar,
} from "react-native";
import { useNavigation } from "@react-navigation/native";
import { SafeAreaView } from "react-native-safe-area-context";
import { AppNavigationProp } from "../navigation/types";
import { PAGE_TYPE, SECTION_TYPE, APP_FONT } from "../theme/typography";
import { ThemeColors } from "../theme/theme";
import { useTheme } from "../context/ThemeContext";
import { Ionicons } from "@expo/vector-icons";

interface ServiceCard {
  key: string;
  icon: React.ComponentProps<typeof Ionicons>["name"];
  title: string;
  description: string;
  onPress: () => void;
}

export default function StoreScreen() {
  const { theme } = useTheme();
  const navigation = useNavigation<AppNavigationProp>();
  const styles = useMemo(() => createStyles(theme), [theme]);

  const services: ServiceCard[] = [
    {
      key: "offers",
      icon: "diamond-outline",
      title: "عروض الشحن",
      description: "اشحن رصيدك بأفضل الأسعار عبر شركائنا.",
      onPress: () => navigation.navigate("OffersList"),
    },
    {
      key: "accounts",
      icon: "people-outline",
      title: "سوق الحسابات",
      description: "تصفح وشراء حسابات مميزة من مستخدمين آخرين.",
      onPress: () => navigation.navigate("AccountMarket"),
    },
  ];

  return (
    <SafeAreaView style={styles.safeArea}>
      <View style={styles.header}>
        <Text style={styles.title}>المتجر</Text>
        <Text style={styles.subtitle}>اختر الخدمة التي تريدها</Text>
      </View>

      <View style={styles.sectionHead}>
        <View style={styles.sectionRule} />
        <View>
          <Text style={styles.sectionTitle}>الخدمات</Text>
          <Text style={styles.sectionSub}>الشحن والحسابات</Text>
        </View>
      </View>

      <View style={styles.list}>
        {services.map((service) => (
          <TouchableOpacity key={service.key} style={styles.card} onPress={service.onPress}>
            <View style={styles.iconTile}>
              <Ionicons name={service.icon} size={21} color={theme.primary} />
            </View>
            <View style={styles.cardInfo}>
              <Text style={styles.cardTitle}>{service.title}</Text>
              <Text style={styles.cardDescription} numberOfLines={2}>{service.description}</Text>
            </View>
            <Ionicons name="chevron-back" size={16} color={theme.textMuted} />
          </TouchableOpacity>
        ))}
      </View>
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
    header: { paddingHorizontal: 15, paddingTop: 16 },
    title: { ...PAGE_TYPE.title, color: theme.textPrimary, textAlign: "right" },
    subtitle: { ...PAGE_TYPE.subtitle, color: theme.sectionSubtitle, textAlign: "right", marginTop: 1 },
    sectionHead: { flexDirection: "row-reverse", alignItems: "center", gap: 8, marginHorizontal: 15, marginTop: 14, marginBottom: 8 },
    sectionRule: { ...SECTION_TYPE.rule, backgroundColor: theme.primary },
    sectionTitle: { ...SECTION_TYPE.title, color: theme.textPrimary, textAlign: "right" },
    sectionSub: { ...SECTION_TYPE.subtitle, color: theme.sectionSubtitle, textAlign: "right", marginTop: -1 },
    list: { paddingHorizontal: 15, gap: 10 },
    card: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: 10,
      backgroundColor: theme.card,
      borderRadius: 16,
      borderWidth: 1,
      borderColor: theme.primary + "42",
      paddingHorizontal: 12,
      paddingVertical: 12,
    },
    iconTile: {
      width: 44,
      height: 44,
      borderRadius: 12,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: theme.primary + "1F",
      borderWidth: 1,
      borderColor: theme.primary + "45",
    },
    cardInfo: { flex: 1, minWidth: 0 },
    cardTitle: { fontFamily: APP_FONT.bold, fontSize: 14.5, lineHeight: 21, color: theme.cream, textAlign: "right" },
    cardDescription: { fontSize: 11, lineHeight: 17, color: theme.textSecondary, textAlign: "right", marginTop: 2 },
  });

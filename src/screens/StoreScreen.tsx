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
import { LinearGradient } from "expo-linear-gradient";
import { AppNavigationProp } from "../navigation/types";
import { PAGE_TYPE, APP_FONT } from "../theme/typography";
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
      <View style={styles.topbar}>
        <Text style={styles.title}>المتجر</Text>
        <Text style={styles.subtitle}>اختر الخدمة التي تريدها</Text>
      </View>

      <View style={styles.tiles}>
        {services.map((service) => (
          <TouchableOpacity key={service.key} style={styles.tile} activeOpacity={0.9} onPress={service.onPress}>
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
    subtitle: { ...PAGE_TYPE.subtitle, color: theme.sectionSubtitle, textAlign: "right", marginTop: 1 },
    // The drawing puts the two tiles right under the title, not centred in the
    // empty page, so the stack starts at the top and keeps its bottom clearance.
    tiles: { flex: 1, justifyContent: "flex-start", gap: 14, paddingHorizontal: 16, paddingTop: 10, paddingBottom: 94 },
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
    tileTitle: { fontFamily: APP_FONT.bold, fontSize: 18, lineHeight: 26, color: theme.textPrimary, textAlign: "right" },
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
    tileDesc: {
      marginTop: 10,
      fontFamily: APP_FONT.medium,
      fontSize: 12.5,
      lineHeight: 20,
      color: theme.textSecondary,
      textAlign: "right",
    },
  });

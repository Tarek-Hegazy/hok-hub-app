import React from "react";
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
// 1. استيراد الهوك الخاص بالثيم (زي ما في التوست كارد)

// 2. استيراد أنواع النافيجيشن
import { AppNavigationProp } from "../navigation/types";
import { TYPOGRAPHY } from "../theme/typography";
import { useTheme } from "../context/ThemeContext";
import { Ionicons } from "@expo/vector-icons";

export default function StoreScreen() {
  // --- 3. جلب الثيم والنافجيشن ---
  const { theme } = useTheme(); // <-- 🌟 دي أهم نقطة (زي التوست كارد)
  const navigation = useNavigation<AppNavigationProp>();

  // دالة توديك لشاشة عروض الشحن (اللي خلصناها)
  const handleNavigateToOffers = () => {
    navigation.navigate("OffersList");
  };

  // دالة توديك لشاشة شراء الحسابات (اللي مش هنركز عليها)
  const handleNavigateToAccounts = () => {
    // 📌 زي ما قولت، دي ممكن توديها لشاشة فاضية
    // أو منضفهاش في الـ types وميوديش في حتة دلوقتي
    // أنا لسه سايبها زي ما هي
    navigation.navigate("AccountMarket");
  };

  // --- 4. تعريف الـ Styles "داخل" المكون ---
  // ده ضروري عشان نقدر نستخدم متغير "theme" اللي جاي من الهوك
  const styles = StyleSheet.create({
    safeArea: {
      flex: 1,
      backgroundColor: theme.background, // <-- من الثيم
      paddingTop: Platform.OS === "android" ? StatusBar.currentHeight : 0,
    },
    container: {
      flex: 1,
      paddingHorizontal: 20,
      paddingTop: 20,
    },
    headerTitle: {
      ...TYPOGRAPHY.h1,
      color: theme.textPrimary, // <-- من الثيم
      marginBottom: 8,
      // textAlign: "right",
    },
    subTitle: {
      ...TYPOGRAPHY.body, // (افترضت إنك ضايفه في التايبوجرافي)
      fontSize: 16,
      color: theme.textSecondary, // <-- من الثيم
      marginBottom: 30,
      // textAlign: "right",
    },
    card: {
      backgroundColor: theme.surface, // <-- من الثيم
      borderRadius: 18,
      padding: 18,
      marginBottom: 14,
      borderColor: theme.border, // <-- من الثيم
      borderWidth: 1.5,
      shadowColor: "#000",
      shadowOffset: { width: 0, height: 4 },
      shadowOpacity: 0.3,
      shadowRadius: 5,
      elevation: 8,
    },
    cardTitle: {
      ...TYPOGRAPHY.h2, // (افترضت إنك ضايفه في التايبوجرافي)
      color: theme.textHighlight, // <-- من الثيم
      marginBottom: 10,
      // textAlign: "right",
    },
    cardHeading: { flexDirection: "row-reverse", alignItems: "center", gap: 9 },
    cardDescription: {
      ...TYPOGRAPHY.body,
      color: theme.textSecondary, // <-- من الثيم
      // textAlign: "right",
      lineHeight: 20,
    },
  });
  // --- نهاية تعريف الـ Styles ---

  return (
    <SafeAreaView style={styles.safeArea}>
      <View style={styles.container}>
        <Text style={styles.headerTitle}>المتجر</Text>
        <Text style={styles.subTitle}>اختر الخدمة التي تريدها</Text>

        {/* الكارت الأول: شحن الجواهر (جاهز) */}
        <TouchableOpacity style={styles.card} onPress={handleNavigateToOffers}>
          <View style={styles.cardHeading}><Ionicons name="diamond-outline" size={21} color={theme.primary} /><Text style={styles.cardTitle}>عروض الشحن</Text></View>
          <Text style={styles.cardDescription}>
            اشحن رصيدك بأفضل الأسعار عبر شركائنا.
          </Text>
        </TouchableOpacity>

        {/* الكارت الثاني: شراء الحسابات (للتجاهل حاليًا) */}
        <TouchableOpacity
          style={styles.card}
          onPress={handleNavigateToAccounts}
        >
          <View style={styles.cardHeading}><Ionicons name="people-outline" size={21} color={theme.primary} /><Text style={styles.cardTitle}>سوق الحسابات</Text></View>
          <Text style={styles.cardDescription}>
            تصفح وشراء حسابات مميزة من مستخدمين آخرين.
          </Text>
        </TouchableOpacity>
      </View>
    </SafeAreaView>
  );
}

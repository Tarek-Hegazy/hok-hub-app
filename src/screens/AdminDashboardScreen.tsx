import React, { useCallback, useState } from "react";
import { View, StyleSheet, ScrollView, RefreshControl } from "react-native";
import { useFocusEffect, useNavigation } from "@react-navigation/native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useTheme } from "../context/ThemeContext";
import { ThemeColors } from "../theme/theme";
import { SPACING } from "../theme/layout";
import { supabase } from "../lib/supabaseClient";
import { AppNavigationProp } from "../navigation/types";
import CustomHeader from "../components/shared/CustomHeader";
import AdminCard from "../components/admin/AdminCard";
import PermissionGate from "../components/admin/PermissionGate";

export default function AdminDashboardScreen() {
  const { theme } = useTheme();
  const styles = createStyles(theme);
  const insets = useSafeAreaInsets();
  const navigation = useNavigation<AppNavigationProp>();
  const [unreadMessages, setUnreadMessages] = useState(0);
  const [unreadReports, setUnreadReports] = useState(0);
  const [refreshing, setRefreshing] = useState(false);

  const loadCounts = useCallback(async () => {
    const [feedback, reports] = await Promise.all([
      supabase.rpc("admin_list_feedback", { p_limit: 100 }),
      supabase.rpc("admin_list_reports", { p_limit: 100 }),
    ]);
    if (!feedback.error && Array.isArray(feedback.data)) {
      setUnreadMessages(feedback.data.filter((item: any) => !item.is_read).length);
    }
    if (!reports.error && Array.isArray(reports.data)) {
      setUnreadReports(reports.data.filter((item: any) => !item.is_read).length);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      void loadCounts();
    }, [loadCounts])
  );

  const onRefresh = async () => {
    setRefreshing(true);
    await loadCounts();
    setRefreshing(false);
  };

  return (
    <View style={styles.container}>
      <CustomHeader title="لوحة الأدمن" subtitle="إدارة التطبيق" canGoBack />
      <ScrollView
        contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + SPACING.xxl }]}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
      >
        <View style={styles.grid}>
          <AdminCard
            title="الإحصائيات"
            subtitle="المسجلين والزوار والنشاط"
            icon="stats-chart-outline"
            onPress={() => navigation.navigate("AdminStats")}
          />
          <AdminCard
            title="مشاهدات الأقسام"
            subtitle="عدد المشاهدات لكل قسم"
            icon="eye-outline"
            onPress={() => navigation.navigate("AdminSectionViews")}
          />
          <AdminCard
            title="رسائل التطبيق"
            subtitle="اقتراحات ومشاكل واستفسارات"
            icon="chatbubble-ellipses-outline"
            badge={unreadMessages}
            onPress={() => navigation.navigate("AdminMessages")}
          />
          <AdminCard
            title="البلاغات"
            subtitle="بلاغات الشات"
            icon="flag-outline"
            badge={unreadReports}
            onPress={() => navigation.navigate("AdminReports")}
          />
          <AdminCard
            title="التعديلات"
            subtitle="ألوان الحسابات وتخصيص الشكل"
            icon="color-palette-outline"
            onPress={() => navigation.navigate("AdminCustomization")}
          />
          <AdminCard
            title="إدارة البوستات"
            subtitle="تثبيت، إعلان رسمي، إخفاء وحذف ناعم"
            icon="newspaper-outline"
            onPress={() => navigation.navigate("AdminPosts")}
          />
          <PermissionGate permissionKey="ui.edit_heroes">
            <AdminCard
              title="تعديل محتوى الأبطال"
              subtitle="نصوص البطل وفيديو الشرح"
              icon="create-outline"
              onPress={() => navigation.navigate("AdminHeroContent")}
            />
          </PermissionGate>
          <AdminCard
            title="تعديل الكاروسيل"
            subtitle="شرائح الرئيسية: صورة ونص وزرار ووجهة"
            icon="images-outline"
            onPress={() => navigation.navigate("AdminCarousel")}
          />
          <AdminCard
            title="الشاشة الحرّة"
            subtitle="بلوكات: صورة ونص وشارة وزرار بلينك — إضافة وترتيب وإخفاء"
            icon="albums-outline"
            onPress={() => navigation.navigate("AdminFreeScreen")}
          />
          <AdminCard
            title="تعديل التير ليست"
            subtitle="تغيير تير بطل وتثبيته ضد السكربت"
            icon="podium-outline"
            onPress={() => navigation.navigate("AdminTierList")}
          />
          <AdminCard
            title="تعديل الصلاحيات"
            subtitle="مين يقدر يعدّل إيه، لكل نوع حساب"
            icon="key-outline"
            onPress={() => navigation.navigate("AdminPermissions")}
          />
          <AdminCard
            title="تعديل الأقسام"
            subtitle="سويتشات التعديل لأقسام التطبيق"
            icon="options-outline"
            onPress={() => navigation.navigate("AdminSections")}
          />
          <AdminCard
            title="إدارة المستخدمين"
            subtitle="بحث، أدوار، ميوت وحظر"
            icon="people-outline"
            wide
            onPress={() => navigation.navigate("AdminUsers")}
          />
        </View>
      </ScrollView>
    </View>
  );
}

const createStyles = (theme: ThemeColors) =>
  StyleSheet.create({
    container: { flex: 1, backgroundColor: theme.background },
    content: { padding: SPACING.lg },
    grid: {
      flexDirection: "row-reverse",
      flexWrap: "wrap",
      gap: SPACING.md,
    },
  });

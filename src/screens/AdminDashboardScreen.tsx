import React, { useCallback, useState } from "react";
import { View, Text, StyleSheet, ScrollView, RefreshControl } from "react-native";
import { useFocusEffect, useNavigation } from "@react-navigation/native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useSelector } from "react-redux";
import { useTheme } from "../context/ThemeContext";
import { ADMIN_CARD_KEYS, adminPanelLabel } from "../lib/adminPanel";
import { RootState } from "../store/store";
import { ThemeColors } from "../theme/theme";
import { SPACING, SCREEN_TOP_GAP } from "../theme/layout";
import { supabase } from "../lib/supabaseClient";
import { AppNavigationProp } from "../navigation/types";
import CustomHeader from "../components/shared/CustomHeader";
import AdminCard from "../components/admin/AdminCard";
import usePermissionMap from "../hooks/usePermissionMap";
import { APP_FONT } from "../theme/typography";

// كل كارت في اللوحة محكوم بمفتاحه: القسم بيظهر بس لو المفتاح مفعّل للحساب
// (شخصي أو من نوع الحساب عبر effective_permission). المفتاح اللي مش موجود في
// الكتالوج بيسيب كوكبه ظاهر بدل ما يخفيه غلط.
const CARD_KEYS: string[] = [...ADMIN_CARD_KEYS];

export default function AdminDashboardScreen() {
  const { theme } = useTheme();
  const styles = createStyles(theme);
  const insets = useSafeAreaInsets();
  const navigation = useNavigation<AppNavigationProp>();
  const [unreadMessages, setUnreadMessages] = useState(0);
  const [unreadReports, setUnreadReports] = useState(0);
  const [refreshing, setRefreshing] = useState(false);
  const accountType = useSelector(
    (state: RootState) => state.profile.profile?.account_type ?? null,
  );
  const allowed = usePermissionMap(CARD_KEYS);
  const show = (key: string) => allowed[key] === true;
  const visibleCount = CARD_KEYS.filter((key) => allowed[key] === true).length;

  const loadCounts = useCallback(async () => {
    // من غير الصلاحية منندهش الدالة أصلًا — السيرفر هيرفضها والعدّاد يفضل صفر.
    if (allowed["messages.manage"] !== true && allowed["reports.manage"] !== true) return;
    const [feedback, reports] = await Promise.all([
      supabase.rpc("admin_list_feedback", { p_limit: 100 }),
      supabase.rpc("admin_list_reports", { p_limit: 100 }),
    ]);
    if (!feedback.error && Array.isArray(feedback.data)) {
      setUnreadMessages(feedback.data.filter((item: { is_read: boolean }) => !item.is_read).length);
    }
    if (!reports.error && Array.isArray(reports.data)) {
      setUnreadReports(reports.data.filter((item: { is_read: boolean }) => !item.is_read).length);
    }
  }, [allowed]);

  useFocusEffect(
    useCallback(() => {
      void loadCounts();
    }, [loadCounts]),
  );

  const onRefresh = async () => {
    setRefreshing(true);
    await loadCounts();
    setRefreshing(false);
  };

  return (
    <View style={styles.container}>
      {/* اسم اللوحة بيتغير حسب نوع الحساب: مشرف/صانع محتوى/ستريمر/صاحب متجر. */}
      <CustomHeader title={adminPanelLabel(accountType)} subtitle="إدارة التطبيق" canGoBack />
      <ScrollView
        contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + SPACING.xxl }]}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
      >
        {visibleCount === 0 ? (
          <View style={styles.emptyBox}>
            <Text style={styles.emptyText}>
              حسابك مش مفعّل له أي قسم في اللوحة. الإدارة بتفتح الأقسام من «تعديل الصلاحيات».
            </Text>
          </View>
        ) : null}

        <View style={styles.grid}>
          {accountType === "ADMIN" ? (
            <AdminCard
              title="ترجمات ناقصة"
              subtitle="معدات الوصف العربي فيها نص إنجليزي"
              icon="language-outline"
              onPress={() => navigation.navigate("AdminEquipmentTranslations")}
            />
          ) : null}
          {accountType === "ADMIN" ? (
            <AdminCard
              title="بيانات اللعبة"
              subtitle="سحب الأبطال والموسم من المصدر الرسمي"
              icon="cloud-download-outline"
              onPress={() => navigation.navigate("AdminDataSync")}
            />
          ) : null}
          {accountType === "ADMIN" ? (
            <AdminCard
              title="المعدات والأركانا والتعويذات"
              subtitle="فحص وسحب من كتالوج اللعبة"
              icon="albums-outline"
              onPress={() => navigation.navigate("AdminGameData")}
            />
          ) : null}
          {show("stats.view") ? (
            <AdminCard
              title="الإحصائيات"
              subtitle="المسجلين والزوار والنشاط"
              icon="stats-chart-outline"
              onPress={() => navigation.navigate("AdminStats")}
            />
          ) : null}
          {show("sections.view") ? (
            <AdminCard
              title="مشاهدات الأقسام"
              subtitle="عدد المشاهدات لكل قسم"
              icon="eye-outline"
              onPress={() => navigation.navigate("AdminSectionViews")}
            />
          ) : null}
          {show("messages.manage") ? (
            <AdminCard
              title="رسائل التطبيق"
              subtitle="اقتراحات ومشاكل واستفسارات"
              icon="chatbubble-ellipses-outline"
              badge={unreadMessages}
              onPress={() => navigation.navigate("AdminMessages")}
            />
          ) : null}
          {show("reports.manage") ? (
            <AdminCard
              title="البلاغات"
              subtitle="بلاغات الشات"
              icon="flag-outline"
              badge={unreadReports}
              onPress={() => navigation.navigate("AdminReports")}
            />
          ) : null}
          {show("reports.manage") ? (
            <AdminCard
              title="الأخطاء"
              subtitle="كراشات وأخطاء التطبيق"
              icon="bug-outline"
              onPress={() => navigation.navigate("AdminAppErrors")}
            />
          ) : null}
          {show("users.manage") ? (
            <AdminCard
              title="الأنواع اللي ينفع تتحظر"
              subtitle="تفعيل أو قفل الحظر لكل نوع حساب"
              icon="shield-half-outline"
              onPress={() => navigation.navigate("AdminBlockTypes")}
            />
          ) : null}
          {show("moderation.words.manage") ? (
            <AdminCard
              title="الكلمات المسيئة"
              subtitle="فلتر الشات والبوستات"
              icon="shield-outline"
              onPress={() => navigation.navigate("AdminModerationWords")}
            />
          ) : null}
          {show("reports.manage") ? (
            <AdminCard
              title="سجل النشاط"
              subtitle="مين عمل إيه وإمتى"
              icon="time-outline"
              onPress={() => navigation.navigate("AdminActivityLog")}
            />
          ) : null}
          {show("customization.edit") ? (
            <AdminCard
              title="التعديلات"
              subtitle="ألوان الحسابات وتخصيص الشكل"
              icon="color-palette-outline"
              onPress={() => navigation.navigate("AdminCustomization")}
            />
          ) : null}
          {show("customization.edit") ? (
            <AdminCard
              title="تحديث التطبيق"
              subtitle="أحدث إصدار وإجباري أو اختياري"
              icon="cloud-download-outline"
              onPress={() => navigation.navigate("AdminAppUpdate")}
            />
          ) : null}
          {show("posts.moderate") ? (
            <AdminCard
              title="إدارة البوستات"
              subtitle="تثبيت، إعلان رسمي، إخفاء وحذف ناعم"
              icon="newspaper-outline"
              onPress={() => navigation.navigate("AdminPosts")}
            />
          ) : null}
          {show("ui.edit_heroes") ? (
            <AdminCard
              title="تعديل محتوى الأبطال"
              subtitle="نصوص البطل وفيديو الشرح"
              icon="create-outline"
              onPress={() => navigation.navigate("AdminHeroContent")}
            />
          ) : null}
          {show("ui.edit_heroes") ? (
            <AdminCard
              title="كونتر الأبطال"
              subtitle="نصايح اللعب ضد كل بطل، ومين يغلبه — من غير تحديث للتطبيق"
              icon="shield-outline"
              onPress={() => navigation.navigate("AdminHeroCounter")}
            />
          ) : null}
          {show("ui.edit_carousel") ? (
            <AdminCard
              title="تعديل الكاروسيل"
              subtitle="شرائح الرئيسية: صورة ونص وزرار ووجهة"
              icon="images-outline"
              onPress={() => navigation.navigate("AdminCarousel")}
            />
          ) : null}
          {show("ui.edit_free_screen") ? (
            <AdminCard
              title="الشاشة الحرّة"
              subtitle="بلوكات: صورة ونص وشارة وزرار بلينك — إضافة وترتيب وإخفاء"
              icon="albums-outline"
              onPress={() => navigation.navigate("AdminFreeScreen")}
            />
          ) : null}
          {show("spells.edit") ? (
            <AdminCard
              title="تصنيف التعويذات"
              subtitle="تحديد تصنيف كل تعويذة: هجوم / دفاع / تحكم / دعم"
              icon="flash-outline"
              onPress={() => navigation.navigate("AdminSpellCategories")}
            />
          ) : null}
          {show("ui.edit_tierlist") ? (
            <AdminCard
              title="تعديل التير ليست"
              subtitle="تغيير تير بطل وتثبيته ضد السكربت"
              icon="podium-outline"
              onPress={() => navigation.navigate("AdminTierList")}
            />
          ) : null}
          {show("permissions.manage") ? (
            <AdminCard
              title="تعديل الصلاحيات"
              subtitle="مين يقدر يعدّل إيه، لكل نوع حساب"
              icon="key-outline"
              onPress={() => navigation.navigate("AdminPermissions")}
            />
          ) : null}
          {show("ui.edit_strings") ? (
            <AdminCard
              title="نصوص الواجهة"
              subtitle="أسماء التابات وعناوين الرئيسية واللافتات"
              icon="text-outline"
              onPress={() => navigation.navigate("AdminUiStrings")}
            />
          ) : null}
          {show("ui.edit_sections") ? (
            <AdminCard
              title="تعديل الأقسام"
              subtitle="سويتشات التعديل لأقسام التطبيق"
              icon="options-outline"
              onPress={() => navigation.navigate("AdminSections")}
            />
          ) : null}
          {/* الإشعارات ليها صلاحية مستقلة عن «رسائل التواصل»: الأدمن يقدر
              يدّيها لمشرف من غير ما يدّيه باقي الأدوات. */}
          {show("notifications.send") ? (
            <AdminCard
              title="الإشعارات"
              subtitle="إرسال إشعار جماعي لكل الأجهزة"
              icon="notifications-outline"
              onPress={() => navigation.navigate("AdminPush")}
            />
          ) : null}
          {show("users.manage") ? (
            <AdminCard
              title="إدارة المستخدمين"
              subtitle="بحث، أدوار، ميوت وحظر"
              icon="people-outline"
              wide
              onPress={() => navigation.navigate("AdminUsers")}
            />
          ) : null}
        </View>
      </ScrollView>
    </View>
  );
}

const createStyles = (theme: ThemeColors) =>
  StyleSheet.create({
    container: { flex: 1, backgroundColor: theme.background },
    content: { padding: SPACING.lg, paddingTop: SCREEN_TOP_GAP },
    emptyBox: {
      borderWidth: 1,
      borderColor: theme.goldHairline,
      borderRadius: 14,
      padding: SPACING.md,
      marginBottom: SPACING.md,
      backgroundColor: theme.surface,
    },
    emptyText: {
      fontFamily: APP_FONT.regular,
      color: theme.textSecondary,
      fontSize: 12.5,
      textAlign: "right",
      writingDirection: "rtl",
      lineHeight: 20,
    },
    grid: {
      flexDirection: "row-reverse",
      flexWrap: "wrap",
      gap: SPACING.md,
    },
  });

// src/navigation/StackNavigator.tsx

import React from "react";
import { useSelector } from "react-redux";
import { createNativeStackNavigator, NativeStackHeaderProps } from "@react-navigation/native-stack";
import TabNavigator from "./TabNavigator";
import CustomHeader from "../components/shared/CustomHeader";

// 1. استيراد شاشات الدرج هنا أيضًا
import AboutScreen from "../screens/AboutScreen";
import NotificationsSettingsScreen from "../screens/NotificationsSettingsScreen";

import ContactScreen from "../screens/ContactScreen";
import SuggestionsScreen from "../screens/SuggestionsScreen";
import PrivacyPolicyScreen from "../screens/PrivacyPolicyScreen";
import TermsOfServiceScreen from "../screens/TermsOfServiceScreen";

import HeroesListScreen from "../screens/heroes/HeroesListScreen";
import HeroRankingScreen from "../screens/heroes/HeroRankingScreen";
import TierListScreen from "../screens/heroes/TierListScreen";
import RedeemCodesScreen from "../screens/RedeemCodesScreen";
import BuildCompareScreen from "../screens/BuildCompareScreen";
import ItemsListScreen from "../screens/equipments/EquipmentsListScreen";
import SpellsListScreen from "../screens/spells/SpellsListScreen";
import HeroDetailScreen from "../screens/heroes/HeroDetailScreen";
import EmblemsListScreen from "../screens/emblems/EmblemsListScreen";
import EquipmentDetailScreen from "../screens/equipments/EquipmentDetailScreen";
import ShopManagementScreen from "../screens/ShopManagementScreen";
import AccountMarketScreen from "../screens/AccountMarketScreen";
import AccountOfferDetailScreen from "../screens/AccountOfferDetailScreen";
import AccountOfferFormScreen from "../screens/AccountOfferFormScreen";

import AdminRouteGuard from "../components/admin/AdminRouteGuard";

// شاشات الأدمن (١٦ شاشة) مش جزء من مسار المستخدم العادي، فبتتحمّل عند
// الطلب بس — الباندل الأولي بيصغر ومحدش بينزّل كود إدارة مش محتاجه.
const AdminPushScreen = React.lazy(() => import("../screens/admin/AdminPushScreen"));
const AdminDashboardScreen = React.lazy(() => import("../screens/AdminDashboardScreen"));
const AdminStatsScreen = React.lazy(() => import("../screens/admin/AdminStatsScreen"));
const AdminSectionViewsScreen = React.lazy(
  () => import("../screens/admin/AdminSectionViewsScreen"),
);
const AdminMessagesScreen = React.lazy(() => import("../screens/admin/AdminMessagesScreen"));
const AdminReportsScreen = React.lazy(() => import("../screens/admin/AdminReportsScreen"));
const AdminAppErrorsScreen = React.lazy(() => import("../screens/admin/AdminAppErrorsScreen"));
const AdminUsersScreen = React.lazy(() => import("../screens/admin/AdminUsersScreen"));
const AdminCustomizationScreen = React.lazy(
  () => import("../screens/admin/AdminCustomizationScreen"),
);
const AdminPermissionsScreen = React.lazy(() => import("../screens/admin/AdminPermissionsScreen"));
const AdminSectionsScreen = React.lazy(() => import("../screens/admin/AdminSectionsScreen"));
const AdminUiStringsScreen = React.lazy(() => import("../screens/admin/AdminUiStringsScreen"));
const AdminTierListScreen = React.lazy(() => import("../screens/admin/AdminTierListScreen"));
const AdminCarouselScreen = React.lazy(() => import("../screens/admin/AdminCarouselScreen"));
const AdminFreeScreen = React.lazy(() => import("../screens/admin/AdminFreeScreen"));
const AdminHeroContentScreen = React.lazy(() => import("../screens/admin/AdminHeroContentScreen"));
const AdminPostsScreen = React.lazy(() => import("../screens/admin/AdminPostsScreen"));
const AdminAppUpdateScreen = React.lazy(() => import("../screens/admin/AdminAppUpdateScreen"));

const AdminAccountOffersScreen = React.lazy(
  () => import("../screens/admin/AdminAccountOffersScreen"),
);

import FreeScreen from "../screens/FreeScreen";

import ExploreMoreScreen from "../screens/ExploreMoreScreen";
import LiveTournamentScreen from "../screens/LiveTournamentScreen";
import LiveTournamentNotice from "../components/shared/LiveTournamentNotice";
import { View } from "react-native";
import { useThemedScreenLayout } from "../components/shared/ThemedScreenLayout";
import { useTheme } from "../context/ThemeContext";
import ChangePasswordScreen from "../screens/auth/ChangePasswordScreen";
import AccountSettingsScreen from "../screens/account/AccountSettingsScreen";
import DeleteAccountScreen from "../screens/account/DeleteAccountScreen";
import DataRequestScreen from "../screens/DataRequestScreen";
import TeamDetailScreen from "../screens/TeamDetailScreen";
import OffersListScreen from "../screens/OffersListScreen";
import TopUpSitesScreen from "../screens/TopUpSitesScreen";
import OfferDetailScreen from "../screens/OfferDetailScreen";
import UpdatesFeedScreen from "../screens/UpdatesFeedScreen";
import { RootState } from "../store/store";
import { RootStackParamList } from "./types";
import { getFocusedRouteNameFromRoute } from "@react-navigation/native";
const Stack = createNativeStackNavigator<RootStackParamList>();

export default function StackNavigator() {
  const hasUnreadUpdates = useSelector((state: RootState) => state?.hokFeed?.hasUnread === true);
  const { theme } = useTheme();
  const screenLayout = useThemedScreenLayout();

  return (
    // خلفية الحاوية بلون الثيم: دي الطبقة اللي بتظهر ورا أي شاشة في الـStack
    // (كانت من غير خلفية خالص، فأي مساحة ما اترسمش فيها حاجة كانت شفافة).
    <View style={{ flex: 1, backgroundColor: theme.background }}>
      <React.Suspense fallback={<View style={{ flex: 1, backgroundColor: theme.background }} />}>
        <Stack.Navigator
          // الشريط الأرضي المشترك (شوف ThemedScreenLayout).
          screenLayout={screenLayout}
          screenOptions={{
            // كل شاشة في الـStack بقت بخلفية من الثيم — فالمنطقة اللي تحت
            // المحتوى (فوق شريط النظام) مش هتبان شفافة في أي شاشة فرعية.
            contentStyle: { backgroundColor: theme.background },
            header: (props: NativeStackHeaderProps) => {
              const title = props.options.title;
              const canGoBack = props.navigation.canGoBack();
              return (
                <CustomHeader
                  title={title}
                  // showMenu={!canGoBack}
                  canGoBack={canGoBack}
                  showNotifications={props.route.name === "Tabs"}
                  notificationUnread={props.route.name === "Tabs" && hasUnreadUpdates}
                  onNotificationPress={() => props.navigation.navigate("Updates")}
                />
              );
            },
          }}
        >
          <Stack.Screen
            name="Tabs"
            component={TabNavigator}
            options={({ route }) => ({
              headerShown: (getFocusedRouteNameFromRoute(route) ?? "الرئيسية") === "الرئيسية",
            })}
          />
          <Stack.Screen
            name="Updates"
            component={UpdatesFeedScreen}
            options={{ title: "\u0627\u0644\u062a\u062d\u062f\u064a\u062b\u0627\u062a" }}
          />

          {/* 2. إضافة شاشات الدرج هنا كشاشات عادية في الـ Stack */}
          <Stack.Screen name="About" component={AboutScreen} options={{ headerShown: false }} />
          <Stack.Screen
            name="NotificationsSettings"
            component={NotificationsSettingsScreen}
            options={{ title: "الإشعارات" }}
          />
          <Stack.Screen
            name="Contact"
            component={ContactScreen}
            options={{ title: "تواصل معنا" }}
          />
          <Stack.Screen
            name="Suggestions"
            component={SuggestionsScreen}
            options={{ title: "الاقتراحات" }}
          />

          {/* V-- إضافة الشاشات الجديدة هنا --V */}
          <Stack.Screen
            name="PrivacyPolicy"
            component={PrivacyPolicyScreen}
            options={{ title: "سياسة الخصوصية" }}
          />
          <Stack.Screen
            name="TermsOfService"
            component={TermsOfServiceScreen}
            options={{ title: "الشروط والأحكام" }}
          />
          <Stack.Screen
            name="HeroesList"
            component={HeroesListScreen}
            options={{ title: "الأبطال" }}
          />
          <Stack.Screen
            name="TierList"
            component={TierListScreen}
            options={{ title: "تير ليست موسم 16" }}
          />
          <Stack.Screen
            name="RedeemCodes"
            component={RedeemCodesScreen}
            options={{ title: "أكواد الاسترداد" }}
          />
          <Stack.Screen
            name="BuildCompare"
            component={BuildCompareScreen}
            options={{ title: "مقارنة البيلدات" }}
          />
          <Stack.Screen
            name="HeroRanking"
            component={HeroRankingScreen}
            options={{ title: "ترتيب الأبطال" }}
          />
          <Stack.Screen
            name="ItemsList"
            component={ItemsListScreen}
            options={{ title: "المعدات" }}
          />
          <Stack.Screen
            name="SpellsList"
            component={SpellsListScreen}
            options={{ title: "التعويذات" }}
          />
          <Stack.Screen
            name="EmblemsList"
            component={EmblemsListScreen}
            // The screen draws the mockups' stack header itself.
            options={{ headerShown: false }}
          />
          <Stack.Screen
            name="HeroDetail"
            component={HeroDetailScreen}
            // يمكننا إضافة هيدر مخصص هنا لاحقًا
            options={{ headerShown: false, headerTitle: "تفاصيل البطل" }}
          />
          <Stack.Screen
            name="EquipmentDetail"
            component={EquipmentDetailScreen}
            options={{ headerShown: false }} // 👈 مهم لإخفاء الهيدر الافتراضي (لأنك عملت هيدر ثابت بنفسك)
          />
          <Stack.Screen
            name="OffersList"
            component={OffersListScreen}
            options={{ headerShown: false }}
          />
          <Stack.Screen
            name="TopUpSites"
            component={TopUpSitesScreen}
            options={{ headerShown: false }}
          />
          <Stack.Screen
            name="OfferDetail"
            component={OfferDetailScreen}
            options={{ title: "تفاصيل العرض" }}
          />
          <Stack.Screen
            name="AccountMarket"
            component={AccountMarketScreen}
            options={{ title: "عروض شركاء" }}
          />
          <Stack.Screen
            name="AccountOfferDetail"
            component={AccountOfferDetailScreen}
            options={{ title: "تفاصيل الحساب" }}
          />
          <Stack.Screen
            name="AccountOfferForm"
            component={AccountOfferFormScreen}
            options={{ title: "عرضي للبيع" }}
          />
          <Stack.Screen
            name="TeamDetail"
            component={TeamDetailScreen}
            options={{ headerShown: false }}
          />
          <Stack.Screen
            name="AdminDashboard"
            component={AdminDashboardScreen}
            options={{ headerShown: false }}
          />
          <Stack.Screen name="AdminStats" options={{ headerShown: false }}>
            {() => (
              <AdminRouteGuard permissionKey="stats.view">
                <AdminStatsScreen />
              </AdminRouteGuard>
            )}
          </Stack.Screen>
          <Stack.Screen name="AdminSectionViews" options={{ headerShown: false }}>
            {() => (
              <AdminRouteGuard permissionKey="sections.view">
                <AdminSectionViewsScreen />
              </AdminRouteGuard>
            )}
          </Stack.Screen>
          <Stack.Screen name="AdminMessages" options={{ headerShown: false }}>
            {() => (
              <AdminRouteGuard permissionKey="messages.manage">
                <AdminMessagesScreen />
              </AdminRouteGuard>
            )}
          </Stack.Screen>
          <Stack.Screen name="AdminReports" options={{ headerShown: false }}>
            {() => (
              <AdminRouteGuard permissionKey="reports.manage">
                <AdminReportsScreen />
              </AdminRouteGuard>
            )}
          </Stack.Screen>
          <Stack.Screen name="AdminAppErrors" options={{ headerShown: false }}>
            {() => (
              // نفس صلاحية البلاغات: سجل الأخطاء جزء من متابعة مشاكل المستخدمين،
              // ومفيش مفتاح صلاحية مستقل ليه في الكتالوج دلوقتي.
              <AdminRouteGuard permissionKey="reports.manage">
                <AdminAppErrorsScreen />
              </AdminRouteGuard>
            )}
          </Stack.Screen>
          <Stack.Screen name="AdminUsers" options={{ headerShown: false }}>
            {() => (
              <AdminRouteGuard permissionKey="users.manage">
                <AdminUsersScreen />
              </AdminRouteGuard>
            )}
          </Stack.Screen>
          <Stack.Screen name="AdminAccountOffers" options={{ headerShown: false }}>
            {() => (
              <AdminRouteGuard permissionKey="shop.accounts.review">
                <AdminAccountOffersScreen />
              </AdminRouteGuard>
            )}
          </Stack.Screen>
          <Stack.Screen name="AdminPush" options={{ headerShown: false }}>
            {() => (
              <AdminRouteGuard permissionKey="notifications.send">
                <AdminPushScreen />
              </AdminRouteGuard>
            )}
          </Stack.Screen>
          <Stack.Screen name="AdminCustomization" options={{ headerShown: false }}>
            {() => (
              <AdminRouteGuard permissionKey="customization.edit">
                <AdminCustomizationScreen />
              </AdminRouteGuard>
            )}
          </Stack.Screen>
          <Stack.Screen
            name="LiveTournament"
            component={LiveTournamentScreen}
            options={{ headerShown: false }}
          />
          <Stack.Screen
            name="ExploreMore"
            component={ExploreMoreScreen}
            options={{ headerShown: false }}
          />
          <Stack.Screen name="AdminPosts" options={{ headerShown: false }}>
            {() => (
              <AdminRouteGuard permissionKey="posts.moderate">
                <AdminPostsScreen />
              </AdminRouteGuard>
            )}
          </Stack.Screen>
          <Stack.Screen name="AdminHeroContent" options={{ headerShown: false }}>
            {() => (
              <AdminRouteGuard permissionKey="ui.edit_heroes">
                <AdminHeroContentScreen />
              </AdminRouteGuard>
            )}
          </Stack.Screen>
          <Stack.Screen name="AdminCarousel" options={{ headerShown: false }}>
            {() => (
              <AdminRouteGuard permissionKey="ui.edit_carousel">
                <AdminCarouselScreen />
              </AdminRouteGuard>
            )}
          </Stack.Screen>
          <Stack.Screen name="AdminFreeScreen" options={{ headerShown: false }}>
            {() => (
              <AdminRouteGuard permissionKey="ui.edit_free_screen">
                <AdminFreeScreen />
              </AdminRouteGuard>
            )}
          </Stack.Screen>
          <Stack.Screen name="FreeScreen" component={FreeScreen} options={{ headerShown: false }} />
          <Stack.Screen name="AdminTierList" options={{ headerShown: false }}>
            {() => (
              <AdminRouteGuard permissionKey="ui.edit_tierlist">
                <AdminTierListScreen />
              </AdminRouteGuard>
            )}
          </Stack.Screen>
          <Stack.Screen name="AdminPermissions" options={{ headerShown: false }}>
            {() => (
              <AdminRouteGuard permissionKey="permissions.manage">
                <AdminPermissionsScreen />
              </AdminRouteGuard>
            )}
          </Stack.Screen>
          <Stack.Screen name="AdminSections" options={{ headerShown: false }}>
            {() => (
              <AdminRouteGuard permissionKey="ui.edit_sections">
                <AdminSectionsScreen />
              </AdminRouteGuard>
            )}
          </Stack.Screen>
          <Stack.Screen name="AdminAppUpdate" options={{ headerShown: false }}>
            {() => (
              <AdminRouteGuard permissionKey="customization.edit">
                <AdminAppUpdateScreen />
              </AdminRouteGuard>
            )}
          </Stack.Screen>
          <Stack.Screen name="AdminUiStrings" options={{ headerShown: false }}>
            {() => (
              <AdminRouteGuard permissionKey="ui.edit_strings">
                <AdminUiStringsScreen />
              </AdminRouteGuard>
            )}
          </Stack.Screen>
          <Stack.Screen
            name="ChangePassword"
            component={ChangePasswordScreen}
            options={{ headerShown: false }}
          />
          <Stack.Screen
            name="AccountSettings"
            component={AccountSettingsScreen}
            options={{ headerShown: false }}
          />
          <Stack.Screen
            name="DeleteAccount"
            component={DeleteAccountScreen}
            options={{ headerShown: false }}
          />
          <Stack.Screen
            name="DataRequest"
            component={DataRequestScreen}
            options={{ title: "طلب نسخة من بياناتك" }}
          />
          <Stack.Screen
            name="ShopManagement"
            component={ShopManagementScreen}
            options={{ title: "إدارة عرضي" }}
          />
        </Stack.Navigator>
      </React.Suspense>
      <LiveTournamentNotice />
    </View>
  );
}

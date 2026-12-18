// src/navigation/StackNavigator.tsx

import React from "react";
import { useSelector } from "react-redux";
import {
  createNativeStackNavigator,
  NativeStackHeaderProps,
} from "@react-navigation/native-stack";
import TabNavigator from "./TabNavigator";
import CustomHeader from "../components/shared/CustomHeader";

// 1. استيراد شاشات الدرج هنا أيضًا
import AboutScreen from "../screens/AboutScreen";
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
import AdminDashboardScreen from "../screens/AdminDashboardScreen";
import AdminRouteGuard from "../components/admin/AdminRouteGuard";
import AdminStatsScreen from "../screens/admin/AdminStatsScreen";
import AdminSectionViewsScreen from "../screens/admin/AdminSectionViewsScreen";
import AdminMessagesScreen from "../screens/admin/AdminMessagesScreen";
import AdminReportsScreen from "../screens/admin/AdminReportsScreen";
import AdminUsersScreen from "../screens/admin/AdminUsersScreen";
import AdminCustomizationScreen from "../screens/admin/AdminCustomizationScreen";
import AdminPermissionsScreen from "../screens/admin/AdminPermissionsScreen";
import AdminSectionsScreen from "../screens/admin/AdminSectionsScreen";
import AdminUiStringsScreen from "../screens/admin/AdminUiStringsScreen";
import AdminTierListScreen from "../screens/admin/AdminTierListScreen";
import AdminCarouselScreen from "../screens/admin/AdminCarouselScreen";
import AdminFreeScreen from "../screens/admin/AdminFreeScreen";
import FreeScreen from "../screens/FreeScreen";
import AdminHeroContentScreen from "../screens/admin/AdminHeroContentScreen";
import AdminPostsScreen from "../screens/admin/AdminPostsScreen";
import ExploreMoreScreen from "../screens/ExploreMoreScreen";
import LiveTournamentScreen from "../screens/LiveTournamentScreen";
import LiveTournamentNotice from "../components/shared/LiveTournamentNotice";
import { View } from "react-native";
import ChangePasswordScreen from "../screens/auth/ChangePasswordScreen";
import AccountSettingsScreen from "../screens/account/AccountSettingsScreen";
import DeleteAccountScreen from "../screens/account/DeleteAccountScreen";
import TeamDetailScreen from "../screens/TeamDetailScreen";
import OffersListScreen from "../screens/OffersListScreen";
import OfferDetailScreen from "../screens/OfferDetailScreen";
import UpdatesFeedScreen from "../screens/UpdatesFeedScreen";
import { RootState } from "../store/store";
import { RootStackParamList } from "./types";
import { getFocusedRouteNameFromRoute } from "@react-navigation/native";
const Stack = createNativeStackNavigator<RootStackParamList>();

export default function StackNavigator() {
  const hasUnreadUpdates = useSelector((state: RootState) => state?.hokFeed?.hasUnread === true);

  return (
    <View style={{ flex: 1 }}>
    <Stack.Navigator
      screenOptions={{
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
      <Stack.Screen
        name="About"
        component={AboutScreen}
        options={{ title: "عن التطبيق" }}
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
      <Stack.Screen name="TierList" component={TierListScreen} options={{ title: "تير ليست موسم 16" }} />
      <Stack.Screen name="RedeemCodes" component={RedeemCodesScreen} options={{ title: "أكواد الاسترداد" }} />
      <Stack.Screen name="BuildCompare" component={BuildCompareScreen} options={{ title: "مقارنة البيلدات" }} />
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
        name="OfferDetail"
        component={OfferDetailScreen}
        options={{ title: "تفاصيل العرض" }}
      />
      <Stack.Screen
        name="AccountMarket"
        component={AccountMarketScreen}
        options={{ title: "سوق الحسابات" }}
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
        {(props) => (
          <AdminRouteGuard permissionKey="stats.view">
            <AdminStatsScreen {...(props as any)} />
          </AdminRouteGuard>
        )}
      </Stack.Screen>
      <Stack.Screen name="AdminSectionViews" options={{ headerShown: false }}>
        {(props) => (
          <AdminRouteGuard permissionKey="sections.view">
            <AdminSectionViewsScreen {...(props as any)} />
          </AdminRouteGuard>
        )}
      </Stack.Screen>
      <Stack.Screen name="AdminMessages" options={{ headerShown: false }}>
        {(props) => (
          <AdminRouteGuard permissionKey="messages.manage">
            <AdminMessagesScreen {...(props as any)} />
          </AdminRouteGuard>
        )}
      </Stack.Screen>
      <Stack.Screen name="AdminReports" options={{ headerShown: false }}>
        {(props) => (
          <AdminRouteGuard permissionKey="reports.manage">
            <AdminReportsScreen {...(props as any)} />
          </AdminRouteGuard>
        )}
      </Stack.Screen>
      <Stack.Screen name="AdminUsers" options={{ headerShown: false }}>
        {(props) => (
          <AdminRouteGuard permissionKey="users.manage">
            <AdminUsersScreen {...(props as any)} />
          </AdminRouteGuard>
        )}
      </Stack.Screen>
      <Stack.Screen name="AdminCustomization" options={{ headerShown: false }}>
        {(props) => (
          <AdminRouteGuard permissionKey="customization.edit">
            <AdminCustomizationScreen {...(props as any)} />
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
        {(props) => (
          <AdminRouteGuard permissionKey="posts.moderate">
            <AdminPostsScreen {...(props as any)} />
          </AdminRouteGuard>
        )}
      </Stack.Screen>
      <Stack.Screen name="AdminHeroContent" options={{ headerShown: false }}>
        {(props) => (
          <AdminRouteGuard permissionKey="ui.edit_heroes">
            <AdminHeroContentScreen {...(props as any)} />
          </AdminRouteGuard>
        )}
      </Stack.Screen>
      <Stack.Screen name="AdminCarousel" options={{ headerShown: false }}>
        {(props) => (
          <AdminRouteGuard permissionKey="ui.edit_carousel">
            <AdminCarouselScreen {...(props as any)} />
          </AdminRouteGuard>
        )}
      </Stack.Screen>
      <Stack.Screen name="AdminFreeScreen" options={{ headerShown: false }}>
        {(props) => (
          <AdminRouteGuard permissionKey="ui.edit_free_screen">
            <AdminFreeScreen {...(props as any)} />
          </AdminRouteGuard>
        )}
      </Stack.Screen>
      <Stack.Screen
        name="FreeScreen"
        component={FreeScreen}
        options={{ headerShown: false }}
      />
      <Stack.Screen name="AdminTierList" options={{ headerShown: false }}>
        {(props) => (
          <AdminRouteGuard permissionKey="ui.edit_tierlist">
            <AdminTierListScreen {...(props as any)} />
          </AdminRouteGuard>
        )}
      </Stack.Screen>
      <Stack.Screen name="AdminPermissions" options={{ headerShown: false }}>
        {(props) => (
          <AdminRouteGuard permissionKey="permissions.manage">
            <AdminPermissionsScreen {...(props as any)} />
          </AdminRouteGuard>
        )}
      </Stack.Screen>
      <Stack.Screen name="AdminSections" options={{ headerShown: false }}>
        {(props) => (
          <AdminRouteGuard permissionKey="ui.edit_sections">
            <AdminSectionsScreen {...(props as any)} />
          </AdminRouteGuard>
        )}
      </Stack.Screen>
      <Stack.Screen name="AdminUiStrings" options={{ headerShown: false }}>
        {(props) => (
          <AdminRouteGuard permissionKey="ui.edit_strings">
            <AdminUiStringsScreen {...(props as any)} />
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
        name="ShopManagement"
        component={ShopManagementScreen}
        options={{ title: "إدارة عرضي" }}
      />
    </Stack.Navigator>
      <LiveTournamentNotice />
    </View>
  );
}

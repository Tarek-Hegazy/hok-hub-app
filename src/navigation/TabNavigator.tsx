import React from "react";
import { createBottomTabNavigator } from "@react-navigation/bottom-tabs";
import HomeScreen from "../screens/HomeScreen";
// import HeroesScreen from "../screens/HeroesScreen";
// import PartnersScreen from "../screens/PartnersScreen";
import CommunityScreen from "../screens/CommunityScreen"; // <-- ضيف السطر ده
import ChatScreen from "../screens/ChatsScreen"; // <-- وضيف السطر ده
import ProfileScreen from "../screens/ProfileScreen";
import CustomTabBar from "./CustomTabBar"; // <-- 1. استيراد المكون الجديد
import StoreScreen from "../screens/StoreScreen";
import { AppTabParamList } from "./types";

const Tab = createBottomTabNavigator<AppTabParamList>();

export default function TabNavigator() {
  return (
    // --- 2. تم تعديل الـ Navigator هنا ---
    <Tab.Navigator
      tabBar={(props) => <CustomTabBar {...props} />} // <-- استخدام المكون الجديد
      screenOptions={{ headerShown: false }}
    >
      <Tab.Screen name="الرئيسية" component={HomeScreen} />
      {/* <Tab.Screen name="الأبطال" component={HeroesScreen} /> */}
      <Tab.Screen name="Community" component={CommunityScreen} />
      <Tab.Screen name="الأحداث" component={StoreScreen} />
      {/* <Tab.Screen name="الشركاء" component={PartnersScreen} /> */}
      <Tab.Screen name="المحادثات" component={ChatScreen} />
      <Tab.Screen name="الحساب" component={ProfileScreen} />
    </Tab.Navigator>
  );
}

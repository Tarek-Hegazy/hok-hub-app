import React, { useEffect } from "react";
import { View } from "react-native";
import { useFonts } from "expo-font";
import {
  SafeAreaProvider,
  initialWindowMetrics,
  SafeAreaInsetsContext,
} from "react-native-safe-area-context";
import { Provider } from "react-redux";
import { NavigationContainer } from "@react-navigation/native";
import { createNativeStackNavigator } from "@react-navigation/native-stack";
import { store } from "../src/store/store";
import { useDispatch } from "react-redux";
import { fetchEquipment } from "../src/store/slices/equipmentSlice";
import { fetchEmblems } from "../src/store/slices/emblemsSlice";
import { fetchTalents } from "../src/store/slices/talentsSlice";
import { fetchSpells } from "../src/store/slices/spellsSlice";
import { fetchHeroes } from "../src/store/slices/heroesSlice";
import { ThemeProvider } from "../src/context/ThemeContext";
import { APP_FONT, APP_FONT_ALIASES, APP_FONT_ASSETS } from "../src/theme/typography";
import GuideDetailScreen from "../src/screens/GuideDetailScreen";
import GuideScreen from "../src/screens/GuideScreen";
import HomeScreen from "../src/screens/HomeScreen";
import TeamsScreen from "../src/screens/TeamsScreen";
import TeamDetailScreen from "../src/screens/TeamDetailScreen";
import CommunityScreen from "../src/screens/CommunityScreen";
import StoreScreen from "../src/screens/StoreScreen";
import ProfileScreen from "../src/screens/ProfileScreen";
import RedeemCodesScreen from "../src/screens/RedeemCodesScreen";
import UpdatesFeedScreen from "../src/screens/UpdatesFeedScreen";
import AdminDashboardScreen from "../src/screens/AdminDashboardScreen";
import AdminEquipmentTranslationsScreen from "../src/screens/admin/AdminEquipmentTranslationsScreen";
import SpellsListScreen from "../src/screens/spells/SpellsListScreen";
import AboutScreen from "../src/screens/AboutScreen";
import PosterPreview from "./PosterPreview";
import TierListScreen from "../src/screens/heroes/TierListScreen";
import HeroDetailScreen from "../src/screens/heroes/HeroDetailScreen";
import EquipmentDetailScreen from "../src/screens/equipments/EquipmentDetailScreen";
import CounterVersusScreen from "../src/screens/counter/CounterVersusScreen";
import CounterTeamScreen from "../src/screens/counter/CounterTeamScreen";
import CounterVersusPickerScreen from "../src/screens/counter/CounterVersusPickerScreen";
import CounterResultsScreen from "../src/screens/counter/CounterResultsScreen";
import HeroesListScreen from "../src/screens/heroes/HeroesListScreen";
import EquipmentsListScreen from "../src/screens/equipments/EquipmentsListScreen";
import EmblemsListScreen from "../src/screens/emblems/EmblemsListScreen";
import ExploreMoreScreen from "../src/screens/ExploreMoreScreen";
import TopUpSitesScreen from "../src/screens/TopUpSitesScreen";
import ToolsScreen from "../src/screens/ToolsScreen";
import HeroCounterScreen from "../src/screens/counter/HeroCounterScreen";
import EquipmentCounterScreen from "../src/screens/counter/EquipmentCounterScreen";
import EmblemCalculatorScreen from "../src/screens/emblems/EmblemCalculatorScreen";
import PatchArchiveScreen from "../src/screens/PatchArchiveScreen";
import AdminHeroCounterScreen from "../src/screens/admin/AdminHeroCounterScreen";
import BuildSimulatorScreen from "../src/screens/build/BuildSimulatorScreen";
import BuildCompareScreen from "../src/screens/BuildCompareScreen";

const q =
  typeof window !== "undefined" && window.location && window.location.search
    ? new URLSearchParams(window.location.search)
    : new URLSearchParams();

const Stack = createNativeStackNavigator();

const SCREENS: Record<string, { component: React.ComponentType<any>; params?: object }> = {
  guide: { component: GuideDetailScreen, params: { guideId: q.get("guide") || "pro-tips" } },
  picker: { component: CounterTeamScreen },
  counterTeam: { component: CounterTeamScreen },
  counterVersusPicker: { component: CounterVersusPickerScreen },
  results: {
    component: CounterResultsScreen,
    params: { heroIds: (q.get("ids") || "115,196,121,542,118").split(",") },
  },
  heroes: { component: HeroesListScreen },
  equipments: { component: EquipmentsListScreen },
  emblems: { component: EmblemsListScreen },
  explore: { component: ExploreMoreScreen },
  home: { component: HomeScreen },
  guides: { component: GuideScreen },
  heroDetail: { component: HeroDetailScreen, params: { heroId: q.get("heroId") || "115" } },
  equipmentDetail: {
    component: EquipmentDetailScreen,
    params: { itemId: q.get("equipmentId") || "1" },
  },
  spells: { component: SpellsListScreen },
  about: { component: AboutScreen },
  poster: { component: PosterPreview },
  tier: { component: TierListScreen },
  teams: { component: TeamsScreen },
  community: { component: CommunityScreen },
  teamDetail: { component: TeamDetailScreen, params: { teamId: q.get("teamId") || "" } },
  teamSettings: {
    component: TeamDetailScreen,
    params: { teamId: q.get("teamId") || "", settingsOnly: true },
  },
  store: { component: StoreScreen },
  topup: { component: TopUpSitesScreen },
  tools: { component: ToolsScreen },
  heroCounter: {
    component: HeroCounterScreen,
    params: { heroId: q.get("heroId") },
  },
  equipCounter: { component: EquipmentCounterScreen },
  emblemCalc: { component: EmblemCalculatorScreen },
  patches: { component: PatchArchiveScreen },
  adminHeroCounter: { component: AdminHeroCounterScreen },
  buildSim: { component: BuildSimulatorScreen },
  buildCompare: { component: BuildCompareScreen },
  profile: { component: ProfileScreen },
  redeem: { component: RedeemCodesScreen },
  updates: { component: UpdatesFeedScreen },
  admin: { component: AdminDashboardScreen },
  adminEquipmentTranslations: { component: AdminEquipmentTranslationsScreen },
  counterResults: {
    component: CounterResultsScreen,
    params: { heroIds: (q.get("heroIds") || "115,196,121,542,118").split(",") },
  },
  versus: {
    component: CounterVersusScreen,
    params: {
      myIds: (q.get("myIds") || "115,196,121,542,118").split(","),
      enemyIds: (q.get("enemyIds") || "120,124,126,131,133").split(","),
    },
  },
};

function Bootstrap({ screen }: { screen: string }) {
  const dispatch = useDispatch<any>();
  useEffect(() => {
    if (screen === "equipments") void dispatch(fetchEquipment(null));
    if (screen === "emblems") {
      void dispatch(fetchEmblems(null));
      void dispatch(fetchTalents(null));
    }
    if (screen === "equipmentDetail") void dispatch(fetchEquipment(null));
    // تفاصيل البطل بتعرض أيقونات المعدات والتعويذات من الستور — من غيرهم
    // الشبكة بتطلع فاضية في الماكت (التطبيق الحقيقي بيجيبهم من HeroPrefetch).
    if (screen === "heroDetail") {
      void dispatch(fetchEquipment(null));
      void dispatch(fetchSpells(null));
      void dispatch(fetchEmblems(null));
      void dispatch(fetchTalents(null));
    }
    if (screen === "tier") void dispatch(fetchHeroes(null));
    if (screen === "heroes") void dispatch(fetchHeroes(null));
    if (screen === "equipCounter") void dispatch(fetchEquipment(null));
    if (screen === "emblemCalc") {
      void dispatch(fetchEmblems(null));
      void dispatch(fetchTalents(null));
    }
  }, [dispatch, screen]);
  return null;
}

export default function PreviewApp() {
  const [fontsLoaded] = useFonts({
    [APP_FONT.regular]: APP_FONT_ASSETS.regular,
    [APP_FONT.medium]: APP_FONT_ASSETS.medium,
    [APP_FONT.semibold]: APP_FONT_ASSETS.semibold,
    [APP_FONT.bold]: APP_FONT_ASSETS.bold,
    ...APP_FONT_ALIASES,
  });
  if (!fontsLoaded) return <View style={{ flex: 1, backgroundColor: "#FFFDF8" }} />;
  const key = q.get("screen") || "picker";
  const target = SCREENS[key] ?? SCREENS.picker;
  const forcedInsets =
    q.get("insetsTop") || q.get("insetsBottom") || q.get("insets")
      ? {
          top: Number(q.get("insetsTop") ?? q.get("insets") ?? 0),
          bottom: Number(q.get("insetsBottom") ?? q.get("insets") ?? 0),
          left: 0,
          right: 0,
        }
      : null;
  return (
    <Provider store={store}>
      <ThemeProvider>
        <SafeAreaProvider
          initialMetrics={
            q.get("insets") || q.get("insetsTop") || q.get("insetsBottom")
              ? {
                  frame: { x: 0, y: 0, width: 390, height: 844 },
                  insets: {
                    top: Number(q.get("insetsTop") ?? q.get("insets") ?? 0),
                    bottom: Number(q.get("insetsBottom") ?? q.get("insets") ?? 0),
                    left: 0,
                    right: 0,
                  },
                }
              : initialWindowMetrics
          }
        >
          <SafeAreaInsetsContext.Consumer>
            {(ctx) => (
              <SafeAreaInsetsContext.Provider
                value={forcedInsets ?? ctx ?? { top: 0, bottom: 0, left: 0, right: 0 }}
              >
                <NavigationContainer>
                  <Bootstrap screen={q.get("screen") || "picker"} />
                  <Stack.Navigator screenOptions={{ headerShown: false }}>
                    <Stack.Screen
                      name="Preview"
                      component={target.component}
                      initialParams={target.params}
                    />
                    {/* شاشة "Tabs" الحقيقية في التطبيق؛ هنا بنركب ليستة الفرق
                        عشان نقدر نشوف الهبوط بعد الحذف في المعاينة. */}
                    <Stack.Screen name="Tabs" component={TeamsScreen} />
                  </Stack.Navigator>
                </NavigationContainer>
              </SafeAreaInsetsContext.Provider>
            )}
          </SafeAreaInsetsContext.Consumer>{" "}
        </SafeAreaProvider>
      </ThemeProvider>
    </Provider>
  );
}

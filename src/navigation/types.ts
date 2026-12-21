import { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { NavigatorScreenParams } from "@react-navigation/native";

// 1. تعريف الشاشات اللي جوه رحلة استكمال البيانات (زي ما هي)
export type OnboardingStackParamList = {
  Username: undefined;
  PersonalQuestions: undefined;
  GameplayQuestions: undefined;
};

export type OnboardingNavigationProp = NativeStackNavigationProp<OnboardingStackParamList>;

export type AppTabParamList = {
  الرئيسية: undefined;
  Community: { eventId?: string } | undefined;
  الشحن: undefined;
  الفرق: undefined;
  الحساب: undefined;
};

// 2. تم التعديل على الـ RootStackParamList الأصلي بتاعك
export type RootStackParamList = {
  Tabs: NavigatorScreenParams<AppTabParamList> | undefined;
  Splash: undefined;
  MainApp:
    { screen?: "HeroesList" | "Tabs"; params?: NavigatorScreenParams<AppTabParamList> } | undefined;
  // جذر ستاك الزائر: اسم مختلف عن MainApp عشان الـcontainer ميمسكش نفس الـroute
  GuestApp: undefined;

  // --- 👇 الإضافات الجديدة هنا 👇 ---
  // شاشات تسجيل الدخول (بتظهر فوق التطبيق عند الحاجة)
  Auth: undefined;
  Login: undefined;
  SignUp: undefined;
  ForgotPassword: undefined;
  ResetPassword: undefined;
  ProfileSetup: undefined;
  RecoveryCode: { email: string };

  // شاشات استكمال البيانات (بتظهر فوق التطبيق عند الحاجة)
  Onboarding: NavigatorScreenParams<OnboardingStackParamList>;
  // --- 👆 نهاية الإضافات 👆 ---

  // شاشات الأقسام الفرعية (زي ما كانت)
  HeroesList: undefined;
  HeroRanking: undefined;
  TierList: undefined;
  RedeemCodes: undefined;
  NotificationsSettings: undefined;
  AdminPush: undefined;
  AdminAccountOffers: undefined;
  BuildCompare: undefined;
  ItemsList: undefined;
  SpellsList: undefined;
  EmblemsList: undefined;
  HeroDetail: { heroId: string };
  EquipmentDetail: { itemId: string };
  OffersList: undefined; // 🔹 إضافة
  // شاشة الشحن الداخلية: مواقع معتمدة / موزعين معتمدين.
  TopUpSites: { initialTab?: "sites" | "distributors" } | undefined;
  OfferDetail: { offerId: string }; // 🔹 إضافة
  ShopManagement: undefined; // 🔹 إضافة (دي شاشة الخطوة 3)
  AccountMarket: undefined; // 🔹 إضافة جديدة لسوق الحسابات
  AccountOfferDetail: { offerId: string; reviewMode?: boolean };
  AccountOfferForm: undefined;
  AdminDashboard: undefined;
  AdminStats: undefined;
  AdminSectionViews: undefined;
  AdminMessages: undefined;
  AdminReports: undefined;
  AdminAppErrors: undefined;
  AdminUsers: undefined;
  AdminCustomization: undefined;
  AdminPermissions: undefined;
  LiveTournament: undefined;
  AdminSections: undefined;
  AdminUiStrings: undefined;
  AdminAppUpdate: undefined;
  AdminTierList: undefined;
  AdminCarousel: undefined;
  AdminFreeScreen: undefined;
  FreeScreen: undefined;
  AdminHeroContent: { heroId?: string } | undefined;
  AdminPosts: undefined;
  ExploreMore: undefined;
  ChangePassword: undefined;
  AccountSettings: undefined;
  DeleteAccount: undefined;
  DataRequest: undefined;
  TeamDetail: { teamId: string; settingsOnly?: boolean; openSettings?: boolean };

  EditProfile: undefined; // ✅ أضف هذا السطر

  // الشاشات التي كانت في الدرج (زي ما كانت)
  About: undefined;
  Contact: undefined;
  Suggestions: undefined;
  PrivacyPolicy: undefined;
  TermsOfService: undefined;
  Updates: undefined;
};

// نوع خاص بشاشة البداية (زي ما كان)
export type SplashScreenNavigationProp = NativeStackNavigationProp<RootStackParamList, "Splash">;

// نوع عام يمكن استخدامه في معظم الشاشات الداخلية (زي ما كان)
export type AppNavigationProp = NativeStackNavigationProp<RootStackParamList>;

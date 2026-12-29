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
  /** تاب «الأدوات»: مداخل أدوات المحترفين. الشحن بقى صف في «عرض المزيد». */
  الأدوات: undefined;
  الفرق: undefined;
  الحساب: undefined;
};

// 2. تم التعديل على الـ RootStackParamList الأصلي بتاعك
export type RootStackParamList = {
  Tabs: NavigatorScreenParams<AppTabParamList> | undefined;
  Splash: undefined;
  MainApp:
    | { screen?: "HeroesList" | "Tabs"; params?: NavigatorScreenParams<AppTabParamList> }
    | undefined;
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
  Guide: undefined;
  GuideDetail: { guideId: string };
  HeroGuide: { guideId: string; heroId: string };
  NotificationsSettings: undefined;
  AdminPush: undefined;
  /** الشاشة نفسها فيها تابين (مقارنة / محاكي)، والمدخل بيفتح على التاب المطلوب. */
  BuildCompare: undefined;
  /** «محاكي البيلد»: شاشة لوحدها، مش تاب جوه المقارنة. */
  BuildSimulator: undefined;
  /** صفحة الشحن — بقت شاشة في الستاك، بتتفتح من صف «شحن» في استكشف المزيد. */
  Store: undefined;
  /** كونتر الهيرو: بطل واحد، مين يغلبه. */
  HeroCounter: { heroId?: string } | undefined;
  /** كونتر المعدات: بيلد داخل، إيه اللي يكسر أرقامه. */
  EquipmentCounter: { heroId?: string } | undefined;
  /** حاسبة الأركانا: صفحة أركانا كاملة بمجاميعها وفاقدها. */
  EmblemCalculator: undefined;
  /** أرشيف الباتشات: كل المواسم من ملفات الموقع. */
  PatchArchive: undefined;
  /** «كونتر التيم»: شاشة اختيار تيم الخصم لوحده (خمس مسارات). */
  CounterTeam: undefined;
  /** «المواجهة»: شاشة اختيار تيمك وتيم الخصم مع بعض. */
  CounterVersusPicker: undefined;
  /** نتيجة المواجهة: بتستقبل أبطال التشكيلة بترتيب المسارات. */
  CounterResults: { heroIds: string[] };
  CounterVersus: { myIds: string[]; enemyIds: string[] };
  ItemsList: undefined;
  SpellsList: undefined;
  EmblemsList: undefined;
  HeroDetail: { heroId: string };
  EquipmentDetail: { itemId: string };
  // شاشة الشحن الداخلية: مواقع معتمدة / موزعين معتمدين.
  TopUpSites: { initialTab?: "sites" | "distributors" } | undefined;
  AdminDashboard: undefined;
  AdminStats: undefined;
  AdminDataSync: undefined;
  AdminEquipmentTranslations: undefined;
  AdminGameData: undefined;
  AdminSectionViews: undefined;
  AdminMessages: undefined;
  AdminReports: undefined;
  AdminAppErrors: undefined;
  AdminActivityLog: undefined;
  AdminModerationWords: undefined;
  AdminBlockTypes: undefined;
  AdminUsers: undefined;
  AdminCustomization: undefined;
  AdminPermissions: undefined;
  LiveTournament: undefined;
  AdminSections: undefined;
  AdminUiStrings: undefined;
  AdminAppUpdate: undefined;
  AdminTierList: undefined;
  AdminSpellCategories: undefined;
  /** «كونتر الأبطال»: نصايح اللعب ضد كل بطل ومين يغلبه (hero_counter_guides). */
  AdminHeroCounter: undefined;
  AdminCarousel: undefined;
  AdminFreeScreen: undefined;
  FreeScreen: undefined;
  AdminHeroContent: { heroId?: string } | undefined;
  AdminPosts: undefined;
  ExploreMore: undefined;
  ChangePassword: undefined;
  BlockedUsers: undefined;
  AccountSettings: undefined;
  DeleteAccount: undefined;
  DataRequest: undefined;
  TeamDetail: { teamId: string; settingsOnly?: boolean; openSettings?: boolean };

  EditProfile: undefined; // ✅ أضف هذا السطر

  // الشاشات التي كانت في الدرج (زي ما كانت)
  About: undefined;
  StorageManagement: undefined;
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

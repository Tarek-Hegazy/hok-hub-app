// src/lib/supabaseClient.ts

// هذه المكتبة ضرورية لتشغيل Supabase بشكل صحيح في بيئة React Native
import "react-native-url-polyfill/auto";

import AsyncStorage from "@react-native-async-storage/async-storage";
import { createClient } from "@supabase/supabase-js";
import { trackedFetch } from "./networkHealth";

// استيراد المفاتيح بأمان من ملف .env باستخدام react-native-dotenv
import { SUPABASE_URL as ENV_SUPABASE_URL, SUPABASE_ANON_KEY as ENV_SUPABASE_ANON_KEY } from "@env";

// نسخة الويب (Vercel) بتقرأ من EXPO_PUBLIC_*، والموبايل محلياً من .env
//
// القيم الافتراضية دي **مش سر**: مفتاح anon مفتاح عام بيتشحن في التطبيق نفسه
// وفي نسخة الويب، وأمانه من RLS مش من كتمانه. وجوده هنا مقصود: بناء الأوتا
// على GitHub Actions (ubuntu-latest) مابيكونش فيه .env (الملف في .gitignore)،
// وكان الباندل بيطلع من غير الـURL والمفتاح، وبعدها supabaseClient بيرمي
// استثناء وقت التحميل — فالتطبيق كان بيموت عند الفتح (شاشة بيضا ← سودا ← قفل)
// وexpo-updates بيرجّع الباندل المدمج في الفتحة اللي بعدها.
// الـ.env والـEXPO_PUBLIC_* لسه ليهم الأولوية لو موجودين.
const PUBLIC_SUPABASE_URL = "https://tyfarmbivssjluzjaubn.supabase.co";
const PUBLIC_SUPABASE_ANON_KEY =
  "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InR5ZmFybWJpdnNzamx1emphdWJuIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NTg0MDUyNDgsImV4cCI6MjA3Mzk4MTI0OH0.VtpJ8rwmCWJ_fUtf4z6TITRlGurPVexDJLA6Y7439CQ";

const SUPABASE_URL =
  process.env.EXPO_PUBLIC_SUPABASE_URL ?? ENV_SUPABASE_URL ?? PUBLIC_SUPABASE_URL;
const SUPABASE_ANON_KEY =
  process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY ?? ENV_SUPABASE_ANON_KEY ?? PUBLIC_SUPABASE_ANON_KEY;

// التأكد من أن المفاتيح موجودة (لو الافتراضي نفسه اتشال بالغلط)
if (!SUPABASE_URL || !SUPABASE_ANON_KEY) {
  throw new Error("Supabase URL and Anon Key must be provided in .env file");
}

// الفحص الحقيقي للإنترنت بيستخدم نفس الـURL والمفتاح على endpoint صغير.
export { SUPABASE_URL, SUPABASE_ANON_KEY };

// إنشاء وتصدير الـ client الخاص بـ Supabase
// هذا هو المتغير الذي سنستخدمه في جميع أنحاء التطبيق للتواصل مع Supabase
export const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
  // بنلفّ fetch عشان نعرف نفرّق بين «النت مقطوع» و«الخادم لا يستجيب».
  global: { fetch: trackedFetch },
  auth: {
    // تحديد AsyncStorage كوسيلة لتخزين بيانات جلسة المستخدم (session)
    storage: AsyncStorage,
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: false,
  },
});

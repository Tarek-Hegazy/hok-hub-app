// src/lib/supabaseClient.ts

// هذه المكتبة ضرورية لتشغيل Supabase بشكل صحيح في بيئة React Native
import "react-native-url-polyfill/auto";

import AsyncStorage from "@react-native-async-storage/async-storage";
import { createClient } from "@supabase/supabase-js";
import { trackedFetch } from "./networkHealth";

// استيراد المفاتيح بأمان من ملف .env باستخدام react-native-dotenv
import {
  SUPABASE_URL as ENV_SUPABASE_URL,
  SUPABASE_ANON_KEY as ENV_SUPABASE_ANON_KEY,
} from "@env";

// نسخة الويب (Vercel) بتقرأ من EXPO_PUBLIC_*، والموبايل محلياً من .env
const SUPABASE_URL = process.env.EXPO_PUBLIC_SUPABASE_URL ?? ENV_SUPABASE_URL;
const SUPABASE_ANON_KEY =
  process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY ?? ENV_SUPABASE_ANON_KEY;

// التأكد من أن المفاتيح موجودة
if (!SUPABASE_URL || !SUPABASE_ANON_KEY) {
  throw new Error("Supabase URL and Anon Key must be provided in .env file");
}

// الفحص الحقيقي للإنترنت بيستخدم نفس الـURL والمفتاح على endpoint صغير.
export { SUPABASE_URL, SUPABASE_ANON_KEY };

// إنشاء وتصدير الـ client الخاص بـ Supabase
// هذا هو المتغير الذي سنستخدمه في جميع أنحاء التطبيق للتواصل مع Supabase
export const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
  // بنلفّ fetch عشان نعرف نفرّق بين «النت مقطوع» و«السيرفر مش بيرد».
  global: { fetch: trackedFetch },
  auth: {
    // تحديد AsyncStorage كوسيلة لتخزين بيانات جلسة المستخدم (session)
    storage: AsyncStorage,
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: false,
  },
});

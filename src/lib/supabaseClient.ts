// src/lib/supabaseClient.ts

// هذه المكتبة ضرورية لتشغيل Supabase بشكل صحيح في بيئة React Native
import "react-native-url-polyfill/auto";

import AsyncStorage from "@react-native-async-storage/async-storage";
import { createClient } from "@supabase/supabase-js";

// استيراد المفاتيح بأمان من ملف .env باستخدام react-native-dotenv
import { SUPABASE_URL, SUPABASE_ANON_KEY } from "@env";

// التأكد من أن المفاتيح موجودة
if (!SUPABASE_URL || !SUPABASE_ANON_KEY) {
  throw new Error("Supabase URL and Anon Key must be provided in .env file");
}

// إنشاء وتصدير الـ client الخاص بـ Supabase
// هذا هو المتغير الذي سنستخدمه في جميع أنحاء التطبيق للتواصل مع Supabase
export const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
  auth: {
    // تحديد AsyncStorage كوسيلة لتخزين بيانات جلسة المستخدم (session)
    storage: AsyncStorage,
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: false,
  },
});

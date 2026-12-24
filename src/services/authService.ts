import { supabase } from "../lib/supabaseClient";
import * as WebBrowser from "expo-web-browser";
import * as Linking from "expo-linking";
import { showAppAlert } from "../lib/appAlert";
import { NATIVE_RECOVERY_REDIRECT, markRecoveryRequested } from "./authDeepLink";

const redirectTo = Linking.createURL("auth/callback");

// الـ captcha token اختياري: لو الويدجت مش مفعّل (مفيش مفتاح في البيئة) بيفضل
// null وسوبابيز بتستقبل الطلب زي ما هو. في نسخة auth-js اللي عندنا التوكن
// بيتحط جوه credentials.options.
const captchaOptions = (captchaToken?: string | null) =>
  captchaToken ? { options: { captchaToken } } : null;

export const signUpWithEmail = async (
  email: string,
  password: string,
  captchaToken?: string | null,
) => {
  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    ...(captchaOptions(captchaToken) ?? null),
  });
  return { data, error };
};

export const signInWithEmail = async (
  email: string,
  password: string,
  captchaToken?: string | null,
) => {
  const { data, error } = await supabase.auth.signInWithPassword({
    email,
    password,
    ...(captchaOptions(captchaToken) ?? null),
  });
  return { data, error };
};

export const signInWithGoogle = async () => {
  try {
    const { data, error } = await supabase.auth.signInWithOAuth({
      provider: "google",
      options: {
        redirectTo,
        skipBrowserRedirect: true,
        queryParams: {
          access_type: "offline",
          prompt: "consent",
        },
      },
    });

    if (error) throw error;
    if (!data.url) throw new Error("Supabase did not return an OAuth URL.");

    const result = await WebBrowser.openAuthSessionAsync(data.url, redirectTo);
    if (result.type !== "success" || !result.url) return data;

    const callbackUrl = new URL(result.url);
    const queryParams = callbackUrl.searchParams;
    const hashParams = new URLSearchParams(callbackUrl.hash.slice(1));
    const code = queryParams.get("code");

    if (code) {
      const { error: exchangeError } = await supabase.auth.exchangeCodeForSession(code);
      if (exchangeError) throw exchangeError;
      return data;
    }

    const accessToken = hashParams.get("access_token") ?? queryParams.get("access_token");
    const refreshToken = hashParams.get("refresh_token") ?? queryParams.get("refresh_token");
    if (!accessToken || !refreshToken) {
      const callbackError =
        hashParams.get("error_description") ??
        queryParams.get("error_description") ??
        hashParams.get("error") ??
        queryParams.get("error");
      if (callbackError) throw new Error(callbackError);
      throw new Error("The OAuth callback did not include a session or authorization code.");
    }

    const { error: sessionError } = await supabase.auth.setSession({
      access_token: accessToken,
      refresh_token: refreshToken,
    });
    if (sessionError) throw sessionError;

    return data;
  } catch (error) {
    const message = error instanceof Error ? error.message : "Google sign-in failed.";
    showAppAlert("خطأ في تسجيل الدخول", message);
    return null;
  }
};

// --- استعادة كلمة المرور بلينك سوبابيز الافتراضي ---
// اللينك بيرجع للتطبيق بجلسة استعادة، وبنعرض شاشة كلمة المرور الجديدة.
export const sendRecoveryLink = async (email: string, captchaToken?: string | null) => {
  // على الموبايل لازم redirectTo صريح بالـ scheme، مش معتمدين على الإعداد الافتراضي.
  // على الويب بنرجع لنفس الأصل والتوكنز بتيجي في الهاش.
  const webLocation = typeof window !== "undefined" ? window.location : undefined;
  const isWeb = !!webLocation?.origin;
  const redirectTo = isWeb && webLocation ? webLocation.origin : NATIVE_RECOVERY_REDIRECT;
  await markRecoveryRequested();
  const { error } = await supabase.auth.resetPasswordForEmail(email, {
    redirectTo,
    ...(captchaToken ? { captchaToken } : null),
  });
  return { error };
};

// كود الاستعادة (6 أرقام) بدل اللينك: التمبليت في سوبابيز بيبعت {{ .Token }}.
export const sendRecoveryCode = async (email: string, captchaToken?: string | null) => {
  await markRecoveryRequested();
  const { error } = await supabase.auth.resetPasswordForEmail(
    email,
    captchaToken ? { captchaToken } : undefined,
  );
  return { error };
};

export const verifyRecoveryCode = async (email: string, token: string) => {
  const { data, error } = await supabase.auth.verifyOtp({ email, token, type: "recovery" });
  return { data, error };
};

export const updatePassword = async (password: string) => {
  const { data, error } = await supabase.auth.updateUser({ password });
  return { data, error };
};

/**
 * التحقق من كلمة المرور الحالية قبل تغييرها.
 * signInWithPassword بيرجع خطأ لو الكلمة غلط، ولو صح بيجدّد نفس الجلسة.
 */
export const verifyCurrentPassword = async (email: string, password: string) => {
  const { error } = await supabase.auth.signInWithPassword({ email, password });
  return { error };
};

// (الحساب المسجل بجوجل مالوش كلمة مرور، فبنقوله يدخل بجوجل)
export const getCurrentAuthProvider = async () => {
  const { data } = await supabase.auth.getSession();
  return data.session?.user.app_metadata?.provider ?? null;
};

export const signOut = async () => {
  // كاش الحساب (البروفايل، الفرق، شات الفريق) بيتشال مع الخروج عشان
  // الدخول بحساب تاني على نفس الجهاز مايعرضش بيانات اللي قبله.
  const { data: sessionData } = await supabase.auth.getSession();
  const userId = sessionData.session?.user.id;

  // وقبل ما الجلسة تروح: بنفكّ توكن الإشعارات بتاع الجهاز عن الحساب ده، عشان
  // جهاز خارج من الحساب مايستقبلش رسايله تاني، والجهاز اللي داخل بحساب تاني
  // مايستقبلش رسايل اللي قبله. (أفضل جهد — مابيوقفش الخروج.)
  if (userId) {
    const { unbindDeviceTokenForCurrentUser } = await import("../lib/pushRegistration");
    await unbindDeviceTokenForCurrentUser().catch(() => undefined);
  }

  const { error } = await supabase.auth.signOut();
  if (userId) {
    const { purgeUserCache } = await import("../lib/offlineCache");
    await purgeUserCache(userId);
  }
  if (error) {
    showAppAlert("خطأ في تسجيل الخروج", error.message);
  }
};

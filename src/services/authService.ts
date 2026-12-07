import { supabase } from "../lib/supabaseClient";
import * as WebBrowser from "expo-web-browser";
import * as Linking from "expo-linking";
import { Alert } from "react-native";

const redirectTo = Linking.createURL("/");

export const signUpWithEmail = async (email: string, password: string) => {
  const { data, error } = await supabase.auth.signUp({
    email: email,
    password: password,
  });
  // تم تبسيط الدالة لترجع البيانات أو الخطأ مباشرةً
  return { data, error };
};

// --- 👇 الدالة الجديدة لتسجيل الدخول 👇 ---
export const signInWithEmail = async (email: string, password: string) => {
  const { data, error } = await supabase.auth.signInWithPassword({
    email: email,
    password: password,
  });
  return { data, error };
};

export const signInWithGoogle = async () => {
  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: "google",
    options: {
      redirectTo,
      queryParams: {
        access_type: "offline",
        prompt: "consent",
      },
    },
  });

  if (error) {
    Alert.alert("خطأ في تسجيل الدخول", error.message);
    return null;
  }

  if (data.url) {
    const result = await WebBrowser.openAuthSessionAsync(data.url, redirectTo);

    if (result.type === "success" && result.url) {
      const url = result.url;
      const params = new URLSearchParams(url.split("#")[1]);
      const access_token = params.get("access_token");
      const refresh_token = params.get("refresh_token");

      // --- 👇 التعديل هنا 👇 ---
      if (access_token && refresh_token) {
        // بنعمل object جديد عشان TypeScript يتطمن إن القيم مش null
        const newSession = {
          access_token: access_token,
          refresh_token: refresh_token,
        };
        await supabase.auth.setSession(newSession);
      }
    }
  }
  return data;
};

export const signOut = async () => {
  const { error } = await supabase.auth.signOut();
  if (error) {
    Alert.alert("خطأ في تسجيل الخروج", error.message);
  }
};

// استقبال لينك استعادة كلمة المرور: hokhub://auth/callback
// سوبابيز بيبعت التوكنز في الهاش (أو الكويري في بعض الحالات)، وبنحوّلهم لجلسة
// وبعدها نافيجيتور الرئيسي بيفتح شاشة «كلمة مرور جديدة».

import { Platform } from "react-native";
import * as Linking from "expo-linking";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { supabase } from "../lib/supabaseClient";

export const NATIVE_RECOVERY_REDIRECT = "hokhub://auth/callback";

// نفس اللينك (auth/callback) بيرجع منه جوجل كمان، مش الاستعادة بس. عشان كده
// مش أي رجوع بالتوكنز يبقى «استعادة»: بنسجّل علامة وقت ما نطلب لينك الاستعادة،
// والاستعادة بتتقبل لو اللينك نفسه type=recovery أو العلامة دي موجودة.
const PENDING_RECOVERY_KEY = "hokhub:pending-recovery";
const PENDING_RECOVERY_MAX_AGE_MS = 60 * 60 * 1000;

export const markRecoveryRequested = async (): Promise<void> => {
  try {
    await AsyncStorage.setItem(PENDING_RECOVERY_KEY, String(Date.now()));
  } catch {
    // التخزين مش متاح: ساعتها بنعتمد على type=recovery في اللينك
  }
};

const consumeRecoveryRequested = async (): Promise<boolean> => {
  try {
    const raw = await AsyncStorage.getItem(PENDING_RECOVERY_KEY);
    if (!raw) return false;
    await AsyncStorage.removeItem(PENDING_RECOVERY_KEY);
    const askedAt = Number(raw);
    if (!Number.isFinite(askedAt)) return false;
    return Date.now() - askedAt <= PENDING_RECOVERY_MAX_AGE_MS;
  } catch {
    return false;
  }
};

type Params = Record<string, string>;

const collect = (source: string, target: Params) => {
  if (!source) return;
  source.split("&").forEach((pair) => {
    if (!pair) return;
    const eq = pair.indexOf("=");
    const key = eq === -1 ? pair : pair.slice(0, eq);
    const value = eq === -1 ? "" : pair.slice(eq + 1);
    try {
      target[decodeURIComponent(key)] = decodeURIComponent(value.replace(/\+/g, " "));
    } catch {
      target[key] = value;
    }
  });
};

export const parseAuthUrl = (url: string): Params => {
  const out: Params = {};
  const hashIndex = url.indexOf("#");
  const queryIndex = url.indexOf("?");
  if (queryIndex !== -1) {
    const end = hashIndex > queryIndex ? hashIndex : url.length;
    collect(url.slice(queryIndex + 1, end), out);
  }
  if (hashIndex !== -1) {
    collect(url.slice(hashIndex + 1), out);
  }
  return out;
};

export const isAuthCallbackUrl = (url: string | null | undefined): boolean => {
  if (!url) return false;
  if (url.startsWith(NATIVE_RECOVERY_REDIRECT)) return true;
  return url.includes("auth/callback");
};

const stripTokensFromWebUrl = () => {
  if (Platform.OS !== "web" || typeof window === "undefined") return;
  try {
    const clean = `${window.location.origin}${window.location.pathname}`;
    window.history.replaceState(null, "", clean);
  } catch {
    // لو الهيستوري مش متاح، سيبنا العنوان زي ما هو
  }
};

/** بيرجع true لو اللينك كان فيه توكنز واتعملت منه جلسة. */
export const completeRecoveryFromUrl = async (url: string): Promise<boolean> => {
  if (!isAuthCallbackUrl(url)) return false;
  const params = parseAuthUrl(url);
  const accessToken = params.access_token;
  const refreshToken = params.refresh_token;
  if (!accessToken || !refreshToken) return false;
  // جوجل بيرجع بنفس اللينك؛ الاستعادة بس هي اللي بتفتح شاشة كلمة مرور جديدة.
  const recoveryType = params.type === "recovery";
  if (!recoveryType && !(await consumeRecoveryRequested())) return false;
  const { error } = await supabase.auth.setSession({
    access_token: accessToken,
    refresh_token: refreshToken,
  });
  if (error) return false;
  stripTokensFromWebUrl();
  return true;
};

/**
 * بيتابع لينكات الديب لينك: عند فتح التطبيق من اللينك (native) أو عند تحميل
 * الصفحة على الويب. onRecovery بيتنادى بعد ما الجلسة تبقى جاهزة.
 */
export const subscribeToAuthDeepLinks = (onRecovery: () => void) => {
  if (Platform.OS === "web") {
    if (typeof window === "undefined") return () => {};
    const href = window.location.href;
    void completeRecoveryFromUrl(href).then((ok) => {
      if (ok) onRecovery();
    });
    return () => {};
  }

  let active = true;
  const handle = async (url: string | null) => {
    if (!active || !url) return;
    const ok = await completeRecoveryFromUrl(url);
    if (ok && active) onRecovery();
  };

  void Linking.getInitialURL()
    .then(handle)
    .catch(() => {});

  const subscription = Linking.addEventListener("url", (event) => {
    void handle(event.url);
  });

  return () => {
    active = false;
    subscription.remove();
  };
};

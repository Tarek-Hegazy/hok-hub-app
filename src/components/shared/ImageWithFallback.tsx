import React, { useEffect, useMemo, useState } from "react";
import { Platform, View, StyleSheet, StyleProp, ViewStyle, Pressable, Text } from "react-native";
import { Image, ImageProps, ImageContentFit } from "expo-image";
import { isInvalidAvatarUrl } from "../../utils/avatar";
import { fallbackImageUrl } from "../../lib/imageUrl";
import {
  cacheImageOnView,
  evictImage,
  getCachedImageUri,
  getCachedImageUriSync,
  noteLocalImageFailure,
} from "../../lib/imageCache";
import { subscribeReconnect } from "../../lib/reconnectBus";
import { Ionicons } from "@expo/vector-icons";
import { useTheme } from "../../context/ThemeContext";
import { APP_FONT, TYPE } from "../../theme/typography";
import { BORDER, RADIUS, SPACING } from "../../theme/layout";

const placeholderImage = require("../../assets/images/placeholder.webp");

// --- 1. دالة "المترجم" الجديدة ---
const convertResizeModeToContentFit = (resizeMode?: ImageProps["resizeMode"]): ImageContentFit => {
  switch (resizeMode) {
    case "stretch":
      return "fill";
    case "center":
      return "scale-down";
    case "contain":
      return "contain";
    case "cover":
    default:
      return "cover";
  }
};

interface Props extends Omit<ImageProps, "style" | "source"> {
  uri: string | null | undefined;
  children?: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  /**
   * بديل أوفلاين: لو الصورة مش متخزنة والنت مقطوع، بيتعرض مكانها أيقونة
   * واي فاي مقطوعة و«محتاج نت» وزرار إعادة تحميل بدل مربع فاضي.
   */
  offlineHint?: boolean;
  /**
   * صور الأزياء أونلاين بس: بتتعرض عادي لكن مش بتتحفظ على الجهاز.
   */
  noCache?: boolean;
  /** بدائل إضافية قبل الفول باك العام — بتتجرّب بالترتيب لو الأصل فشل. */
  fallbackUris?: string[];
}

export default function ImageWithFallback({
  uri,
  style,
  children,
  onError,
  offlineHint = false,
  noCache = false,
  fallbackUris,
  ...props
}: Props) {
  const [hasLoadError, setHasLoadError] = useState(false);
  // إعادة المحاولة: تغيير المفتاح بيعيد تركيب الصورة فتحاول تنزيلها تاني.
  const [attempt, setAttempt] = useState(0);
  // expo-image على الويب مابيبلّغش دايمًا بفشل التحميل، فبنعتبر الصورة فشلت لو
  // النت مقطوع ومحصلش تحميل خلال مهلة قصيرة (الكاش بيحمّل فورًا).
  const [loadedOnce, setLoadedOnce] = useState(false);
  // لو الأصل الأساسي فشل، بنجرّب الأصل البديل (نفس الملف على Supabase Storage)
  // قبل ما نعرض الفول باك. ده اللي بيخلي الصور تظهر على شبكة بتمنع دومين
  // الصور الأساسي.
  // خطوة البديل الحالية: 0 = الأصل، وبعدها بدائل الكاروسيل، وآخر خطوة
  // هي الـfallback العام (نفس الملف على bucket images).
  const [fallbackStep, setFallbackStep] = useState(0);
  const { theme } = useTheme();

  useEffect(() => {
    setHasLoadError(false);
    setFallbackStep(0);
  }, [uri]);

  // رجوع النت = الصورة بتحاول مرة أخرى لوحدها.
  useEffect(() => subscribeReconnect(() => setHasLoadError(false)), []);

  // الصورة المتخزنة محليًا بتغلب الرابط: أوفلاين بتظهر من الملف، وأونلاين
  // بتظهر أسرع من غير ما نستنى الشبكة.
  //
  // البداية من الخريطة الفورية: لو الصورة عرفناها محلية من رسمة سابقة، أول
  // رسمة بقت من الملف مباشرة. قبل كده كانت أول رسمة دايمًا برابط الشبكة
  // والتبديل بيجي بعد await — يعني كل صورة كانت بتتبعت للسيرفر كل ما الشاشة
  // تتركب من جديد (ده اللي كان بيخلّي قايمة المعدات تنزّل ميجابايتات كل فتحة).
  const [cachedUri, setCachedUri] = useState<string | null>(() => getCachedImageUriSync(uri));
  useEffect(() => {
    let alive = true;
    setCachedUri(getCachedImageUriSync(uri));
    if (!uri)
      return () => {
        alive = false;
      };
    void getCachedImageUri(uri).then((local) => {
      if (alive && local) setCachedUri(local);
    });
    return () => {
      alive = false;
    };
  }, [uri]);

  // سلسلة البدائل: الأصل → بدائل الكاروسيل → الفول باك العام.
  const fallbackChain = useMemo(() => {
    const chain: string[] = [];
    for (const extra of fallbackUris ?? []) if (extra) chain.push(extra);
    const generic = fallbackImageUrl(uri);
    if (generic) chain.push(generic);
    return chain;
  }, [uri, fallbackUris]);

  const resolvedUri =
    cachedUri ?? (fallbackStep > 0 ? (fallbackChain[fallbackStep - 1] ?? uri) : uri);

  // بعض الأجهزة مابتبلّغش بفشل الملف المحلي (onError مابيتنادىش أصلًا)، فالصورة
  // تفضل فاضية للأبد. هنا بنعتبر أي ملف محلي ماوصلش لـonLoad في ٢.٥ ثانية
  // فاشل: بنمسحه وبنرجع للرابط الأصلي، بنفس مسار الإصلاح.
  useEffect(() => {
    if (!cachedUri || loadedOnce) return;
    const timer = setTimeout(() => {
      noteLocalImageFailure();
      if (uri) void evictImage(uri).catch(() => undefined);
      setCachedUri(null);
      setAttempt((value) => value + 1);
    }, 2500);
    return () => clearTimeout(timer);
  }, [cachedUri, uri, attempt, loadedOnce]);

  // على الويب بنسأل كاش الـservice worker نفسه: الصورة موجودة = بتتعرض عادي،
  // مش موجودة والنت مقطوع = البديل. ده أصدق من الاعتماد على حدث فشل التحميل
  // (expo-image على الويب مابيبلّغش بيه بشكل موثوق).
  useEffect(() => {
    setLoadedOnce(false);
  }, [uri, attempt]);

  const source =
    !isInvalidAvatarUrl(resolvedUri) && !hasLoadError ? { uri: resolvedUri! } : placeholderImage;

  // بديل أوفلاين: طبقة فوق الصورة بتفضل ظاهرة لحد ما الصورة تتحمّل فعلًا.
  // مش معتمدين على onError (مش موثوق على الويب) ولا على حالة الشبكة.
  // لو التحميل فشل بنعرض البديل حتى لو الـplaceholder المحلي حمّل بعدها
  // (الـplaceholder بيعمل onLoad وبيخلي loadedOnce=true، فبنستثنيه).
  const showOfflineHint = offlineHint && (!loadedOnce || hasLoadError);

  // --- 2. بنستخدم المترجم هنا ---
  const contentFit = convertResizeModeToContentFit(props.resizeMode);

  return (
    <View style={[style, { overflow: "hidden" }]}>
      <Image
        key={`${resolvedUri ?? "none"}-${attempt}`}
        source={source}
        style={styles.image}
        // expo-image's web build can leave its placeholder layer on top of the
        // real image (stuck cross-dissolve), so the fade-in only runs on native.
        placeholder={Platform.OS === "web" ? undefined : placeholderImage}
        // noCache (صور الأزياء/السكنات): الرام بس، مش الديسك — الصورة بتتعرض
        // مرة في الشاشة ومش محتاجين نسخة دائمة منها على الجهاز.
        cachePolicy={noCache ? "memory" : "memory-disk"}
        transition={Platform.OS === "web" ? 0 : 300}
        onLoad={() => {
          // أي صورة اتعرّضت بنجاح بتتحفظ محليًا (على الموبايل) عشان تفضل أوفلاين.
          if (!noCache) cacheImageOnView(uri);
          setLoadedOnce(true);
          setHasLoadError(false);
        }}
        onError={(event) => {
          // الفشل جاي من الملف المحلي؟ يبقى الملف تالف/ناقص: بنمسحه وبنرسم
          // الصورة من الرابط الأصلي مرة واحدة، وبكده أي جهاز بكاش قديم
          // بيصلّح نفسه بدل ما يفضل فول باك. لو الرابط نفسه فشل، بنعرض البديل.
          if (cachedUri) {
            noteLocalImageFailure();
            if (uri) void evictImage(uri).catch(() => undefined);
            setCachedUri(null);
            setAttempt((value) => value + 1);
            return;
          }
          // الأصل فشل: جرّب البديل اللي بعده في السلسلة قبل الفول باك.
          if (fallbackStep < fallbackChain.length) {
            setFallbackStep((step) => step + 1);
            setAttempt((value) => value + 1);
            return;
          }
          setHasLoadError(true);
          onError?.(event);
        }}
        // --- 3. بنمرر القيمة المترجمة ---
        contentFit={contentFit}
        {...props}
      />
      {showOfflineHint && (
        <Pressable
          onPress={() => setAttempt((value) => value + 1)}
          accessibilityRole="button"
          accessibilityLabel="إعادة تحميل الصورة"
          style={[
            StyleSheet.absoluteFill,
            styles.offlineHint,
            { backgroundColor: theme.surface, borderColor: theme.border },
          ]}
        >
          <Ionicons name="cloud-offline-outline" size={18} color={theme.textMuted} />
          <Text style={[styles.offlineHintText, { color: theme.textMuted }]}>محتاج نت</Text>
          <View style={[styles.offlineRetry, { borderColor: theme.primary }]}>
            <Ionicons name="refresh" size={13} color={theme.primary} />
          </View>
        </Pressable>
      )}
      {children && <View style={StyleSheet.absoluteFill}>{children}</View>}
    </View>
  );
}

const styles = StyleSheet.create({
  image: {
    width: "100%",
    height: "100%",
  },
  offlineHint: {
    alignItems: "center",
    justifyContent: "center",
    gap: 4,
    borderWidth: BORDER.hairline,
    borderRadius: RADIUS.md,
  },
  offlineHintText: {
    fontFamily: APP_FONT.medium,
    fontSize: TYPE.label,
    writingDirection: "rtl",
  },
  offlineRetry: {
    marginTop: 2,
    paddingHorizontal: SPACING.xs + 2,
    paddingVertical: 2,
    borderRadius: RADIUS.pill,
    borderWidth: BORDER.hairline,
  },
});

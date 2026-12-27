import React, { useEffect, useMemo, useRef, useState } from "react";
import { View, Text, StyleSheet, ActivityIndicator, Animated, Easing } from "react-native";
import * as Font from "expo-font";

import { useTheme } from "../../context/ThemeContext";
import { ThemeColors } from "../../theme/theme";
import { APP_FONT, TYPOGRAPHY } from "../../theme/typography";
import AppLogo from "./AppLogo";
import { fontsAreEmbedded } from "../../theme/embeddedFonts";

/**
 * شاشة الافتتاح الوحيدة: اللوجو + سبينر + سطر التحميل + جملة الذكر، بألوان
 * الثيم (بيج في اللايت، غامق في الدارك). كل بوابات التشغيل (الخطوط، استرجاع
 * التخزين، قراءة وضع الثيم، فحص الجلسة) بتعرض الشاشة دي — مش شاشة سودة فاضية
 * ولا سبينر على خلفية غامقة.
 */

/** أقصى انتظار لتحميل الخط قبل ما نعرض النص بخط النظام. */
const FONT_WAIT_MAX_MS = 8000;

export default function StartupSplash() {
  const { theme } = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);
  // شاشة الافتتاح بتترسم **قبل** ما الخط يتحمّل (هي نفسها اللي بتغطي وقت
  // التحميل)، فأي نص فيها كان بيطلع بخط النظام. بنستنى تحميل الخط (بسقف
  // FONT_WAIT_MAX_MS) وبعدها بنعرض السطرين.
  const [fontReady, setFontReady] = useState(() => {
    // الخط المدمج نيتيف جاهز من أول فريم — مفيش انتظار ولا استعلام.
    if (fontsAreEmbedded()) return true;
    try {
      return Font.isLoaded(APP_FONT.regular);
    } catch {
      return false;
    }
  });
  useEffect(() => {
    if (fontReady) return;
    const startedAt = Date.now();
    // سقف ٨ ثواني: لو الخط ماحمّلش (أصل ناقص في أوتا، تخزين واقع، جهاز بطيء)
    // بنعرض السطرين بخط النظام بدل شاشة بيضا واقفة للأبد. قبل كده كان الـpoll
    // من غير سقف خالص، فأي تعليق في تحميل الخط كان بيخلي الشاشة بيضا ومفيش نص.
    const timer = setInterval(() => {
      let loaded = false;
      try {
        loaded = Font.isLoaded(APP_FONT.regular);
      } catch {
        loaded = false;
      }
      if (loaded || Date.now() - startedAt >= FONT_WAIT_MAX_MS) {
        setFontReady(true);
        clearInterval(timer);
      }
    }, 100);
    return () => clearInterval(timer);
  }, [fontReady]);
  // فيد للنص بس — اللوجو ثابت مكانه من أول فريم.
  // لو الخط متحمّل أصلًا (زي ما الشاشة بتترسم تاني بعد الجاهزية) النص
  // يظهر فورًا من غير فيد، عشان مايحصلش وميض وقت تسليم الشاشة.
  const textFade = useRef(new Animated.Value(fontReady ? 1 : 0)).current;
  useEffect(() => {
    if (!fontReady) return;
    Animated.timing(textFade, {
      toValue: 1,
      duration: 260,
      easing: Easing.out(Easing.quad),
      useNativeDriver: true,
    }).start();
  }, [fontReady, textFade]);

  return (
    <View style={styles.container}>
      {/* اللوجو في طبقة مستقلة متمركزة في الشاشة بالظبط: ظهور النص تحته
          مابيغيّرش مكانه ولا بكسل — شاشة واحدة مستمرة مش اتنين. */}
      <View style={styles.logoLayer} pointerEvents="none">
        <AppLogo size={160} />
      </View>
      <Animated.View style={[styles.textBlock, { opacity: textFade }]}>
        <ActivityIndicator color={theme.primary} size="small" />
        <Text style={styles.text}>جاري التحميل...</Text>
        <Text style={styles.dhikr}>لا تنسى ذكر الله ❤️</Text>
      </Animated.View>
    </View>
  );
}

const createStyles = (theme: ThemeColors) =>
  StyleSheet.create({
    container: {
      flex: 1,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: theme.background,
    },
    logoLayer: {
      ...StyleSheet.absoluteFillObject,
      alignItems: "center",
      justifyContent: "center",
    },
    // النص تحت اللوجو بالظبط: نص الشاشة + نص اللوجو (٨٠) + مسافة صغيرة.
    textBlock: {
      position: "absolute",
      left: 0,
      right: 0,
      top: "50%",
      marginTop: 100,
      alignItems: "center",
    },
    spinner: { marginTop: 24 },
    // السطر كان بيتقص عند «جاري» على الجهاز: النص مالوش عرض محدد، والخط
    // المخصص لسه بيتحمّل وقت الشاشة دي، فالقياس بيطلع أصغر من الرسم فيتقص.
    // alignSelf:stretch + textAlign:center بيدّي الصندوق عرض الشاشة كله.
    text: {
      ...TYPOGRAPHY.body,
      // الخط صريح هنا كمان: كان بيعتمد على TYPOGRAPHY.body اللي مش بيحدد
      // عائلة، فكان بيطلع بخط النظام.
      fontFamily: APP_FONT.regular,
      fontSize: 16,
      color: theme.textSecondary,
      marginTop: 12,
      alignSelf: "stretch",
      textAlign: "center",
      paddingHorizontal: 24,
      writingDirection: "rtl",
    },
    dhikr: {
      ...TYPOGRAPHY.bodySmall,
      // الخط صريح: السطر ده كان بيطلع بخط النظام مش Cairo.
      fontFamily: APP_FONT.medium,
      // درجتين أكبر (15 → 17) مع lineHeight مناسب.
      fontSize: 17,
      lineHeight: 26,
      color: theme.primary,
      marginTop: 10,
      opacity: 0.92,
      alignSelf: "stretch",
      textAlign: "center",
      paddingHorizontal: 24,
      writingDirection: "rtl",
    },
  });

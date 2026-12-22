import React, { useEffect, useMemo, useRef } from "react";
import { View, Text, StyleSheet, Animated, Easing } from "react-native";
import ToastAwareModal from "./ToastAwareModal";
import AppLogo from "./AppLogo";
import Svg, { Circle, Defs, LinearGradient, Stop } from "react-native-svg";
import { useTheme } from "../../context/ThemeContext";
import { ThemeColors } from "../../theme/theme";
import { TYPOGRAPHY, APP_FONT } from "../../theme/typography";

interface Props {
  visible: boolean;
  mode?: "fullscreen" | "boxed" | "inline";
  text?: string;
}

// الرينج كان بعيد عن اللوجو (فراغ ٧px حوالينه). طارق طلب الفراغ ينزل لحوالي
// ١٠٪ منه — يعني ~١px — فالرينج بقى لازق في اللوجو من غير ما حجم اللوجو يتغيّر.
const LOADER_SIZE = 56;
// اللوجو كان 36 جوه حلقة 60 (فراغ 10px حوالينه) — بقى 46 فالحلقة بقت حواليه
// فعلاً (فراغ ~7px).
// حجم اللوجو ثابت زي ما هو — اللي اتغيّر هو الرينج بس.
const LOGO_SIZE = 46;
const STROKE_WIDTH = 4;
const RADIUS = (LOADER_SIZE - STROKE_WIDTH) / 2;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;

// معرّف فريد لكل نسخة: كان ثابت "grad" — ولما أكتر من لودر بيتحطوا في نفس
// الشجرة، مرجع الـgradient بيضيع وبيترسم رمادي مكانه.
let loaderGradientSeq = 0;

const Spinner = ({
  theme,
  styles,
}: {
  theme: ThemeColors;
  styles: ReturnType<typeof createStyles>;
}) => {
  const spinValue = useRef(new Animated.Value(0)).current;
  const gradientId = useRef(`loaderGrad${++loaderGradientSeq}`).current;

  useEffect(() => {
    Animated.loop(
      Animated.timing(spinValue, {
        toValue: 1,
        duration: 1200,
        easing: Easing.linear,
        useNativeDriver: true,
      }),
    ).start();
  }, [spinValue]);

  const spin = spinValue.interpolate({
    inputRange: [0, 1],
    outputRange: ["0deg", "360deg"],
  });

  return (
    <View style={styles.spinnerContainer}>
      <AppLogo size={LOGO_SIZE} />
      <Animated.View
        style={{
          ...StyleSheet.absoluteFillObject,
          transform: [{ rotate: spin }],
        }}
      >
        <Svg width={LOADER_SIZE} height={LOADER_SIZE} viewBox={`0 0 ${LOADER_SIZE} ${LOADER_SIZE}`}>
          <Defs>
            <LinearGradient id={gradientId} x1="0%" y1="0%" x2="100%" y2="100%">
              <Stop offset="0%" stopColor={theme.accent} stopOpacity="1" />
              <Stop offset="55%" stopColor={theme.primary} stopOpacity="1" />
              <Stop offset="100%" stopColor={theme.primary} stopOpacity="0.15" />
            </LinearGradient>
          </Defs>
          <Circle
            cx={LOADER_SIZE / 2}
            cy={LOADER_SIZE / 2}
            r={RADIUS}
            stroke={theme.separator}
            strokeWidth={STROKE_WIDTH - 1}
            fill="transparent"
            opacity={0.22}
          />
          <Circle
            cx={LOADER_SIZE / 2}
            cy={LOADER_SIZE / 2}
            r={RADIUS}
            stroke={`url(#${gradientId})`}
            strokeWidth={STROKE_WIDTH}
            fill="transparent"
            strokeDasharray={`${CIRCUMFERENCE * 0.4} ${CIRCUMFERENCE * 0.6}`}
            strokeLinecap="round"
            rotation="-90"
            origin={`${LOADER_SIZE / 2}, ${LOADER_SIZE / 2}`}
          />
        </Svg>
      </Animated.View>
    </View>
  );
};

export default function AppLoader({ visible, mode = "inline", text }: Props) {
  const { theme, mode: themeMode } = useTheme();
  const styles = useMemo(() => createStyles(theme, themeMode), [theme, themeMode]);

  const content = (
    <View style={styles.contentContainer}>
      <Spinner theme={theme} styles={styles} />
      {text && <Text style={styles.text}>{text}</Text>}
    </View>
  );

  if (mode === "fullscreen") {
    return (
      <ToastAwareModal
        transparent={true}
        animationType="fade"
        visible={visible}
        statusBarTranslucent={true} // <-- مهم للسماح بالرسم تحت الـ status bar
      >
        <View style={styles.fullscreenContainer}>{content}</View>
      </ToastAwareModal>
    );
  }

  if (mode === "boxed") {
    return (
      <ToastAwareModal transparent={true} animationType="fade" visible={visible}>
        <View style={styles.boxedOverlay}>
          <View style={styles.boxedContainer}>{content}</View>
        </View>
      </ToastAwareModal>
    );
  }

  return visible ? content : null;
}

const createStyles = (theme: ThemeColors, themeMode: "light" | "dark") =>
  StyleSheet.create({
    fullscreenContainer: {
      ...StyleSheet.absoluteFillObject, // <-- السر هنا
      justifyContent: "center",
      alignItems: "center",
      backgroundColor: "rgba(0, 0, 0, 0.85)",
    },
    boxedOverlay: {
      flex: 1,
      justifyContent: "center",
      alignItems: "center",
      backgroundColor: "transparent",
    },
    boxedContainer: {
      backgroundColor: themeMode === "dark" ? "rgba(22, 29, 48, 0.95)" : "rgba(255, 255, 255, 0.9)",
      borderRadius: 12,
      padding: 15,
      borderWidth: 1,
      borderColor: theme.border,
      alignItems: "center",
    },
    contentContainer: {
      alignItems: "center",
    },
    spinnerContainer: {
      width: LOADER_SIZE,
      height: LOADER_SIZE,
      justifyContent: "center",
      alignItems: "center",
    },
    logo: {
      width: LOGO_SIZE,
      height: LOGO_SIZE,
      resizeMode: "contain",
    },
    text: {
      ...TYPOGRAPHY.body,
      fontFamily: APP_FONT.semibold,
      color: theme.onImage,
      marginTop: 20,
    },
  });

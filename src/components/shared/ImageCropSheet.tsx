// src/components/shared/ImageCropSheet.tsx
//
// قص صورة من عندنا: المستخدم بيكبّر ويصغّر بإصبعين، بيسحب الصورة جوه إطار
// مربع، وبعدين يدوس «قص» — وبنجهّز الصورة المقصوصة بـexpo-image-manipulator.
//
// السبب: شاشة القص بتاعة النظام (expo-image-picker / UCrop) بتطلع زر التأكيد
// بلون غامق على خلفية غامقة فمحدش بيشوفه، وإحنا مش بنتحكم فيها خالص.
// JS/UI بس — مفيش أي مكتبة نيتف جديدة ولا rebuild، فبتنزل مع الأوتا.

import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Image,
  Modal,
  StyleSheet,
  Text,
  TouchableOpacity,
  useWindowDimensions,
  View,
} from "react-native";
import { Gesture, GestureDetector, GestureHandlerRootView } from "react-native-gesture-handler";
import Animated, { useAnimatedStyle, useSharedValue } from "react-native-reanimated";
import { Ionicons } from "@expo/vector-icons";
import { manipulateAsync, SaveFormat } from "expo-image-manipulator";
import { useTheme } from "../../context/ThemeContext";
import { ThemeColors } from "../../theme/theme";
import { APP_FONT, TYPE } from "../../theme/typography";
import { BORDER, MIN_TOUCH_TARGET, RADIUS, SPACING } from "../../theme/layout";

/** أقصى تكبير — 4× كفاية لصورة فريق. */
const MAX_ZOOM = 4;
/** مقاس المخرج: مربع 640 بكسل، صغير في الحجم وواضح في الشات والكروت. */
const OUTPUT_SIZE = 640;

interface Props {
  visible: boolean;
  uri: string | null;
  title?: string;
  onCancel: () => void;
  onDone: (croppedUri: string) => void;
}

export default function ImageCropSheet({
  visible,
  uri,
  title = "قص الصورة",
  onCancel,
  onDone,
}: Props) {
  const { theme } = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);
  const { width, height } = useWindowDimensions();
  const frame = Math.min(width - SPACING.xxl * 2, 320, Math.max(160, height * 0.42));

  const [source, setSource] = useState<{ w: number; h: number } | null>(null);
  const [busy, setBusy] = useState(false);

  const scale = useSharedValue(1);
  const startScale = useSharedValue(1);
  const tx = useSharedValue(0);
  const ty = useSharedValue(0);
  const startTx = useSharedValue(0);
  const startTy = useSharedValue(0);

  const reset = useCallback(() => {
    scale.value = 1;
    startScale.value = 1;
    tx.value = 0;
    ty.value = 0;
    startTx.value = 0;
    startTy.value = 0;
  }, [scale, startScale, tx, ty, startTx, startTy]);

  // مقاس الصورة الأصلي — منه بنحسب التغطية (cover) وحدود السحب.
  useEffect(() => {
    if (!uri) {
      setSource(null);
      return;
    }
    reset();
    setBusy(false);
    let alive = true;
    Image.getSize(
      uri,
      (w, h) => {
        if (alive && w > 0 && h > 0) setSource({ w, h });
      },
      () => {
        if (alive) setSource(null);
      },
    );
    return () => {
      alive = false;
    };
  }, [uri, reset]);

  // مقياس التغطية: الصورة لازم تغطي المربع كامل من غير فراغات.
  const base = source ? Math.max(frame / source.w, frame / source.h) : 1;

  const pan = Gesture.Pan()
    .onStart(() => {
      "worklet";
      startTx.value = tx.value;
      startTy.value = ty.value;
    })
    .onUpdate((e) => {
      "worklet";
      if (!source) return;
      const maxX = Math.max(0, (source.w * base * scale.value - frame) / 2);
      const maxY = Math.max(0, (source.h * base * scale.value - frame) / 2);
      tx.value = Math.min(maxX, Math.max(-maxX, startTx.value + e.translationX));
      ty.value = Math.min(maxY, Math.max(-maxY, startTy.value + e.translationY));
    });

  const pinch = Gesture.Pinch()
    .onStart(() => {
      "worklet";
      startScale.value = scale.value;
    })
    .onUpdate((e) => {
      "worklet";
      const next = Math.min(MAX_ZOOM, Math.max(1, startScale.value * e.scale));
      scale.value = next;
      if (!source) return;
      const maxX = Math.max(0, (source.w * base * next - frame) / 2);
      const maxY = Math.max(0, (source.h * base * next - frame) / 2);
      tx.value = Math.min(maxX, Math.max(-maxX, tx.value));
      ty.value = Math.min(maxY, Math.max(-maxY, ty.value));
    });

  const gesture = Gesture.Simultaneous(pan, pinch);

  const imageStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: tx.value }, { translateY: ty.value }, { scale: scale.value }],
  }));

  const crop = async () => {
    if (!uri || !source || busy) return;
    setBusy(true);
    try {
      const s = base * scale.value;
      const visW = Math.min(source.w, frame / s);
      const visH = Math.min(source.h, frame / s);
      const centerX = source.w / 2 - tx.value / s;
      const centerY = source.h / 2 - ty.value / s;
      const originX = Math.min(Math.max(0, centerX - visW / 2), source.w - visW);
      const originY = Math.min(Math.max(0, centerY - visH / 2), source.h - visH);
      const result = await manipulateAsync(
        uri,
        [
          {
            crop: {
              originX: Math.round(originX),
              originY: Math.round(originY),
              width: Math.round(visW),
              height: Math.round(visH),
            },
          },
          { resize: { width: OUTPUT_SIZE } },
        ],
        { compress: 0.9, format: SaveFormat.JPEG },
      );
      onDone(result.uri);
    } catch {
      // لو القص فشل لأي سبب: بنرجّع الصورة الأصلية بدل ما نقفل الطريق على
      // المستخدم — الصورة نفسها بتفضل سليمة، بس من غير قص.
      onDone(uri);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal
      visible={visible && !!uri}
      transparent
      animationType="fade"
      onRequestClose={onCancel}
      statusBarTranslucent
    >
      <GestureHandlerRootView style={styles.root}>
        <View style={styles.backdrop}>
          <View style={styles.sheet}>
            <Text style={styles.title}>{title}</Text>
            <Text style={styles.hint}>كبّر بإصبعين واسحب الصورة جوه المربع، وبعدين دوس «قص».</Text>

            <View style={[styles.frame, { width: frame, height: frame }]}>
              {uri && source ? (
                <GestureDetector gesture={gesture}>
                  <Animated.View
                    style={[
                      { width: source.w * base, height: source.h * base },
                      imageStyle,
                    ]}
                  >
                    <Image source={{ uri }} style={styles.image} resizeMode="cover" />
                  </Animated.View>
                </GestureDetector>
              ) : (
                <ActivityIndicator color={theme.primary} />
              )}
              <View pointerEvents="none" style={styles.frameBorder} />
            </View>

            <TouchableOpacity
              style={[styles.primary, (busy || !source) && styles.primaryDisabled]}
              onPress={() => void crop()}
              disabled={busy || !source}
              accessibilityRole="button"
              accessibilityLabel="قص الصورة"
            >
              {busy ? (
                <ActivityIndicator color={theme.onPrimaryFill} size="small" />
              ) : (
                <Ionicons name="crop-outline" size={16} color={theme.onPrimaryFill} />
              )}
              <Text style={styles.primaryText}>{busy ? "بيتم القص…" : "قص"}</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.secondary}
              onPress={onCancel}
              disabled={busy}
              accessibilityRole="button"
              accessibilityLabel="إلغاء القص"
            >
              <Ionicons name="close-outline" size={15} color={theme.primary} />
              <Text style={styles.secondaryText}>إلغاء</Text>
            </TouchableOpacity>
          </View>
        </View>
      </GestureHandlerRootView>
    </Modal>
  );
}

const createStyles = (theme: ThemeColors) =>
  StyleSheet.create({
    root: { flex: 1 },
    backdrop: {
      flex: 1,
      backgroundColor: "rgba(0,0,0,0.82)",
      alignItems: "center",
      justifyContent: "center",
      padding: SPACING.lg,
    },
    sheet: {
      width: "100%",
      maxWidth: 380,
      backgroundColor: theme.card,
      borderRadius: RADIUS.card,
      borderWidth: BORDER.hairline,
      borderColor: theme.goldBorder,
      padding: SPACING.lg,
      gap: SPACING.sm,
      alignItems: "center",
    },
    title: {
      fontFamily: APP_FONT.bold,
      fontSize: TYPE.body,
      color: theme.textPrimary,
      textAlign: "center",
      writingDirection: "rtl",
    },
    hint: {
      fontFamily: APP_FONT.regular,
      fontSize: TYPE.caption,
      color: theme.textSecondary,
      textAlign: "center",
      writingDirection: "rtl",
    },
    frame: {
      backgroundColor: "#000000",
      borderRadius: RADIUS.sm,
      overflow: "hidden",
      alignItems: "center",
      justifyContent: "center",
    },
    image: { width: "100%", height: "100%" },
    frameBorder: {
      ...StyleSheet.absoluteFillObject,
      borderWidth: BORDER.focus,
      borderColor: theme.goldBright,
      borderRadius: RADIUS.sm,
    },
    primary: {
      width: "100%",
      minHeight: MIN_TOUCH_TARGET,
      backgroundColor: theme.primaryFill,
      borderRadius: RADIUS.sm,
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: SPACING.sm,
      marginTop: SPACING.xs,
    },
    primaryDisabled: { opacity: 0.6 },
    primaryText: {
      fontFamily: APP_FONT.bold,
      fontSize: TYPE.body,
      color: theme.onPrimaryFill,
    },
    secondary: {
      width: "100%",
      minHeight: MIN_TOUCH_TARGET,
      borderRadius: RADIUS.sm,
      borderWidth: BORDER.hairline,
      borderColor: theme.border,
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: SPACING.xs,
    },
    secondaryText: {
      fontFamily: APP_FONT.medium,
      fontSize: TYPE.caption,
      color: theme.primary,
    },
  });

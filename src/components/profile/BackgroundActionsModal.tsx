import React, { useRef } from "react";
import { userErrorMessage } from "../../lib/userMessages";
import { Pressable, ImageBackground, StyleSheet, Text, View } from "react-native";
import { useDispatch, useSelector } from "react-redux";
import { useTheme } from "../../context/ThemeContext";
import { PROFILE_BACKGROUNDS, ProfileBackgroundId } from "../../constants/profileBackgrounds";
import { RootState, AppDispatch } from "../../store/store";
import { supabase } from "../../lib/supabaseClient";
import { setActiveBackgroundId } from "../../store/slices/profileSlice";
import { getProfileBackgroundId } from "../../constants/profileBackgrounds";
import Toast from "react-native-toast-message";
import { APP_FONT, TYPOGRAPHY } from "../../theme/typography";
import { RADIUS, BORDER } from "../../theme/layout";
import BottomSheet from "../shared/BottomSheet";

interface Props {
  visible: boolean;
  onClose: () => void;
}

function getSaveErrorMessage(error: unknown): string {
  if (error && typeof error === "object") {
    const value = error as { code?: unknown; message?: unknown; details?: unknown; hint?: unknown };
    const code = typeof value.code === "string" ? `رمز الخطأ ${value.code} — ` : "";
    const message = typeof value.message === "string" ? value.message : "خطأ غير معروف";
    const details = typeof value.details === "string" ? ` — ${value.details}` : "";
    const hint = typeof value.hint === "string" ? ` — ${value.hint}` : "";
    return `${code}${message}${details}${hint}`;
  }
  const message = error instanceof Error ? error.message : String(error ?? "خطأ غير معروف");
  return `رسالة الخطأ: ${message}`;
}

export default function BackgroundActionsModal({ visible, onClose }: Props) {
  const { theme } = useTheme();
  const styles = createStyles(theme);
  const dispatch = useDispatch<AppDispatch>();
  const user = useSelector((state: RootState) => state.auth.session?.user);
  const profile = useSelector((state: RootState) => state.profile.profile);
  const latestSelection = useRef(0);
  const saveQueue = useRef<Promise<void>>(Promise.resolve());
  const lastSavedId = useRef(getProfileBackgroundId(profile?.active_background_id));

  const selectBackground = async (id: ProfileBackgroundId) => {
    if (!user) return;
    const safeId = getProfileBackgroundId(id);
    const selectionNumber = ++latestSelection.current;
    dispatch(setActiveBackgroundId(safeId));
    const save = saveQueue.current.then(async () => {
      const { data, error } = await supabase
        .from("profiles")
        .update({ active_background_id: safeId })
        .eq("id", user.id)
        .select("id")
        .maybeSingle();
      if (error) throw error;
      if (!data) throw new Error("لم يتم تحديث الملف الشخصي. تحقق من صلاحية تحديث ملفك.");
    });
    saveQueue.current = save.then(
      () => undefined,
      () => undefined,
    );
    try {
      await save;
      lastSavedId.current = safeId;
      if (selectionNumber !== latestSelection.current) return;
      Toast.show({
        type: "success",
        text1: "تم حفظ الخلفية",
        text2: "تم تحديث خلفية ملفك الشخصي.",
      });
      onClose();
    } catch (error) {
      if (selectionNumber === latestSelection.current) {
        dispatch(setActiveBackgroundId(lastSavedId.current));
        Toast.show({
          type: "error",
          text1: "تعذر حفظ الخلفية",
          text2: userErrorMessage(error),
        });
      }
    }
  };

  return (
    <BottomSheet visible={visible} onClose={onClose} padding={18}>
      <Text style={[styles.title, { color: theme.textPrimary }]}>اختر خلفية الملف الشخصي</Text>
      <View style={styles.grid}>
        {PROFILE_BACKGROUNDS.map((background) => (
          <Pressable
            key={background.id}
            onPress={() => void selectBackground(background.id)}
            accessibilityRole="button"
            accessibilityLabel={`الخلفية ${background.label}`}
          >
            <ImageBackground
              source={background.source}
              style={[
                styles.option,
                {
                  borderColor:
                    getProfileBackgroundId(profile?.active_background_id) === background.id
                      ? theme.primary
                      : theme.border,
                },
              ]}
              imageStyle={styles.image}
            >
              <Text style={styles.label}>{background.label}</Text>
            </ImageBackground>
          </Pressable>
        ))}
      </View>
    </BottomSheet>
  );
}

const createStyles = (theme: ReturnType<typeof useTheme>["theme"]) =>
  StyleSheet.create({
    title: { ...TYPOGRAPHY.h3, fontFamily: APP_FONT.bold, textAlign: "center", marginBottom: 16 },
    grid: { flexDirection: "row-reverse", flexWrap: "wrap", justifyContent: "center", gap: 10 },
    option: {
      width: 100,
      height: 78,
      borderWidth: BORDER.focus,
      borderRadius: RADIUS.md,
      justifyContent: "flex-end",
      alignItems: "flex-end",
      overflow: "hidden",
    },
    image: { borderRadius: RADIUS.sm },
    label: {
      ...TYPOGRAPHY.caption,
      fontFamily: APP_FONT.medium,
      color: theme.onImage,
      backgroundColor: theme.glassDeep,
      paddingHorizontal: 8,
      paddingVertical: 3,
      borderTopLeftRadius: RADIUS.sm,
    },
  });

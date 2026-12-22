// src/components/shared/BottomSheet.tsx
//
// The one bottom sheet in the app: a dimmed backdrop, a rounded sheet with the
// grab handle, and whatever the caller puts inside. Every profile sheet used to
// carry its own backdrop alpha and corner radius, which is why they drifted;
// this is the single place those are decided.

import React, { ReactNode } from "react";
import { Pressable, StyleSheet, View } from "react-native";

import ToastAwareModal from "./ToastAwareModal";
import { useTheme } from "../../context/ThemeContext";
import { RADIUS, BORDER } from "../../theme/layout";
import { useBottomSafeAreaPadding } from "../../hooks/useBottomSafeAreaPadding";

interface Props {
  visible: boolean;
  onClose: () => void;
  children: ReactNode;
  /** Sheet padding. The profile sheets use 20, the compact ones 16. */
  padding?: number;
  /** Space under the grab handle. Sheets whose first block is full-bleed art use a tighter one. */
  handleSpacing?: number;
  /** Cap the sheet height, e.g. 0.9 for the tall profile sheet. */
  maxHeightRatio?: number;
  animationType?: "fade" | "slide" | "none";
}

export default function BottomSheet({
  visible,
  onClose,
  children,
  padding = 20,
  handleSpacing = 14,
  maxHeightRatio,
  animationType = "slide",
}: Props) {
  const { theme } = useTheme();
  // أزرار الشيت لازم تفضل فوق شريط تنقل أندرويد: بنضيف مساحة الأمان السفلية
  // (بحد أدنى ١٢) على البادينج بتاع الشيت نفسه (٢٣ ديسمبر).
  const bottomInset = useBottomSafeAreaPadding();

  return (
    <ToastAwareModal
      visible={visible}
      transparent
      animationType={animationType}
      onRequestClose={onClose}
      statusBarTranslucent
    >
      <Pressable style={[styles.backdrop, { backgroundColor: theme.backdrop }]} onPress={onClose}>
        {/* Swallows the press so a tap inside the sheet does not close it. */}
        <Pressable
          style={[
            styles.sheet,
            {
              backgroundColor: theme.background,
              borderTopColor: theme.goldHairline,
              padding,
              paddingBottom: padding + bottomInset,
            },
            maxHeightRatio ? { maxHeight: `${maxHeightRatio * 100}%` as `${number}%` } : null,
          ]}
          onPress={() => {}}
        >
          <View
            style={[styles.handle, { backgroundColor: theme.border, marginBottom: handleSpacing }]}
          />
          {children}
        </Pressable>
      </Pressable>
    </ToastAwareModal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, justifyContent: "flex-end" },
  sheet: {
    borderTopLeftRadius: RADIUS.xl,
    borderTopRightRadius: RADIUS.xl,
    borderTopWidth: BORDER.hairline,
  },
  handle: {
    alignSelf: "center",
    width: 40,
    height: 4,
    borderRadius: RADIUS.pill,
  },
});

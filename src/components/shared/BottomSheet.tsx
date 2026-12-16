// src/components/shared/BottomSheet.tsx
//
// The one bottom sheet in the app: a dimmed backdrop, a rounded sheet with the
// grab handle, and whatever the caller puts inside. Every profile sheet used to
// carry its own backdrop alpha and corner radius, which is why they drifted;
// this is the single place those are decided.

import React, { ReactNode } from "react";
import { Modal, Pressable, StyleSheet, View } from "react-native";

import { useTheme } from "../../context/ThemeContext";
import { RADIUS, BORDER } from "../../theme/layout";

interface Props {
  visible: boolean;
  onClose: () => void;
  children: ReactNode;
  /** Sheet padding. The profile sheets use 20, the compact ones 16. */
  padding?: number;
  animationType?: "fade" | "slide" | "none";
}

export default function BottomSheet({
  visible,
  onClose,
  children,
  padding = 20,
  animationType = "slide",
}: Props) {
  const { theme } = useTheme();

  return (
    <Modal
      visible={visible}
      transparent
      animationType={animationType}
      onRequestClose={onClose}
    >
      <Pressable
        style={[styles.backdrop, { backgroundColor: theme.backdrop }]}
        onPress={onClose}
      >
        {/* Swallows the press so a tap inside the sheet does not close it. */}
        <Pressable
          style={[
            styles.sheet,
            {
              backgroundColor: theme.background,
              borderTopColor: theme.goldHairline,
              padding,
            },
          ]}
          onPress={() => {}}
        >
          <View style={[styles.handle, { backgroundColor: theme.border }]} />
          {children}
        </Pressable>
      </Pressable>
    </Modal>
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
    marginBottom: 14,
  },
});

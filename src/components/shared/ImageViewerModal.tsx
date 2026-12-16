// src/components/shared/ImageViewerModal.tsx

import React from "react";
import { StyleSheet, TouchableOpacity, Dimensions, View, Text } from "react-native";
import ToastAwareModal from "./ToastAwareModal";
import { TYPOGRAPHY } from "../../theme/typography"; // Import TYPOGRAPHY for font styles
import { useTheme } from "../../context/ThemeContext"; // Import useTheme for colors
import { ThemeColors } from "../../theme/theme";
import ImageWithFallback from "./ImageWithFallback";

interface ImageViewerModalProps {
  visible: boolean;
  imageUrl: string | null;
  onClose: () => void;
}

export default function ImageViewerModal({
  visible,
  imageUrl,
  onClose,
}: ImageViewerModalProps) {
  const { theme } = useTheme();
  const styles = createStyles(theme);

  if (!visible) return null;

  return (
    <ToastAwareModal
      visible={visible}
      transparent={true}
      animationType="fade"
      onRequestClose={onClose}
      statusBarTranslucent={true}
    >
      <View style={styles.container}>
        {/* The image is now the main content */}
        <ImageWithFallback
          uri={imageUrl}
          style={styles.image}
          contentFit="contain"
        />

        {/* ✨ The new "Cancel" button is here ✨ */}
        <TouchableOpacity style={styles.closeButton} onPress={onClose}>
          <Text style={styles.closeButtonText}>إلغاء</Text>
        </TouchableOpacity>
      </View>
    </ToastAwareModal>
  );
}

const { width, height } = Dimensions.get("window");

// ✨ Styles have been updated ✨
const createStyles = (theme: ThemeColors) =>
  StyleSheet.create({
    container: {
      flex: 1,
      backgroundColor: "rgba(0, 0, 0, 0.9)",
      justifyContent: "center",
      alignItems: "center",
    },
    image: {
      width: width * 0.95, // Made the image slightly larger
      height: height * 0.7,
    },
    closeButton: {
      marginTop: 30,
      paddingHorizontal: 40,
      paddingVertical: 12,
      borderRadius: 8,
      backgroundColor: theme.primaryFill,
      borderWidth: 1,
      borderColor: "rgba(255, 255, 255, 0.3)",
    },
    closeButtonText: {
      ...TYPOGRAPHY.h3,
      color: theme.onPrimaryFill,
    },
  });

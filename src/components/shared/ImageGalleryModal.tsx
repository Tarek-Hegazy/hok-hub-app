// src/components/shared/ImageGalleryModal.tsx

import React from "react";
import { TouchableOpacity, Text, StyleSheet, View, ActivityIndicator } from "react-native";
import ToastAwareModal from "./ToastAwareModal";
import ImageViewer from "react-native-image-zoom-viewer";
import { useTheme } from "../../context/ThemeContext";
import { TYPOGRAPHY } from "../../theme/typography";
import { Ionicons } from "@expo/vector-icons";
import { ThemeColors } from "../../theme/theme";
import { SafeAreaView } from "react-native-safe-area-context";

interface ImageGalleryModalProps {
  visible: boolean;
  onClose: () => void;
  imageUrls: { url: string }[];
  startIndex?: number;
}

export default function ImageGalleryModal({
  visible,
  onClose,
  imageUrls,
  startIndex = 0,
}: ImageGalleryModalProps) {
  const { theme } = useTheme();
  const styles = createStyles(theme);

  return (
    <ToastAwareModal
      visible={visible}
      transparent={true}
      animationType="fade"
      onRequestClose={onClose}
      statusBarTranslucent={true}
    >
      {/* 🔹 الـ SafeAreaView هو اللي بيضيف البادينج الأوتوماتيك 🔹 */}
      <SafeAreaView style={styles.safeArea}>
        {/* زرار الـ 'X' (فوق كل حاجة) */}
        <TouchableOpacity
          style={styles.closeButton}
          onPress={onClose}
          accessibilityRole="button"
          accessibilityLabel="إغلاق"
        >
          <Ionicons name="close" size={20} color={theme.onImage} />
        </TouchableOpacity>

        {/* الـ ImageViewer واخد باقي المساحة */}
        <View style={{ flex: 1 }}>
          <ImageViewer
            key={`${startIndex}-${imageUrls.length}`}
            imageUrls={imageUrls}
            index={startIndex}
            enablePreload={true}
            onCancel={onClose}
            enableSwipeDown={true}
            swipeDownThreshold={100}
            loadingRender={() => <ActivityIndicator color={theme.onImage} size="large" />}
            renderHeader={() => <></>}
            renderFooter={() => <></>}
            renderIndicator={(currentIndex?: number, allSize?: number) =>
              allSize && allSize > 1 ? (
                <View style={styles.indicator}>
                  <Text style={styles.indicatorText}>
                    {currentIndex ?? 1} / {allSize}
                  </Text>
                </View>
              ) : (
                <></>
              )
            }
            style={{ backgroundColor: "transparent" }}
          />
        </View>
      </SafeAreaView>
    </ToastAwareModal>
  );
}

// --- 🔹 (هنا تعديل الستايلز بالكامل) 🔹 ---
const createStyles = (theme: ThemeColors) =>
  StyleSheet.create({
    safeArea: {
      flex: 1,
      backgroundColor: "rgba(0, 0, 0, 0.9)",
      justifyContent: "center",
      // 🔹 (شيلنا الـ paddingTop والـ paddingBottom من هنا) 🔹
    },
    indicator: {
      position: "absolute",
      bottom: 24,
      alignSelf: "center",
      backgroundColor: "rgba(0,0,0,0.6)",
      borderRadius: 12,
      paddingHorizontal: 12,
      paddingVertical: 4,
    },
    indicatorText: { ...TYPOGRAPHY.caption, color: theme.onImage },
    closeButton: {
      position: "absolute",
      // 🔹 (الـ 10 بيكسل دول بيبدأوا "بعد" شريط الإشعارات) 🔹
      top: 50,
      right: 20,
      zIndex: 10,
      padding: 5,
      backgroundColor: theme.surface,
      borderRadius: 20,
    },
  });

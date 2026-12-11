// src/components/profile/GiftModal.tsx

import React, { useState, useEffect, useRef } from "react";
import { View, Text, StyleSheet, TextInput, TouchableOpacity, ActivityIndicator, Animated, Dimensions, TouchableWithoutFeedback } from "react-native";
import ToastAwareModal from "../shared/ToastAwareModal";
import { SafeAreaView } from "react-native-safe-area-context";
import { useBottomSafeAreaPadding } from "../../hooks/useBottomSafeAreaPadding";
import { useTheme } from "../../context/ThemeContext";
import { APP_FONT, TYPOGRAPHY } from "../../theme/typography";
import { ThemeColors } from "../../theme/theme";
import { Image } from "expo-image";
import AppLoader from "../shared/AppLoader";
import { ProfileBackground } from "../../store/slices/backgroundsSlice";

interface Props {
  visible: boolean;
  loading: boolean;
  item: ProfileBackground | null;
  onClose: () => void;
  onSend: (shortId: string) => void;
}

const windowHeight = Dimensions.get("window").height;

export default function GiftModal({
  visible,
  loading,
  item,
  onClose,
  onSend,
}: Props) {
  const { theme } = useTheme();
  const bottomSafeAreaPadding = useBottomSafeAreaPadding();
  const styles = createStyles(theme);
  const [shortId, setShortId] = useState("");
  const [modalVisible, setModalVisible] = useState(visible);
  const slideAnim = useRef(new Animated.Value(windowHeight)).current;

  useEffect(() => {
    if (visible) {
      setModalVisible(true);
      Animated.timing(slideAnim, {
        toValue: 0,
        duration: 300,
        useNativeDriver: true,
      }).start();
    } else {
      Animated.timing(slideAnim, {
        toValue: windowHeight,
        duration: 300,
        useNativeDriver: true,
      }).start(() => {
        setModalVisible(false);
        setShortId(""); // تنظيف الحقل عند الإغلاق
      });
    }
  }, [visible]);

  const handleSendPress = () => {
    if (shortId.trim().length === 6) {
      onSend(shortId.trim());
    }
  };

  return (
    <ToastAwareModal
      visible={modalVisible}
      transparent={true}
      animationType="none"
      onRequestClose={onClose}
      statusBarTranslucent={true}
    >
      <TouchableWithoutFeedback onPress={onClose}>
        <View style={styles.container}>
          <TouchableWithoutFeedback>
            <Animated.View
              style={[
                styles.modalView,
                { transform: [{ translateY: slideAnim }] },
              ]}
            >
              <SafeAreaView edges={[]} style={{ paddingBottom: bottomSafeAreaPadding }}>
                <Text style={styles.title}>إرسال هدية</Text>
                {loading ? (
                  <View style={styles.loaderContainer}>
                    <AppLoader
                      visible={true}
                      mode="inline"
                      text="جاري البحث..."
                    />
                  </View>
                ) : (
                  <>
                    {item && (
                      <View style={styles.itemPreview}>
                        <Image
                          source={{ uri: item.image_url }}
                          style={styles.itemImage}
                        />
                        <View style={styles.itemInfoContainer}>
                          <Text style={styles.itemName}>{item.name}</Text>
                          <Text style={styles.itemInfo}>
                            {item.gift_limit !== null
                              ? `متبقي للإهداء: ${
                                  item.gift_limit - (item.gift_count || 0)
                                }`
                              : "إهداء غير محدود"}
                          </Text>
                        </View>
                      </View>
                    )}
                    <Text style={styles.subtitle}>
                      أدخل المعرف القصير للمستخدم.
                    </Text>
                    <TextInput
                      style={styles.input}
                      value={shortId}
                      onChangeText={setShortId}
                      placeholder="ادخل المعرف هنا..."
                      placeholderTextColor={theme.textSecondary}
                      maxLength={6}
                      autoCapitalize="none"
                    />
                    <View style={styles.buttonsRow}>
                      <TouchableOpacity
                        style={styles.cancelButton}
                        onPress={onClose}
                        disabled={loading}
                      >
                        <Text style={styles.buttonText}>إغلاق</Text>
                      </TouchableOpacity>
                      <TouchableOpacity
                        style={styles.confirmButton}
                        onPress={handleSendPress}
                        disabled={loading}
                      >
                        <Text style={styles.confirmButtonText}>إرسال</Text>
                      </TouchableOpacity>
                    </View>
                  </>
                )}
              </SafeAreaView>
            </Animated.View>
          </TouchableWithoutFeedback>
        </View>
      </TouchableWithoutFeedback>
    </ToastAwareModal>
  );
}

const createStyles = (theme: ThemeColors) =>
  StyleSheet.create({
    container: {
      flex: 1,
      justifyContent: "flex-end",
      backgroundColor: "rgba(0,0,0,0.5)",
    },
    loaderContainer: {
      height: 250,
      justifyContent: "center",
      alignItems: "center",
    },
    modalView: {
      backgroundColor: theme.background,
      borderTopLeftRadius: 12,
      borderTopRightRadius: 12,
      padding: 25,
      paddingTop: 20,
    },
    title: {
      ...TYPOGRAPHY.modalTitle,
      fontSize: 24,
      lineHeight: 32,
      color: theme.textPrimary,
      // textAlign: "right",
      marginBottom: 8,
    },
    subtitle: {
      ...TYPOGRAPHY.body,
      color: theme.textSecondary,
      // textAlign: "right",
      marginBottom: 20,
    },
    input: {
      ...TYPOGRAPHY.h3,
      width: "100%",
      height: 50,
      backgroundColor: theme.background,
      borderRadius: 4,
      paddingHorizontal: 15,
      textAlign: "center",
      color: theme.textPrimary,
      borderWidth: 1,
      borderColor: theme.border,
      marginBottom: 20,
    },
    buttonsRow: {
      flexDirection: "row-reverse",
      width: "100%",
      justifyContent: "center",
      marginTop: 10,
      gap: 20,
    },
    confirmButton: {
      flex: 1,
      borderRadius: 4,
      paddingVertical: 12,
      backgroundColor: theme.primary,
      alignItems: "center",
      marginLeft: 5,
    },
    confirmButtonText: {
      ...TYPOGRAPHY.button,
      color: theme.navbar,
      fontFamily: APP_FONT.bold,
    },
    cancelButton: {
      flex: 1,
      borderRadius: 4,
      paddingVertical: 12,
      backgroundColor: theme.surface,
      alignItems: "center",
      borderWidth: 1,
      borderColor: theme.border,
      marginRight: 5,
    },
    buttonText: { ...TYPOGRAPHY.button, color: theme.textPrimary },
    itemPreview: {
      flexDirection: "row-reverse",
      alignItems: "center",
      width: "100%",
      marginBottom: 20,
      backgroundColor: theme.background,
      padding: 10,
      borderRadius: 8,
      borderWidth: 1,
      borderColor: theme.border,
    },
    itemImage: { width: 50, height: 50, borderRadius: 4 },
    itemInfoContainer: { marginRight: 15, alignItems: "flex-end" },
    itemName: { ...TYPOGRAPHY.h4, color: theme.textPrimary },
    itemInfo: { ...TYPOGRAPHY.caption, color: theme.textSecondary },
  });

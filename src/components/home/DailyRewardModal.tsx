// src/components/home/DailyRewardModal.tsx

import React, { useState, useEffect, useRef, useMemo } from "react";
import { View, Text, StyleSheet, TouchableOpacity, Animated, Dimensions, TouchableWithoutFeedback, FlatList, ActivityIndicator } from "react-native";
import ToastAwareModal from "../shared/ToastAwareModal";
import { SafeAreaView } from "react-native-safe-area-context";
import { useBottomSafeAreaPadding } from "../../hooks/useBottomSafeAreaPadding";
import { Ionicons } from "@expo/vector-icons";
import { useTheme } from "../../context/ThemeContext";
import { TYPOGRAPHY } from "../../theme/typography";
import { ThemeColors } from "../../theme/theme";
import { supabase } from "../../lib/supabaseClient";
import { useSelector, useDispatch } from "react-redux";
import { RootState, AppDispatch } from "../../store/store";
import { fetchProfile } from "../../store/slices/profileSlice";
import { SPACING, RADIUS } from "../../theme/layout";
import { SHADOWS } from "../../theme/shadows";

interface Props {
  visible: boolean;
  onClose: () => void;
}

const windowHeight = Dimensions.get("window").height;

interface Reward {
  type: string; // (points, xp, jackpot)
  points: number;
  xp: number;
}

interface RewardCardProps {
  item: { id: number };
  onCardFlip: (cardId: number, flipCallback: () => void) => void; // ١. هنحتاج الـ ID
  reward: Reward | null;
  isLoading: boolean;
  selectedCardId: number | null; // ٢. هنعرف الكارت اللي اتداس عليه
}

// --- المكون الداخلي للكارت القابل للقلب ---
// --- داخل RewardCard ---
const RewardCard = ({
  item,
  onCardFlip,
  reward,
  isLoading,
  selectedCardId,
}: RewardCardProps) => {
  const { theme } = useTheme();
  const styles = createStyles(theme);
  const flipAnim = useRef(new Animated.Value(0)).current;
  const borderAnim = useRef(new Animated.Value(0)).current;
  const [isFlipped, setIsFlipped] = useState(false);

  const isSelected = item.id === selectedCardId; // ✅ تحديد الكارت المختار

  const flipToFront = () => {
    Animated.timing(flipAnim, {
      toValue: 180,
      duration: 600,
      useNativeDriver: false,
    }).start(() => setIsFlipped(true));
  };

  useEffect(() => {
    if (!reward) {
      flipAnim.setValue(0);
      setIsFlipped(false);
    }
  }, [reward]);

  // ✨ نحرك الإطار فقط لو الكارت هو المختار
  useEffect(() => {
    if (isSelected) {
      Animated.loop(
        Animated.timing(borderAnim, {
          toValue: 1,
          duration: 3000,
          useNativeDriver: false,
        }),
      ).start();
    } else {
      borderAnim.stopAnimation();
      borderAnim.setValue(0);
    }
  }, [isSelected]);

  const borderColor = borderAnim.interpolate({
    inputRange: [0, 0.33, 0.66, 1],
    outputRange: ["#CC9C53", "#E7C27A", "#F4D39A", "#CC9C53"],
  });

  const frontInterpolate = flipAnim.interpolate({
    inputRange: [0, 180],
    outputRange: ["180deg", "360deg"],
  });
  const backInterpolate = flipAnim.interpolate({
    inputRange: [0, 180],
    outputRange: ["0deg", "180deg"],
  });

  const handlePress = () => {
    if (isLoading || isFlipped) return;
    onCardFlip(item.id, flipToFront);
  };

  const displayReward = isSelected ? reward : null;

  const getRewardIcon = () => {
    if (!displayReward) return "gift-outline";
    if (displayReward.type === "jackpot") return "diamond";
    if (displayReward.type === "points") return "diamond";
    if (displayReward.type === "xp") return "star";
    return "gift-outline";
  };

  const getRewardText = () => {
    if (!displayReward) return "";
    if (displayReward.type === "jackpot")
      return `+${displayReward.points} نقطة و +${displayReward.xp} XP`;
    if (displayReward.type === "points") return `+${displayReward.points} نقطة`;
    if (displayReward.type === "xp") return `+${displayReward.xp} XP`;
    return "";
  };

  return (
    <View
      style={[styles.cardContainer, { transform: [{ perspective: 1000 }] }]}
    >
      <TouchableOpacity
        onPress={handlePress}
        activeOpacity={0.8}
        style={{ flex: 1 }}
      >
        {/* الوجه الخلفي */}
        <Animated.View
          style={[
            styles.card,
            styles.cardBack,
            {
              transform: [{ rotateY: backInterpolate }],
              borderColor: isSelected ? borderColor : theme.border, // ✅ بس للكارت المختار
            },
          ]}
        >
          {isLoading && isSelected ? (
            <ActivityIndicator size="large" color={theme.primary} />
          ) : (
            <Ionicons name="gift-outline" size={56} color={theme.primary} />
          )}
        </Animated.View>

        {/* الوجه الأمامي */}
        <Animated.View
          style={[
            styles.card,
            styles.cardFront,
            {
              transform: [{ rotateY: frontInterpolate }],
              borderColor: isSelected ? borderColor : theme.border, // ✅ بس للكارت المختار
            },
          ]}
        >
          {displayReward && (
            <>
              <Ionicons name={getRewardIcon()} size={40} color={theme.accent} />
              <Text style={styles.rewardText}>{getRewardText()}</Text>
            </>
          )}
        </Animated.View>
      </TouchableOpacity>
    </View>
  );
};

// --- المودال الرئيسي ---
export default function DailyRewardModal({ visible, onClose }: Props) {
  const { theme } = useTheme();
  const bottomSafeAreaPadding = useBottomSafeAreaPadding();
  const styles = useMemo(() => createStyles(theme), [theme]);
  const dispatch = useDispatch<AppDispatch>();
  const user = useSelector((state: RootState) => state.auth.session?.user);

  const [modalVisible, setModalVisible] = useState(visible);
  const [isLoading, setIsLoading] = useState(false);
  const [reward, setReward] = useState<Reward | null>(null);
  const [hasClaimed, setHasClaimed] = useState(false);
  const [statusMessage, setStatusMessage] = useState("");
  const [statusType, setStatusType] = useState<"success" | "error" | null>(
    null,
  );
  // ٦. ✨ إضافة State جديدة لتتبع الكارت المختار
  const [selectedCardId, setSelectedCardId] = useState<number | null>(null);

  const slideAnim = useRef(new Animated.Value(windowHeight)).current;
  const cardData = useMemo(
    () => Array.from({ length: 6 }, (_, i) => ({ id: i })),
    [],
  );

  useEffect(() => {
    if (visible) {
      setModalVisible(true);
      setIsLoading(false);
      setReward(null);
      setHasClaimed(false);
      setSelectedCardId(null); // ٧. ✨ ريستارت للكارت المختار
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
      });
    }
  }, [visible]);

  const handleCardFlip = async (cardId: number, flipCallback: () => void) => {
    if (isLoading || hasClaimed || !user) return;

    setIsLoading(true);
    setHasClaimed(true);
    setSelectedCardId(cardId); // ٨. ✨ تسجيل الكارت اللي اتداس عليه

    try {
      const { data, error } = await supabase.functions.invoke(
        "handle-purchase",
        {
          body: { action: "CLAIM_DAILY_REWARD" },
        },
      );
      if (data.error) {
        throw new Error(data.error);
      }

      const finalReward: Reward = data.reward; // ٩. ✨ استقبال الجايزة الجديدة

      setReward(finalReward);
      flipCallback();

      dispatch(fetchProfile({ user: user, lastSync: null }));

      let rewardMessage = "";

      if (finalReward.type === "jackpot") {
        rewardMessage = `لقد ربحت ${finalReward.points} نقطة و ${finalReward.xp} XP! 🎉`;
      } else if (finalReward.type === "points") {
        rewardMessage = `لقد ربحت ${finalReward.points} نقطة!`;
      } else {
        rewardMessage = `لقد ربحت ${finalReward.xp} XP!`;
      }

      setStatusType("success");
      setStatusMessage(rewardMessage);
    } catch (err: any) {
      setStatusType("error");
      setStatusMessage(err.message);

      setHasClaimed(true);
    } finally {
      setIsLoading(false);
    }
  };

  const handleClose = () => {
    setStatusMessage("");
    setStatusType(null);
    setReward(null);
    setSelectedCardId(null);
    setHasClaimed(false);

    onClose();
  };

  return (
    <ToastAwareModal
      visible={modalVisible}
      transparent={true}
      animationType="none"
      onRequestClose={handleClose}
      statusBarTranslucent={true}
    >
      <TouchableWithoutFeedback onPress={handleClose}>
        <View style={styles.overlay}>
          <TouchableWithoutFeedback>
            <Animated.View
              style={[
                styles.bottomSheet,
                { transform: [{ translateY: slideAnim }] },
              ]}
            >
              <SafeAreaView edges={[]} style={{ flex: 1, paddingBottom: bottomSafeAreaPadding }}>
                <Text style={styles.title}>🎁 المكافأة اليومية</Text>
                <Text style={styles.subtitle}>
                  اختر بطاقة واحدة فقط للحصول على مكافأتك
                </Text>
                <FlatList
                  data={cardData}
                  keyExtractor={(item) => item.id.toString()}
                  numColumns={3}
                  contentContainerStyle={styles.gridContainer}
                  renderItem={({ item }) => (
                    <RewardCard
                      item={item}
                      onCardFlip={handleCardFlip}
                      reward={reward}
                      isLoading={isLoading}
                      selectedCardId={selectedCardId} // ١٠. ✨ تمرير الكارت المختار
                    />
                  )}
                />
                {statusMessage.length > 0 && (
                  <View
                    style={[
                      styles.statusBox,
                      statusType === "success"
                        ? styles.successBox
                        : styles.errorBox,
                    ]}
                  >
                    <Ionicons
                      name={
                        statusType === "success"
                          ? "checkmark-circle"
                          : "alert-circle"
                      }
                      size={24}
                      color={
                        statusType === "success" ? theme.success : theme.error
                      }
                    />

                    <Text
                      style={[
                        styles.statusText,
                        {
                          color:
                            statusType === "success"
                              ? theme.success
                              : theme.error,
                        },
                      ]}
                    >
                      {statusMessage}
                    </Text>
                  </View>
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
    overlay: {
      flex: 1,
      justifyContent: "flex-end",
      backgroundColor: theme.backdrop,
    },

    bottomSheet: {
      backgroundColor: theme.surface,

      height: "60%",

      padding: SPACING.lg,

      borderTopLeftRadius: RADIUS.xl,
      borderTopRightRadius: RADIUS.xl,

      borderTopWidth: 1,
      borderLeftWidth: 1,
      borderRightWidth: 1,

      borderColor: theme.border,

      ...SHADOWS.modal,
    },

    title: {
      ...TYPOGRAPHY.modalTitle,

      color: theme.textPrimary,

      textAlign: "center",

      marginTop: SPACING.sm,
      marginBottom: SPACING.xs,
    },

    subtitle: {
      ...TYPOGRAPHY.caption,

      color: theme.textSecondary,

      textAlign: "center",

      marginBottom: SPACING.xl,
    },

    gridContainer: {
      paddingHorizontal: SPACING.xs,
      paddingBottom: SPACING.xl,

      alignItems: "center",
    },

    cardContainer: {
      width: "33.33%",
      aspectRatio: 0.82,

      padding: SPACING.sm,
    },

    card: {
      flex: 1,

      justifyContent: "center",
      alignItems: "center",

      borderRadius: RADIUS.lg,

      borderWidth: 2,
      borderColor: theme.border,

      backfaceVisibility: "hidden",

      ...SHADOWS.card,
    },

    cardBack: {
      backgroundColor: theme.surfaceElevated,

      position: "absolute",
      top: 0,
      left: 0,
      right: 0,
      bottom: 0,
    },

    cardFront: {
      backgroundColor: theme.surface,

      position: "absolute",
      top: 0,
      left: 0,
      right: 0,
      bottom: 0,

      overflow: "hidden",
    },

    rewardText: {
      ...TYPOGRAPHY.h4,

      color: theme.primary,

      textAlign: "center",

      marginTop: SPACING.sm,

      flexShrink: 1,
      flexWrap: "wrap",

      paddingHorizontal: SPACING.xs,

      lineHeight: 22,
    },
    statusBox: {
      flexDirection: "row-reverse",
      alignItems: "center",

      marginTop: SPACING.lg,

      padding: SPACING.md,

      borderRadius: RADIUS.lg,

      borderWidth: 1,

      gap: SPACING.sm,
    },

    successBox: {
      backgroundColor: "rgba(65,201,122,0.10)",
      borderColor: "rgba(65,201,122,0.30)",
    },

    errorBox: {
      backgroundColor: "rgba(255,93,93,0.10)",
      borderColor: "rgba(255,93,93,0.30)",
    },

    statusText: {
      ...TYPOGRAPHY.body,

      flex: 1,

      // textAlign: "right",
    },
  });

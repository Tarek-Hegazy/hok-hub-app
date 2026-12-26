import React, { useMemo } from "react";
import { View, Text, StyleSheet, TouchableOpacity } from "react-native";
import { useNavigation } from "@react-navigation/native";
import { Ionicons } from "@expo/vector-icons";
import { TYPOGRAPHY } from "../../theme/typography";
import { Equipment } from "../../store/slices/equipmentSlice";
import ImageWithFallback from "../shared/ImageWithFallback";
import { useTheme } from "../../context/ThemeContext";
import { ThemeColors } from "../../theme/theme";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { BORDER, RADIUS, SPACING, MIN_TOUCH_TARGET } from "../../theme/layout";
import { getSchemeShadows } from "../../theme/shadows";
import { decodeUnicodeEscapes } from "../heroes/heroData";

/** الارتفاع الأساسي للهيدر قبل إضافة inset شريط الحالة — الشاشة بتستخدمه كقيمة أولى بس، وبعد الرسم بتحسب الارتفاع الحقيقي. */
export const EQUIPMENT_HEADER_BASE_HEIGHT = 82;

interface Props {
  item: Equipment;
  /**
   * بيرجّع ارتفاع الهيدر الحقيقي بعد الرسم. الشاشة بتستخدمه كبادينج فوق
   * المحتوى بدل رقم ثابت مخمّن، فالاسم العربي اللي بيلفّ على سطرين أو
   * شريط حالة أعلى مبيخلّوش المحتوى يستخبى تحت الهيدر.
   */
  onHeight?: (height: number) => void;
}

export default function EquipmentHeader({ item, onHeight }: Props) {
  const navigation = useNavigation();
  const { theme, mode } = useTheme();
  const insets = useSafeAreaInsets();
  const styles = useMemo(() => createStyles(theme, mode), [theme, mode]);

  return (
    <View
      style={[styles.header, { minHeight: EQUIPMENT_HEADER_BASE_HEIGHT + insets.top, paddingTop: insets.top }]}
      onLayout={(event) => onHeight?.(event.nativeEvent.layout.height)}
    >
      {/* الجزء الأيمن: زر الرجوع */}
      <View style={styles.sideContainer}>
        <TouchableOpacity
          accessibilityRole="button"
          accessibilityLabel="رجوع"
          style={styles.backButton}
          onPress={() => navigation.goBack()}
        >
          <Ionicons name="chevron-forward-outline" size={24} color={theme.primaryFill} />
        </TouchableOpacity>
      </View>

      {/* الجزء الأوسط: الاسم */}
      <View style={styles.titleContainer}>
        <Text style={styles.headerItemName} numberOfLines={2}>
          {decodeUnicodeEscapes(item.name?.ar)}
        </Text>
        <Text style={styles.headerEnglishName} numberOfLines={1}>
          {decodeUnicodeEscapes(item.name?.en)}
        </Text>
      </View>

      {/* الجزء الأيسر: الصورة */}
      <View style={styles.sideContainer}>
        <ImageWithFallback uri={item.image_url} style={styles.itemImage} />
      </View>
    </View>
  );
}

const createStyles = (theme: ThemeColors, mode: "light" | "dark") =>
  StyleSheet.create({
    header: {
      position: "absolute",
      top: 0,
      left: 0,
      right: 0,

      zIndex: 5,

      flexDirection: "row-reverse",
      alignItems: "center",

      paddingHorizontal: SPACING.sm,
      // paddingBottom: SPACING.sm,

      backgroundColor: theme.navbar,

      // مفيش height ثابت: الهيدر بيكبر مع محتواه (اسم عربي على سطرين + الاسم
      // الإنجليزي)، والارتفاع الحقيقي بيتبعت للشاشة عن طريق onHeight.
      borderBottomWidth: 1,
      borderBottomColor: theme.separator,

      ...getSchemeShadows(mode).card,
    },

    // سهم الرجوع على ١٦px من أول الشاشة تحت الستاتس بار — نفس رقم CustomHeader
    // بالحرف (paddingTop ١٢ + ٤ سنتير جوه بار ٥٢). قبل كده كان بيتوسّط بار ٨٢
    // فكان بينزل ٣px عن كل الشاشات التانية.
    sideContainer: {
      width: 56,
      alignSelf: "flex-start",
      marginTop: 16,
      alignItems: "center",
    },

    titleContainer: {
      flex: 1,

      justifyContent: "center",
      alignItems: "center",

      paddingHorizontal: SPACING.sm,
    },

    headerItemName: {
      ...TYPOGRAPHY.bigCaption,

      color: theme.textPrimary,

      textAlign: "center",
      writingDirection: "rtl",
    },

    headerEnglishName: {
      ...TYPOGRAPHY.caption,

      color: theme.textSecondary,

      textAlign: "center",

      marginTop: 2,
    },

    itemImage: {
      width: 48,
      height: 48,

      borderRadius: RADIUS.pill,

      borderWidth: BORDER.control,
      borderColor: theme.primary,

      backgroundColor: theme.surface,

      ...getSchemeShadows(mode).card,
    },

    backButton: {
      width: MIN_TOUCH_TARGET,
      height: MIN_TOUCH_TARGET,

      borderRadius: RADIUS.pill,

      justifyContent: "center",
      alignItems: "center",
    },
  });

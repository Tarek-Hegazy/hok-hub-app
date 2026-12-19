import React, { useMemo } from "react";
import { Text, StyleSheet } from "react-native";
import { useSelector } from "react-redux";
import { RootState } from "../../store/store";
import { TYPOGRAPHY } from "../../theme/typography";
import { useTheme } from "../../context/ThemeContext";
import { ThemeColors } from "../../theme/theme";
import ImageWithFallback from "../shared/ImageWithFallback";
import { TouchableOpacity } from "react-native";
import { useNavigation } from "@react-navigation/native";
import { AppNavigationProp } from "../../navigation/types";
import { decodeUnicodeEscapes } from "../heroes/heroData";
import { RADIUS, BORDER } from "../../theme/layout";

interface Props {
  itemId?: string;
  onPress?: (itemId: string) => void;
}

export default function EquipmentAvatar({ itemId, onPress }: Props) {
  const { theme } = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);
  const navigation = useNavigation<AppNavigationProp>();
  const allItems = useSelector((state: RootState) => state.equipment.data);
  const item = allItems.find((i) => i.id === itemId);

  if (!item) return null;

  return (
    <TouchableOpacity
      style={styles.container}
      activeOpacity={0.8}
      onPress={() =>
        onPress ? onPress(item.id) : navigation.navigate("EquipmentDetail", { itemId: item.id })
      }
    >
      <ImageWithFallback uri={item.image_url} style={styles.avatar} />
      <Text numberOfLines={2} style={styles.name}>
        {decodeUnicodeEscapes(item.name?.ar)}
      </Text>
    </TouchableOpacity>
  );
}

const createStyles = (theme: ThemeColors) =>
  StyleSheet.create({
    container: {
      alignItems: "center",
      width: 64,
      // margin: 5,
      // width: "20%",
      // marginTop: 20,
    },
    avatar: {
      width: 40,
      height: 40,
      borderRadius: RADIUS.xl,
      borderWidth: BORDER.control,
      borderColor: theme.primary,
    },
    name: {
      ...TYPOGRAPHY.caption,
      color: theme.textPrimary,
      marginTop: 5,
      textAlign: "center",
      writingDirection: "rtl",
    },
  });

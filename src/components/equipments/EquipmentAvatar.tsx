import React, { useMemo } from "react";
import { View, Text, StyleSheet } from "react-native";
import { useSelector } from "react-redux";
import { RootState } from "../../store/store";
import { TYPOGRAPHY } from "../../theme/typography";
import { useTheme } from "../../context/ThemeContext";
import { ThemeColors } from "../../theme/theme";
import ImageWithFallback from "../shared/ImageWithFallback";
import { TouchableOpacity } from "react-native";
import { useNavigation } from "@react-navigation/native";
import { AppNavigationProp } from "../../navigation/types";

interface Props {
  itemId?: string;
}

export default function EquipmentAvatar({ itemId }: Props) {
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
        navigation.navigate("EquipmentDetail", {
          itemId: item.id,
        })
      }
    >
      <ImageWithFallback uri={item.image_url} style={styles.avatar} />
      <Text style={styles.name}>{item.name?.ar}</Text>
    </TouchableOpacity>
  );
}

const createStyles = (theme: ThemeColors) =>
  StyleSheet.create({
    container: {
      alignItems: "center",
      // margin: 5,
      // width: "20%",
      // marginTop: 20,
    },
    avatar: {
      width: 40,
      height: 40,
      borderRadius: "50%", // تم تعديلها لتكون مربعة
      borderWidth: 1.5,
      borderColor: theme.primary,
    },
    name: {
      ...TYPOGRAPHY.caption,
      fontSize: 10,
      color: theme.textPrimary,
      marginTop: 5,
      textAlign: "center",
    },
  });

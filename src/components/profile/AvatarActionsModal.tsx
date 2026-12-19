import React from "react";
import { Pressable, StyleSheet, Text } from "react-native";
import { useTheme } from "../../context/ThemeContext";
import { APP_FONT, TYPOGRAPHY } from "../../theme/typography";
import BottomSheet from "../shared/BottomSheet";

interface Props {
  visible: boolean;
  onClose: () => void;
  onView: () => void;
  onChange: () => void;
}

export default function AvatarActionsModal({ visible, onClose, onView, onChange }: Props) {
  const { theme } = useTheme();
  return (
    <BottomSheet visible={visible} onClose={onClose} animationType="fade" padding={16}>
      <Pressable style={styles.option} onPress={onView}>
        <Text style={[styles.optionText, { color: theme.textPrimary }]}>عرض الصورة</Text>
      </Pressable>
      <Pressable style={styles.option} onPress={onChange}>
        <Text style={[styles.optionText, { color: theme.textPrimary }]}>تغيير الصورة</Text>
      </Pressable>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  option: { padding: 16, alignItems: "flex-end" },
  optionText: { ...TYPOGRAPHY.body, fontFamily: APP_FONT.regular },
});

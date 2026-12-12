import React from "react";
import { Modal, Pressable, StyleSheet, Text, View } from "react-native";
import { useTheme } from "../../context/ThemeContext";
import { APP_FONT, TYPOGRAPHY } from "../../theme/typography";

interface Props { visible: boolean; onClose: () => void; onView: () => void; onChange: () => void }

export default function AvatarActionsModal({ visible, onClose, onView, onChange }: Props) {
  const { theme } = useTheme();
  return <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
    <Pressable style={styles.backdrop} onPress={onClose}>
      <View style={[styles.sheet, { backgroundColor: theme.background }]}>
        <Pressable style={styles.option} onPress={onView}><Text style={[styles.optionText, { color: theme.textPrimary }]}>عرض الصورة</Text></Pressable>
        <Pressable style={styles.option} onPress={onChange}><Text style={[styles.optionText, { color: theme.textPrimary }]}>تغيير الصورة</Text></Pressable>
      </View>
    </Pressable>
  </Modal>;
}

const styles = StyleSheet.create({ backdrop: { flex: 1, justifyContent: "flex-end", backgroundColor: "rgba(0,0,0,0.55)" }, sheet: { padding: 16, borderTopLeftRadius: 18, borderTopRightRadius: 18 }, option: { padding: 16, alignItems: "flex-end" }, optionText: { ...TYPOGRAPHY.body, fontFamily: APP_FONT.regular } });

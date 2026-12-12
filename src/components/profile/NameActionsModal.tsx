import React, { useEffect, useState } from "react";
import { Modal, Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import { useTheme } from "../../context/ThemeContext";
import { sanitizeUsernameInput, USERNAME_MAX_LENGTH } from "../../utils/username";
import { APP_FONT, TYPOGRAPHY } from "../../theme/typography";

interface Props { visible: boolean; currentUsername: string; onSaveUsername: (name: string) => void; onClose: () => void }

export default function NameActionsModal({ visible, currentUsername, onSaveUsername, onClose }: Props) {
  const { theme } = useTheme();
  const [username, setUsername] = useState(currentUsername);
  useEffect(() => { if (visible) setUsername(currentUsername); }, [visible, currentUsername]);
  return <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
    <Pressable style={styles.backdrop} onPress={onClose}>
      <Pressable style={[styles.sheet, { backgroundColor: theme.background }]} onPress={() => {}}>
        <Text style={[styles.title, { color: theme.textPrimary }]}>تغيير اسم المستخدم</Text>
        <TextInput value={username} onChangeText={(value) => setUsername(sanitizeUsernameInput(value).slice(0, USERNAME_MAX_LENGTH))} autoCapitalize="none" style={[styles.input, { color: theme.textPrimary, borderColor: theme.border, backgroundColor: theme.surface }]} />
        <View style={styles.actions}>
          <Pressable onPress={onClose}><Text style={[styles.actionText, { color: theme.textSecondary }]}>إلغاء</Text></Pressable>
          <Pressable onPress={() => onSaveUsername(username)} disabled={!username.trim()}><Text style={[styles.actionText, { color: theme.primary }]}>حفظ</Text></Pressable>
        </View>
      </Pressable>
    </Pressable>
  </Modal>;
}

const styles = StyleSheet.create({ backdrop: { flex: 1, justifyContent: "flex-end", backgroundColor: "rgba(0,0,0,0.55)" }, sheet: { padding: 20, borderTopLeftRadius: 20, borderTopRightRadius: 20 }, title: { ...TYPOGRAPHY.h3, fontFamily: APP_FONT.bold, textAlign: "right", marginBottom: 14 }, input: { ...TYPOGRAPHY.body, fontFamily: APP_FONT.regular, borderWidth: 1, borderRadius: 10, padding: 12, textAlign: "right" }, actions: { flexDirection: "row-reverse", justifyContent: "space-between", marginTop: 20, paddingBottom: 10 }, actionText: { ...TYPOGRAPHY.button, fontFamily: APP_FONT.semibold } });

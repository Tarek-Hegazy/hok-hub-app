import React, { useEffect, useRef, useState } from "react";
import { ActivityIndicator, Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import { useTheme } from "../../context/ThemeContext";
import { sanitizeUsernameInput, USERNAME_MAX_LENGTH } from "../../utils/username";
import { APP_FONT, TYPOGRAPHY } from "../../theme/typography";
import { supabase } from "../../lib/supabaseClient";
import { RADIUS, BORDER } from "../../theme/layout";
import BottomSheet from "../shared/BottomSheet";

interface Props { visible: boolean; currentUsername: string; usernameChangedAt?: string | null; onSaveUsername: (name: string) => void; onClose: () => void }

type CheckState = "idle" | "checking" | "available" | "taken" | "invalid" | "same" | "error";

export default function NameActionsModal({ visible, currentUsername, usernameChangedAt, onSaveUsername, onClose }: Props) {
  const { theme } = useTheme();
  const [username, setUsername] = useState(currentUsername);
  const [check, setCheck] = useState<CheckState>("same");
  const requestRef = useRef(0);

  useEffect(() => {
    if (visible) {
      setUsername(currentUsername);
      setCheck("same");
    }
  }, [visible, currentUsername]);

  useEffect(() => {
    if (!visible) return;
    const name = username.trim();
    if (name.toLowerCase() === currentUsername.trim().toLowerCase()) {
      setCheck("same");
      return;
    }
    if (name.length < 3) {
      setCheck("invalid");
      return;
    }
    setCheck("checking");
    const requestId = ++requestRef.current;
    const timer = setTimeout(async () => {
      const { data, error } = await supabase
        .from("community_author_profiles")
        .select("id")
        .ilike("username", name)
        .limit(1);
      if (requestRef.current !== requestId) return;
      if (error) {
        setCheck("error");
        return;
      }
      setCheck(data && data.length > 0 ? "taken" : "available");
    }, 500);
    return () => clearTimeout(timer);
  }, [username, visible, currentUsername]);

  const cooldownDaysLeft = usernameChangedAt
    ? Math.ceil((new Date(usernameChangedAt).getTime() + 14 * 24 * 60 * 60 * 1000 - Date.now()) / (24 * 60 * 60 * 1000))
    : 0;
  const inCooldown = cooldownDaysLeft > 0;
  const canSave = check === "available" && !inCooldown;

  const statusText: Record<CheckState, string> = {
    idle: "",
    checking: "جاري التحقق من إتاحة الاسم...",
    available: "الاسم متاح ✓",
    taken: "الاسم مكرر، اختر اسمًا آخر",
    invalid: `الاسم من 3 إلى ${USERNAME_MAX_LENGTH} حرفًا`,
    same: "ده اسمك الحالي",
    error: "تعذر التحقق، حاول مرة أخرى",
  };
  const statusColor =
    check === "available"
      ? theme.success
      : check === "taken" || check === "invalid" || check === "error"
        ? theme.error
        : theme.textSecondary;

  return (
    <BottomSheet visible={visible} onClose={onClose}>
          <Text style={[styles.title, { color: theme.textPrimary }]}>تغيير اسم المستخدم</Text>
          <TextInput
            value={username}
            onChangeText={(value) =>
              setUsername(sanitizeUsernameInput(value).slice(0, USERNAME_MAX_LENGTH))
            }
            autoCapitalize="none"
            style={[
              styles.input,
              {
                color: theme.textPrimary,
                borderColor:
                  check === "taken" || check === "invalid"
                    ? theme.error
                    : check === "available"
                      ? theme.success
                      : theme.border,
                backgroundColor: theme.surface,
              },
            ]}
          />
          <View style={styles.statusRow}>
            {check === "checking" && (
              <ActivityIndicator size="small" color={theme.textSecondary} />
            )}
            <Text style={[styles.statusText, { color: statusColor }]}>
              {statusText[check]}
            </Text>
            <Text style={[styles.counter, { color: theme.textMuted }]}>
              {username.trim().length}/{USERNAME_MAX_LENGTH}
            </Text>
          </View>
          <Text style={[styles.note, { color: inCooldown ? theme.error : theme.textSecondary }]}>
            {inCooldown
              ? `تقدر تغير اسمك تاني بعد ${cooldownDaysLeft} ${cooldownDaysLeft === 1 ? "يوم" : "أيام"}، التغيير كل 14 يوم.`
              : "تغيير الاسم مجاني، وبعد التغيير ده تقدر تغيره تاني بعد 14 يوم."}
          </Text>
          <View style={styles.actions}>
            <Pressable
              onPress={onClose}
              style={[
                styles.secondaryButton,
                { backgroundColor: theme.surface, borderColor: theme.border },
              ]}
            >
              <Text style={[styles.buttonText, { color: theme.textPrimary }]}>
                إلغاء
              </Text>
            </Pressable>
            <Pressable
              onPress={() => onSaveUsername(username.trim())}
              disabled={!canSave}
              style={[
                styles.primaryButton,
                { backgroundColor: theme.primary, opacity: canSave ? 1 : 0.45 },
              ]}
            >
              <Text style={[styles.buttonText, { color: theme.onPrimary }]}>
                حفظ
              </Text>
            </Pressable>
          </View>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  title: { ...TYPOGRAPHY.h3, fontFamily: APP_FONT.bold, textAlign: "right", marginBottom: 14 },
  input: { ...TYPOGRAPHY.body, fontFamily: APP_FONT.regular, borderWidth: BORDER.hairline, borderRadius: RADIUS.md, padding: 12, textAlign: "right" },
  statusRow: { flexDirection: "row-reverse", alignItems: "center", gap: 6, marginTop: 8, minHeight: 20 },
  statusText: { ...TYPOGRAPHY.bodySmall, flex: 1, textAlign: "right" },
  counter: { ...TYPOGRAPHY.caption },
  note: { ...TYPOGRAPHY.bodySmall, textAlign: "right", marginTop: 10 },
  actions: { flexDirection: "row-reverse", gap: 10, marginTop: 16, paddingBottom: 10 },
  primaryButton: {
    flex: 1,
    height: 44,
    borderRadius: RADIUS.chip,
    alignItems: "center",
    justifyContent: "center",
  },
  secondaryButton: {
    flex: 1,
    height: 44,
    borderRadius: RADIUS.chip,
    borderWidth: BORDER.hairline,
    alignItems: "center",
    justifyContent: "center",
  },
  buttonText: { ...TYPOGRAPHY.button, fontFamily: APP_FONT.semibold },
});

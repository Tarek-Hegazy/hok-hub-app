// src/screens/admin/AdminCustomizationScreen.tsx
//
// شاشة «التعديلات» في لوحة الأدمن. الشاشة نفسها مجرد إطار: كل قسم فيها
// كومبوننت مستقل في src/components/admin/customization. عشان تضيف قسم جديد،
// اعمله كومبوننت وضيفه في مصفوفة SECTIONS وبس.

import React, { useCallback, useEffect, useState } from "react";
import { View, Text, StyleSheet, ScrollView } from "react-native";
import { useNavigation } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import type { RootStackParamList } from "../../navigation/types";
import type { NavigationAction } from "@react-navigation/native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { useTheme } from "../../context/ThemeContext";
import { ThemeColors } from "../../theme/theme";
import { TYPOGRAPHY } from "../../theme/typography";
import { BORDER, RADIUS, SPACING, SCREEN_TOP_GAP } from "../../theme/layout";
import CustomHeader from "../../components/shared/CustomHeader";
import AlertModal from "../../components/shared/AlertModal";
import AccountColorsSection from "../../components/admin/customization/AccountColorsSection";

interface SectionProps {
  onDirtyChange?: (dirty: boolean) => void;
}

interface SectionDef {
  key: string;
  Component: React.ComponentType<SectionProps>;
}

/** أي قسم جديد في شاشة التعديلات بيتضاف هنا. */
const SECTIONS: SectionDef[] = [{ key: "account-colors", Component: AccountColorsSection }];

export default function AdminCustomizationScreen() {
  const { theme } = useTheme();
  const styles = createStyles(theme);
  const insets = useSafeAreaInsets();
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const [dirtyKeys, setDirtyKeys] = useState<Record<string, boolean>>({});
  const [leavePrompt, setLeavePrompt] = useState(false);
  const [pendingAction, setPendingAction] = useState<NavigationAction | null>(null);

  const setSectionDirty = useCallback((key: string, dirty: boolean) => {
    setDirtyKeys((current) => (current[key] === dirty ? current : { ...current, [key]: dirty }));
  }, []);

  const anyDirty = Object.values(dirtyKeys).some(Boolean);

  useEffect(() => {
    const unsubscribe = navigation.addListener("beforeRemove", (event) => {
      if (!anyDirty) return;
      event.preventDefault();
      setPendingAction(event.data?.action ?? null);
      setLeavePrompt(true);
    });
    return unsubscribe;
  }, [navigation, anyDirty]);

  return (
    <View style={styles.container}>
      <CustomHeader title="التعديلات" subtitle="تخصيص شكل التطبيق" canGoBack />
      <ScrollView
        contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + SPACING.xxl }]}
        keyboardShouldPersistTaps="handled"
        automaticallyAdjustKeyboardInsets
      >
        {anyDirty ? (
          <View style={styles.warnBanner}>
            <Ionicons name="alert-circle-outline" size={16} color={theme.warning} />
            <Text style={styles.warnText}>توجد تغييرات غير محفوظة — اضغط «حفظ» في القسم</Text>
          </View>
        ) : null}

        {SECTIONS.map(({ key, Component }) => (
          <Component key={key} onDirtyChange={(dirty) => setSectionDirty(key, dirty)} />
        ))}
      </ScrollView>

      <AlertModal
        visible={leavePrompt}
        title="تغييرات غير محفوظة"
        message="إذا خرجت الآن ستضيع التغييرات غير المحفوظة."
        confirmText="اخرج"
        cancelText="أكمل"
        destructive
        onClose={() => setLeavePrompt(false)}
        onConfirm={() => {
          setLeavePrompt(false);
          const action = pendingAction;
          setPendingAction(null);
          if (action) navigation.dispatch(action);
        }}
      />
    </View>
  );
}

const createStyles = (theme: ThemeColors) =>
  StyleSheet.create({
    container: { flex: 1, backgroundColor: theme.background },
    content: { padding: SPACING.lg, gap: SPACING.md, paddingTop: SCREEN_TOP_GAP },
    warnBanner: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: 6,
      borderRadius: RADIUS.md,
      borderWidth: BORDER.hairline,
      borderColor: theme.warning,
      backgroundColor: theme.surface,
      paddingHorizontal: SPACING.sm,
      paddingVertical: 8,
    },
    warnText: { ...TYPOGRAPHY.caption, color: theme.warning, flex: 1, textAlign: "right" },
  });

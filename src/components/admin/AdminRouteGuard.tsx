// src/components/admin/AdminRouteGuard.tsx
//
// جارد على شاشات الأدمن على مستوى الراوت نفسه. قبل كده الحماية كانت في
// الكروت بس: أي حد يوصل اسم الشاشة (لينك أو ديبلينك أو زر قديم) كان بيفتحها،
// والسيرفر هو اللي يرفض العملية بعد ما الشاشة تترسم. دلوقتي الشاشة نفسها ما
// بتترسمش غير لو المفتاح مفعّل للحساب.

import React, { useEffect, useState } from "react";
import { View, Text, StyleSheet, ActivityIndicator } from "react-native";
import { useSelector } from "react-redux";
import { RootState } from "../../store/store";
import { resolvePermission } from "../../services/permissions";
import { useTheme } from "../../context/ThemeContext";
import { ThemeColors } from "../../theme/theme";
import { TYPOGRAPHY } from "../../theme/typography";
import { SPACING } from "../../theme/layout";

type State = "loading" | "allowed" | "denied";

interface Props {
  permissionKey: string;
  children: React.ReactNode;
}

export default function AdminRouteGuard({ permissionKey, children }: Props) {
  const accountType = useSelector(
    (state: RootState) => state.profile.profile?.account_type ?? null,
  );
  const { theme } = useTheme();
  const styles = React.useMemo(() => createStyles(theme), [theme]);
  const [state, setState] = useState<State>("loading");

  useEffect(() => {
    let alive = true;
    setState("loading");
    void resolvePermission(accountType, permissionKey)
      .then((value) => {
        if (alive) setState(value ? "allowed" : "denied");
      })
      .catch(() => {
        // أي فشل في السؤال = مرفوض، مش مسموح.
        if (alive) setState("denied");
      });
    return () => {
      alive = false;
    };
  }, [accountType, permissionKey]);

  if (state === "loading") {
    return (
      <View style={styles.center}>
        <ActivityIndicator color={theme.primary} />
      </View>
    );
  }

  if (state === "denied") {
    return (
      <View style={styles.center}>
        <Text style={styles.title}>هذه الصفحة للإدارة</Text>
        <Text style={styles.body}>
          حسابك لا يملك صلاحية الوصول إلى هذه الصفحة. وإذا كان ذلك خطأً، فتواصل مع الإدارة.
        </Text>
      </View>
    );
  }

  return <>{children}</>;
}

const createStyles = (theme: ThemeColors) =>
  StyleSheet.create({
    center: {
      flex: 1,
      alignItems: "center",
      justifyContent: "center",
      padding: SPACING.xl,
      backgroundColor: theme.background,
    },
    title: {
      ...TYPOGRAPHY.h3,
      color: theme.textPrimary,
      textAlign: "center",
      writingDirection: "rtl",
    },
    body: {
      ...TYPOGRAPHY.body,
      color: theme.textSecondary,
      textAlign: "center",
      marginTop: 8,
      writingDirection: "rtl",
    },
  });

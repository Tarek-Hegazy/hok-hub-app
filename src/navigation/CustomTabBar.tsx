import React, { useEffect, useState } from "react";
import { View, TouchableOpacity, StyleSheet, Text } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useTheme } from "../context/ThemeContext";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Svg, { Path } from "react-native-svg";
import { TYPOGRAPHY } from "../theme/typography";
import { BottomTabBarProps } from "@react-navigation/bottom-tabs";
import { ThemeColors } from "../theme/theme";
import { SPACING, RADIUS, ICON_SIZE, TAB_BAR_HEIGHT, MIN_TOUCH_TARGET } from "../theme/layout";

import { getSchemeShadows } from "../theme/shadows";
import { useSelector } from "react-redux";
import { RootState } from "../store/store";
import { supabase } from "../lib/supabaseClient";

interface TabBarButtonProps {
  iconName: React.ComponentProps<typeof Ionicons>["name"];
  label: string;
  isFocused: boolean;
  onPress: () => void;
  theme: ThemeColors;
  badge?: boolean;
}

interface CentralTabButtonProps {
  iconName: React.ComponentProps<typeof Ionicons>["name"];
  onPress: () => void;
  theme: ThemeColors;
  mode: "light" | "dark";
}

const TabBarButton = ({
  iconName,
  label,
  isFocused,
  onPress,
  theme,
  badge,
}: TabBarButtonProps) => {
  let finalIconName: React.ComponentProps<typeof Ionicons>["name"];
  const baseIconName = iconName.replace("-outline", "") as React.ComponentProps<
    typeof Ionicons
  >["name"];

  if (isFocused) {
    finalIconName = baseIconName;
  } else {
    finalIconName = `${baseIconName}-outline` as React.ComponentProps<
      typeof Ionicons
    >["name"];
  }

  return (
    <TouchableOpacity accessibilityRole="button" style={styles.tabButton} onPress={onPress}>
      <View>
        <Ionicons
          name={finalIconName}
          size={ICON_SIZE.lg}
          color={isFocused ? theme.primary : theme.textSecondary}
        />
        {badge ? (
          <View style={{ position: "absolute", top: -2, right: -6, width: 10, height: 10, borderRadius: 5, backgroundColor: theme.error }} />
        ) : null}
      </View>
      <Text
        style={[
          styles.tabLabel,
          { color: isFocused ? theme.primary : theme.textSecondary },
        ]}
      >
        {label}
      </Text>
    </TouchableOpacity>
  );
};

const CentralTabButton = ({
  iconName,
  onPress,
  theme,
  mode,
}: CentralTabButtonProps) => (
    <TouchableOpacity accessibilityRole="button" style={styles.centralButtonContainer} onPress={onPress}>
    <View style={[styles.centralButton, getSchemeShadows(mode).modal, { backgroundColor: theme.primary }]}>
      <Ionicons name={iconName} size={32} color={theme.onPrimary} />
    </View>
  </TouchableOpacity>
);

const TabBarBackground = ({ color }: { color: string }) => (
  <Svg
    width="100%"
    height="100%"
    viewBox="0 0 512 90"
    preserveAspectRatio="none"
  >
    <Path
      fill={color}
      d="M0 20 C0 8 8 0 20 0 H190 C200 0 205 5 210 15 L256 35 L302 15 C307 5 312 0 322 0 H492 C504 0 512 8 512 20 V90 H0 Z"
    />
  </Svg>
);

export default function CustomTabBar({ state, navigation }: BottomTabBarProps) {
  const { theme, mode } = useTheme();
  const insets = useSafeAreaInsets();
  const session = useSelector((s: RootState) => s.auth.session);
  const [hasTeamRequests, setHasTeamRequests] = useState(false);

  useEffect(() => {
    let cancelled = false;
    const check = async () => {
      if (!session?.user.id) {
        if (!cancelled) setHasTeamRequests(false);
        return;
      }
      const { data: myTeam } = await supabase
        .from("teams")
        .select("id")
        .eq("leader_id", session.user.id)
        .maybeSingle();
      if (!myTeam) {
        if (!cancelled) setHasTeamRequests(false);
        return;
      }
      const { count } = await supabase
        .from("team_join_requests")
        .select("id", { count: "exact", head: true })
        .eq("team_id", myTeam.id)
        .eq("status", "pending");
      if (!cancelled) setHasTeamRequests((count ?? 0) > 0);
    };
    void check();
    const timer = setInterval(() => void check(), 30000);
    return () => { cancelled = true; clearInterval(timer); };
  }, [session?.user.id, state.index]);

  return (
    <View style={[styles.container, getSchemeShadows(mode).card, { height: TAB_BAR_HEIGHT + insets.bottom }]}>
      <TabBarBackground color={theme.navbar} />

      <View style={[styles.buttonsContainer, { paddingBottom: insets.bottom }]}>
        <TabBarButton
          label="الرئيسية"
          iconName="home"
          onPress={() => navigation.navigate("الرئيسية")}
          isFocused={state.index === 0}
          theme={theme}
        />
        <TabBarButton
          label="الشحن"
          iconName="diamond-outline"
          onPress={() => navigation.navigate("الشحن")}
          isFocused={state.index === 1}
          theme={theme}
        />
        <CentralTabButton
          iconName="calendar"
          onPress={() => navigation.navigate("Community")}
          theme={theme}
          mode={mode}
        />
        <TabBarButton
          label="الفرق"
          iconName="people"
          onPress={() => navigation.navigate("الفرق")}
          isFocused={state.index === 3}
          theme={theme}
          badge={hasTeamRequests}
        />
        <TabBarButton
          label="الحساب"
          iconName="person-circle"
          onPress={() => navigation.navigate("الحساب")}
          isFocused={state.index === 4}
          theme={theme}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  centralLabel: { fontSize: 11, fontWeight: "700", textAlign: "center", marginTop: 2 },
  container: {
    position: "absolute",
    bottom: 0,
    left: 0,
    right: 0,
  },
  buttonsContainer: {
    ...StyleSheet.absoluteFillObject,
    flexDirection: "row",
    paddingTop: SPACING.xs,
  },
  tabButton: {
    flex: 1,
    minHeight: MIN_TOUCH_TARGET,
    justifyContent: "center",
    alignItems: "center",
  },
  tabLabel: {
    ...TYPOGRAPHY.caption,
    fontSize: 12,
    marginTop: 2,
    includeFontPadding: true,
  },
  centralButtonContainer: {
    flex: 1,
    alignItems: "center",
  },
  centralButton: {
    width: 60,
    height: 60,
    borderRadius: RADIUS.pill,
    justifyContent: "center",
    alignItems: "center",
    position: "absolute",
    bottom: 0,
  },
});

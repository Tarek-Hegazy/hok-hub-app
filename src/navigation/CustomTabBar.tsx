import React from "react";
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

interface TabBarButtonProps {
  iconName: React.ComponentProps<typeof Ionicons>["name"];
  label: string;
  isFocused: boolean;
  onPress: () => void;
  theme: ThemeColors;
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
      <Ionicons
        name={finalIconName}
        size={ICON_SIZE.lg}
        color={isFocused ? theme.primary : theme.textSecondary}
      />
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
    <Text style={[styles.centralLabel, { color: theme.textPrimary }]}>الأحداث</Text>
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
          label="المحادثات"
          iconName="chatbubbles"
          onPress={() => navigation.navigate("المحادثات")}
          isFocused={state.index === 3}
          theme={theme}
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

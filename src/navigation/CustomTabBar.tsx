import React from "react";
import { View, TouchableOpacity, StyleSheet, Text } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useTheme } from "../context/ThemeContext";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Svg, { Path } from "react-native-svg";
import { TYPOGRAPHY } from "../theme/typography";
import { BottomTabBarProps } from "@react-navigation/bottom-tabs";
import { ThemeColors } from "../theme/theme";
import { SPACING, RADIUS, ICON_SIZE, HEADER } from "../theme/layout";

import { SHADOWS } from "../theme/shadows";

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
    <TouchableOpacity style={styles.tabButton} onPress={onPress}>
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
}: CentralTabButtonProps) => (
  <TouchableOpacity style={styles.centralButtonContainer} onPress={onPress}>
    <View style={[styles.centralButton, { backgroundColor: theme.primary }]}>
      <Ionicons name={iconName} size={32} color={theme.navbar} />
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
  const { theme } = useTheme();
  const insets = useSafeAreaInsets();

  return (
    <View style={[styles.container, { height: 50 + insets.bottom }]}>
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
          label="المجتمع"
          iconName="people-outline"
          onPress={() => navigation.navigate("Community")}
          isFocused={state.index === 1}
          theme={theme}
        />
        <CentralTabButton
          iconName="calendar"
          onPress={() => navigation.navigate("الأحداث")}
          theme={theme}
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
  container: {
    position: "absolute",
    bottom: 0,
    left: 0,
    right: 0,
    ...SHADOWS.card,
  },
  buttonsContainer: {
    ...StyleSheet.absoluteFillObject,
    flexDirection: "row",
    paddingTop: 5,
  },
  tabButton: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
  },
  tabLabel: {
    ...TYPOGRAPHY.caption,
    fontSize: 12,
    marginTop: SPACING.xs,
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
    ...SHADOWS.modal,
  },
});

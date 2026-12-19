import React, { useEffect, useRef } from "react";
import { Animated, Easing, TouchableOpacity, ViewStyle } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { useTheme } from "../../context/ThemeContext";

export default function NeonCard({
  children,
  onPress,
  style,
}: {
  children: React.ReactNode;
  onPress?: () => void;
  style?: ViewStyle;
}) {
  const { theme } = useTheme();
  const spin = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const loop = Animated.loop(
      Animated.timing(spin, {
        toValue: 1,
        duration: 4000,
        easing: Easing.linear,
        useNativeDriver: true,
      }),
    );
    loop.start();
    return () => loop.stop();
  }, [spin]);
  const rotate = spin.interpolate({ inputRange: [0, 1], outputRange: ["0deg", "360deg"] });
  const colors = theme.neonRing;
  return (
    <TouchableOpacity
      onPress={onPress}
      activeOpacity={0.85}
      style={[{ borderRadius: 16, overflow: "hidden", padding: 1.5 }, style]}
    >
      <Animated.View
        style={{
          position: "absolute",
          top: -120,
          left: -120,
          right: -120,
          bottom: -120,
          transform: [{ rotate }],
        }}
      >
        <LinearGradient
          colors={colors as unknown as readonly [string, string, ...string[]]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={{ flex: 1 }}
        />
      </Animated.View>
      <Animated.View
        style={{
          backgroundColor: theme.surface,
          borderRadius: 15,
          padding: 14,
          alignItems: "center",
        }}
      >
        {children}
      </Animated.View>
    </TouchableOpacity>
  );
}

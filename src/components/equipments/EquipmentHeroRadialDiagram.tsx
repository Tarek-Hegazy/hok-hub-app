import React, { useMemo, useState } from "react";
import { LayoutChangeEvent, StyleSheet, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import Svg, { Line, Path } from "react-native-svg";
import { useTheme } from "../../context/ThemeContext";
import { ThemeColors } from "../../theme/theme";
import { TYPOGRAPHY } from "../../theme/typography";
import HeroAvatar from "../heroes/HeroAvatar";

interface Props {
  heroIds: string[];
  label: string;
  color: string;
  icon: React.ComponentProps<typeof Ionicons>["name"];
}

const CENTER_SIZE = 88;

export default function EquipmentHeroRadialDiagram({
  heroIds,
  label,
  color,
  icon,
}: Props) {
  const { theme } = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);
  const [width, setWidth] = useState(0);
  const onLayout = (event: LayoutChangeEvent) =>
    setWidth(event.nativeEvent.layout.width);
  const avatarSize = heroIds.length >= 12 ? 40 : heroIds.length >= 8 ? 46 : 52;
  const avatarBox = avatarSize + 12;
  const radiusReferenceHeight = Math.max(width, 280);
  const radius = width > 0
    ? Math.min(
        width / 2 - avatarBox / 2 - 8,
        radiusReferenceHeight / 2 - avatarBox / 2 - 8,
        radiusReferenceHeight * 0.2,
      )
    : 0;
  const height = width > 0
    ? Math.ceil((radius + avatarBox / 2) * 2 + 16)
    : 1;
  const centerX = width / 2;
  const centerY = height / 2;
  const startRadius = CENTER_SIZE / 2 + 7;
  const positions = width > 0 ? heroIds.map((heroId, index) => {
    const angle = -Math.PI / 2 + (Math.PI * 2 * index) / heroIds.length;
    return {
      heroId,
      x: centerX + Math.cos(angle) * radius,
      y: centerY + Math.sin(angle) * radius,
      angle,
    };
  }) : [];

  return (
    <View
      style={[styles.diagram, { height }]}
      onLayout={onLayout}
    >
      {width > 0 && (
        <Svg
          pointerEvents="none"
          width={width}
          height={height}
          style={StyleSheet.absoluteFill}
        >
          {positions.map(({ heroId, angle, x, y }) => {
            const ux = Math.cos(angle);
            const uy = Math.sin(angle);
            const tipX = x - ux * (avatarBox / 2 + 2);
            const tipY = y - uy * (avatarBox / 2 + 2);
            const baseX = tipX - ux * 7;
            const baseY = tipY - uy * 7;
            const sideX = -uy * 4;
            const sideY = ux * 4;
            const startX = centerX + ux * startRadius;
            const startY = centerY + uy * startRadius;
            return (
              <React.Fragment key={`line-${heroId}`}>
                <Line
                  x1={startX}
                  y1={startY}
                  x2={baseX}
                  y2={baseY}
                  stroke={theme.border}
                  strokeWidth={2}
                />
                <Path
                  d={`M ${tipX} ${tipY} L ${baseX + sideX} ${baseY + sideY} L ${baseX - sideX} ${baseY - sideY} Z`}
                  fill={color}
                />
              </React.Fragment>
            );
          })}
        </Svg>
      )}
      {positions.map(({ heroId, x, y }) => (
        <View
          key={heroId}
          style={[
            styles.avatarPosition,
            {
              width: avatarBox,
              left: x - avatarBox / 2,
              top: y - avatarBox / 2,
            },
          ]}
        >
          <HeroAvatar
            heroId={heroId}
            showName={false}
            borderColor={color}
            size={avatarSize}
          />
        </View>
      ))}
      <View
        style={[
          styles.centerBadge,
          {
            width: CENTER_SIZE,
            height: CENTER_SIZE,
            left: centerX - CENTER_SIZE / 2,
            top: centerY - CENTER_SIZE / 2,
            borderColor: color,
          },
        ]}
      >
        <Ionicons name={icon} size={21} color={color} />
        <Text style={styles.centerLabel} numberOfLines={2}>
          {label}
        </Text>
      </View>
    </View>
  );
}

const createStyles = (theme: ThemeColors) =>
  StyleSheet.create({
    diagram: {
      width: "100%",
      alignSelf: "center",
      position: "relative",
      overflow: "hidden",
    },
    avatarPosition: { position: "absolute", alignItems: "center", zIndex: 1 },
    centerBadge: {
      position: "absolute",
      zIndex: 2,
      borderRadius: CENTER_SIZE / 2,
      borderWidth: 2,
      backgroundColor: theme.surface,
      alignItems: "center",
      justifyContent: "center",
      paddingHorizontal: 8,
      gap: 3,
    },
    centerLabel: {
      ...TYPOGRAPHY.caption,
      color: theme.textPrimary,
      fontSize: 11,
      textAlign: "center",
      fontWeight: "700",
      lineHeight: 14,
    },
  });

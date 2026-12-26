import React, { useMemo, useState } from "react";
import { LayoutChangeEvent, StyleSheet, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import Svg, { Line, Path } from "react-native-svg";
import { useTheme } from "../../context/ThemeContext";
import { ThemeColors } from "../../theme/theme";
import { TYPOGRAPHY } from "../../theme/typography";
import HeroAvatar from "../heroes/HeroAvatar";
import { BORDER } from "../../theme/layout";
import { APP_FONT } from "../../theme/typography";

interface Props {
  heroIds: string[];
  label?: string;
  color: string;
  icon: React.ComponentProps<typeof Ionicons>["name"];
}

const CENTER_SIZE = 88;
const CENTER_CONNECTOR_GAP = 10;
const ARROW_LENGTH = 7;
const AVATAR_ARROW_GAP = 8;
const MIN_CONNECTOR_LENGTH = 8;
const RING_AVATAR_GAP = 2;

function requiredOrbitRadius(count: number, spacing: number) {
  if (count <= 1) return 0;
  return spacing / (2 * Math.sin(Math.PI / count));
}

function createRingLayout(heroIds: string[], avatarSize: number, requestedRingCount: number) {
  const avatarBox = avatarSize + 12;
  const minimumRadius =
    CENTER_SIZE / 2 +
    CENTER_CONNECTOR_GAP +
    ARROW_LENGTH +
    AVATAR_ARROW_GAP +
    MIN_CONNECTOR_LENGTH +
    avatarSize / 2;
  const ringCount = Math.max(1, Math.min(requestedRingCount, heroIds.length));
  if (ringCount === 1) {
    const radius = Math.max(
      minimumRadius,
      requiredOrbitRadius(heroIds.length, avatarSize + RING_AVATAR_GAP),
    );
    return { avatarSize, avatarBox, rings: [{ ids: heroIds, radius, offset: 0 }] };
  }

  const rings: Array<{ ids: string[]; radius: number; offset: number }> = [];
  let offset = 0;
  let previousRadius = 0;
  for (let index = 0; index < ringCount; index += 1) {
    const ringsLeft = ringCount - index;
    const count = Math.ceil((heroIds.length - offset) / ringsLeft);
    const ids = heroIds.slice(offset, offset + count);
    const radius = Math.max(
      index === 0 ? minimumRadius : previousRadius + avatarSize + RING_AVATAR_GAP,
      requiredOrbitRadius(ids.length, avatarSize + RING_AVATAR_GAP),
    );
    rings.push({ ids, radius, offset: index % 2 === 0 ? 0 : Math.PI / ids.length });
    offset += count;
    previousRadius = radius;
  }
  return {
    avatarSize,
    avatarBox,
    rings,
  };
}

function getRadialLayout(heroIds: string[], width: number) {
  const heroCount = heroIds.length;

  for (let fittedSize = 52; fittedSize >= 8; fittedSize -= 1) {
    const avatarSize = heroCount >= 8 ? fittedSize * 1.02 : fittedSize;
    const avatarBox = avatarSize + 12;
    const availableRadius = Math.max(0, width / 2 - avatarBox / 2 - 4);
    const singleLayout = createRingLayout(heroIds, avatarSize, 1);
    const singleRadius = Math.max(...singleLayout.rings.map((ring) => ring.radius));
    if (singleRadius <= availableRadius) {
      return singleLayout;
    }

    if (heroCount > 1) {
      const minimumRadius =
        CENTER_SIZE / 2 +
        CENTER_CONNECTOR_GAP +
        ARROW_LENGTH +
        AVATAR_ARROW_GAP +
        MIN_CONNECTOR_LENGTH +
        avatarSize / 2;
      const ringStep = avatarSize + RING_AVATAR_GAP;
      const maxRings = Math.min(
        heroCount,
        Math.floor((availableRadius - minimumRadius) / ringStep) + 1,
      );
      for (let ringCount = 2; ringCount <= maxRings; ringCount += 1) {
        const ringLayout = createRingLayout(heroIds, avatarSize, ringCount);
        const outerRadius = Math.max(...ringLayout.rings.map((ring) => ring.radius));
        if (outerRadius <= availableRadius) {
          return ringLayout;
        }
      }
    }
  }

  const minimumAvatarSize = 1;
  const availableRadius = Math.max(0, width / 2 - (minimumAvatarSize + 12) / 2 - 4);
  const minimumRadius =
    CENTER_SIZE / 2 +
    CENTER_CONNECTOR_GAP +
    ARROW_LENGTH +
    AVATAR_ARROW_GAP +
    MIN_CONNECTOR_LENGTH +
    minimumAvatarSize / 2;
  const maxRings = Math.max(
    1,
    Math.min(
      heroCount,
      Math.floor((availableRadius - minimumRadius) / (minimumAvatarSize + RING_AVATAR_GAP)) + 1,
    ),
  );
  return createRingLayout(heroIds, minimumAvatarSize, maxRings);
}

export default function EquipmentHeroRadialDiagram({ heroIds, label, color, icon }: Props) {
  const { theme } = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);
  const [width, setWidth] = useState(0);
  const onLayout = (event: LayoutChangeEvent) => setWidth(event.nativeEvent.layout.width);
  const fittedLayout = getRadialLayout(heroIds, width);
  const { avatarSize, avatarBox, rings } = fittedLayout;
  const radius = Math.max(...rings.map((ring) => ring.radius));
  // ارتفاع الحاوية = آخر حرف في الدايره + هامش: الأفاتار نفسه صندوق avatarBox
  // متوسّط على نصف القطر، فالحد الخارجي هو radius + avatarBox/2 من كل ناحية.
  // الهامش 24 مش 16 لأن الحافة والظل بيترسموا بره الصندوق بحبة.
  const height = width > 0 ? Math.ceil((radius + avatarBox / 2) * 2 + 24) : 1;
  const diagramWidth = width;
  const centerX = width / 2;
  const centerY = height / 2;
  const startRadius = CENTER_SIZE / 2 + CENTER_CONNECTOR_GAP;
  const positions =
    width > 0
      ? rings.flatMap(({ ids, radius: orbitRadius, offset }) =>
          ids.map((heroId, index) => {
            const angle = -Math.PI / 2 + offset + (Math.PI * 2 * index) / ids.length;
            return {
              heroId,
              radius: orbitRadius,
              x: centerX + Math.cos(angle) * orbitRadius,
              y: centerY + Math.sin(angle) * orbitRadius,
              angle,
            };
          }),
        )
      : [];

  return (
    <View style={[styles.viewport, { height }]} onLayout={onLayout}>
      {width > 0 && (
        <View style={[styles.diagram, { width: diagramWidth, height }]}>
          <Svg
            pointerEvents="none"
            width={diagramWidth}
            height={height}
            style={StyleSheet.absoluteFill}
          >
            {positions.map(({ heroId, angle, radius: orbitRadius }) => {
              const ux = Math.cos(angle);
              const uy = Math.sin(angle);
              const avatarEdgeRadius = orbitRadius - avatarSize / 2;
              const tipRadius = avatarEdgeRadius - AVATAR_ARROW_GAP;
              const baseRadius = tipRadius - ARROW_LENGTH;
              const tipX = centerX + ux * tipRadius;
              const tipY = centerY + uy * tipRadius;
              const baseX = centerX + ux * baseRadius;
              const baseY = centerY + uy * baseRadius;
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
                    stroke={color}
                    strokeOpacity={0.78}
                    strokeWidth={2.5}
                  />
                  <Path
                    d={`M ${tipX} ${tipY} L ${baseX + sideX} ${baseY + sideY} L ${baseX - sideX} ${baseY - sideY} Z`}
                    fill={color}
                  />
                </React.Fragment>
              );
            })}
          </Svg>
          {positions.map(({ heroId, x, y }) => (
            <View
              key={heroId}
              style={[
                styles.avatarPosition,
                {
                  width: avatarBox,
                  height: avatarBox,
                  left: x - avatarBox / 2,
                  top: y - avatarBox / 2,
                },
              ]}
            >
              <HeroAvatar heroId={heroId} showName={false} borderColor={color} size={avatarSize} />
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
            {label ? (
              <Text style={styles.centerLabel} numberOfLines={2}>
                {label}
              </Text>
            ) : null}
          </View>
        </View>
      )}
    </View>
  );
}

const createStyles = (theme: ThemeColors) =>
  StyleSheet.create({
    viewport: {
      width: "100%",
      // مفيش overflow: hidden هنا بقصد: الحاوية بارتفاع محسوب، وأي بيكسل
      // بره الحساب كان بيتقصّ (دايرة «مناسبة لـ» كانت بتتكسر من تحت).
      overflow: "visible",
    },
    diagram: {
      width: "100%",
      alignSelf: "center",
      position: "relative",
      overflow: "visible",
    },
    avatarPosition: {
      position: "absolute",
      alignItems: "center",
      justifyContent: "center",
      zIndex: 1,
    },
    centerBadge: {
      position: "absolute",
      zIndex: 2,
      borderRadius: CENTER_SIZE / 2,
      borderWidth: BORDER.focus,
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
      fontFamily: APP_FONT.bold,
      lineHeight: 14,
    },
  });

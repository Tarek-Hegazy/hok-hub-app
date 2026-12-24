// src/components/tools/ToolArtMark.tsx
//
// علامة كل أداة في تاب «الأدوات»: رسم خاص بالتطبيق (SVG) بدل تجميع صور من
// اللعبة. كل علامة بتقول وظيفة الأداة في نظرة واحدة:
//   hero    → 1v1: درعين متقابلين وسيف بينهم
//   team    → 5v5: خمس سهام في تشكيلة هجوم واحدة
//   versus  → 5v5: تشكيلتين متقابلتين (خمسة قصاد خمسة)
//   sim     → ست خانات معدات + عمود إحصائية صاعد
//   equip   → درع متشقق وسيف
//   compare → عمودين بمقاسين مختلفين وفاصل بينهم
//   arcana  → سداسية في نص دايرة أركانا
//
// كل الألوان من الثيم، فالشكل بيشتغل في الوضعين.

import React, { memo } from "react";
import { StyleSheet, View } from "react-native";
import Svg, { Circle, Defs, G, Line, LinearGradient, Path, Rect, Stop, Text as SvgText } from "react-native-svg";

import { useTheme } from "../../context/ThemeContext";
import { ThemeColors } from "../../theme/theme";

export type ToolArtKey = "hero" | "team" | "versus" | "sim" | "equip" | "compare" | "arcana";

interface Props {
  tool: ToolArtKey;
}

const VIEW = 100;

function ToolArtMark({ tool }: Props) {
  const { theme } = useTheme();
  const gold = theme.goldBright;
  const goldDim = theme.primaryFill;
  const ink = theme.textPrimary;
  const ground = theme.surface;
  const groundTop = theme.surfaceElevated;

  return (
    <View style={styles.frame}>
      <Svg width="100%" height="100%" viewBox={`0 0 ${VIEW} ${VIEW}`}>
        <Defs>
          <LinearGradient id="ground" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor={groundTop} stopOpacity="1" />
            <Stop offset="1" stopColor={ground} stopOpacity="1" />
          </LinearGradient>
          <LinearGradient id="goldFade" x1="0" y1="0" x2="1" y2="1">
            <Stop offset="0" stopColor={gold} stopOpacity="0.95" />
            <Stop offset="1" stopColor={goldDim} stopOpacity="0.35" />
          </LinearGradient>
        </Defs>

        <Rect x="0" y="0" width={VIEW} height={VIEW} fill="url(#ground)" />

        {/* حلقة رفيعة في النص = إطار الهوية المشترك لكل العلامات. */}
        <Circle cx="50" cy="50" r="38" stroke={goldDim} strokeOpacity="0.25" strokeWidth="0.8" fill="none" />
        <Circle cx="50" cy="50" r="44" stroke={goldDim} strokeOpacity="0.12" strokeWidth="0.6" fill="none" />

        {tool === "hero" ? (
          <G>
            {/* إطارين بورتريه متقابلين + سيف بينهم = 1 ضد 1 */}
            <Rect x="20" y="24" width="22" height="34" rx="6" fill="none" stroke={gold} strokeWidth="1.6" />
            <Circle cx="31" cy="38" r="5" fill={gold} fillOpacity="0.85" />
            <Path d="M23 54 Q31 44 39 54" fill="none" stroke={gold} strokeWidth="1.4" strokeLinecap="round" />
            <Rect x="58" y="24" width="22" height="34" rx="6" fill="none" stroke={goldDim} strokeWidth="1.6" />
            <Circle cx="69" cy="38" r="5" fill="none" stroke={goldDim} strokeWidth="1.4" />
            <Path d="M61 54 Q69 44 77 54" fill="none" stroke={goldDim} strokeWidth="1.4" strokeLinecap="round" />
            <Line x1="47" y1="62" x2="56" y2="30" stroke={gold} strokeWidth="2" strokeLinecap="round" />
            <Line x1="44" y1="63" x2="50" y2="52" stroke={gold} strokeWidth="3.2" strokeLinecap="round" />
            <SvgText x="50" y="80" fill={gold} fontSize="9" fontWeight="700" textAnchor="middle">
              1v1
            </SvgText>
          </G>
        ) : null}

        {tool === "team" ? (
          <G>
            {/* خمس سهام في تشكيلة هجوم واحدة */}
            {[
              { x: 50, y: 24 },
              { x: 34, y: 38 },
              { x: 66, y: 38 },
              { x: 27, y: 54 },
              { x: 73, y: 54 },
            ].map((point, index) => (
              <G key={`chev-${index}`}>
                <Path
                  d={`M${point.x - 6} ${point.y} L${point.x} ${point.y - 6} L${point.x + 6} ${point.y} L${point.x} ${point.y + 6} Z`}
                  fill={index === 0 ? gold : "none"}
                  stroke={gold}
                  strokeWidth="1.2"
                  strokeLinejoin="round"
                />
              </G>
            ))}
            <SvgText x="50" y="76" fill={gold} fontSize="11" fontWeight="800" textAnchor="middle">
              5v5
            </SvgText>
          </G>
        ) : null}

        {tool === "versus" ? (
          <G>
            {/* تشكيلتين متقابلتين: خمسة قصاد خمسة */}
            <Path d="M50 22 L50 66" stroke={goldDim} strokeWidth="1" strokeDasharray="3 3" />
            {[24, 36, 48].map((y, row) => (
              <G key={`l-${row}`}>
                <Circle cx={42 - row * 0} cy={y} r="3.4" fill={gold} fillOpacity="0.9" />
                <Circle cx={32} cy={y + 6} r="3" fill={gold} fillOpacity="0.55" />
                <Circle cx={58} cy={y} r="3.4" fill="none" stroke={gold} strokeWidth="1.2" />
                <Circle cx={68} cy={y + 6} r="3" fill="none" stroke={gold} strokeWidth="1" strokeOpacity="0.6" />
              </G>
            ))}
            <SvgText x="50" y="78" fill={gold} fontSize="10" fontWeight="800" textAnchor="middle">
              VS
            </SvgText>
          </G>
        ) : null}

        {tool === "sim" ? (
          <G>
            {/* ست خانات معدات */}
            {[0, 1, 2].map((row) =>
              [0, 1].map((col) => (
                <Rect
                  key={`slot-${row}-${col}`}
                  x={24 + col * 20}
                  y={22 + row * 17}
                  width="16"
                  height="13"
                  rx="3"
                  fill="none"
                  stroke={gold}
                  strokeOpacity={row === 2 && col === 1 ? 0.35 : 0.8}
                  strokeWidth="1.2"
                />
              )),
            )}
            {/* عمود إحصائية صاعد = تأثير المعدات */}
            <Rect x="66" y="52" width="5" height="10" rx="1.5" fill={gold} fillOpacity="0.45" />
            <Rect x="73" y="44" width="5" height="18" rx="1.5" fill={gold} fillOpacity="0.7" />
            <Rect x="80" y="34" width="5" height="28" rx="1.5" fill="url(#goldFade)" />
            <Path d="M66 30 L80 22 L84 26" stroke={gold} strokeWidth="1.4" fill="none" strokeLinecap="round" />
            <SvgText x="50" y="80" fill={gold} fontSize="8.5" fontWeight="700" textAnchor="middle">
              +STAT
            </SvgText>
          </G>
        ) : null}

        {tool === "equip" ? (
          <G>
            <Path
              d="M50 22 L70 30 L70 50 Q70 66 50 74 Q30 66 30 50 L30 30 Z"
              fill="none"
              stroke={gold}
              strokeWidth="1.6"
              strokeLinejoin="round"
            />
            <Path d="M50 30 L50 62" stroke={goldDim} strokeWidth="1.2" strokeDasharray="4 3" />
            <Path d="M40 40 L60 40" stroke={gold} strokeWidth="1.2" strokeOpacity="0.7" />
          </G>
        ) : null}

        {tool === "compare" ? (
          <G>
            <Rect x="26" y="46" width="14" height="26" rx="3" fill="none" stroke={gold} strokeWidth="1.4" />
            <Rect x="26" y="52" width="14" height="20" rx="3" fill={gold} fillOpacity="0.35" />
            <Rect x="60" y="34" width="14" height="38" rx="3" fill="none" stroke={gold} strokeWidth="1.4" />
            <Rect x="60" y="40" width="14" height="32" rx="3" fill={gold} fillOpacity="0.7" />
            <Path d="M50 30 L50 72" stroke={goldDim} strokeWidth="1" strokeDasharray="3 3" />
          </G>
        ) : null}

        {tool === "arcana" ? (
          <G>
            <Circle cx="50" cy="48" r="22" fill="none" stroke={goldDim} strokeWidth="1" strokeOpacity="0.6" />
            <Path
              d="M50 30 L65 39 L65 57 L50 66 L35 57 L35 39 Z"
              fill="none"
              stroke={gold}
              strokeWidth="1.6"
              strokeLinejoin="round"
            />
            <Circle cx="50" cy="48" r="5" fill={gold} fillOpacity="0.85" />
          </G>
        ) : null}
      </Svg>
    </View>
  );
}

const styles = StyleSheet.create({
  frame: { width: "100%", aspectRatio: 1, overflow: "hidden" },
});

export default memo(ToolArtMark);

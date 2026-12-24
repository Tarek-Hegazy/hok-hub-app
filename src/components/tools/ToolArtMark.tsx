// src/components/tools/ToolArtMark.tsx
//
// فن كارت الأداة في تاب «الأدوات»: تركيبة مرسومة (SVG) بعمق ولون، مش أيقونة
// خط رفيع في دايرة. كل كارت بيقول وظيفته من نظرة:
//   hero    → 1v1: بورتريهين متقابلين بسيف بينهم
//   team    → 5v5: خمس سهام في تشكيلة هجوم
//   versus  → 5v5: تشكيلتين متقابلتين
//   sim     → بليتة سداسية بمعدات وأعمدة إحصائية صاعدة
//   equip   → درع متشقق
//   compare → عمودين بمقاسين
//   arcana  → سداسية أركانا
//
// كل الطبقات من ألوان الثيم، فالشكل بيشتغل في الوضعين. مفيش صور لعبة هنا.

import React, { memo } from "react";
import { StyleSheet, View } from "react-native";
import Svg, {
  Circle,
  Defs,
  G,
  Line,
  LinearGradient,
  Path,
  RadialGradient,
  Rect,
  Stop,
  Text as SvgText,
} from "react-native-svg";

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
  const goldMid = theme.primaryFill;
  const ground = theme.surface;
  const groundTop = theme.surfaceElevated;

  return (
    <View style={styles.frame}>
      <Svg width="100%" height="100%" viewBox={`0 0 ${VIEW} ${VIEW}`}>
        <Defs>
          <LinearGradient id="bg" x1="0" y1="0" x2="0.6" y2="1">
            <Stop offset="0" stopColor={groundTop} stopOpacity="1" />
            <Stop offset="1" stopColor={ground} stopOpacity="1" />
          </LinearGradient>
          <RadialGradient id="glow" cx="0.68" cy="0.22" r="0.75">
            <Stop offset="0" stopColor={gold} stopOpacity="0.30" />
            <Stop offset="0.55" stopColor={goldMid} stopOpacity="0.10" />
            <Stop offset="1" stopColor={goldMid} stopOpacity="0" />
          </RadialGradient>
          <LinearGradient id="goldBar" x1="0" y1="1" x2="0" y2="0">
            <Stop offset="0" stopColor={goldMid} stopOpacity="0.55" />
            <Stop offset="1" stopColor={gold} stopOpacity="1" />
          </LinearGradient>
          <LinearGradient id="plate" x1="0" y1="0" x2="1" y2="1">
            <Stop offset="0" stopColor={gold} stopOpacity="0.55" />
            <Stop offset="0.45" stopColor={goldMid} stopOpacity="0.18" />
            <Stop offset="1" stopColor={goldMid} stopOpacity="0.55" />
          </LinearGradient>
          <LinearGradient id="sheen" x1="0" y1="0" x2="1" y2="1">
            <Stop offset="0" stopColor="#FFFFFF" stopOpacity="0.16" />
            <Stop offset="0.5" stopColor="#FFFFFF" stopOpacity="0.02" />
            <Stop offset="1" stopColor="#FFFFFF" stopOpacity="0" />
          </LinearGradient>
        </Defs>

        {/* أرضية + وهج */}
        <Rect x="0" y="0" width={VIEW} height={VIEW} fill="url(#bg)" />
        <Rect x="0" y="0" width={VIEW} height={VIEW} fill="url(#glow)" />

        {/* شرايط قطرية خفيفة = ملمس، مش فراغ */}
        {[18, 34, 50, 66, 82].map((offset) => (
          <Line
            key={`tex-${offset}`}
            x1={offset - 40}
            y1={100}
            x2={offset + 10}
            y2={0}
            stroke={goldMid}
            strokeOpacity="0.07"
            strokeWidth="6"
          />
        ))}

        {/* لمعة قطرية من فوق */}
        <Path d="M0 0 L58 0 L22 100 L0 100 Z" fill="url(#sheen)" />

        {tool === "sim" ? (
          <G>
            {/* بليتة سداسية بعمق: حد خارجي + جسم + حد داخلي + لمعة */}
            <Path
              d="M50 16 L76 31 L76 61 L50 76 L24 61 L24 31 Z"
              fill={goldMid}
              fillOpacity="0.18"
            />
            <Path
              d="M50 19 L73 32.5 L73 59.5 L50 73 L27 59.5 L27 32.5 Z"
              fill="none"
              stroke="url(#plate)"
              strokeWidth="2.4"
              strokeLinejoin="round"
            />
            <Path
              d="M50 24 L69 35 L69 57 L50 68 L31 57 L31 35 Z"
              fill="none"
              stroke={gold}
              strokeOpacity="0.35"
              strokeWidth="0.8"
              strokeLinejoin="round"
            />
            {/* أعمدة إحصائية صاعدة جوه البليتة */}
            <Rect x="36" y="52" width="7" height="12" rx="2" fill="url(#goldBar)" fillOpacity="0.65" />
            <Rect x="46" y="44" width="7" height="20" rx="2" fill="url(#goldBar)" fillOpacity="0.85" />
            <Rect x="56" y="34" width="7" height="30" rx="2" fill="url(#goldBar)" />
            {/* سهم صعود فوق الأعمدة */}
            <Path
              d="M34 46 L47 36 L54 41 L65 29"
              fill="none"
              stroke={gold}
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <Circle cx="65" cy="29" r="2.4" fill={gold} />
            {/* خانتين معدات صغيرين على الحافة = «معدات» */}
            <Rect x="15" y="72" width="12" height="12" rx="3" fill={ground} stroke={goldMid} strokeWidth="1.2" />
            <Rect x="73" y="72" width="12" height="12" rx="3" fill={ground} stroke={goldMid} strokeWidth="1.2" />
            <Path d="M18 78 L24 78" stroke={gold} strokeOpacity="0.7" strokeWidth="1.2" />
            <Path d="M76 78 L82 78" stroke={gold} strokeOpacity="0.7" strokeWidth="1.2" />
          </G>
        ) : null}

        {tool === "hero" ? (
          <G>
            <Rect x="16" y="22" width="26" height="40" rx="7" fill={goldMid} fillOpacity="0.16" stroke={gold} strokeWidth="1.6" />
            <Circle cx="29" cy="38" r="6" fill={gold} fillOpacity="0.9" />
            <Path d="M20 56 Q29 44 38 56" fill="none" stroke={gold} strokeWidth="1.6" strokeLinecap="round" />
            <Rect x="58" y="22" width="26" height="40" rx="7" fill="none" stroke={goldMid} strokeWidth="1.6" />
            <Circle cx="71" cy="38" r="6" fill="none" stroke={goldMid} strokeWidth="1.6" />
            <Path d="M62 56 Q71 44 80 56" fill="none" stroke={goldMid} strokeWidth="1.6" strokeLinecap="round" />
            <Line x1="46" y1="66" x2="56" y2="24" stroke={gold} strokeWidth="2.4" strokeLinecap="round" />
            <Line x1="42" y1="68" x2="49" y2="54" stroke={gold} strokeWidth="3.6" strokeLinecap="round" />
            <SvgText x="50" y="86" fill={gold} fontSize="10" fontWeight="800" textAnchor="middle">
              1v1
            </SvgText>
          </G>
        ) : null}

        {tool === "team" ? (
          <G>
            {[
              { x: 50, y: 22, filled: true },
              { x: 34, y: 36 },
              { x: 66, y: 36 },
              { x: 26, y: 54 },
              { x: 74, y: 54 },
            ].map((point, index) => (
              <Path
                key={`chev-${index}`}
                d={`M${point.x - 7} ${point.y} L${point.x} ${point.y - 7} L${point.x + 7} ${point.y} L${point.x} ${point.y + 7} Z`}
                fill={point.filled ? gold : goldMid}
                fillOpacity={point.filled ? 0.95 : 0.28}
                stroke={gold}
                strokeWidth="1.3"
                strokeLinejoin="round"
              />
            ))}
            <SvgText x="50" y="80" fill={gold} fontSize="13" fontWeight="800" textAnchor="middle">
              5v5
            </SvgText>
          </G>
        ) : null}

        {tool === "versus" ? (
          <G>
            <Line x1="50" y1="18" x2="50" y2="74" stroke={gold} strokeOpacity="0.45" strokeWidth="1" strokeDasharray="3 4" />
            {[26, 40, 54].map((y, row) => (
              <G key={`vs-${row}`}>
                <Circle cx={40 - row * 3} cy={y} r="3.8" fill={gold} fillOpacity="0.9" />
                <Circle cx={30 - row * 3} cy={y + 8} r="3" fill={gold} fillOpacity="0.4" />
                <Circle cx={60 + row * 3} cy={y} r="3.8" fill={goldMid} fillOpacity="0.35" stroke={gold} strokeWidth="1.1" />
                <Circle cx={70 + row * 3} cy={y + 8} r="3" fill="none" stroke={gold} strokeWidth="0.9" strokeOpacity="0.6" />
              </G>
            ))}
            <SvgText x="50" y="88" fill={gold} fontSize="11" fontWeight="800" textAnchor="middle">
              VS
            </SvgText>
          </G>
        ) : null}

        {tool === "equip" ? (
          <G>
            <Path
              d="M50 18 L74 28 L74 52 Q74 70 50 80 Q26 70 26 52 L26 28 Z"
              fill={goldMid}
              fillOpacity="0.16"
              stroke={gold}
              strokeWidth="2"
              strokeLinejoin="round"
            />
            <Path d="M50 28 L50 70" stroke={gold} strokeWidth="1.4" strokeDasharray="5 4" strokeOpacity="0.8" />
            <Path d="M38 42 L62 42" stroke={gold} strokeOpacity="0.6" strokeWidth="1.2" />
          </G>
        ) : null}

        {tool === "compare" ? (
          <G>
            <Rect x="22" y="44" width="18" height="34" rx="4" fill={goldMid} fillOpacity="0.18" stroke={gold} strokeWidth="1.6" />
            <Rect x="22" y="58" width="18" height="20" rx="4" fill="url(#goldBar)" fillOpacity="0.55" />
            <Rect x="60" y="28" width="18" height="50" rx="4" fill={goldMid} fillOpacity="0.18" stroke={gold} strokeWidth="1.6" />
            <Rect x="60" y="36" width="18" height="42" rx="4" fill="url(#goldBar)" />
            <Line x1="50" y1="22" x2="50" y2="82" stroke={gold} strokeOpacity="0.45" strokeWidth="1" strokeDasharray="3 4" />
          </G>
        ) : null}

        {tool === "arcana" ? (
          <G>
            <Circle cx="50" cy="50" r="30" fill={goldMid} fillOpacity="0.12" />
            <Circle cx="50" cy="50" r="30" fill="none" stroke={gold} strokeOpacity="0.5" strokeWidth="1.2" />
            <Path
              d="M50 26 L70 37 L70 59 L50 70 L30 59 L30 37 Z"
              fill="none"
              stroke={gold}
              strokeWidth="2"
              strokeLinejoin="round"
            />
            <Circle cx="50" cy="48" r="7" fill="url(#goldBar)" />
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

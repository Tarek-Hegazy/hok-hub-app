// src/components/guides/GuideCover.tsx
//
// غلاف الدليل في شاشة «دليل اللعب» للأدلة اللي مالهاش صورة رسمية مخصّصة:
// «نصايح المحترفين»، «قاموس المصطلحات»، «الإعدادات الموصى بها للعب»،
// «الرانكات والتسلق».
//
// الشكل اللي طلبه طارق (٢٥ ديسمبر): خلفية صورة سكين من اللعبة، معمول عليها
// ضبابية + scrim، وفوقها أيقونة معبّرة عن نوع الدليل عايمة. الخلفية بتتغطى
// عشان الأيقونة تفضل هي الحاجة اللي بتتقرا، والأيقونة نفسها بتاخد الذهبي من
// الثيم.
//
// قاعدة مهمة: فن الدليل مايكونش هو نفسه فن كارت تاني في التطبيق — فالسكينات
// هنا ملفات خاصة بالأدلة، مش مشتركة مع أي كارت في الرئيسية أو الأقسام.

import React from "react";
import { Image, StyleSheet, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import Svg, { Defs, LinearGradient as SvgGradient, Path, Polygon, Stop, Text as SvgText } from "react-native-svg";

import { useTheme } from "../../context/ThemeContext";

export type CoverGuideId = "pro-tips" | "glossary" | "settings" | "ranks";

const COVER_IDS: CoverGuideId[] = ["pro-tips", "glossary", "settings", "ranks"];

export function hasComposedCover(guideId: string): guideId is CoverGuideId {
  return (COVER_IDS as string[]).includes(guideId);
}

/** صورة السكين لكل دليل — ملفات خاصة بالأدلة، مش مستخدمة في أي كارت تاني. */
export const GUIDE_COVER_ART: Record<CoverGuideId, number> = {
  "pro-tips": require("../../assets/guides/covers/protips.webp"),
  glossary: require("../../assets/guides/covers/glossary.webp"),
  settings: require("../../assets/guides/covers/settings.webp"),
  ranks: require("../../assets/guides/covers/ranks.webp"),
};

/** قوة السحابة فوق كل سكين: الفاتح بيتغطى أكتر عشان الأيقونة تفضل مقروءة. */
const VEIL: Record<CoverGuideId, [string, string, string]> = {
  "pro-tips": ["rgba(12,10,8,0.30)", "rgba(12,10,8,0.52)", "rgba(12,10,8,0.74)"],
  glossary: ["rgba(12,10,8,0.46)", "rgba(12,10,8,0.62)", "rgba(12,10,8,0.80)"],
  settings: ["rgba(12,10,8,0.34)", "rgba(12,10,8,0.54)", "rgba(12,10,8,0.76)"],
  ranks: ["rgba(12,10,8,0.30)", "rgba(12,10,8,0.52)", "rgba(12,10,8,0.76)"],
};

/** أيقونة نوع الدليل اللي بتعوم فوق الخلفية الضبابية. */
const GLYPH: Record<Exclude<CoverGuideId, "ranks">, keyof typeof Ionicons.glyphMap> = {
  "pro-tips": "trophy",
  glossary: "book",
  settings: "settings",
};

export default function GuideCover({
  guideId,
  size = 88,
}: {
  guideId: CoverGuideId;
  size?: number;
}) {
  const { theme } = useTheme();
  const radius = Math.round(size * 0.14);

  return (
    <View style={[styles.wrap, { width: size, height: size, borderRadius: radius }]}>
      <Image
        source={GUIDE_COVER_ART[guideId]}
        style={StyleSheet.absoluteFillObject}
        resizeMode="cover"
        blurRadius={size * 0.035}
      />
      {/* سحابة خفيفة فوق السكين: الصورة تفضل باينة، والأيقونة تفضل مقروءة.
          السكين الفاتحة (القاموس) بتحتاج سحابة أتقل عشان الذهبي مايغرقش. */}
      <LinearGradient
        colors={VEIL[guideId]}
        locations={[0, 0.55, 1]}
        style={StyleSheet.absoluteFillObject}
      />
      <View style={styles.center}>
        {guideId === "ranks" ? (
          <RankLadder size={size} gold={theme.goldBright} goldSoft={theme.goldBorder} />
        ) : (
          <Ionicons name={GLYPH[guideId]} size={size * 0.34} color={theme.goldBright} />
        )}
      </View>
    </View>
  );
}

/**
 * الرانكات: بادج إيبك على اليمين، سهم طالع، وبادج ليجند على الشمال —
 * يعني اللاعب كان إيبك وطلع أعلى.
 */
function RankLadder({ size, gold, goldSoft }: { size: number; gold: string; goldSoft: string }) {
  const hex = (cx: number, cy: number, r: number) =>
    Array.from({ length: 6 }, (_, i) => {
      const a = (Math.PI / 3) * i - Math.PI / 2;
      return `${(cx + r * Math.cos(a)).toFixed(2)},${(cy + r * Math.sin(a)).toFixed(2)}`;
    }).join(" ");

  return (
    <Svg width={size * 0.8} height={size * 0.8} viewBox="0 0 80 80">
      <Defs>
        <SvgGradient id="legendFill" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor={gold} stopOpacity="0.95" />
          <Stop offset="1" stopColor={goldSoft} stopOpacity="0.75" />
        </SvgGradient>
      </Defs>

      {/* إيبك: بادج باهت في الركن السفلي */}
      <Polygon points={hex(58, 57, 15)} fill="rgba(58,44,80,0.72)" stroke={goldSoft} strokeWidth="1.4" />
      <SvgText
        x="58"
        y="60"
        fill={gold}
        fontSize="9"
        fontWeight="700"
        textAnchor="middle"
        opacity="0.9"
      >
        Epic
      </SvgText>

      {/* السهم: من إيبك طالع لليجند */}
      <Path
        d="M45 46 L33 33"
        stroke={gold}
        strokeWidth="2.6"
        strokeLinecap="round"
        fill="none"
      />
      <Path d="M33 33 l7.5 1.6 M33 33 l1.6 7.5" stroke={gold} strokeWidth="2.6" strokeLinecap="round" fill="none" />

      {/* ليجند: بادج مضيء فوق */}
      <Polygon points={hex(24, 22, 15)} fill="url(#legendFill)" stroke={gold} strokeWidth="1.6" />
      <SvgText x="24" y="25" fill="#241A0C" fontSize="8" fontWeight="700" textAnchor="middle">
        Legend
      </SvgText>
    </Svg>
  );
}

const styles = StyleSheet.create({
  wrap: {
    overflow: "hidden",
  },
  center: {
    ...StyleSheet.absoluteFillObject,
    alignItems: "center",
    justifyContent: "center",
  },
});

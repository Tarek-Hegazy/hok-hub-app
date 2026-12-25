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
import Svg, { Circle, Defs, Path, RadialGradient, Stop } from "react-native-svg";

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

/** بادج الرانك الرسمي المستخدم في التطبيق (hok_ranks.badge_url). */
const RANK_BADGE = require("../../assets/guides/covers/rank_badge.webp");

/** بادج جراند ماستر الرسمي (camp.honorofkings.com) — الرتبة اللي تحتها. */
const RANK_GRANDMASTER = require("../../assets/guides/covers/rank_grandmaster.webp");

/** غمقان الهالة اللي ورا الأيقونة (٠ لـ١): السكين الفاتحة بتحتاج هالة أغمق. */
const COVER_GLYPH = "#F6D79B";

const HALO: Record<CoverGuideId, number> = {
  "pro-tips": 0.5,
  glossary: 0.66,
  settings: 0.54,
  ranks: 0.52,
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
      />
      {/* غطا خفيف جدًا: الفن يفضل باين، والغطا الغامق بيتلم في دايرة ورا
          الأيقونة بس عشان تفضل مقروءة. */}
      <LinearGradient
        colors={["rgba(10,8,6,0.0)", "rgba(10,8,6,0.04)", "rgba(10,8,6,0.18)"]}
        locations={[0, 0.6, 1]}
        style={StyleSheet.absoluteFillObject}
      />
      <Svg width={size} height={size} style={StyleSheet.absoluteFillObject}>
        <Defs>
          <RadialGradient id="halo" cx="50%" cy="50%" r="50%">
            <Stop offset="0" stopColor="#0A0806" stopOpacity={HALO[guideId]} />
            <Stop offset="0.55" stopColor="#0A0806" stopOpacity={HALO[guideId] * 0.55} />
            <Stop offset="1" stopColor="#0A0806" stopOpacity="0" />
          </RadialGradient>
        </Defs>
        <Circle cx={size / 2} cy={size / 2} r={size * 0.48} fill="url(#halo)" />
        <Circle
          cx={size * 0.26}
          cy={size * 0.74}
          r={size * 0.19}
          fill="rgba(8,7,5,0.66)"
          stroke={theme.goldHairline}
          strokeWidth={1.2}
        />
      </Svg>
      {guideId === "ranks" ? (
        <View style={styles.center}>
          <RankLadder size={size} gold={COVER_GLYPH} goldSoft={theme.goldBorder} />
        </View>
      ) : (
        <View
          style={[
            styles.glyphBadge,
            {
              left: size * 0.26 - size * 0.19,
              top: size * 0.74 - size * 0.19,
              width: size * 0.38,
              height: size * 0.38,
            },
          ]}
        >
          <Ionicons name={GLYPH[guideId]} size={size * 0.22} color={COVER_GLYPH} />
        </View>
      )}
    </View>
  );
}

/**
 * الرانكات: بادج إيبك على اليمين، سهم طالع، وبادج ليجند على الشمال —
 * يعني اللاعب كان إيبك وطلع أعلى.
 */
function RankLadder({ size, gold, goldSoft }: { size: number; gold: string; goldSoft: string }) {
  const legendW = size * 0.36;
  const epicW = size * 0.26;
  const arrowH = size * 0.09;
  return (
    <View style={[styles.ladder, { width: size * 0.94, height: size * 0.94 }]}>
      {/* ليجند فوق: بادج الرانك الحقيقي بالحجم الكامل */}
      <Image
        source={RANK_BADGE}
        style={{ width: legendW, height: legendW * 1.27, flexShrink: 0 }}
        resizeMode="contain"
      />
      {/* السهم: طالع من إيبك (تحت) لليجند (فوق) */}
      <Svg
        width={size * 0.16}
        height={arrowH}
        viewBox="0 0 16 14"
        style={{ marginVertical: size * 0.012, flexShrink: 0 }}
      >
        <Path d="M8 13.5 V6.5" stroke={gold} strokeWidth="2" strokeLinecap="round" />
        <Path d="M8 1 L13.5 8.5 H2.5 Z" fill={gold} stroke={goldSoft} strokeWidth="0.6" />
      </Svg>
      {/* جراند ماستر تحت: بادج الرانك الرسمي اللي تحتها */}
      <Image
        source={RANK_GRANDMASTER}
        style={{ width: epicW, height: epicW * 1.27, opacity: 0.85, flexShrink: 0 }}
        resizeMode="contain"
      />
    </View>
  );
}

const styles = StyleSheet.create({
  ladder: {
    alignItems: "center",
    justifyContent: "center",
  },
  wrap: {
    overflow: "hidden",
  },
  glyphBadge: {
    position: "absolute",
    alignItems: "center",
    justifyContent: "center",
  },
  center: {
    ...StyleSheet.absoluteFillObject,
    alignItems: "center",
    justifyContent: "center",
  },
});

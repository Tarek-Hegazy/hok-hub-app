// src/components/tools/ToolArtMark.tsx
//
// فن كارت الأداة في تاب «الأدوات»: تركيبة مرسومة من فن اللعبة نفسه (بورتريهات
// أبطال، أيقونات معدات، أيقونات إمبلم) على أرضية داكنة دافية، مش تجميع صور
// متراص ولا أيقونة خط على لوح فاضي. كل أداة ليها تركيبة بتقول وظيفتها:
//   hero    → بورتريهين متقابلين وسيف بينهم (1v1)
//   team    → خمس بورتريهات في تشكيلة (5v5)
//   versus  → خمسة قصاد خمسة وفاصل في النص
//   equip   → درع كبير وأيقونات معدات بيكسره
//   compare → تلات معدات قصاد تلات (3 ضد 3)
//   arcana  → دايرة أركانا وتلات إمبلمز
//   sim     → أعمدة ستات صاعدة وتلات خانات معدات
//
// الصور أصول داخل التطبيق (assets/images/tools) — 1000×700، والمقاس ده اللي
// بيحدد ارتفاع الكارت (شريط عنوان على الصورة، والوصف تحتها بس).

import React, { memo } from "react";
import { StyleSheet, View } from "react-native";
import { Image } from "expo-image";

export type ToolArtKey = "hero" | "team" | "versus" | "sim" | "equip" | "compare" | "arcana";

interface Props {
  tool: ToolArtKey;
  /** نسبة فن الكارت. الافتراضي زي ما هو؛ الشاشة تقدر تطلبه أطول. */
  aspect?: number;
}

const ART: Record<ToolArtKey, number> = {
  hero: require("../../../assets/images/tools/hero.webp"),
  team: require("../../../assets/images/tools/team.webp"),
  versus: require("../../../assets/images/tools/versus.webp"),
  sim: require("../../../assets/images/tools/sim.webp"),
  equip: require("../../../assets/images/tools/equip.webp"),
  compare: require("../../../assets/images/tools/compare.webp"),
  arcana: require("../../../assets/images/tools/arcana.webp"),
};

function ToolArtMark({ tool, aspect }: Props) {
  return (
    <View style={[styles.frame, aspect ? { aspectRatio: aspect } : null]}>
      <Image source={ART[tool]} style={styles.photo} contentFit="cover" cachePolicy="memory-disk" />
    </View>
  );
}

const styles = StyleSheet.create({
  frame: { width: "100%", aspectRatio: 1000 / 700, overflow: "hidden" },
  photo: { width: "100%", height: "100%" },
});

export default memo(ToolArtMark);

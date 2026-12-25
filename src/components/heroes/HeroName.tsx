// src/components/heroes/HeroName.tsx
//
// اسم البطل في أي مكان في التطبيق: العربي كبير، والإنجليزي صغير جنبه — نفس
// اللي في هيدر تفاصيل البطل (HeroHeader)، عشان الاسم يبقى واحد في كل شاشة
// (قرار طارق ٢٤ ديسمبر: «اتساق كامل، مفيش مكان بالإنجليزي لوحده»).
//
// فيه وضعين:
//   • inline (الافتراضي): «العربي - English» في سطر واحد — للعناوين والصفوف.
//   • stacked: الإنجليزي في سطر تحته — للخانات الضيقة (جريد ٤ في السطر، شيبس).

import React from "react";
import { StyleProp, StyleSheet, Text, TextStyle } from "react-native";

import { Hero } from "../../store/slices/heroesSlice";
import { localizedText } from "./heroData";
import { APP_FONT } from "../../theme/typography";

interface Props {
  hero?: Hero | null;
  /** اسم عربي جاهز لو المصدر مش Hero (زي أقسام الدليل). */
  arabic?: string;
  /** اسم إنجليزي جاهز لو المصدر مش Hero. */
  english?: string;
  style?: StyleProp<TextStyle>;
  /** مقاس/لون السطر الإنجليزي؛ الافتراضي ١٠px وباهت شوية. */
  enStyle?: StyleProp<TextStyle>;
  numberOfLines?: number;
  /** الخانات الضيقة: الإنجليزي في سطر تحت العربي بدل ما يبقى جنبه. */
  stacked?: boolean;
  fallback?: string;
}

/** الاسم الإنجليزي من الاسم العربي/الإنجليزي في الداتا. */
export function heroEnglishName(hero?: Hero | null): string {
  const name = hero?.name as { ar?: string; en?: string } | string | null | undefined;
  if (!name) return "";
  if (typeof name === "string") return "";
  return String(name.en ?? "").trim();
}

/**
 * بطل من مفتاح قسم في الدليل (زي "direnjie" / "houyi"): بنقارن الاسم الإنجليزي
 * بعد شيل المسافات والفواصل، عشان «Di Renjie» تبقى «direnjie».
 */
export function heroFromSlug(heroes: Hero[], slug: string): Hero | null {
  const key = String(slug ?? "")
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "");
  if (!key) return null;
  const found = heroes.find(
    (hero) =>
      heroEnglishName(hero)
        .toLowerCase()
        .replace(/[^a-z0-9]/g, "") === key,
  );
  return found ?? null;
}

export default function HeroName({
  hero,
  arabic,
  english,
  style,
  enStyle,
  numberOfLines = 1,
  stacked = false,
  fallback = "بطل",
}: Props) {
  const ar = (arabic ?? localizedText(hero?.name, fallback)).trim();
  const en = (english ?? heroEnglishName(hero)).trim();

  if (!en || en === ar) {
    return (
      <Text style={style} numberOfLines={numberOfLines}>
        {ar}
      </Text>
    );
  }

  return (
    <Text style={style} numberOfLines={stacked ? Math.max(numberOfLines, 2) : numberOfLines}>
      {ar}
      {stacked ? "\n" : " - "}
      <Text style={[styles.en, enStyle]}>{en}</Text>
    </Text>
  );
}

const styles = StyleSheet.create({
  en: {
    fontFamily: APP_FONT.regular,
    fontSize: 10,
    opacity: 0.66,
  },
});

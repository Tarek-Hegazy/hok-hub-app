import React from "react";
import { View, Text, StyleSheet } from "react-native";
import Svg, { Polygon, Line, Circle } from "react-native-svg";
import { Hero } from "../../store/slices/heroesSlice";
import { useTheme } from "../../context/ThemeContext";
import { APP_FONT } from "../../theme/typography";

const SIZE = 168,
  C = SIZE / 2,
  R = 48;
const TIER_SCORE: Record<string, number> = { S: 1, A: 0.8, B: 0.6, C: 0.4, D: 0.2 };

function num(v: unknown): number {
  if (typeof v === "string") {
    const cleaned = v.replace(/[%,\s]/g, "");
    const n = Number(cleaned);
    return Number.isFinite(n) ? n : 0;
  }
  const n = typeof v === "number" ? v : Number(v);
  return Number.isFinite(n) ? n : 0;
}
/** Rates arrive either as 0.5053 or as "50.53%"; normalise both to 0..1. */
function pct(v: unknown): number {
  const n = num(v);
  return n > 1 ? n / 100 : n;
}
function point(i: number, ratio: number): [number, number] {
  const a = (Math.PI / 3) * i - Math.PI / 2;
  return [C + R * ratio * Math.cos(a), C + R * ratio * Math.sin(a)];
}

export default function HeroHexagon({ hero }: { hero: Hero }) {
  const { theme } = useTheme();
  // إحصائيات البطل ممكن تيجي نص JSON أو كائن، والحقول القديمة (win_rate…)
  // على صف البطل نفسه. بنقراها كلها كـ unknown وبنمرّرها على pct().
  type HeroRates = Hero & { win_rate?: unknown; pick_rate?: unknown; ban_rate?: unknown };
  const rates = hero as HeroRates;
  const stats: Record<string, unknown> =
    typeof hero.stats === "string"
      ? (JSON.parse(hero.stats || "{}") as Record<string, unknown>)
      : ((hero.stats as Record<string, unknown> | null) ?? {});
  const axes = [
    {
      label: "الفوز",
      value: Math.min(1, Math.max(0, (pct(stats.winRate ?? rates.win_rate) - 0.4) / 0.2)),
    },
    {
      label: "الاختيار",
      value: Math.min(1, pct(stats.showRate ?? rates.pick_rate) / 0.05),
    },
    { label: "الحظر", value: Math.min(1, pct(stats.banRate ?? rates.ban_rate) / 0.1) },
    { label: "الصعوبة", value: Math.min(1, num(hero.difficulty) / 5) },
    { label: "التير", value: TIER_SCORE[(hero.tier || "C").toUpperCase()] ?? 0.4 },
    { label: "الشعبية", value: Math.min(1, num(hero.heartsCount) / 100) },
  ];
  const grid = [0.33, 0.66, 1].map((r) => axes.map((_, i) => point(i, r).join(",")).join(" "));
  const shape = axes.map((a, i) => point(i, Math.max(0.08, a.value)).join(",")).join(" ");
  return (
    <View style={styles.wrap}>
      <Svg width={SIZE} height={SIZE}>
        {grid.map((pts, i) => (
          <Polygon key={i} points={pts} fill="none" stroke={theme.border} strokeWidth={1} />
        ))}
        {axes.map((_, i) => {
          const [x, y] = point(i, 1);
          return <Line key={i} x1={C} y1={C} x2={x} y2={y} stroke={theme.border} strokeWidth={1} />;
        })}
        <Polygon
          points={shape}
          fill={theme.primary}
          fillOpacity={0.35}
          stroke={theme.primary}
          strokeWidth={2}
        />
        {axes.map((a, i) => {
          const [x, y] = point(i, Math.max(0.08, a.value));
          return <Circle key={i} cx={x} cy={y} r={3} fill={theme.primary} />;
        })}
      </Svg>
      {axes.map((a, i) => {
        const [x, y] = point(i, 1.22);
        return (
          <Text
            key={a.label}
            style={[styles.label, { color: theme.textPrimary, left: x - 26, top: y - 7 }]}
          >
            {a.label}
          </Text>
        );
      })}
    </View>
  );
}
const styles = StyleSheet.create({
  wrap: { width: SIZE, height: SIZE, alignSelf: "center", marginTop: 6, overflow: "visible" },
  label: {
    position: "absolute",
    width: 52,
    textAlign: "center",
    fontSize: 9,
    lineHeight: 14,
    fontFamily: APP_FONT.bold,
  },
});

// سجل تعديلات البطل: كل باتش نزل على البطل من الموسم اللي فات لحد دلوقتي.
// البيانات دي موجودة في صف البطل من زمان (patch_history) ومحدش كان بيعرضها،
// فهنا بتتحول لقسم مقروء: الموسم والتاريخ، نوع التغيير، والنص اللي نزل.

import React, { useMemo } from "react";
import { StyleSheet, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useTheme } from "../../context/ThemeContext";
import { ThemeColors } from "../../theme/theme";
import { APP_FONT, TYPE } from "../../theme/typography";
import { BORDER, RADIUS, SPACING } from "../../theme/layout";
import CollapsibleSection from "../shared/CollapsibleSection";

type PatchTag = { text?: string; tagEnum?: number };
type PatchEntry = {
  seasonName?: string;
  versionName?: string;
  versionPublishTime?: string;
  adjustContent?: { shortDesc?: string; desc?: string; contentTag?: PatchTag };
};

/** التاريخ اللي في البيانات بييجي بأشكال مختلفة، فبنطلعه بالشكل اللي يفهمه JS. */
function patchDate(entry: PatchEntry): string {
  const raw = entry.versionPublishTime || entry.versionName || "";
  if (!raw) return "";
  const parsed = new Date(raw);
  if (!Number.isNaN(parsed.getTime())) {
    return parsed.toLocaleDateString("ar-EG", { day: "numeric", month: "long", year: "numeric" });
  }
  const compact = /^(\d{4})(\d{2})(\d{2})$/.exec(raw);
  if (compact) {
    const d = new Date(Number(compact[1]), Number(compact[2]) - 1, Number(compact[3]));
    return d.toLocaleDateString("ar-EG", { day: "numeric", month: "long", year: "numeric" });
  }
  return raw;
}

/**
 * لون الشارة من نوع التغيير: تقوية / تضعيف / تعديل.
 * الألوان كلها من الثيم زي باقي الشاشات، مش من ألوان اللعبة.
 */
function tagTone(theme: ThemeColors, tag?: PatchTag): { color: string; icon: "trending-up" | "trending-down" | "swap-horizontal" } {
  const text = tag?.text ?? "";
  if (text.includes("تقوي") || text.includes("ترقية")) return { color: theme.success, icon: "trending-up" };
  if (text.includes("تضعي") || text.includes("تخفيض") || text.includes("إنقاص")) return { color: theme.error, icon: "trending-down" };
  return { color: theme.textSecondary, icon: "swap-horizontal" };
}

export default function HeroPatchHistorySection({ history }: { history: unknown }) {
  const { theme } = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);

  const entries = useMemo<PatchEntry[]>(() => {
    if (!Array.isArray(history)) return [];
    return (history as PatchEntry[])
      .filter((entry) => entry && (entry.adjustContent?.shortDesc || entry.adjustContent?.desc))
      .slice()
      .sort((a, b) => {
        const da = new Date(a.versionPublishTime || a.versionName || 0).getTime() || 0;
        const db = new Date(b.versionPublishTime || b.versionName || 0).getTime() || 0;
        return db - da;
      });
  }, [history]);

  if (!entries.length) return null;

  return (
    <CollapsibleSection title={`سجل التعديلات (${entries.length})`}>
      <View style={styles.list}>
        {entries.map((entry, index) => {
          const tag = entry.adjustContent?.contentTag;
          const tone = tagTone(theme, tag);
          const body = entry.adjustContent?.desc || entry.adjustContent?.shortDesc || "";
          return (
            <View key={`${entry.versionName ?? "patch"}-${index}`} style={styles.row}>
              <View style={styles.headRow}>
                <Text style={styles.season}>{entry.seasonName || "تحديث"}</Text>
                <Text style={styles.date}>{patchDate(entry)}</Text>
              </View>
              {tag?.text ? (
                <View style={[styles.tag, { borderColor: tone.color }]}>
                  <Ionicons name={tone.icon} size={12} color={tone.color} />
                  <Text style={[styles.tagText, { color: tone.color }]}>{tag.text}</Text>
                </View>
              ) : null}
              <Text style={styles.body}>{body}</Text>
            </View>
          );
        })}
      </View>
    </CollapsibleSection>
  );
}

const createStyles = (theme: ThemeColors) =>
  StyleSheet.create({
    list: { gap: SPACING.sm },
    row: {
      gap: 6,
      padding: SPACING.md,
      borderRadius: RADIUS.card,
      borderWidth: BORDER.hairline,
      borderColor: theme.goldHairline,
      backgroundColor: theme.card,
    },
    headRow: { flexDirection: "row-reverse", alignItems: "center", justifyContent: "space-between" },
    season: {
      fontFamily: APP_FONT.semibold,
      fontSize: TYPE.label,
      color: theme.textPrimary,
      writingDirection: "rtl",
    },
    date: {
      fontFamily: APP_FONT.regular,
      fontSize: TYPE.caption,
      color: theme.textMuted,
    },
    tag: {
      flexDirection: "row-reverse",
      alignItems: "center",
      alignSelf: "flex-end",
      gap: 4,
      paddingHorizontal: 8,
      paddingVertical: 3,
      borderRadius: RADIUS.pill,
      borderWidth: BORDER.hairline,
    },
    tagText: { fontFamily: APP_FONT.medium, fontSize: TYPE.caption, writingDirection: "rtl" },
    body: {
      fontFamily: APP_FONT.regular,
      fontSize: TYPE.body,
      lineHeight: 22,
      color: theme.textSecondary,
      textAlign: "right",
      writingDirection: "rtl",
    },
  });

// سجل تعديلات البطل: كل باتش نزل على البطل من الموسم اللي فات لحد دلوقتي.
//
// البيانات من ملفات الباتش نوتس الرسمية (موسم ← مهارة ← حقل ← قبل/بعد).
// لو البطل ملوش تعديلات مسجلة في الملفات، بنرجع للنص القديم اللي جاي مع صف
// البطل من السيرفر بدل ما القسم يختفي.

import React, { useMemo } from "react";
import { StyleSheet, Text, View } from "react-native";
import { formatDate } from "../../lib/format";
import { Ionicons } from "@expo/vector-icons";
import { useTheme } from "../../context/ThemeContext";
import { ThemeColors } from "../../theme/theme";
import { APP_FONT, TYPE } from "../../theme/typography";
import { BORDER, RADIUS, SPACING } from "../../theme/layout";
import CollapsibleSection from "../shared/CollapsibleSection";
import { PatchGeneralCard, PatchSkillCard, patchSourceNote } from "../patch/PatchChangeCard";
import { Hero } from "../../store/slices/heroesSlice";
import { usePatchNotes } from "../../hooks/usePatchNotes";
import {
  PatchSeason,
  attachHeroData,
  changeCountLabel,
  heroSkillCount,
  skillCountLabel,
  totalChanges,
} from "../../lib/patchNotes";

type PatchTag = { text?: string; tagEnum?: number };
type PatchEntry = {
  seasonName?: string;
  versionName?: string;
  versionPublishTime?: string;
  adjustContent?: { shortDesc?: string; desc?: string; contentTag?: PatchTag };
};

/** التاريخ اللي في البيانات بييجي بأشكال مختلفة، فبنطلعه بالشكل اللي يفهمه JS. */
function patchDate(value?: string): string {
  if (!value) return "";
  const parsed = new Date(value);
  if (!Number.isNaN(parsed.getTime())) return formatDate(parsed);
  const compact = /^(\d{4})(\d{2})(\d{2})$/.exec(value);
  if (compact) {
    return formatDate(new Date(Number(compact[1]), Number(compact[2]) - 1, Number(compact[3])));
  }
  return value;
}

function tagTone(
  theme: ThemeColors,
  tag?: PatchTag,
): { color: string; icon: "trending-up" | "trending-down" | "swap-horizontal" } {
  const text = tag?.text ?? "";
  if (text.includes("تقوي") || text.includes("ترقية"))
    return { color: theme.success, icon: "trending-up" };
  if (text.includes("تضعي") || text.includes("تخفيض") || text.includes("إنقاص"))
    return { color: theme.error, icon: "trending-down" };
  return { color: theme.textSecondary, icon: "swap-horizontal" };
}

export default function HeroPatchHistorySection({
  hero,
  history,
}: {
  hero?: Hero;
  history?: unknown;
}) {
  const { theme } = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);
  const { seasons: allSeasons } = usePatchNotes();

  /** تعديلات البطل ده بس، موسم موسم من الأحدث. */
  const heroSeasons = useMemo(() => {
    if (!hero) return [] as PatchSeason[];
    const heroNameEn = (hero.name as { en?: string } | undefined)?.en;
    return allSeasons
      .map((season) => {
        const match = season.heroes.find(
          (item) =>
            String(item.heroId) === String(hero.id) ||
            (!!heroNameEn && item.nameEn === heroNameEn),
        );
        return match ? { ...season, heroes: [attachHeroData(match, hero)] } : null;
      })
      .filter((season): season is PatchSeason => season !== null);
  }, [allSeasons, hero]);

  const legacyEntries = useMemo<PatchEntry[]>(() => {
    if (!Array.isArray(history)) return [];
    return (history as PatchEntry[])
      .filter((entry) => entry && (entry.adjustContent?.shortDesc || entry.adjustContent?.desc))
      .slice()
      .sort(
        (a, b) =>
          (new Date(b.versionPublishTime || b.versionName || 0).getTime() || 0) -
          (new Date(a.versionPublishTime || a.versionName || 0).getTime() || 0),
      );
  }, [history]);

  const hasStructured = heroSeasons.length > 0;
  if (!hasStructured && legacyEntries.length === 0) return null;

  const changeTotal = heroSeasons.reduce((sum, season) => sum + totalChanges(season), 0);
  const titleCount = hasStructured ? changeTotal : legacyEntries.length;

  return (
    <CollapsibleSection title={`سجل التعديلات (${titleCount})`}>
      <View style={styles.list}>
        {heroSeasons.map((season, seasonIndex) => {
          const seasonChanges = totalChanges(season);
          const skillTotal = season.heroes.reduce((sum, item) => sum + heroSkillCount(item), 0);
          return (
            <View key={`season-${season.season ?? seasonIndex}`} style={styles.seasonBlock}>
              <View style={styles.seasonHead}>
                <View style={styles.seasonLead}>
                  <Text style={styles.seasonName}>
                    {season.season ? `الموسم ${season.season}` : "موسم"}
                  </Text>
                  {season.publishedAt ? (
                    <Text style={styles.seasonDate}>{patchDate(season.publishedAt)}</Text>
                  ) : null}
                </View>
                <Text style={styles.seasonCount}>
                  {[changeCountLabel(seasonChanges), skillCountLabel(skillTotal)]
                    .filter(Boolean)
                    .join(" · ")}
                </Text>
              </View>
              {season.heroes.map((item, heroIndex) => (
                <View key={`hero-${item.heroId ?? heroIndex}`} style={styles.cards}>
                  {item.skills.map((skill, skillIndex) => (
                    <PatchSkillCard
                      key={`${item.heroId ?? heroIndex}-${skill.skillLabelEn ?? skillIndex}`}
                      skill={skill}
                      index={skillIndex}
                    />
                  ))}
                  <PatchGeneralCard changes={item.general} />
                </View>
              ))}
            </View>
          );
        })}
        {legacyEntries.map((entry, index) => {
          const tag = entry.adjustContent?.contentTag;
          const tone = tagTone(theme, tag);
          const body = entry.adjustContent?.desc || entry.adjustContent?.shortDesc || "";
          return (
            <View key={`${entry.versionName ?? "patch"}-${index}`} style={styles.row}>
              <View style={styles.headRow}>
                <Text style={styles.season}>{entry.seasonName || "تحديث"}</Text>
                <Text style={styles.date}>
                  {patchDate(entry.versionPublishTime || entry.versionName)}
                </Text>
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
        {hasStructured ? <Text style={styles.sourceNote}>{patchSourceNote}</Text> : null}
      </View>
    </CollapsibleSection>
  );
}

const createStyles = (theme: ThemeColors) =>
  StyleSheet.create({
    list: { gap: SPACING.sm },
    seasonBlock: { gap: 10 },
    seasonHead: {
      flexDirection: "row-reverse",
      alignItems: "center",
      justifyContent: "space-between",
      gap: 8,
      paddingHorizontal: 2,
    },
    seasonLead: { flexDirection: "row-reverse", alignItems: "baseline", gap: 7 },
    seasonName: {
      fontFamily: APP_FONT.semibold,
      fontSize: TYPE.body,
      color: theme.textPrimary,
      writingDirection: "rtl",
    },
    seasonDate: {
      fontFamily: APP_FONT.regular,
      fontSize: TYPE.caption,
      color: theme.textMuted,
      writingDirection: "rtl",
    },
    seasonCount: {
      fontFamily: APP_FONT.regular,
      fontSize: TYPE.caption,
      color: theme.primary,
      backgroundColor: theme.goldWash,
      borderWidth: BORDER.hairline,
      borderColor: theme.goldHairline,
      borderRadius: RADIUS.pill,
      paddingHorizontal: 9,
      paddingVertical: 2,
      writingDirection: "rtl",
      overflow: "hidden",
    },
    cards: { gap: 10 },
    sourceNote: {
      fontFamily: APP_FONT.regular,
      fontSize: 9.5,
      lineHeight: 15,
      color: theme.textMuted,
      textAlign: "center",
      writingDirection: "rtl",
      paddingTop: 2,
    },
    row: {
      gap: 6,
      padding: SPACING.md,
      borderRadius: RADIUS.card,
      borderWidth: BORDER.hairline,
      borderColor: theme.goldHairline,
      backgroundColor: theme.card,
    },
    headRow: {
      flexDirection: "row-reverse",
      alignItems: "center",
      justifyContent: "space-between",
    },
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

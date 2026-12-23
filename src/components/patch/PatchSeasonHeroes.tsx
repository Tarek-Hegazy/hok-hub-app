// قسم الموسم في شاشة التحديثات: بطل ورا بطل، وكل بطل بيتفتح على مهاراته
// المعدّلة. أول بطل مفتوح عشان الشاشة تبان فيها تفاصيل من غير ضغطة.

import React, { useMemo, useState } from "react";
import { Image, Pressable, StyleSheet, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useTheme } from "../../context/ThemeContext";
import { ThemeColors } from "../../theme/theme";
import { APP_FONT, TYPE } from "../../theme/typography";
import { BORDER, RADIUS } from "../../theme/layout";
import { PatchGeneralCard, PatchSkillCard } from "./PatchChangeCard";
import {
  PatchHeroChanges,
  PatchSeason,
  changeCountLabel,
  heroChangeCount,
  heroSkillCount,
  skillCountLabel,
} from "../../lib/patchNotes";

function Portrait({ uri, name }: { uri?: string; name: string }) {
  const { theme } = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);
  const [failed, setFailed] = useState(false);
  const initial = [...name.trim()][0] ?? "\u2022";
  return (
    <View style={styles.portrait}>
      {uri && !failed ? (
        <Image
          source={{ uri }}
          style={styles.portraitImage}
          resizeMode="cover"
          onError={() => setFailed(true)}
        />
      ) : (
        <Text style={styles.portraitInitial}>{initial}</Text>
      )}
    </View>
  );
}

function HeroAccordion({
  hero,
  expanded,
  onToggle,
}: {
  hero: PatchHeroChanges;
  expanded: boolean;
  onToggle: () => void;
}) {
  const { theme } = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);
  const name = hero.nameAr || hero.nameEn || "بطل";
  const meta = [skillCountLabel(heroSkillCount(hero)), changeCountLabel(heroChangeCount(hero))]
    .filter(Boolean)
    .join(" · ");
  return (
    <View style={styles.hero}>
      <Pressable
        onPress={onToggle}
        style={styles.heroRow}
        accessibilityRole="button"
        accessibilityState={{ expanded }}
        accessibilityLabel={`${name} — ${meta}`}
      >
        <Portrait uri={hero.portraitUrl} name={name} />
        <View style={styles.heroMeta}>
          <Text style={styles.heroName}>{name}</Text>
          {meta ? <Text style={styles.heroSub}>{meta}</Text> : null}
        </View>
        <Ionicons
          name={expanded ? "chevron-up" : "chevron-down"}
          size={13}
          color={theme.primary}
        />
      </Pressable>
      {expanded ? (
        <View style={styles.heroBody}>
          {hero.skills.map((skill, index) => (
            <PatchSkillCard
              key={`${name}-${skill.skillLabelEn ?? index}`}
              skill={skill}
              index={index}
            />
          ))}
          <PatchGeneralCard changes={hero.general} />
        </View>
      ) : null}
    </View>
  );
}

export default function PatchSeasonHeroes({ season }: { season: PatchSeason }) {
  const { theme } = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);
  const [openKey, setOpenKey] = useState<string | null>(() => {
    const first = season.heroes[0];
    return first ? first.heroId ?? first.nameAr ?? "0" : null;
  });

  if (season.heroes.length === 0) return null;

  return (
    <View style={styles.list}>
      {season.heroes.map((hero, index) => {
        const key = hero.heroId ?? hero.nameAr ?? String(index);
        return (
          <HeroAccordion
            key={key}
            hero={hero}
            expanded={openKey === key}
            onToggle={() => setOpenKey((current) => (current === key ? null : key))}
          />
        );
      })}
    </View>
  );
}

const createStyles = (theme: ThemeColors) =>
  StyleSheet.create({
    list: { gap: 9 },
    hero: {
      borderWidth: BORDER.hairline,
      borderColor: theme.goldHairline,
      borderRadius: RADIUS.card,
      backgroundColor: theme.card,
      overflow: "hidden",
    },
    heroRow: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: 10,
      paddingHorizontal: 11,
      paddingVertical: 10,
    },
    portrait: {
      width: 36,
      height: 36,
      borderRadius: 11,
      borderWidth: BORDER.hairline,
      borderColor: theme.goldBorder,
      overflow: "hidden",
      backgroundColor: theme.surfaceElevated,
      alignItems: "center",
      justifyContent: "center",
    },
    portraitImage: { width: 36, height: 36 },
    portraitInitial: {
      fontFamily: APP_FONT.semibold,
      fontSize: TYPE.body,
      color: theme.textSecondary,
    },
    heroMeta: { flex: 1, alignItems: "flex-end" },
    heroName: {
      fontFamily: APP_FONT.semibold,
      fontSize: TYPE.body,
      color: theme.textPrimary,
      writingDirection: "rtl",
      textAlign: "right",
    },
    heroSub: {
      fontFamily: APP_FONT.regular,
      fontSize: TYPE.caption,
      color: theme.textMuted,
      writingDirection: "rtl",
      textAlign: "right",
    },
    heroBody: { paddingHorizontal: 11, paddingBottom: 11, gap: 9 },
  });

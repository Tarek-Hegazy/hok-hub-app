// src/components/profile/ProfileStats.tsx
//
// The three cards under the profile band: highest rank, main hero and roles.
// Every value comes from the profile row and the ranks/heroes stores; a field
// the user has not set shows a dash rather than a placeholder word.

import React from "react";
import { View, Text, StyleSheet } from "react-native";
import { useSelector } from "react-redux";
import { Profile } from "../../store/slices/profileSlice";
import { RootState } from "../../store/store";
import { ThemeColors } from "../../theme/theme";
import { APP_FONT } from "../../theme/typography";
import MarqueeText from "../shared/MarqueeText";

interface Props {
  profile: Profile;
  theme: ThemeColors;
}

export default function ProfileStats({ profile, theme }: Props) {
  const styles = createStyles(theme);
  const allHeroes = useSelector((state: RootState) => state.heroes.data);
  const highestRank = useSelector((state: RootState) =>
    state.ranks.items.find((rank) => rank.id === profile.highest_rank_id),
  );
  const favoriteHero = allHeroes.find((hero) => hero.id === profile.tags?.main_hero_id);
  const roles = profile.tags?.roles ?? [];

  const cards = [
    { label: "أعلى تصنيف", value: highestRank?.name_ar ?? "—" },
    { label: "البطل الرئيسي", value: favoriteHero?.name?.ar ?? "—" },
    { label: "الأدوار", value: roles.length ? roles.join(" · ") : "—" },
  ];

  return (
    <View style={styles.stats}>
      {cards.map((card) => (
        <View key={card.label} style={styles.stat}>
          <Text style={styles.lbl} numberOfLines={1}>
            {card.label}
          </Text>
          <MarqueeText text={card.value} style={styles.val} />
        </View>
      ))}
    </View>
  );
}

const createStyles = (theme: ThemeColors) =>
  StyleSheet.create({
    stats: { flexDirection: "row-reverse", gap: 6 },
    stat: {
      flex: 1,
      minWidth: 0,
      backgroundColor: theme.surface,
      borderWidth: 1,
      borderColor: theme.goldBorder,
      borderRadius: 12,
      paddingHorizontal: 9,
      paddingTop: 8,
      paddingBottom: 9,
      alignItems: "flex-end",
      gap: 2,
    },
    lbl: {
      fontFamily: APP_FONT.semibold,
      fontSize: 9.5,
      lineHeight: 13,
      color: theme.textMuted,
    },
    val: {
      fontFamily: APP_FONT.bold,
      fontSize: 13,
      lineHeight: 18,
      color: theme.textHighlight,
    },
  });

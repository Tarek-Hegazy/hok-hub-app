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
    { label: "أعلى رانك", value: highestRank?.name_ar ?? "—" },
    { label: "البطل الرئيسي", value: favoriteHero?.name?.ar ?? "—" },
    { label: "الأدوار", value: roles.length ? roles.join(" · ") : "—" },
  ];

  return (
    <View style={styles.stats}>
      {cards.map((card) => (
        <View key={card.label} style={styles.stat}>
          <Text style={styles.lbl} numberOfLines={1}>{card.label}</Text>
          <Text style={styles.val} numberOfLines={1}>{card.value}</Text>
        </View>
      ))}
    </View>
  );
}

const createStyles = (theme: ThemeColors) =>
  StyleSheet.create({
    stats: { flexDirection: "row", gap: 8 },
    stat: {
      flex: 1,
      minWidth: 0,
      backgroundColor: theme.surface,
      borderWidth: 1,
      borderColor: "rgba(204,156,83,0.34)",
      borderRadius: 14,
      paddingHorizontal: 12,
      paddingTop: 11,
      paddingBottom: 12,
      alignItems: "flex-end",
      gap: 3,
    },
    lbl: {
      fontFamily: APP_FONT.semibold,
      fontSize: 10.5,
      lineHeight: 15,
      color: theme.textMuted,
    },
    val: {
      fontFamily: APP_FONT.bold,
      fontSize: 16,
      lineHeight: 23,
      color: theme.textHighlight,
    },
  });

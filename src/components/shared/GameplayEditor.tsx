// src/components/shared/GameplayEditor.tsx

import React, { useState, useMemo, useEffect } from "react";
import { View, Text, StyleSheet, TouchableOpacity, FlatList, TextInput, Image } from "react-native";
import ToastAwareModal from "./ToastAwareModal";
import { SafeAreaView } from "react-native-safe-area-context";
import { useTheme } from "../../context/ThemeContext";
import { APP_FONT, TYPOGRAPHY } from "../../theme/typography";
import { ThemeColors } from "../../theme/theme";
import { useSelector } from "react-redux";
import { RootState } from "../../store/store";
import { Hero } from "../../store/slices/heroesSlice";
import RankBadge from "./RankBadge";
import { HokRank } from "../../constants/ranks";
import { useBottomSafeAreaPadding } from "../../hooks/useBottomSafeAreaPadding";

const ROLES = ["مدرع", "مقاتل", "سفاح", "ساحر", "رامي", "داعم"];
export const GAMEPLAY_ROLE_OPTIONS = ROLES;

interface Props {
  initialHero: Hero | null;
  initialRoles: string[];
  initialHighestRankId: string | null;
  onSelectionChange: (data: {
    hero: Hero | null;
    roles: string[];
    highestRankId: string | null;
  }) => void;
}

export default function GameplayEditor({
  initialHero,
  initialRoles,
  initialHighestRankId,
  onSelectionChange,
}: Props) {
  const { theme } = useTheme();
  const bottomSafeAreaPadding = useBottomSafeAreaPadding();
  const styles = useMemo(() => createStyles(theme), [theme]);

  const allHeroes = useSelector((state: RootState) => state.heroes.data);
  const ranks = useSelector((state: RootState) => state.ranks.items);

  const [selectedHero, setSelectedHero] = useState<Hero | null>(initialHero);
  const [selectedRoles, setSelectedRoles] = useState<string[]>(initialRoles);
  const [selectedRankId, setSelectedRankId] = useState<string | null>(initialHighestRankId);
  const [isHeroListVisible, setHeroListVisible] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");

  useEffect(() => {
    setSelectedHero(initialHero);
    setSelectedRoles(initialRoles);
    setSelectedRankId(initialHighestRankId);
  }, [initialHero, initialRoles, initialHighestRankId]);

  useEffect(() => {
    const selectedRank = ranks.find(
      (rank) => rank.id === selectedRankId || rank.rank_key === selectedRankId,
    );
    if (selectedRank && selectedRank.id !== selectedRankId) {
      setSelectedRankId(selectedRank.id);
    }
  }, [ranks, selectedRankId]);

  useEffect(() => {
    onSelectionChange({ hero: selectedHero, roles: selectedRoles, highestRankId: selectedRankId });
    // onSelectionChange prop جاي من الأب ومش مضمون إنه متغلّف في useCallback؛
    // إضافته هنا تعني إعادة إرسال التحديث كل رندر.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedHero, selectedRoles, selectedRankId]);

  const handleSelectRank = (rank: HokRank) => {
    setSelectedRankId((current) => (current === rank.id ? null : rank.id));
  };

  const handleSelectRole = (role: string) => {
    setSelectedRoles((prev) =>
      prev.includes(role)
        ? prev.filter((r) => r !== role)
        : prev.length < 2
          ? [...prev, role]
          : prev,
    );
  };

  const filteredHeroes = useMemo(
    () =>
      allHeroes.filter((hero) =>
        (hero.name?.ar || hero.name?.en || "").toLowerCase().includes(searchQuery.toLowerCase()),
      ),
    [allHeroes, searchQuery],
  );

  return (
    <>
      <Text style={styles.label}>بطلك المفضل؟</Text>
      <TouchableOpacity style={styles.selectorBox} onPress={() => setHeroListVisible(true)}>
        <Text style={styles.selectorText}>
          {selectedHero ? selectedHero.name?.ar : "اختر بطل..."}
        </Text>
      </TouchableOpacity>

      <Text style={styles.label}>أدوارك المفضلة؟ (اختر حتى 2)</Text>
      <View style={styles.rolesContainer}>
        {ROLES.map((role) => (
          <TouchableOpacity
            key={role}
            style={[styles.roleChip, selectedRoles.includes(role) && styles.roleChipSelected]}
            onPress={() => handleSelectRole(role)}
          >
            <Text
              style={[
                styles.roleChipText,
                selectedRoles.includes(role) && styles.roleChipTextSelected,
              ]}
            >
              {role}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      <Text style={styles.label}>أعلى تصنيف وصلت إليه</Text>
      <View style={styles.ranksContainer}>
        {ranks.map((rank) => {
          const selected = selectedRankId === rank.id;
          return (
            <TouchableOpacity
              key={rank.id}
              accessibilityRole="button"
              accessibilityState={{ selected }}
              style={[styles.rankCard, selected && styles.rankCardSelected]}
              onPress={() => handleSelectRank(rank)}
            >
              <RankBadge rank={rank} size={30} />
              <Text style={[styles.rankText, selected && styles.rankTextSelected]}>
                {rank.name_ar}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>

      <ToastAwareModal
        visible={isHeroListVisible}
        animationType="slide"
        onRequestClose={() => setHeroListVisible(false)}
      >
        <SafeAreaView
          edges={["top"]}
          style={[
            styles.heroListContainer,
            { backgroundColor: theme.background, paddingBottom: bottomSafeAreaPadding },
          ]}
        >
          <TextInput
            style={styles.searchInput}
            placeholder="ابحث عن بطل..."
            value={searchQuery}
            onChangeText={setSearchQuery}
            placeholderTextColor={theme.textSecondary}
          />
          <FlatList
            data={filteredHeroes}
            keyExtractor={(item) => item.id}
            showsVerticalScrollIndicator
            keyboardShouldPersistTaps="handled"
            nestedScrollEnabled
            contentContainerStyle={{ paddingBottom: bottomSafeAreaPadding }}
            renderItem={({ item }) => (
              <TouchableOpacity
                style={styles.heroListItem}
                onPress={() => {
                  setSelectedHero(item);
                  setHeroListVisible(false);
                  setSearchQuery("");
                }}
              >
                <Image source={{ uri: item.image_url || undefined }} style={styles.heroIcon} />
                <Text style={styles.heroName}>{item.name?.ar}</Text>
              </TouchableOpacity>
            )}
          />
        </SafeAreaView>
      </ToastAwareModal>
    </>
  );
}

const createStyles = (theme: ThemeColors) =>
  StyleSheet.create({
    label: {
      ...TYPOGRAPHY.h4,
      color: theme.textSecondary,
      marginBottom: 10,
      textAlign: "right",
      writingDirection: "rtl",
    },
    selectorBox: {
      width: "100%",
      height: 50,
      backgroundColor: theme.surface,
      borderRadius: 4,
      paddingHorizontal: 15,
      borderWidth: 1,
      borderColor: theme.border,
      justifyContent: "center",
      marginBottom: 30,
    },
    selectorText: {
      ...TYPOGRAPHY.body,
      color: theme.textPrimary,
      textAlign: "right",
      writingDirection: "rtl",
    },
    rolesContainer: {
      flexDirection: "row-reverse",
      flexWrap: "wrap",
      justifyContent: "center",
    },
    roleChip: {
      paddingVertical: 8,
      paddingHorizontal: 16,
      borderRadius: 20,
      backgroundColor: theme.surface,
      borderWidth: 1,
      borderColor: theme.border,
      margin: 5,
    },
    roleChipSelected: {
      backgroundColor: theme.selectedFill,
      borderColor: theme.primary,
    },
    roleChipText: { ...TYPOGRAPHY.caption, color: theme.textPrimary },
    // A filled chip needs the on-primary label; textPrimary is near-black in the
    // light theme and disappears on the gold fill.
    roleChipTextSelected: { color: theme.onSelectedFill },
    ranksContainer: {
      flexDirection: "row-reverse",
      flexWrap: "wrap",
      justifyContent: "center",
      marginBottom: 18,
    },
    rankCard: {
      width: "46%",
      minHeight: 62,
      flexDirection: "row-reverse",
      alignItems: "center",
      justifyContent: "center",
      gap: 5,
      paddingHorizontal: 6,
      paddingVertical: 8,
      margin: 4,
      borderRadius: 14,
      borderWidth: 1,
      borderColor: theme.border,
      backgroundColor: theme.surface,
    },
    rankCardSelected: {
      borderColor: theme.primary,
      backgroundColor: theme.surfaceElevated,
    },
    rankText: {
      ...TYPOGRAPHY.caption,
      color: theme.textPrimary,
      flexShrink: 1,
      textAlign: "center",
    },
    rankTextSelected: { color: theme.primary },
    heroListContainer: { flex: 1, padding: 20 },
    searchInput: {
      fontFamily: APP_FONT.regular,
      width: "100%",
      height: 50,
      backgroundColor: theme.surface,
      borderRadius: 4,
      paddingHorizontal: 15,
      borderWidth: 1,
      borderColor: theme.border,
      color: theme.textPrimary,
      marginBottom: 15,
      textAlign: "right",
    },
    heroListItem: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: 10,
      paddingVertical: 10,
      borderBottomWidth: 1,
      borderBottomColor: theme.border,
    },
    heroIcon: { width: 40, height: 40, borderRadius: 20 },
    heroName: { ...TYPOGRAPHY.body, color: theme.textPrimary, marginRight: 15 },
  });

import React, { useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { useNavigation } from "@react-navigation/native";
import { Ionicons } from "@expo/vector-icons";
import { useSelector } from "react-redux";
import { formatNumber } from "../../utils/formatNumber";
import ScreenContainer from "../../components/shared/ScreenContainer";
import ShareFloatingButton from "../../components/share/ShareFloatingButton";
import SharePosterModal from "../../share/SharePosterModal";
import { useSharePoster } from "../../share/useSharePoster";
import { AppNavigationProp } from "../../navigation/types";
import { RootState } from "../../store/store";
import { useNetworkStatus } from "../../hooks/useNetworkStatus";
import NoInternetState from "../../components/shared/NoInternetState";
import { supabase } from "../../lib/supabaseClient";
import { ThemeColors } from "../../theme/theme";
import { TYPOGRAPHY } from "../../theme/typography";
import { RADIUS, SPACING } from "../../theme/layout";
import { useTheme } from "../../context/ThemeContext";
import { HERO_VOTE_ROLES, normalizeHeroVoteRoleKey } from "../../services/heroVoting";
import { localizedText } from "../../components/heroes/heroData";
import ImageWithFallback from "../../components/shared/ImageWithFallback";

interface LeaderboardRow {
  role_key?: string;
  hero_id: string;
  vote_count?: number;
  votes?: number;
  votes_count?: number;
  total_votes?: number;
  hero_name?: string;
  image_url?: string;
  full_image_url?: string;
}

interface LeaderboardPayload {
  overall_top: LeaderboardRow | null;
  by_role: Record<string, LeaderboardRow[]>;
}

function normalizeLeaderboard(data: unknown): LeaderboardPayload {
  if (!data || typeof data !== "object" || Array.isArray(data)) {
    return { overall_top: null, by_role: {} };
  }
  const payload = data as Record<string, unknown>;
  const toRow = (value: unknown, roleKey?: string): LeaderboardRow | null => {
    if (!value || typeof value !== "object" || Array.isArray(value)) return null;
    const row = value as Record<string, unknown>;
    const nestedHero =
      row.hero && typeof row.hero === "object" ? (row.hero as Record<string, unknown>) : null;
    const heroId = row.hero_id ?? row.id ?? nestedHero?.id;
    if (heroId == null) return null;
    const count =
      row.votes_count ?? row.total_votes ?? row.vote_count ?? row.votes ?? row.vote_total ?? 0;
    return {
      hero_id: String(heroId),
      role_key: String(row.role_key ?? roleKey ?? ""),
      vote_count: Number(count) || 0,
      hero_name: String(row.hero_name ?? nestedHero?.name ?? "") || undefined,
      image_url:
        typeof (row.image_url ?? nestedHero?.image_url) === "string"
          ? String(row.image_url ?? nestedHero?.image_url)
          : undefined,
      full_image_url:
        typeof (row.full_image_url ?? nestedHero?.full_image_url) === "string"
          ? String(row.full_image_url ?? nestedHero?.full_image_url)
          : undefined,
    };
  };
  const overallRaw = Array.isArray(payload.overall_top)
    ? payload.overall_top[0]
    : payload.overall_top;
  const overallTop = toRow(overallRaw);
  const roleRows: Record<string, LeaderboardRow[]> = {};
  const byRoleRaw = payload.by_role;
  if (Array.isArray(byRoleRaw)) {
    byRoleRaw.forEach((entry) => {
      if (!entry || typeof entry !== "object") return;
      const roleEntry = entry as Record<string, unknown>;
      const roleKey = String(roleEntry.role_key ?? "");
      const nestedRows = roleEntry.heroes ?? roleEntry.top_heroes ?? roleEntry.rows;
      const values = Array.isArray(nestedRows) ? nestedRows : [entry];
      const normalizedRoleKey = normalizeHeroVoteRoleKey(roleKey) ?? roleKey;
      roleRows[normalizedRoleKey] = values
        .map((row) => toRow(row, normalizedRoleKey))
        .filter((row): row is LeaderboardRow => row !== null);
    });
  } else if (byRoleRaw && typeof byRoleRaw === "object") {
    Object.entries(byRoleRaw as Record<string, unknown>).forEach(([roleKey, value]) => {
      const values = Array.isArray(value)
        ? value
        : value && typeof value === "object"
          ? (() => {
              const record = value as Record<string, unknown>;
              const nested = record.heroes ?? record.top_heroes ?? record.rows;
              return Array.isArray(nested) ? nested : [value];
            })()
          : [];
      const normalizedRoleKey = normalizeHeroVoteRoleKey(roleKey) ?? roleKey;
      roleRows[normalizedRoleKey] = values
        .map((row) => toRow(row, normalizedRoleKey))
        .filter((row): row is LeaderboardRow => row !== null);
    });
  }
  return { overall_top: overallTop, by_role: roleRows };
}

export default function HeroRankingScreen() {
  const session = useSelector((state: RootState) => state.auth.session);
  const { theme } = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);
  const navigation = useNavigation<AppNavigationProp>();
  const isConnected = useNetworkStatus();
  const heroes = useSelector((state: RootState) => state.heroes.data);
  const [leaderboard, setLeaderboard] = useState<LeaderboardPayload>({
    overall_top: null,
    by_role: {},
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [expandedRole, setExpandedRole] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    if (isConnected !== true) {
      setError("يلزم الاتصال بالإنترنت لعرض ترتيب التصويت.");
      setLoading(false);
      return () => {
        active = false;
      };
    }
    setLoading(true);
    void (async () => {
      try {
        const { data, error: rpcError } = await supabase.rpc("get_hero_voting_leaderboard", {
          p_top_n: 10,
        });
        if (!active) return;
        if (rpcError) throw rpcError;
        setLeaderboard(normalizeLeaderboard(data));
        setError(null);
      } catch (fetchError) {
        if (!active) return;
        console.warn("تعذر تحميل ترتيب تصويت الأبطال:", fetchError);
        setError("تعذر تحميل ترتيب الأبطال الآن. حاول مرة أخرى.");
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [isConnected]);

  const rankedByRole = useMemo(
    () =>
      Object.fromEntries(
        HERO_VOTE_ROLES.map((role) => [
          role.key,
          (leaderboard.by_role[role.key] ?? [])
            .sort(
              (a, b) => Number(b.vote_count ?? b.votes ?? 0) - Number(a.vote_count ?? a.votes ?? 0),
            )
            .slice(0, 5),
        ]),
      ) as Record<string, LeaderboardRow[]>,
    [leaderboard.by_role],
  );

  const overallWinner = leaderboard.overall_top;
  const overallVoteCount = Number(
    overallWinner?.votes_count ??
      overallWinner?.total_votes ??
      overallWinner?.vote_count ??
      overallWinner?.votes ??
      0,
  );
  const hasRoleVotes = Object.values(leaderboard.by_role).some((roleRows) => roleRows.length > 0);
  const hasNoVotes = overallVoteCount <= 0 || !hasRoleVotes;

  const getHero = (row: LeaderboardRow) => heroes.find((item) => item.id === row.hero_id);
  const getName = (row: LeaderboardRow) => {
    const hero = getHero(row);
    return hero ? localizedText(hero.name, row.hero_name || "بطل") : row.hero_name || "بطل";
  };
  // مشاركة ترتيب الأبطال كبوستر.
  const share = useSharePoster({
    title: "ترتيب الأبطال",
    subtitle: "تصويت المجتمع في هوك هاب",
    tagline: "جرّب ترتيب الأبطال من تطبيق هوك هاب",
  });

  const getHeroImage = (row: LeaderboardRow) => {
    const hero = getHero(row);
    return row.image_url || hero?.image_url || row.full_image_url || hero?.full_image_url;
  };

  return (
    // من غير "top": الهيدر الأصلي بتاع الـnavigator حجز مساحة شريط الحالة
    // خلاص، فكانت بتتحجز تاني وبتعمل فراغ كبير تحت الهيدر. نفس اللي بتعمله
    // HeroesListScreen وHeroDetailScreen.
    <ScreenContainer withImage edges={["left", "right", "bottom"]}>
      <View
        ref={share.contentRef}
        collapsable={false}
        onLayout={share.onContentLayout}
        style={{ flex: 1 }}
      >
        <ScrollView contentContainerStyle={styles.content}>
          {/* العنوان موجود أصلاً في هيدر الراوت (StackNavigator: title «ترتيب الأبطال»)،
            فكتير كان بيظهر مرتين فوق بعض. بنسيب السطر التوضيحي بس. */}
          <View style={styles.heading}>
            <Text style={styles.subtitle}>تصويت المجتمع لأفضل الأبطال في كل دور</Text>
          </View>
          {loading ? (
            <ActivityIndicator color={theme.primary} size="large" style={styles.loader} />
          ) : null}
          {!loading && error ? (
            isConnected === false ? (
              <NoInternetState />
            ) : (
              <Text style={styles.message}>{error}</Text>
            )
          ) : null}
          {!loading && !error && !hasNoVotes && overallWinner ? (
            <View style={styles.overallCard}>
              <Ionicons name="trophy" size={30} color={theme.primary} />
              <Text style={styles.overallLabel}>أفضل بطل على الإطلاق</Text>
              <ImageWithFallback
                uri={getHeroImage(overallWinner)}
                style={styles.overallAvatar}
                contentFit="cover"
              />
              <Text style={styles.overallName}>{getName(overallWinner)}</Text>
              <Text style={styles.voteCount}>{formatNumber(overallVoteCount)} صوت</Text>
            </View>
          ) : null}
          {!loading && !error && hasNoVotes ? (
            <Text style={styles.message}>
              لا توجد أصوات مسجلة بعد — ابدأ بالتصويت لأبطالك المفضلين!
            </Text>
          ) : null}
          {!loading && !error
            ? HERO_VOTE_ROLES.map((role) => {
                const rows = rankedByRole[role.key] ?? [];
                const top = rows[0];
                const expanded = expandedRole === role.key;
                return (
                  <View key={role.key} style={styles.section}>
                    <TouchableOpacity
                      style={styles.sectionHeader}
                      activeOpacity={0.8}
                      onPress={() => setExpandedRole(expanded ? null : role.key)}
                    >
                      <View style={styles.sectionHeaderText}>
                        <Text style={styles.sectionTitle}>{role.title}</Text>
                        {top ? (
                          <Text numberOfLines={1} style={styles.topHeroText}>
                            {getName(top)} ·{" "}
                            {formatNumber(
                              Number(
                                top.votes_count ??
                                  top.total_votes ??
                                  top.vote_count ??
                                  top.votes ??
                                  0,
                              ),
                            )}{" "}
                            صوت
                          </Text>
                        ) : (
                          <Text style={styles.topHeroText}>لا يوجد حتى الآن</Text>
                        )}
                      </View>
                      {top ? (
                        <ImageWithFallback
                          uri={getHeroImage(top)}
                          style={styles.rankAvatar}
                          contentFit="cover"
                        />
                      ) : null}
                      <Ionicons
                        name={expanded ? "chevron-up" : "chevron-down"}
                        size={20}
                        color={theme.primary}
                      />
                    </TouchableOpacity>
                    {expanded ? (
                      rows.length ? (
                        rows.map((row, index) => (
                          <View key={`${role.key}-${row.hero_id}`} style={styles.rankRow}>
                            <Text style={styles.rankNumber}>{index + 1}</Text>
                            <ImageWithFallback
                              uri={getHeroImage(row)}
                              style={styles.rankAvatar}
                              contentFit="cover"
                            />
                            <Text numberOfLines={1} style={styles.heroName}>
                              {getName(row)}
                            </Text>
                            <Text style={styles.voteCount}>
                              {formatNumber(
                                Number(
                                  row.votes_count ??
                                    row.total_votes ??
                                    row.vote_count ??
                                    row.votes ??
                                    0,
                                ),
                              )}{" "}
                              صوت
                            </Text>
                          </View>
                        ))
                      ) : (
                        <Text style={styles.empty}>
                          لا يوجد حتى الآن — كن أول من يصوّت في هذا الدور.
                        </Text>
                      )
                    ) : null}
                  </View>
                );
              })
            : null}
          {/* الزائر مش قادر يصوّت (التصويت مربوط بالحساب)، فبدل ما الزرار يقول
            «صوّت الآن» ويوديه شاشة مش هيعرف يصوّت فيها، بنقوله الحقيقة. */}
          {session ? (
            <TouchableOpacity
              style={styles.voteNow}
              onPress={() => navigation.navigate("HeroesList")}
            >
              <Ionicons name="heart" size={20} color={theme.onPrimaryFill} />
              <Text style={styles.voteNowText}>صوّت الآن</Text>
            </TouchableOpacity>
          ) : (
            <TouchableOpacity
              style={styles.voteNow}
              onPress={() => navigation.navigate("Auth" as never)}
            >
              <Ionicons name="log-in-outline" size={20} color={theme.onPrimaryFill} />
              <Text style={styles.voteNowText}>سجّل دخول عشان تصوّت</Text>
            </TouchableOpacity>
          )}
        </ScrollView>
      </View>
      <ShareFloatingButton onPress={share.capture} busy={share.preparing} />
      <SharePosterModal data={share.posterData} onClose={share.closePoster} />
    </ScreenContainer>
  );
}

const createStyles = (theme: ThemeColors) =>
  StyleSheet.create({
    // نفس فراغ «عن التطبيق» تحت الهيدر: ٨ فوق بدل ١٦.
    content: {
      paddingHorizontal: SPACING.lg,
      paddingTop: SPACING.sm,
      paddingBottom: SPACING.xxl,
      gap: SPACING.md,
    },
    heading: { alignItems: "center", marginBottom: SPACING.sm },
    title: { ...TYPOGRAPHY.h2, color: theme.textPrimary, textAlign: "center" },
    subtitle: {
      ...TYPOGRAPHY.caption,
      color: theme.textSecondary,
      textAlign: "center",
      marginTop: SPACING.xs,
    },
    loader: { marginVertical: SPACING.xxl },
    message: {
      ...TYPOGRAPHY.body,
      color: theme.textSecondary,
      textAlign: "center",
      marginVertical: SPACING.xl,
    },
    overallCard: {
      alignItems: "center",
      padding: SPACING.xl,
      gap: SPACING.sm,
      borderRadius: RADIUS.lg,
      backgroundColor: theme.surfaceElevated,
      borderColor: theme.primary,
      borderWidth: 1,
    },
    overallAvatar: {
      width: 76,
      height: 76,
      borderRadius: 38,
      overflow: "hidden",
      borderWidth: 2,
      borderColor: theme.primary,
    },
    overallLabel: { ...TYPOGRAPHY.h4, color: theme.primary, textAlign: "center" },
    overallName: { ...TYPOGRAPHY.h2, color: theme.textPrimary, textAlign: "center" },
    section: {
      padding: SPACING.md,
      borderRadius: RADIUS.md,
      backgroundColor: theme.surface,
      borderWidth: 1,
      borderColor: theme.border,
      gap: SPACING.sm,
    },
    sectionTitle: { ...TYPOGRAPHY.h4, color: theme.textPrimary, textAlign: "right" },
    sectionHeader: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: SPACING.sm,
      minHeight: 48,
    },
    sectionHeaderText: { flex: 1, alignItems: "flex-end", gap: 2 },
    topHeroText: { ...TYPOGRAPHY.bodySmall, color: theme.textSecondary, textAlign: "right" },
    rankRow: { flexDirection: "row-reverse", alignItems: "center", gap: SPACING.sm, minHeight: 42 },
    rankAvatar: {
      width: 36,
      height: 36,
      borderRadius: 18,
      overflow: "hidden",
      borderWidth: 1,
      borderColor: theme.border,
    },
    rankNumber: { ...TYPOGRAPHY.button, color: theme.primary, width: 26, textAlign: "center" },
    heroName: { ...TYPOGRAPHY.body, color: theme.textPrimary, textAlign: "right", flex: 1 },
    voteCount: { ...TYPOGRAPHY.caption, color: theme.textSecondary },
    empty: { ...TYPOGRAPHY.caption, color: theme.textMuted, textAlign: "right" },
    voteNow: {
      flexDirection: "row-reverse",
      justifyContent: "center",
      alignItems: "center",
      gap: SPACING.sm,
      padding: SPACING.md,
      borderRadius: RADIUS.pill,
      backgroundColor: theme.primaryFill,
      marginTop: SPACING.sm,
    },
    voteNowText: { ...TYPOGRAPHY.button, color: theme.onPrimaryFill },
  });

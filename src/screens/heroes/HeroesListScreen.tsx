import React, { useState, useMemo, useEffect, useCallback, useRef } from "react";
import { View, StyleSheet, FlatList, Text, TouchableOpacity, RefreshControl } from "react-native";
import { useNavigation } from "@react-navigation/native";
import { useDispatch, useSelector } from "react-redux";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { AppDispatch, RootState } from "../../store/store";
import { Hero, fetchHeroes, seedHeroesFromCache } from "../../store/slices/heroesSlice";
import { CACHE_KEYS, readCache } from "../../lib/offlineCache";
import ScreenContainer from "../../components/shared/ScreenContainer";
import LoadErrorState from "../../components/shared/LoadErrorState";
import FilterControls from "../../components/shared/FilterControls";
import FilterSheetButton from "../../components/shared/FilterSheetButton";
import HeroListRow from "../../components/heroes/HeroListRow";
import ImageWithFallback from "../../components/shared/ImageWithFallback";
import HeroName from "../../components/heroes/HeroName";
import { AppNavigationProp } from "../../navigation/types";
import { TYPOGRAPHY, APP_FONT } from "../../theme/typography";
import { RADIUS } from "../../theme/layout";
import { useTheme } from "../../context/ThemeContext";
import { ThemeColors } from "../../theme/theme";
import CustomHeader from "../../components/shared/CustomHeader";
import SkeletonPlaceholder from "../../components/shared/SkeletonPlaceholder";
import TierFilter from "../../components/heroes/TierFilter";
import { decodeUnicodeEscapes, localizedText } from "../../components/heroes/heroData";
import { useNetworkStatus } from "../../hooks/useNetworkStatus";
import {
  castHeroVote,
  fetchMyHeroVotes,
  getPrimaryHeroVoteRole,
  HERO_VOTE_ROLES,
  HeroVote,
  normalizeHeroVoteRoleKey,
  parseCastHeroVoteResult,
} from "../../services/heroVoting";
import { Ionicons } from "@expo/vector-icons";
import ConfirmationModal from "../../components/shared/ConfirmationModal";
import { saveHeroesVotingRedirect } from "../../services/postAuthRedirect";

interface VotingDialog {
  title: string;
  message: string;
  primaryText: string;
  secondaryText?: string;
  onPrimary: () => void;
}

const normalizeArabic = (text: string): string => {
  if (!text) return "";
  return decodeUnicodeEscapes(text)
    .normalize("NFKC")
    .replace(/[أإآ]/g, "ا")
    .replace(/[\u064B-\u0652\u0670\u0640]/g, "");
};

const parseJsonIfNeeded = (val: unknown): unknown => {
  if (typeof val !== "string") return val;
  const trimmed = val.trim();
  if (!trimmed.startsWith("{") && !trimmed.startsWith("[")) return val;
  try {
    return JSON.parse(trimmed);
  } catch {
    return val;
  }
};

const extractRoleValues = (rawRole: unknown): string[] => {
  const role = parseJsonIfNeeded(rawRole);
  if (!role) return [];

  if (Array.isArray(role)) {
    return role
      .map((item: unknown) => {
        if (typeof item === "string") return decodeUnicodeEscapes(item);
        if (item && typeof item === "object" && ("ar" in item || "en" in item)) {
          return localizedText(item);
        }
        return "";
      })
      .filter((v): v is string => Boolean(v));
  }

  if (typeof role === "object") {
    const roleObj = role as { ar?: unknown; all?: unknown };
    if (typeof roleObj.ar === "string" && roleObj.ar.trim())
      return [decodeUnicodeEscapes(roleObj.ar)];
    return Array.isArray(roleObj.all)
      ? roleObj.all
          .filter((value): value is string => typeof value === "string" && !!value.trim())
          .map((value) => decodeUnicodeEscapes(value))
      : [];
  }

  return [];
};

const extractLaneValues = (rawLane: unknown): string[] => {
  const lane = parseJsonIfNeeded(rawLane);
  if (!lane) return [];

  if (Array.isArray(lane)) {
    return lane
      .map((item: unknown) => {
        if (typeof item === "string") return decodeUnicodeEscapes(item);
        if (item && typeof item === "object" && ("ar" in item || "en" in item)) {
          return localizedText(item);
        }
        return "";
      })
      .filter((v): v is string => Boolean(v));
  }

  if (typeof lane === "object" && ("ar" in lane || "en" in lane)) {
    const laneLabel = localizedText(lane);
    return laneLabel ? [laneLabel] : [];
  }

  return [];
};

const getUniqueValues = (items: Hero[], key: "role" | "lane"): string[] => {
  const values = items.flatMap((item) =>
    key === "role" ? extractRoleValues(item.role) : extractLaneValues(item.lane),
  );
  return [...new Set(values)];
};

export default function HeroesListScreen() {
  const { theme } = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);
  const navigation = useNavigation<AppNavigationProp>();

  const [searchQuery, setSearchQuery] = useState("");
  const [selectedRole, setSelectedRole] = useState<string | null>(null);
  const [selectedLane, setSelectedLane] = useState<string | null>(null);
  // سحب لتحت = تحديث قايمة الأبطال من الشبكة (نفس سلوك شاشة التحديثات).
  const [refreshing, setRefreshing] = useState(false);
  const [selectedTier, setSelectedTier] = useState<string | null>(null);
  const [userVotes, setUserVotes] = useState<HeroVote[]>([]);
  const [isSubmittingVote, setIsSubmittingVote] = useState(false);
  const [votingDialog, setVotingDialog] = useState<VotingDialog | null>(null);
  const [showVoteTip, setShowVoteTip] = useState(false);
  const [tipChecked, setTipChecked] = useState(false);
  const [compact, setCompact] = useState(false);
  const [expandedHeroId, setExpandedHeroId] = useState<string | null>(null);
  const isConnected = useNetworkStatus();
  const dispatch = useDispatch<AppDispatch>();

  const { data: allHeroes, status } = useSelector((state: RootState) => state.heroes);

  // كاش-فيرست: لو الستور فاضي (redux-persist ماكتبش أو لسه بيقرا) بنقرا
  // القايمة الخفيفة من الكاش المحلي — الأبطال حاجة أوفلاين، فمينفعش الشاشة
  // تقول «اتصل بالإنترنت» وفيه داتا محفوظة.
  useEffect(() => {
    if (allHeroes.length > 0) return;
    let alive = true;
    void readCache<Hero[]>(CACHE_KEYS.heroesList).then((cached) => {
      if (alive && cached?.length) dispatch(seedHeroesFromCache(cached));
    });
    return () => {
      alive = false;
    };
  }, [allHeroes.length, dispatch]);
  // صور الأبطال: القايمة اللي على الجهاز ممكن تكون من نسخة قديمة من غير روابط
  // الصور، وساعتها الشاشة كانت بتفضل من غير أي صورة للأبد. هنا بنصلّحها مرة
  // واحدة في الجلسة: لو فيه أبطال بلا رابط صورة والنت موجود، بنجيب القايمة مرة
  // واحدة والكاش بيتكتب من جديد بالروابط.
  const refreshedMissingImages = useRef(false);
  useEffect(() => {
    if (refreshedMissingImages.current) return;
    if (isConnected !== true || allHeroes.length === 0) return;
    const missing = allHeroes.filter((hero) => !hero.image_url).length;
    if (missing === 0) return;
    refreshedMissingImages.current = true;
    void dispatch(fetchHeroes(null));
  }, [allHeroes, isConnected, dispatch]);

  const session = useSelector((state: RootState) => state.auth.session);

  useEffect(() => {
    if (isConnected !== true || tipChecked) return;
    AsyncStorage.getItem("heroes-voting-tip-dismissed")
      .then((dismissed) => {
        if (!dismissed) setShowVoteTip(true);
        setTipChecked(true);
      })
      .catch(() => setTipChecked(true));
  }, [isConnected, tipChecked]);

  useEffect(() => {
    let active = true;
    if (!session?.user.id || isConnected !== true) {
      setUserVotes([]);
      return () => {
        active = false;
      };
    }
    fetchMyHeroVotes(session.user.id)
      .then((rows) => {
        if (active) setUserVotes(rows);
      })
      .catch((error: unknown) => {
        console.warn("تعذر تحميل تصويتات الأبطال:", error);
      });
    return () => {
      active = false;
    };
  }, [session?.user.id, isConnected]);

  const dismissVoteTip = useCallback(() => {
    setShowVoteTip(false);
    void AsyncStorage.setItem("heroes-voting-tip-dismissed", "true").catch(() => undefined);
  }, []);

  const showVotingMessage = useCallback((title: string, message: string) => {
    setVotingDialog({ title, message, primaryText: "حسنًا", onPrimary: () => undefined });
  }, []);

  const handleVote = useCallback(
    async (hero: Hero) => {
      if (isSubmittingVote) return;
      if (!session?.user.id) {
        setVotingDialog({
          title: "تسجيل الدخول مطلوب",
          message: "يجب تسجيل الدخول أولاً للتصويت لأبطالك المفضلين",
          primaryText: "تسجيل الدخول",
          secondaryText: "إلغاء",
          onPrimary: () => {
            void saveHeroesVotingRedirect()
              .catch((error: unknown) =>
                console.warn("تعذر حفظ وجهة العودة بعد تسجيل الدخول:", error),
              )
              .finally(() => navigation.navigate("Auth"));
          },
        });
        return;
      }
      if (isConnected !== true) {
        showVotingMessage(
          "يتطلب التصويت اتصالًا",
          "يحتاج التصويت إلى اتصال بالإنترنت. يمكنك متابعة تصفح الأبطال دون اتصال.",
        );
        return;
      }
      const roleKey = getPrimaryHeroVoteRole(hero);
      const roleInfo = HERO_VOTE_ROLES.find((role) => role.key === roleKey);
      if (!roleInfo) {
        showVotingMessage("تعذر التصويت", "لم نتمكن من تحديد الدور الأساسي لهذا البطل.");
        return;
      }
      const resolvedRoleKey = roleInfo.key;

      const submit = async (confirmSwitch: boolean) => {
        setIsSubmittingVote(true);
        try {
          const { data, error } = await castHeroVote(hero.id, confirmSwitch);
          if (error) {
            showVotingMessage("تعذر تسجيل التصويت", error.message);
            return;
          }
          const response = parseCastHeroVoteResult(data);
          if (!response) {
            showVotingMessage(
              "تعذر تسجيل التصويت",
              "لم يصل رد صالح من خدمة التصويت. حاول مرة أخرى.",
            );
            return;
          }
          const code = response.code;
          if (code === "CONFIRM_SWITCH_REQUIRED") {
            setVotingDialog({
              title: roleInfo.title,
              message: `لديك تصويت سابق في فئة ${roleInfo.title}. هل تريد نقل تصويتك إلى ${localizedText(hero.name, "هذا البطل")}؟`,
              primaryText: "تأكيد التغيير",
              secondaryText: "إلغاء",
              onPrimary: () => {
                void submit(true);
              },
            });
            return;
          }
          if (code === "COOLDOWN_24H") {
            showVotingMessage(
              "مهلة تغيير التصويت",
              response.message || `يمكنك تغيير تصويتك في فئة ${roleInfo.title} بعد مرور 24 ساعة.`,
            );
            return;
          }
          if (!response.ok) {
            showVotingMessage(
              "تعذر تسجيل التصويت",
              response.message || "حدث خطأ أثناء إرسال التصويت.",
            );
            return;
          }
          const responseRoleKey = normalizeHeroVoteRoleKey(response.role_key) ?? resolvedRoleKey;
          const votedHeroId = response.hero_id ?? hero.id;
          setUserVotes((current) => [
            ...current.filter((vote) => vote.role_key.toLowerCase() !== responseRoleKey),
            { role_key: responseRoleKey, hero_id: votedHeroId },
          ]);
        } catch (error) {
          console.warn("تعذر تسجيل تصويت البطل:", error);
          showVotingMessage("تعذر تسجيل التصويت", "حدث خطأ أثناء إرسال التصويت. حاول مرة أخرى.");
        } finally {
          setIsSubmittingVote(false);
        }
      };

      await submit(false);
    },
    [isConnected, session?.user.id, navigation, showVotingMessage, isSubmittingVote],
  );

  const roles = useMemo(() => getUniqueValues(allHeroes, "role"), [allHeroes]);
  const lanes = useMemo(() => getUniqueValues(allHeroes, "lane"), [allHeroes]);
  const tiers = useMemo(() => {
    const values = allHeroes
      .map((hero) => decodeUnicodeEscapes(hero.tier))
      .filter((tier): tier is string => Boolean(tier));

    const tierOrder = ["S", "A", "B", "C"];
    return [...new Set(values)].sort((a, b) => {
      const aIndex = tierOrder.indexOf(a.trim().toUpperCase());
      const bIndex = tierOrder.indexOf(b.trim().toUpperCase());
      return (aIndex < 0 ? tierOrder.length : aIndex) - (bIndex < 0 ? tierOrder.length : bIndex);
    });
  }, [allHeroes]);

  const filteredHeroes = useMemo(() => {
    let heroes = allHeroes;
    if (selectedRole) {
      heroes = heroes.filter((hero) => extractRoleValues(hero.role).includes(selectedRole));
    }
    if (selectedLane) {
      heroes = heroes.filter((hero) => extractLaneValues(hero.lane).includes(selectedLane));
    }
    if (searchQuery.trim() !== "") {
      const normalizedQuery = normalizeArabic(searchQuery.toLowerCase().trim());
      heroes = heroes.filter(
        (hero) =>
          normalizeArabic(localizedText(hero.name, "")).toLowerCase().includes(normalizedQuery) ||
          normalizeArabic(decodeUnicodeEscapes(hero.name?.en))
            .toLowerCase()
            .includes(normalizedQuery),
      );
    }
    if (selectedTier) {
      heroes = heroes.filter((hero) => decodeUnicodeEscapes(hero.tier) === selectedTier);
    }
    return heroes;
  }, [allHeroes, searchQuery, selectedRole, selectedLane, selectedTier]);

  // صفوف العرض المربّع (٤ في الصف) — محسوبة مرة واحدة عشان الـFlatList
  // يرسم اللي على الشاشة بس.
  // القايمة بتتحمّل على دفعات: أول ٢٤، وكل ما تنزل بتزيد ٢٤ — بدل رسم كل
  // الأبطال مرة واحدة على أول رسم.
  const [visibleCount, setVisibleCount] = useState(24);
  useEffect(() => {
    setVisibleCount(24);
  }, [filteredHeroes.length]);
  const shownHeroes = useMemo(
    () => filteredHeroes.slice(0, visibleCount),
    [filteredHeroes, visibleCount],
  );
  const loadMore = () => {
    setVisibleCount((count) =>
      count >= filteredHeroes.length ? count : Math.min(count + 24, filteredHeroes.length),
    );
  };

  const heroRows = useMemo(() => {
    const rows: Hero[][] = [];
    for (let i = 0; i < shownHeroes.length; i += 4) rows.push(shownHeroes.slice(i, i + 4));
    return rows;
  }, [shownHeroes]);

  const refresh = useCallback(async () => {
    setRefreshing(true);
    try {
      await dispatch(fetchHeroes(null)).unwrap();
    } catch {
      // فشل التحديث مش بيمسح الأبطال المتخزنين — الشاشة بتفضل زي ما هي.
    } finally {
      setRefreshing(false);
    }
  }, [dispatch]);

  if (allHeroes.length === 0) {
    return (
      <ScreenContainer withImage bare>
        <CustomHeader title="الأبطال" canGoBack={navigation.canGoBack()} />
        {status === "failed" ? (
          <LoadErrorState
            message="تعذر تحميل الأبطال. حاول مرة أخرى."
            offline={isConnected === false}
            onRetry={() => void dispatch(fetchHeroes(null))}
          />
        ) : status === "succeeded" ? (
          <LoadErrorState
            message="لا توجد أبطال متاحة حاليًا."
            onRetry={() => void dispatch(fetchHeroes(null))}
          />
        ) : (
          <SkeletonPlaceholder variant="list" rows={6} />
        )}
      </ScreenContainer>
    );
  }

  return (
    <ScreenContainer withImage bare edges={["left", "right", "bottom"]}>
      <CustomHeader title="الأبطال" canGoBack={navigation.canGoBack()} />
      {showVoteTip && isConnected === true ? (
        <View style={styles.tip}>
          <Text style={styles.tipText}>اضغط على القلب بجانب أي بطل للتصويت لأفضل بطل في دوره.</Text>
          <TouchableOpacity
            accessibilityRole="button"
            accessibilityLabel="إغلاق التلميح"
            onPress={dismissVoteTip}
            style={styles.tipClose}
          >
            <Ionicons name="close" size={18} color={theme.textPrimary} />
          </TouchableOpacity>
        </View>
      ) : null}
      <ConfirmationModal
        visible={votingDialog !== null}
        title={votingDialog?.title ?? ""}
        message={votingDialog?.message ?? ""}
        confirmText={votingDialog?.primaryText ?? "حسنًا"}
        cancelText={votingDialog?.secondaryText ?? "إغلاق"}
        onConfirm={() => {
          const action = votingDialog?.onPrimary;
          setVotingDialog(null);
          action?.();
        }}
        onCancel={() => setVotingDialog(null)}
      />
      {/* صف واحد: البحث + زرار «فلترة» اللي بيفتح شيت بالأدوار والمسارات.
          الفلاتر القديمة (كل الأدوار / كل المسارات / زر المسح) اتشالت. */}
      <View style={styles.searchRow}>
        <View style={styles.searchField}>
          <FilterControls
            searchQuery={searchQuery}
            setSearchQuery={setSearchQuery}
            filters={[]}
            alwaysVisible
            showClearButton={false}
            compact
          />
        </View>
        <FilterSheetButton
          groups={[
            {
              key: "role",
              label: "الأدوار",
              options: [
                { value: null, label: "كل الأدوار" },
                ...roles.map((r) => ({ value: r, label: r })),
              ],
            },
            {
              key: "lane",
              label: "المسارات",
              options: [
                { value: null, label: "كل المسارات" },
                ...lanes.map((l) => ({ value: l, label: l })),
              ],
            },
          ]}
          values={{ role: selectedRole, lane: selectedLane }}
          onChange={(key, value) => {
            if (key === "role") setSelectedRole(value);
            if (key === "lane") setSelectedLane(value);
          }}
        />
      </View>
      <View style={styles.tierRow}>
        <View style={{ flex: 1 }}>
          <TierFilter tiers={tiers} selectedTier={selectedTier} onSelect={setSelectedTier} />
        </View>
        {/* عدّاد الأبطال: نفس شكل عدّاد شاشة المعدات، وبيتحسب من الفلتر الحالي
            (الدور + المسار + التير + البحث). */}
        <View style={styles.tierRowTail}>
          <View style={styles.countPill}>
            <Text style={styles.countText}>{filteredHeroes.length} بطل</Text>
          </View>
          <TouchableOpacity
            accessibilityRole="button"
            accessibilityLabel={compact ? "عرض الصفوف" : "عرض المربعات"}
            onPress={() => {
              setCompact((v) => !v);
              setExpandedHeroId(null);
            }}
            style={styles.viewToggle}
          >
            <Ionicons
              name={compact ? "list-outline" : "grid-outline"}
              size={17}
              color={theme.primary}
            />
          </TouchableOpacity>
        </View>
      </View>
      <View
        style={{
          flex: 1,
          minHeight: 0,
          marginHorizontal: 6,
          marginTop: 3,
          borderRadius: 20,
          overflow: "hidden",
          backgroundColor: theme.surface,
          borderWidth: 1,
          borderColor: theme.border,
        }}
      >
        {compact ? (
          <FlatList
            style={{ flex: 1, minHeight: 0 }}
            data={heroRows}
            keyExtractor={(_, index) => `row-${index}`}
            onEndReached={loadMore}
            onEndReachedThreshold={0.4}
            contentContainerStyle={styles.gridContent}
            keyboardShouldPersistTaps="handled"
            refreshControl={
              <RefreshControl
                refreshing={refreshing}
                onRefresh={refresh}
                tintColor={theme.primary}
                colors={[theme.primary]}
                progressBackgroundColor={theme.surface}
              />
            }
            // العرض المربّع: صفوف من ٤. كان ScrollView بيرسم كل الأبطال مرة
            // واحدة؛ دلوقتي بيترسم اللي على الشاشة بس.
            removeClippedSubviews
            windowSize={7}
            initialNumToRender={6}
            maxToRenderPerBatch={8}
            renderItem={({ item: row }) => (
              <View>
                <View style={styles.gridRow}>
                  {row.map((hero) => (
                    <TouchableOpacity
                      key={hero.id}
                      style={styles.square}
                      onPress={() =>
                        setExpandedHeroId((current) => (current === hero.id ? null : hero.id))
                      }
                    >
                      <ImageWithFallback
                        uri={hero.image_url}
                        style={styles.squareImg}
                        contentFit="cover"
                      />
                      <HeroName
                        hero={hero}
                        style={styles.squareName}
                        enStyle={styles.squareNameEn}
                        stacked
                        numberOfLines={1}
                      />
                    </TouchableOpacity>
                  ))}
                </View>
                {row
                  .filter((hero) => hero.id === expandedHeroId)
                  .map((hero) => (
                    <View key={`expanded-${hero.id}`} style={styles.expandedCard}>
                      <HeroListRow
                        hero={hero}
                        onVotePress={() => {
                          void handleVote(hero);
                        }}
                        isVoted={userVotes.some(
                          (vote) =>
                            vote.role_key === getPrimaryHeroVoteRole(hero) &&
                            vote.hero_id === hero.id,
                        )}
                        voteDisabled={isSubmittingVote}
                        onPress={() => navigation.navigate("HeroDetail", { heroId: hero.id })}
                      />
                    </View>
                  ))}
              </View>
            )}
          />
        ) : (
          <FlatList
            style={{ flex: 1, minHeight: 0 }}
            data={shownHeroes}
            keyExtractor={(item) => item.id}
            onEndReached={loadMore}
            onEndReachedThreshold={0.4}
            contentContainerStyle={styles.listContent}
            keyboardShouldPersistTaps="handled"
            refreshControl={
              <RefreshControl
                refreshing={refreshing}
                onRefresh={refresh}
                tintColor={theme.primary}
                colors={[theme.primary]}
                progressBackgroundColor={theme.surface}
              />
            }
            renderItem={({ item }) => (
              <HeroListRow
                hero={item}
                onVotePress={() => {
                  void handleVote(item);
                }}
                isVoted={userVotes.some(
                  (vote) =>
                    vote.role_key === getPrimaryHeroVoteRole(item) && vote.hero_id === item.id,
                )}
                voteDisabled={isSubmittingVote}
                onPress={() =>
                  navigation.navigate("HeroDetail", {
                    heroId: item.id,
                  })
                }
              />
            )}
          />
        )}
      </View>
    </ScreenContainer>
  );
}

const createStyles = (theme: ThemeColors) =>
  StyleSheet.create({
    listContent: {
      paddingTop: 4,
      paddingBottom: 24,
      flexGrow: 1,
    },

    // صف الفلاتر: التييرات على اليمين ملزوقة في نفس مارجن حقل البحث (15)،
    // وأيقونة العرض على الشمال على نفس المارجن، والفراغ بينهم في النص.
    searchRow: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: 8,
      paddingHorizontal: 15,
      marginTop: 5,
    },
    // بنلغي هوامش البحث الداخلية عشان الصف هو اللي يظبط المسافات.
    searchField: { flex: 1, marginHorizontal: -15, marginTop: -5 },
    tierRow: {
      flexDirection: "row-reverse",
      alignItems: "center",
      justifyContent: "space-between",
      paddingHorizontal: 15,
      marginTop: 4,
      // مسافة صغيرة تحت الصف عشان مايبقاش لازق في الكارت اللي تحته.
      marginBottom: 3,
    },

    viewToggle: {
      width: 34,
      height: 32,
      borderRadius: RADIUS.chip,
      borderWidth: 1,
      borderColor: theme.border,
      backgroundColor: theme.surfaceElevated,
      alignItems: "center",
      justifyContent: "center",
      // المسافة بينه وبين العدّاد بقت من marginHorizontal بتاع العدّاد.
      marginRight: 0,
    },

    // العدّاد + زرار العرض في آخر صف التير (على الشمال).
    tierRowTail: {
      flexDirection: "row-reverse",
      alignItems: "center",
    },

    // نفس عدّاد شاشة المعدات، بس بارتفاع فلتر التيير وزرار العرض بالظبط
    // (٣٢) وبمسافة متساوية على الجنبتين — عشان يبقى في نص المسافة بينهم.
    countPill: {
      flexDirection: "row-reverse",
      alignItems: "center",
      justifyContent: "center",
      height: 32,
      paddingHorizontal: 12,
      marginHorizontal: 10,
      borderRadius: 999,
      backgroundColor: theme.goldWash,
      borderWidth: 1,
      borderColor: theme.goldBorder,
    },
    countText: {
      fontFamily: APP_FONT.bold,
      fontSize: 11,
      lineHeight: 14,
      textAlign: "center",
      color: theme.goldBright,
    },

    gridContent: {
      paddingTop: 8,
      paddingBottom: 24,
    },

    gridRow: {
      flexDirection: "row-reverse",
      gap: 8,
      paddingHorizontal: 10,
      marginBottom: 8,
    },

    square: {
      flex: 1,
      alignItems: "center",
    },

    squareImg: {
      width: "100%",
      aspectRatio: 1,
      borderRadius: RADIUS.md,
    },

    squareNameEn: { fontSize: 8.5 },
    squareName: {
      width: "100%",
      textAlign: "center",
      fontSize: 10,
      fontFamily: APP_FONT.medium,
      color: theme.textSecondary,
      marginTop: 3,
      writingDirection: "rtl",
    },

    expandedCard: {
      marginHorizontal: 10,
      marginBottom: 8,
      borderWidth: 1,
      borderColor: theme.border,
      borderRadius: RADIUS.card,
      overflow: "hidden",
      backgroundColor: theme.surface,
    },

    row: {
      gap: 12,
      marginBottom: 12,
    },

    cardWrapper: {},

    resultHeader: {
      paddingHorizontal: 16,
      marginTop: 4,
      marginBottom: 10,
      flexDirection: "row-reverse",
      alignItems: "center",
      justifyContent: "space-between",
    },

    resultText: {
      ...TYPOGRAPHY.caption,
      color: theme.textSecondary,
    },

    noResultsContainer: {
      flex: 1,
      justifyContent: "center",
      alignItems: "center",
      paddingHorizontal: 30,
      paddingTop: 80,
    },

    noResultsTitle: {
      ...TYPOGRAPHY.h3,
      color: theme.textPrimary,
      marginBottom: 6,
      textAlign: "center",
    },

    noResultsText: {
      ...TYPOGRAPHY.caption,
      color: theme.textSecondary,
      textAlign: "center",
    },

    centered: {
      flex: 1,
      justifyContent: "center",
      alignItems: "center",
    },
    tip: {
      flexDirection: "row-reverse",
      alignItems: "center",
      marginHorizontal: 12,
      marginTop: 8,
      marginBottom: 4,
      // بادينج رأسي أصغر (كان ١٢ فوق وتحت) — المساحة اللي النص بياخدها كانت
      // أكبر من اللازم؛ الأفقي فضل ١٢.
      paddingVertical: 8,
      paddingHorizontal: 12,
      borderRadius: 12,
      backgroundColor: theme.surfaceElevated,
      borderWidth: 1,
      borderColor: theme.primary,
    },
    tipText: {
      ...TYPOGRAPHY.caption,
      color: theme.textPrimary,
      flex: 1,
      textAlign: "right",
    },
    tipClose: {
      width: 44,
      height: 44,
      alignItems: "center",
      justifyContent: "center",
      marginStart: 4,
    },
  });

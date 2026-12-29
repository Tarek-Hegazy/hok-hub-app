import FilterControls from "../components/shared/FilterControls";
import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  Modal,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useFocusEffect, useNavigation } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import type { RootStackParamList } from "../navigation/types";
import { subscribeReconnect } from "../lib/reconnectBus";
import { cachedFetch } from "../lib/ttlCache";
import { useSelector } from "react-redux";
import Toast from "react-native-toast-message";
import ScreenContainer from "../components/shared/ScreenContainer";
import ImageWithFallback from "../components/shared/ImageWithFallback";
import TeamTagBadge from "../components/shared/TeamTagBadge";
import CountryPicker from "../components/shared/CountryPicker";
import OwnerIdentityRow from "../components/shared/OwnerIdentityRow";
import FitText from "../components/shared/FitText";
import { useTheme } from "../context/ThemeContext";
import { TeamsSkeleton, LoadingSkeleton } from "../components/shared/ScreenSkeletons";
import PageHeader from "../components/shared/PageHeader";
import NoInternetState from "../components/shared/NoInternetState";
import { useNetworkStatus } from "../hooks/useNetworkStatus";
import { CACHE_KEYS, readCache, saveCache } from "../lib/offlineCache";
import { ThemeColors } from "../theme/theme";
import { TYPOGRAPHY, PAGE_TYPE, APP_FONT, TYPE } from "../theme/typography";
import { RootState } from "../store/store";
import { supabase } from "../lib/supabaseClient";
import { HOK_RANKS } from "../constants/ranks";
import {
  deriveTeamTag,
  fetchMyTeamId,
  fetchTeams,
  findMyTeamIdForLeader,
  isTeamTagAvailable,
  normalizeTeamTag,
  roleLabel,
  Team,
  TEAM_ROLES,
  TEAM_TAG_MAX,
  updateTeamCountryAndTag,
  validateTeamTag,
} from "../services/teams";

/** A team created without a country gets مصر. */
const DEFAULT_TEAM_COUNTRY = "EG";
import { countryLabel } from "../constants/countries";
import { invalidateTeamTags } from "../hooks/useTeamTags";
import * as ImagePicker from "expo-image-picker";
import { uploadImageAnywhere } from "../lib/storage";
import { SKELETON_DEFAULTS, readSkeletonCounts, saveSkeletonCounts } from "../lib/skeletonCounts";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { HEADER } from "../theme/layout";
import ImageCropSheet from "../components/shared/ImageCropSheet";

const rankLabel = (key: string | null) =>
  HOK_RANKS.find((r) => r.rank_key === key)?.name_ar ?? null;

/** طلب انضمام بصيغة العرض: صف الطلب + اسم الفريق. */
interface MyJoinRequest {
  id: string;
  team_id: string;
  status: string;
  created_at: string;
  team_name?: string;
}

export default function TeamsScreen() {
  const { theme } = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const session = useSelector((s: RootState) => s.auth.session);
  const profile = useSelector((s: RootState) => s.profile.profile);
  const [teams, setTeams] = useState<Team[]>([]);
  const [myTeamId, setMyTeamId] = useState<string | null>(null);
  // فريقي وقائده — عشان زرار «إدارة» يظهر للمدير بس.
  const userId = session?.user?.id ?? "";
  const [teamUnread, setTeamUnread] = useState(0);
  const [loading, setLoading] = useState(true);
  // عدد سكلتون الفرق = آخر عدد فرق حقيقي.
  const [skeletonCounts, setSkeletonCounts] = useState(SKELETON_DEFAULTS);
  // نفس الـinset اللي PageHeader بيحسبه، عشان بادج التحميل يقعد تحت الهيدر
  // بدل ما يبقى جوه شريط الحالة.
  const insets = useSafeAreaInsets();

  useEffect(() => {
    void readSkeletonCounts().then(setSkeletonCounts);
  }, []);

  useEffect(() => {
    if (loading) return;
    if (teams.length > 0) saveSkeletonCounts({ teams: teams.length });
  }, [loading, teams.length]);
  const isConnected = useNetworkStatus();

  // أول حاجة: نعرض آخر قايمة محفوظة (لو موجودة) قبل أي طلب شبكة.
  useEffect(() => {
    let alive = true;
    void readCache<Team[]>(CACHE_KEYS.teams(userId)).then((cached) => {
      if (alive && cached && cached.length)
        setTeams((current) => (current.length ? current : cached));
    });
    return () => {
      alive = false;
    };
  }, [userId]);
  const [refreshing, setRefreshing] = useState(false);
  const [availableOnly, setAvailableOnly] = useState(false);
  const [forMe, setForMe] = useState(false);
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Team | null>(null);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [neededRoles, setNeededRoles] = useState<string[]>([]);
  const [requiredRank, setRequiredRank] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [search, setSearch] = useState("");
  const [joinQuestion, setJoinQuestion] = useState("");
  const [country, setCountry] = useState<string | null>(null);
  const [tag, setTag] = useState("");
  const [tagStatus, setTagStatus] = useState<"idle" | "checking" | "available" | "taken">("idle");
  const [countryPickerOpen, setCountryPickerOpen] = useState(false);
  const [countryFilter, setCountryFilter] = useState<string | null>(null);
  const [filterPickerOpen, setFilterPickerOpen] = useState(false);
  const [imageUri, setImageUri] = useState<string | null>(null);
  // الصورة اللي جاية من البيكر قبل ما تتقص في شاشتنا.
  const [cropUri, setCropUri] = useState<string | null>(null);
  const [myRequests, setMyRequests] = useState<MyJoinRequest[]>([]);
  const [requestsOpen, setRequestsOpen] = useState(false);
  const [joinTarget, setJoinTarget] = useState<Team | null>(null);
  const [joinMessage, setJoinMessage] = useState("");
  const [activeTab, setActiveTab] = useState<"mine" | "others">("others");

  const myRoles = useMemo(() => {
    const raw = (profile?.tags?.roles ?? []) as string[];
    const map: Record<string, string> = {
      مدرّع: "tank",
      مدافع: "tank",
      tank: "tank",
      مقاتل: "fighter",
      fighter: "fighter",
      قاتل: "assassin",
      سفاح: "assassin",
      assassin: "assassin",
      ساحر: "mage",
      mage: "mage",
      قناص: "marksman",
      رامي: "marksman",
      marksman: "marksman",
      داعم: "support",
      support: "support",
    };
    return raw.map((r) => map[r] ?? r.toLowerCase());
  }, [profile?.tags?.roles]);

  const load = useCallback(async () => {
    try {
      // قايمة الفرق بتحتاج ٣ استعلامات (فرق + كل العضويات + بروفايلات القادة)،
      // وكانت بتتنفّذ مع كل رجوع للتاب. بقت بوقت صلاحية دقيقة: الرجوع السريع
      // للتاب مابيعملش أي طلب، وأي تغيير حقيقي (فريق جديد/انضمام) بيوصل خلال
      // دقيقة على الأكثر — والشات والطلبات فضلوا لايف زي ما هما.
      const list = await cachedFetch<Team[]>(
        `teams-list:${userId ?? "guest"}`,
        60 * 1000,
        () => fetchTeams(),
      );
      const mine = userId ? await fetchMyTeamId(userId) : null;
      setTeams(list);
      // آخر قايمة ناجحة بتتحفظ عشان تتعرض من غير نت.
      void saveCache(CACHE_KEYS.teams(userId), list);
      setMyTeamId(mine);
      if (mine && userId) {
        const AsyncStorage = (await import("@react-native-async-storage/async-storage")).default;
        const lastRead = await AsyncStorage.getItem(`team-last-read-${mine}`);
        let unreadQuery = supabase
          .from("team_messages")
          .select("id", { count: "exact", head: true })
          .eq("team_id", mine)
          .neq("sender_id", userId);
        if (lastRead) unreadQuery = unreadQuery.gt("created_at", lastRead);
        const { count: unreadCount } = await unreadQuery;
        setTeamUnread(unreadCount ?? 0);
      } else {
        setTeamUnread(0);
      }
      if (userId) {
        const { data: reqs } = await supabase
          .from("team_join_requests")
          .select("id, team_id, status, message, created_at")
          .eq("user_id", userId)
          .in("status", ["pending", "rejected"])
          .order("created_at", { ascending: false });
        setMyRequests(
          ((reqs ?? []) as MyJoinRequest[]).map((r) => ({
            ...r,
            team_name: list.find((t) => t.id === r.team_id)?.name ?? "فريق",
          })),
        );
      } else {
        setMyRequests([]);
      }
    } catch {
      Toast.show({ type: "error", text1: "تعذر تحميل الفرق" });
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [userId]);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  // رجوع النت = إعادة تحميل الفرق لوحدها (من غير ما المستخدم يعمل refresh).
  useEffect(() => subscribeReconnect(() => void load()), [load]);

  const sorted = [...teams].sort((a, b) => (a.id === myTeamId ? -1 : b.id === myTeamId ? 1 : 0));
  const visible = sorted.filter((t) => {
    const isMine = t.id === myTeamId;
    if (activeTab === "mine" && !isMine) return false;
    // فريقك بيظهر في التابين «فريقي» و«فرق أخرى» (قرار طارق 27 ديسمبر 2026
    // بعد شكوى المتابع). قبل كده كان مستبعد من «فرق أخرى».
    if (search.trim() && !t.name.toLowerCase().includes(search.trim().toLowerCase())) return false;
    // فلاتر «متاح» و«مناسب ليا» مش بتنطبق على فريقك — إنت عضو فيه بالفعل.
    if (availableOnly && !isMine && t.member_count >= 10) return false;
    if (countryFilter && (t.country ?? "") !== countryFilter) return false;
    if (
      forMe &&
      !isMine &&
      t.needed_roles.length > 0 &&
      !t.needed_roles.some((r) => myRoles.includes(r))
    )
      return false;
    return true;
  });

  const openForm = (team?: Team) => {
    if (!session) {
      Toast.show({ type: "info", text1: "إنشاء فريق يتطلب تسجيل دخول" });
      navigation.navigate("Login");
      return;
    }
    setEditing(team ?? null);
    setName(team?.name ?? "");
    setDescription(team?.description ?? "");
    setNeededRoles(team?.needed_roles ?? TEAM_ROLES.map((r) => r.key));
    setRequiredRank(team?.required_rank_id ?? null);
    setJoinQuestion(team?.join_question ?? "");
    // A new team starts on مصر; the tag follows the name until the leader
    // types one of their own.
    setCountry(team?.country ?? (team ? null : DEFAULT_TEAM_COUNTRY));
    setTag(team?.tag ?? "");
    setImageUri(team?.image_url ?? null);
    setFormOpen(true);
  };

  // Show the tag a new team will actually get while the leader types its name.
  useEffect(() => {
    if (editing) return;
    if (tag.trim()) return;
    const derived = deriveTeamTag(name);
    if (derived && derived !== tag) setTag(derived);
  }, [name, tag, editing]);

  const save = async () => {
    if (name.trim().length < 3) {
      Toast.show({ type: "error", text1: "اسم الفريق قصير" });
      return;
    }
    // Defaults when the leader left them empty: مصر, and the first four
    // characters of the name for the tag.
    const countryValue = editing ? country : country || DEFAULT_TEAM_COUNTRY;
    const tagValue = normalizeTeamTag(tag) || deriveTeamTag(name);
    const tagError = validateTeamTag(tagValue);
    if (tagError) {
      Toast.show({ type: "error", text1: tagError });
      return;
    }
    if (tagStatus === "taken") {
      Toast.show({ type: "error", text1: "هذا التاج مستخدم بالفعل", text2: "اختر تاجًا آخر" });
      return;
    }
    setSaving(true);
    try {
      let imageUrl = editing?.image_url ?? null;
      if (imageUri && imageUri !== editing?.image_url && session) {
        imageUrl = await uploadImageAnywhere("account-images", imageUri, session.user.id);
      }
      const args = {
        p_name: name.trim(),
        p_description: description.trim(),
        p_image_url: imageUrl,
        p_required_rank_id: requiredRank,
        p_needed_roles: neededRoles,
        p_join_question: joinQuestion.trim(),
      };
      const { data: rpcData, error } = editing
        ? await supabase.rpc("update_team", { p_team_id: editing.id, ...args })
        : await supabase.rpc("create_team", args);
      if (error) throw error;
      // الدولة والتاج على صف الفريق مباشرة بعد الـ RPC
      let extrasSaved = true;
      try {
        const createdId =
          typeof rpcData === "string"
            ? rpcData
            : ((rpcData as { id?: string; team_id?: string } | null)?.id ??
              (rpcData as { id?: string; team_id?: string } | null)?.team_id ??
              null);
        const teamId =
          editing?.id ??
          createdId ??
          (session ? await findMyTeamIdForLeader(session.user.id) : null);
        if (teamId) {
          await updateTeamCountryAndTag(teamId, {
            country: countryValue || null,
            tag: tagValue || null,
          });
          invalidateTeamTags();
        } else {
          extrasSaved = false;
        }
      } catch {
        extrasSaved = false;
      }
      setFormOpen(false);
      Toast.show(
        extrasSaved
          ? { type: "success", text1: editing ? "تم تحديث الفريق" : "تم إنشاء فريقك" }
          : { type: "error", text1: "الفريق اتحفظ، لكن الدولة والتاج لم يتم حفظهم" },
      );
      await load();
    } catch (e) {
      Toast.show({
        type: "error",
        text1: String((e as { message?: string } | null)?.message ?? "").includes("ALREADY_IN_TEAM")
          ? "أنت في فريق بالفعل"
          : String((e as { message?: string } | null)?.message ?? "").includes("TEAM_NAME_TAKEN")
            ? "اسم الفريق مستخدم بالفعل"
            : String((e as { message?: string } | null)?.message ?? "").includes("TAG_TAKEN")
              ? "هذا التاج مستخدم بالفعل، اختر تاجًا آخر"
              : "تعذر الحفظ",
      });
    } finally {
      setSaving(false);
    }
  };

  const requestJoin = (team: Team) => {
    if (!session) {
      Toast.show({ type: "info", text1: "الانضمام يتطلب تسجيل دخول" });
      navigation.navigate("Login");
      return;
    }
    setJoinMessage("");
    setJoinTarget(team);
  };

  // فحص التاج على السيرفر بعد ما القائد يكتبه: متاح ولا محجوز.
  useEffect(() => {
    const value = normalizeTeamTag(tag);
    if (!value || validateTeamTag(value)) {
      setTagStatus("idle");
      return;
    }
    setTagStatus("checking");
    let alive = true;
    const timer = setTimeout(() => {
      void isTeamTagAvailable(value, editing?.id ?? null).then((available) => {
        if (!alive) return;
        setTagStatus(available === null ? "idle" : available ? "available" : "taken");
      });
    }, 450);
    return () => {
      alive = false;
      clearTimeout(timer);
    };
  }, [tag, editing?.id]);

  const sendJoinRequest = async () => {
    if (!joinTarget) return;
    const { error } = await supabase.rpc("request_join_team", {
      p_team_id: joinTarget.id,
      p_message: joinMessage.trim(),
    });
    if (error) {
      const message = String(error.message);
      // فشل الشبكة ≠ رفض السيرفر: لازم النص يقول إن مفيش نت عشان المستخدم
      // يعرف إن الطلب ما وصلش أصلًا، ويعيده لما النت يرجع.
      if (/network|fetch|timeout|abort/i.test(message)) {
        Toast.show({
          type: "error",
          text1: "لا يوجد اتصال بالإنترنت",
          text2: "حاول الاتصال مرة أخرى",
        });
        return;
      }
      Toast.show({
        type: "error",
        text1: String(error.message).includes("TEAM_FULL")
          ? "الفريق ممتلئ"
          : String(error.message).includes("REQUEST_LIMIT")
            ? "وصلت لحد 5 طلبات معلقة"
            : String(error.message).includes("ALREADY_IN_TEAM")
              ? "أنت في فريق بالفعل"
              : String(error.message).includes("BLOCKED_TEAM")
                ? "الانضمام إلى هذا الفريق غير متاح"
                : String(error.message).includes("BLOCKED_WORD")
                  ? "الرسالة فيها كلمة ممنوعة، عدّلها وأرسلها مرة أخرى"
                  : "تعذر إرسال الطلب",
      });
      return;
    }
    setJoinTarget(null);
    Toast.show({ type: "success", text1: "تم إرسال طلب الانضمام" });
    await load();
  };

  // بيكر النظام بيفتح شاشة قص زرّها مش باين (أسود على أسود)، فبناخد الصورة
  // زي ما هي وبنقصها في شاشة من عندنا (ImageCropSheet) — JS بس، بتنزل مع الأوتا.
  const pickTeamImage = async () => {
    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) {
      Toast.show({ type: "error", text1: "نحتاج إذن الوصول للصور" });
      return;
    }
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ["images"],
      allowsEditing: false,
      quality: 1,
    });
    if (result.canceled) return;
    setCropUri(result.assets[0].uri);
  };

  // شاشة «مفيش اتصال» بقت للحالة اللي مفيش فيها كاش خالص؛ لو فيه قايمة محفوظة
  // بتتعرض عادي مع شريط الأوفلاين فوق.
  if (isConnected === false && teams.length === 0) {
    return (
      <ScreenContainer>
        <NoInternetState onRetry={() => void load()} />
      </ScreenContainer>
    );
  }
  if (loading) {
    return (
      <ScreenContainer edges={["left", "right", "bottom"]}>
        {/* الهيدر الحقيقي مش بلوك مزيّف: كان السكلتون بيبدأ من أول الشاشة
            (تحت شريط الحالة على طول) لأن الحاوية دي مش بتاخد الـtop inset،
            فكان بيقفز لما المحتوى يوصل. PageHeader بيحسب الـinset بنفسه،
            فالسكلتون بقى على هندسة الشاشة النهائية بالظبط.
            البادج العايم نزل تحت الهيدر بدل ما يبقى جوه شريط الحالة. */}
        <PageHeader title="الفرق" />
        <LoadingSkeleton
          label="جاري تحميل الفرق..."
          badgeTopOffset={insets.top + HEADER.height + 8}
        >
          <TeamsSkeleton count={skeletonCounts.teams} />
        </LoadingSkeleton>
      </ScreenContainer>
    );
  }

  return (
    <ScreenContainer edges={["left", "right", "bottom"]}>
      <PageHeader
        title="الفرق"
        right={
          <>
            {session && !myTeamId ? (
              <TouchableOpacity style={styles.requestsButton} onPress={() => setRequestsOpen(true)}>
                <Text style={styles.requestsText}>
                  الطلبات ({myRequests.filter((r) => r.status === "pending").length}/5)
                </Text>
              </TouchableOpacity>
            ) : null}
            {!myTeamId ? (
              <TouchableOpacity style={styles.createButton} onPress={() => openForm()}>
                <Ionicons name="add" size={16} color={theme.onPrimaryFill} />
                <Text style={styles.createText}>إنشاء فريق</Text>
              </TouchableOpacity>
            ) : null}
          </>
        }
      />
      {/* نفس كومبوننت البحث بتاع الأبطال والمعدات بالحرف — مش شكل شبيه. */}
      <FilterControls
        searchQuery={search}
        setSearchQuery={setSearch}
        filters={[]}
        alwaysVisible
        showClearButton={false}
      />
      <View style={styles.tabsRow}>
        <TouchableOpacity
          style={[styles.tabButton, activeTab === "mine" && styles.tabButtonActive]}
          onPress={() => setActiveTab("mine")}
        >
          <Text style={[styles.tabText, activeTab === "mine" && styles.tabTextActive]}>فريقي</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.tabButton, activeTab === "others" && styles.tabButtonActive]}
          onPress={() => setActiveTab("others")}
        >
          <Text style={[styles.tabText, activeTab === "others" && styles.tabTextActive]}>
            فرق أخرى
          </Text>
        </TouchableOpacity>
      </View>
      <View style={styles.filterRow}>
        <TouchableOpacity
          style={[styles.chip, availableOnly && styles.chipActive]}
          onPress={() => setAvailableOnly((v) => !v)}
        >
          <Text style={[styles.chipText, availableOnly && styles.chipTextActive]}>المتاحة فقط</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.chip, forMe && styles.chipActive]}
          onPress={() => setForMe((v) => !v)}
        >
          <Text style={[styles.chipText, forMe && styles.chipTextActive]}>محتاجة دوري</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.chip, styles.chipWithIcon, countryFilter && styles.chipActive]}
          onPress={() => setFilterPickerOpen(true)}
        >
          <Text style={[styles.chipText, countryFilter && styles.chipTextActive]}>
            {countryFilter ? countryLabel(countryFilter) : "الدولة"}
          </Text>
          <Ionicons
            name="chevron-down"
            size={13}
            color={countryFilter ? theme.onPrimaryFill : theme.primary}
          />
        </TouchableOpacity>
      </View>
      {
        <FlatList
          data={visible}
          keyExtractor={(t) => t.id}
          contentContainerStyle={styles.list}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => {
                setRefreshing(true);
                void load();
              }}
            />
          }
          ListEmptyComponent={
            activeTab === "mine" && !myTeamId ? (
              <View style={{ alignItems: "center", gap: 12, marginTop: 40 }}>
                <Text style={styles.empty}>أنت لست منضمًا لأي فريق بعد.</Text>
                <TouchableOpacity style={styles.createButton} onPress={() => openForm()}>
                  <Text style={styles.createText}>إنشاء فريق</Text>
                </TouchableOpacity>
                <TouchableOpacity onPress={() => setActiveTab("others")}>
                  <Text style={styles.mineText}>ابحث في فرق أخرى</Text>
                </TouchableOpacity>
              </View>
            ) : (
              <Text style={styles.empty}>لا توجد فرق مطابقة حاليًا.</Text>
            )
          }
          renderItem={({ item }) => {
            const mine = item.id === myTeamId;
            const full = item.member_count >= 10;
            return (
              // الكارت بيفتح لفريقك بس. فريقك بقى ظاهر في «فريقي» و«فرق أخرى»
              // (قرار طارق 27 ديسمبر)، والدخول منه شغال في التابين. كارت فرق
              // الناس التانية مالوش مفعول — الشغال بس «طلب انضمام»
              // (قرار طارق 19 ديسمبر، 180511320).
              <TouchableOpacity
                style={[styles.card, mine && styles.myCard]}
                onPress={
                  mine ? () => navigation.navigate("TeamDetail", { teamId: item.id }) : undefined
                }
                disabled={!mine}
                activeOpacity={mine ? 0.2 : 1}
              >
                <View style={styles.cardRow}>
                  <ImageWithFallback
                    uri={item.image_url}
                    style={styles.teamImage}
                    contentFit="cover"
                  />
                  <View style={styles.cardInfo}>
                    <View style={styles.nameRow}>
                      <Text numberOfLines={1} style={styles.teamName}>
                        {item.name}
                      </Text>
                      <TeamTagBadge tag={item.tag} />
                      {mine && teamUnread > 0 ? (
                        <View style={styles.unreadBadge}>
                          <Text style={styles.unreadBadgeText}>
                            {teamUnread > 99 ? "99+" : teamUnread}
                          </Text>
                        </View>
                      ) : null}
                    </View>
                    <View style={styles.metaRow}>
                      {item.country ? (
                        <>
                          <Text style={styles.metaText}>{countryLabel(item.country)}</Text>
                          <Text style={styles.metaSep}>·</Text>
                        </>
                      ) : null}
                      <Text style={styles.metaText}>
                        {rankLabel(item.required_rank_id)
                          ? `رانك ${rankLabel(item.required_rank_id)}+`
                          : "دون تصنيف مطلوب"}
                      </Text>
                    </View>
                  </View>
                  <Text style={[styles.countBadge, full && styles.fullBadge]}>
                    {full ? "ممتلئ" : `${item.member_count}/10`}
                  </Text>
                </View>
                <RolesRow
                  roles={
                    item.needed_roles.length ? item.needed_roles : TEAM_ROLES.map((r) => r.key)
                  }
                  want={item.needed_roles.length > 0}
                  labelOf={roleLabel}
                  styles={styles}
                />
                <View style={styles.cardFoot}>
                  <View style={styles.leaderRow}>
                    <Text style={styles.leaderLabel}>القائد:</Text>
                    <OwnerIdentityRow
                      ownerId={item.leader_id}
                      username={item.leader_username}
                      avatarUrl={item.leader_avatar_url}
                      accountType={item.leader_account_type}
                      size={22}
                      avatarSide="end"
                      showAdminFrame={false}
                    />
                  </View>
                  {mine ? (
                    <View style={styles.footMine}>
                      <Text style={styles.mineText}>تم الانضمام</Text>
                      {item.leader_id === session?.user.id ? (
                        <TouchableOpacity
                          style={styles.editIcon}
                          onPress={() => openForm(item)}
                          accessibilityRole="button"
                          accessibilityLabel="تعديل الفريق"
                        >
                          <Ionicons name="create-outline" size={15} color={theme.primary} />
                        </TouchableOpacity>
                      ) : null}
                    </View>
                  ) : myRequests.some((r) => r.team_id === item.id && r.status === "pending") ? (
                    <View style={styles.sentButton}>
                      <Ionicons name="checkmark-circle" size={13} color={theme.primary} />
                      <Text style={styles.sentText}>تم إرسال الطلب</Text>
                    </View>
                  ) : !myTeamId && !full ? (
                    <TouchableOpacity style={styles.joinButton} onPress={() => requestJoin(item)}>
                      <Text style={styles.joinText}>طلب انضمام</Text>
                    </TouchableOpacity>
                  ) : null}
                </View>
              </TouchableOpacity>
            );
          }}
        />
      }

      <Modal
        visible={formOpen}
        transparent
        animationType="slide"
        onRequestClose={() => setFormOpen(false)}
      >
        <View style={styles.modalBackdrop}>
          <ScrollView
            style={styles.modalCard}
            contentContainerStyle={{ gap: 10, padding: 20 }}
            keyboardShouldPersistTaps="handled"
            automaticallyAdjustKeyboardInsets
          >
            <Text style={styles.modalTitle}>{editing ? "تعديل الفريق" : "إنشاء فريق"}</Text>
            <Text style={styles.label}>اسم الفريق</Text>
            <TextInput
              value={name}
              onChangeText={setName}
              style={styles.input}
              maxLength={40}
              placeholder="اسم الفريق"
              placeholderTextColor={theme.textMuted}
            />
            <Text style={styles.label}>الوصف (اختياري)</Text>
            <TextInput
              value={description}
              onChangeText={setDescription}
              style={[styles.input, { minHeight: 70 }]}
              multiline
              maxLength={300}
              placeholder="نبذة عن الفريق ومواعيد اللعب"
              placeholderTextColor={theme.textMuted}
            />
            <Text style={styles.label}>صورة الفريق</Text>
            <TouchableOpacity style={styles.imagePick} onPress={() => void pickTeamImage()}>
              {imageUri ? (
                <ImageWithFallback
                  uri={imageUri}
                  style={styles.imagePickPreview}
                  contentFit="cover"
                />
              ) : (
                <Ionicons name="image-outline" size={26} color={theme.primary} />
              )}
              <Text style={styles.imagePickText}>{imageUri ? "تغيير الصورة" : "اختيار صورة"}</Text>
            </TouchableOpacity>
            <Text style={styles.label}>سؤال للمتقدمين (اختياري)</Text>
            <TextInput
              value={joinQuestion}
              onChangeText={setJoinQuestion}
              style={styles.input}
              maxLength={200}
              placeholder="مثال: مواعيد اللعب مناسبة ليك؟"
              placeholderTextColor={theme.textMuted}
            />
            <Text style={styles.label}>الدولة</Text>
            <TouchableOpacity style={styles.pickerField} onPress={() => setCountryPickerOpen(true)}>
              <Text style={[styles.pickerFieldText, !country && { color: theme.textMuted }]}>
                {country ? countryLabel(country) : "اختر الدولة"}
              </Text>
              <Ionicons name="chevron-down" size={18} color={theme.primary} />
            </TouchableOpacity>
            <Text style={styles.label}>تاج الفريق (من 2 إلى 4 حروف)</Text>
            <TextInput
              value={tag}
              onChangeText={(value) => setTag(value.slice(0, TEAM_TAG_MAX))}
              style={styles.input}
              maxLength={TEAM_TAG_MAX}
              autoCapitalize="characters"
              autoCorrect={false}
              placeholder="مثال: HOK"
              placeholderTextColor={theme.textMuted}
            />
            {tag.trim() && validateTeamTag(tag) ? (
              <Text style={styles.fieldError}>{validateTeamTag(tag)}</Text>
            ) : tagStatus === "taken" ? (
              <Text style={styles.fieldError}>هذا التاج مستخدم بالفعل، اختر تاجًا آخر</Text>
            ) : tagStatus === "available" ? (
              <Text style={styles.fieldOk}>التاج متاح ✓</Text>
            ) : tagStatus === "checking" ? (
              <Text style={styles.fieldHint}>بنتأكد إن التاج متاح...</Text>
            ) : (
              <Text style={styles.fieldHint}>يظهر التاج بجوار اسم اللاعب في المحادثات والأحداث.</Text>
            )}
            <Text style={styles.label}>الأدوار المطلوبة</Text>
            <View style={styles.filterRow}>
              {TEAM_ROLES.map((r) => {
                const active = neededRoles.includes(r.key);
                return (
                  <TouchableOpacity
                    key={r.key}
                    style={[styles.chip, active && styles.chipActive]}
                    onPress={() =>
                      setNeededRoles((cur) =>
                        active ? cur.filter((x) => x !== r.key) : [...cur, r.key],
                      )
                    }
                  >
                    <Text style={[styles.chipText, active && styles.chipTextActive]}>
                      {r.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
            <Text style={styles.label}>الحد الأدنى للرانك (اختياري)</Text>
            <View style={styles.filterRow}>
              <TouchableOpacity
                style={[styles.chip, !requiredRank && styles.chipActive]}
                onPress={() => setRequiredRank(null)}
              >
                <Text style={[styles.chipText, !requiredRank && styles.chipTextActive]}>الكل</Text>
              </TouchableOpacity>
              {HOK_RANKS.slice(4).map((r) => (
                <TouchableOpacity
                  key={r.rank_key}
                  style={[styles.chip, requiredRank === r.rank_key && styles.chipActive]}
                  onPress={() => setRequiredRank(r.rank_key)}
                >
                  <Text
                    style={[styles.chipText, requiredRank === r.rank_key && styles.chipTextActive]}
                  >
                    {r.name_ar}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
            <TouchableOpacity
              style={styles.saveButton}
              onPress={() => void save()}
              disabled={saving}
            >
              {saving ? (
                <ActivityIndicator color={theme.onPrimaryFill} />
              ) : (
                <Text style={styles.saveText}>{editing ? "حفظ التعديل" : "إنشاء الفريق"}</Text>
              )}
            </TouchableOpacity>
            <TouchableOpacity style={styles.cancelButton} onPress={() => setFormOpen(false)}>
              <Text style={styles.cancelText}>إلغاء</Text>
            </TouchableOpacity>
          </ScrollView>
        </View>
      </Modal>

      <Modal
        visible={!!joinTarget}
        transparent
        animationType="slide"
        onRequestClose={() => setJoinTarget(null)}
      >
        <View style={styles.modalBackdrop}>
          <View style={[styles.modalCard, { padding: 20, gap: 10 }]}>
            <Text style={styles.modalTitle}>طلب انضمام إلى {joinTarget?.name}</Text>
            {joinTarget?.join_question ? (
              <Text style={styles.description}>{joinTarget.join_question}</Text>
            ) : null}
            <TextInput
              value={joinMessage}
              onChangeText={setJoinMessage}
              style={[styles.input, { minHeight: 80 }]}
              multiline
              maxLength={500}
              placeholder="اكتب رسالة للقائد: دورك وخبرتك ومواعيدك..."
              placeholderTextColor={theme.textMuted}
            />
            <TouchableOpacity style={styles.saveButton} onPress={() => void sendJoinRequest()}>
              <Text style={styles.saveText}>إرسال الطلب</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.cancelButton} onPress={() => setJoinTarget(null)}>
              <Text style={styles.cancelText}>إلغاء</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      <Modal
        visible={requestsOpen}
        transparent
        animationType="slide"
        onRequestClose={() => setRequestsOpen(false)}
      >
        {" "}
        <View style={styles.modalBackdrop}>
          <ScrollView
            style={styles.modalCard}
            contentContainerStyle={{ gap: 10, padding: 20 }}
            keyboardShouldPersistTaps="handled"
            automaticallyAdjustKeyboardInsets
          >
            <Text style={styles.modalTitle}>طلباتي</Text>
            {myRequests.length === 0 ? (
              <Text style={styles.empty}>لا توجد طلبات بعد.</Text>
            ) : (
              myRequests.map((request) => (
                <View key={request.id} style={styles.requestRow}>
                  <View style={{ flex: 1, alignItems: "flex-end" }}>
                    <Text style={styles.teamName}>{request.team_name}</Text>
                    <Text
                      style={[styles.meta, request.status === "rejected" && { color: theme.error }]}
                    >
                      {request.status === "rejected" ? "مرفوض" : "قيد الانتظار"}
                    </Text>
                  </View>
                  <TouchableOpacity
                    onPress={async () => {
                      await supabase.rpc("cancel_join_request", { p_request_id: request.id });
                      await load();
                    }}
                  >
                    <Text style={{ color: theme.error, fontFamily: APP_FONT.bold }}>
                      {request.status === "rejected" ? "مسح" : "إلغاء الطلب"}
                    </Text>
                  </TouchableOpacity>
                </View>
              ))
            )}
            <TouchableOpacity style={styles.cancelButton} onPress={() => setRequestsOpen(false)}>
              <Text style={styles.cancelText}>إغلاق</Text>
            </TouchableOpacity>
          </ScrollView>
        </View>
      </Modal>

      <CountryPicker
        visible={countryPickerOpen}
        selected={country}
        onSelect={setCountry}
        onClose={() => setCountryPickerOpen(false)}
        title="دولة الفريق"
      />

      <CountryPicker
        visible={filterPickerOpen}
        selected={countryFilter}
        onSelect={setCountryFilter}
        onClose={() => setFilterPickerOpen(false)}
        title="تصفية الفرق حسب الدولة"
        allowAll
        allLabel="كل الدول"
      />

      <ImageCropSheet
        visible={!!cropUri}
        uri={cropUri}
        title="صورة الفريق"
        onCancel={() => setCropUri(null)}
        onDone={(cropped) => {
          setCropUri(null);
          setImageUri(cropped);
        }}
      />
    </ScreenContainer>
  );
}

const createStyles = (theme: ThemeColors) =>
  StyleSheet.create({
    title: { ...PAGE_TYPE.title, color: theme.textPrimary },
    createButton: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: 4,
      height: 34,
      borderRadius: 999,
      paddingHorizontal: 12,
      backgroundColor: theme.primaryFill,
    },
    manageButton: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: 5,
      height: 34,
      paddingHorizontal: 12,
      borderRadius: 999,
      borderWidth: StyleSheet.hairlineWidth,
      borderColor: theme.goldHairline,
      backgroundColor: theme.card,
    },
    manageText: {
      fontFamily: APP_FONT.semibold,
      fontSize: TYPE.label,
      color: theme.primary,
      writingDirection: "rtl",
    },
    createText: { fontSize: TYPE.label, fontFamily: APP_FONT.bold, color: theme.onPrimaryFill },
    filterRow: {
      flexDirection: "row-reverse",
      flexWrap: "wrap",
      gap: 7,
      paddingHorizontal: 15,
      paddingTop: 8,
    },
    chip: {
      height: 29,
      paddingHorizontal: 11,
      borderRadius: 999,
      borderWidth: 1,
      borderColor: theme.primary + "2E",
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: "transparent",
    },
    chipWithIcon: { flexDirection: "row-reverse", gap: 4 },
    nameRow: { flexDirection: "row-reverse", alignItems: "center", gap: 6, maxWidth: "100%" },
    countryChip: {
      ...TYPOGRAPHY.caption,
      color: theme.textPrimary,
      backgroundColor: theme.surfaceElevated,
      borderWidth: 1,
      borderColor: "rgba(204,156,83,0.45)",
      borderRadius: 8,
      paddingHorizontal: 8,
      paddingVertical: 2,
      overflow: "hidden",
    },
    pickerField: {
      flexDirection: "row-reverse",
      alignItems: "center",
      justifyContent: "space-between",
      minHeight: 50,
      borderWidth: 1,
      borderColor: theme.border,
      borderRadius: 12,
      paddingHorizontal: 14,
      backgroundColor: theme.surface,
    },
    pickerFieldText: { ...TYPOGRAPHY.body, color: theme.textPrimary, textAlign: "right" },
    fieldOk: { ...TYPOGRAPHY.caption, color: theme.success, textAlign: "right" },
    fieldError: { ...TYPOGRAPHY.caption, color: theme.error, textAlign: "right" },
    fieldHint: { ...TYPOGRAPHY.caption, color: theme.textMuted, textAlign: "right" },
    chipActive: { backgroundColor: theme.selectedFill + "21", borderColor: theme.primary + "6B" },
    chipText: { fontSize: TYPE.label, fontFamily: APP_FONT.semibold, color: theme.textSecondary },
    chipTextActive: { color: theme.primary },
    list: { paddingHorizontal: 15, paddingTop: 8, gap: 10, paddingBottom: 110 },
    empty: { ...TYPOGRAPHY.body, color: theme.textSecondary, textAlign: "center", marginTop: 40 },
    loadingGate: { flex: 1, alignItems: "center", justifyContent: "center", gap: 6 },
    card: {
      backgroundColor: theme.card,
      borderWidth: 1,
      borderColor: theme.primary + "42",
      borderRadius: 16,
      paddingHorizontal: 12,
      paddingTop: 10,
      paddingBottom: 10,
    },
    myCard: { borderColor: theme.primary + "A6" },
    cardTop: { flexDirection: "row-reverse", alignItems: "center", gap: 12 },
    teamImage: {
      width: 44,
      height: 44,
      borderRadius: 12,
      borderWidth: 1,
      borderColor: theme.primary + "73",
      overflow: "hidden",
      backgroundColor: theme.surface,
    },
    cardInfo: { flex: 1, alignItems: "flex-end", gap: 2, minWidth: 0 },
    teamName: {
      fontFamily: APP_FONT.bold,
      fontSize: TYPE.sub,
      lineHeight: 21,
      color: theme.cream,
      textAlign: "right",
      flexShrink: 1,
    },
    meta: { ...TYPOGRAPHY.caption, color: theme.textSecondary },
    countBadge: {
      fontSize: TYPE.caption,
      lineHeight: 24,
      height: 24,
      paddingHorizontal: 8,
      borderRadius: 999,
      overflow: "hidden",
      fontFamily: APP_FONT.bold,
      color: theme.primary,
      backgroundColor: theme.primaryFill + "21",
      borderWidth: 1,
      borderColor: theme.primary + "66",
    },
    fullBadge: {
      color: theme.textMuted,
      backgroundColor: "transparent",
      borderColor: theme.border,
    },
    unreadBadge: {
      minWidth: 20,
      height: 20,
      paddingHorizontal: 5,
      borderRadius: 10,
      backgroundColor: theme.error,
      alignItems: "center",
      justifyContent: "center",
    },
    unreadBadgeText: {
      fontSize: TYPE.caption,
      lineHeight: 14,
      fontFamily: APP_FONT.bold,
      color: theme.onImage,
    },
    description: {
      ...TYPOGRAPHY.bodySmall,
      color: theme.textSecondary,
      textAlign: "right",
      writingDirection: "rtl",
    },
    rolesRow: { flexDirection: "row-reverse", flexWrap: "wrap", gap: 5, marginTop: 7 },
    // بادج الدور: صندوق (View) حوالين نص — مش Text بحواف. الشكل بقى واحد في
    // اللايت والدارك، وارتفاعه بيتبع النص نفسه فبيفضل سطر واحد pill لو الجهاز
    // مكبّر الخط (مفيش lineHeight ثابت ولا ارتفاع ثابت).
    roleChip: {
      paddingHorizontal: 8,
      paddingVertical: 4,
      borderRadius: 999,
      // كل بادج بياخد مساحته الطبيعية: مفيش ضغط ومفيش قص. لو الشارات مش داخلة
      // في سطر واحد، الصف بيلفّ سطر تاني (طلب طارق ٢٣ ديسمبر) — والـmaxWidth
      // بيمنع بادج واحد طويل إنه يفيض بره الكارت.
      flexShrink: 0,
      maxWidth: "100%",
      // خلفية مصمتة بدون أي إطار: في الدارك كان الإطار الرفيع هو اللي بيخلي
      // الشكل «صندوق مفرّغ» مختلف عن اللايت.
      backgroundColor: theme.badgeBackground,
      alignItems: "center",
      justifyContent: "center",
    },
    roleChipText: {
      fontSize: 11.5,
      fontFamily: APP_FONT.semibold,
      color: theme.textSecondary,
      writingDirection: "rtl",
      textAlign: "center",
    },
    roleChipTextWant: { color: theme.primary },
    mineText: { fontSize: TYPE.label, fontFamily: APP_FONT.semibold, color: theme.primary },
    joinButton: {
      height: 28,
      paddingHorizontal: 13,
      borderRadius: 999,
      backgroundColor: theme.primaryFill,
      alignItems: "center",
      justifyContent: "center",
    },
    joinText: { fontSize: TYPE.label, fontFamily: APP_FONT.bold, color: theme.onPrimaryFill },
    modalBackdrop: { flex: 1, backgroundColor: "rgba(0,0,0,0.55)", justifyContent: "flex-end" },
    modalCard: {
      backgroundColor: theme.background,
      borderTopLeftRadius: 24,
      borderTopRightRadius: 24,
      maxHeight: "92%",
    },
    modalTitle: { ...TYPOGRAPHY.h3, color: theme.textPrimary, textAlign: "right" },
    label: { ...TYPOGRAPHY.h5, color: theme.textPrimary, textAlign: "right" },
    input: {
      ...TYPOGRAPHY.body,
      minHeight: 50,
      borderWidth: 1,
      borderColor: theme.border,
      borderRadius: 12,
      paddingHorizontal: 14,
      paddingVertical: 10,
      backgroundColor: theme.surface,
      color: theme.textPrimary,
      textAlign: "right",
      writingDirection: "rtl",
    },
    saveButton: {
      backgroundColor: theme.primaryFill,
      borderRadius: 12,
      minHeight: 50,
      alignItems: "center",
      justifyContent: "center",
    },
    saveText: { ...TYPOGRAPHY.button, color: theme.onPrimaryFill },
    cancelButton: { minHeight: 46, alignItems: "center", justifyContent: "center" },
    cancelText: { ...TYPOGRAPHY.body, color: theme.textSecondary },
    requestsButton: {
      borderWidth: 1,
      borderColor: theme.border,
      borderRadius: 999,
      paddingHorizontal: 12,
      minHeight: 38,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: theme.surface,
    },
    requestsText: { ...TYPOGRAPHY.bodySmall, color: theme.textPrimary, fontFamily: APP_FONT.bold },
    searchWrap: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: 8,
      marginHorizontal: 15,
      marginTop: 11,
      height: 40,
      borderWidth: 1,
      borderColor: theme.primary + "38",
      borderRadius: 12,
      backgroundColor: theme.surface,
      paddingHorizontal: 12,
    },
    searchInput: {
      flex: 1,
      fontFamily: APP_FONT.regular,
      fontSize: TYPE.body,
      color: theme.textPrimary,
      textAlign: "right",
      writingDirection: "rtl",
      paddingVertical: 6,
    },
    sentButton: {
      flexDirection: "row-reverse",
      alignItems: "center",
      justifyContent: "center",
      gap: 5,
      height: 28,
      paddingHorizontal: 12,
      borderWidth: 1,
      borderColor: theme.primary + "61",
      borderRadius: 999,
      backgroundColor: theme.primaryFill + "1A",
    },
    sentText: { fontSize: TYPE.label, fontFamily: APP_FONT.semibold, color: theme.primary },
    imagePick: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: 10,
      borderWidth: 1,
      borderStyle: "dashed",
      borderColor: theme.border,
      borderRadius: 12,
      padding: 10,
    },
    imagePickPreview: {
      width: 44,
      height: 44,
      borderRadius: 12,
      overflow: "hidden",
      backgroundColor: theme.surface,
    },
    imagePickText: { ...TYPOGRAPHY.bodySmall, color: theme.textPrimary, fontFamily: APP_FONT.bold },
    tabsRow: { flexDirection: "row-reverse", gap: 8, paddingHorizontal: 15, paddingTop: 10 },
    tabButton: {
      flex: 1,
      height: 32,
      borderRadius: 999,
      borderWidth: 1,
      borderColor: theme.primary + "33",
      backgroundColor: theme.surface,
      alignItems: "center",
      justifyContent: "center",
    },
    tabButtonActive: {
      backgroundColor: theme.selectedFill + "24",
      borderColor: theme.primary + "80",
    },
    tabText: { fontSize: TYPE.body, fontFamily: APP_FONT.semibold, color: theme.textSecondary },
    tabTextActive: { color: theme.primary },
    editIcon: {
      width: 26,
      height: 26,
      borderRadius: 13,
      borderWidth: 1,
      borderColor: theme.primary + "4D",
      alignItems: "center",
      justifyContent: "center",
    },
    requestRow: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: 10,
      backgroundColor: theme.surface,
      borderWidth: 1,
      borderColor: theme.border,
      borderRadius: 14,
      padding: 12,
    },
    cardRow: { flexDirection: "row-reverse", alignItems: "center", gap: 9 },
    metaRow: { flexDirection: "row-reverse", alignItems: "center", gap: 5 },
    metaText: {
      fontSize: TYPE.caption,
      lineHeight: 15,
      fontFamily: APP_FONT.semibold,
      color: theme.textMuted,
    },
    metaSep: { fontFamily: APP_FONT.regular, fontSize: TYPE.caption, color: theme.textMuted },
    roleChipWant: {
      backgroundColor: theme.primaryFill + "26",
    },
    cardFoot: {
      flexDirection: "row-reverse",
      alignItems: "center",
      justifyContent: "space-between",
      marginTop: 7,
      paddingTop: 7,
      borderTopWidth: StyleSheet.hairlineWidth,
      borderTopColor: theme.border,
    },
    leaderRow: { flexDirection: "row-reverse", alignItems: "center", gap: 6 },
    leaderLabel: { fontSize: TYPE.caption, fontFamily: APP_FONT.semibold, color: theme.textMuted },
    footMine: { flexDirection: "row-reverse", alignItems: "center", gap: 8 },
  });

/**
 * صف شارات الأدوار: كل الشارات في سطر واحد، والنص جواها بيصغّر (FitText)
 * لحد ٧٨٪ عشان يفضلوا صف واحد على ٣٢٠dp. لو حتى عند الأرضية مش داخلين،
 * الصف بيلفّ عادي زي الأول — القرار بيتاخد من قياس صف مخفي بالمقاس الأدنى.
 */
function RolesRow({
  roles,
  want,
  labelOf,
  styles,
}: {
  roles: string[];
  want: boolean;
  labelOf: (role: string) => string;
  styles: ReturnType<typeof createStyles>;
}) {
  return (
    <View style={styles.rolesRow}>
      {roles.map((r) => (
        <View key={r} style={[styles.roleChip, want ? styles.roleChipWant : null]}>
          <FitText
            label={labelOf(r)}
            style={[styles.roleChipText, want ? styles.roleChipTextWant : null]}
            // شارات الأدوار لازم تبان كاملة: الخط بيصغّر لحد ٥٥٪ بدل أي قطع
            // (٢٣ ديسمبر — كانت بتطلع «مد…» و«مقا…» على شاشة ضيقة).
            minScale={0.55}
          />
        </View>
      ))}
    </View>
  );
}

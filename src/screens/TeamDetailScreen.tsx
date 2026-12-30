import * as Clipboard from "expo-clipboard";
import { orderMessagesAscending } from "../lib/chat";
import { userErrorMessage } from "../lib/userMessages";
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { getBlockedIdSet, refreshBlockedIds, subscribeBlocks } from "../services/blocks";
import { isAppActive } from "../lib/appLifecycle";

/** عدد الرسائل في دفعة «تحميل الأقدم». */
const OLDER_PAGE_SIZE = 50;

import {
  Pressable,
  ActivityIndicator,
  FlatList,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  StyleProp,
  TextInput,
  TouchableOpacity,
  View,
  ViewStyle,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { RouteProp, useNavigation, useRoute } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { subscribeReconnect } from "../lib/reconnectBus";
import { useSelector } from "react-redux";
import Toast from "react-native-toast-message";
import ScreenContainer from "../components/shared/ScreenContainer";
import OwnerIdentityRow from "../components/shared/OwnerIdentityRow";
import TeamTagBadge from "../components/shared/TeamTagBadge";
import CountryPicker from "../components/shared/CountryPicker";
import ImageWithFallback from "../components/shared/ImageWithFallback";
import { useTheme } from "../context/ThemeContext";
import type { RootStackParamList } from "../navigation/types";
import NoInternetState from "../components/shared/NoInternetState";
import { useNetworkStatus } from "../hooks/useNetworkStatus";
import { useKeyboardVisible } from "../hooks/useKeyboardVisible";
import AppLoader from "../components/shared/AppLoader";
import { ThemeColors } from "../theme/theme";
import { TYPOGRAPHY, APP_FONT } from "../theme/typography";
import { RADIUS, BORDER, SPACING, headerTopBreathing } from "../theme/layout";
import { RootState, store } from "../store/store";
import { ensureProfiles, selectProfileRow } from "../store/slices/profilesSlice";
import { supabase } from "../lib/supabaseClient";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { notifyTeamBadgesChanged } from "../lib/teamBadges";
import {
  fetchTeamMembers,
  normalizeTeamTag,
  isTeamTagAvailable,
  roleLabel,
  TEAM_ROLES,
  TEAM_TAG_MAX,
  Team,
  TeamMember,
  updateTeamCountryAndTag,
  validateTeamTag,
} from "../services/teams";
import { countryLabel } from "../constants/countries";
import { invalidateTeamTags } from "../hooks/useTeamTags";
import * as ImagePicker from "expo-image-picker";
import { uploadImageAnywhere } from "../lib/storage";
import { showAppAlert } from "../lib/appAlert";
import { CACHE_KEYS, readCache, saveCache, TEAM_MESSAGES_CACHE_LIMIT } from "../lib/offlineCache";
import { formatTime, toLatinDigits } from "../lib/format";
import ImageCropSheet from "../components/shared/ImageCropSheet";

interface Message {
  id: string;
  sender_id: string;
  message: string;
  created_at: string;
  username?: string | null;
  avatar_url?: string | null;
  account_type?: string | null;
}

/**
 * كتّاب الرسائل والطلبات من المخزن المشترك.
 *
 * مفيش استعلام إلا للصفوف اللي مش موجودة في المخزن (أو عدّت ٥ دقايق)، وكلهم
 * في طلب واحد. رسالة جديدة من نفس الشخص = صفر طلبات.
 */
async function authorsFromStore(ids: (string | null | undefined)[]): Promise<
  Map<string, { username: string | null; avatar_url: string | null; account_type: string | null }>
> {
  const unique = [...new Set(ids.filter((id): id is string => typeof id === "string" && !!id))];
  if (unique.length) {
    try {
      await store.dispatch(ensureProfiles(unique)).unwrap();
    } catch {
      // من المخزن باللي موجود.
    }
  }
  const state = store.getState();
  const map = new Map<
    string,
    { username: string | null; avatar_url: string | null; account_type: string | null }
  >();
  for (const id of unique) {
    const row = selectProfileRow(state, id);
    if (row) {
      map.set(id, {
        username: row.username ?? null,
        avatar_url: row.avatar_url ?? null,
        account_type: row.account_type ?? null,
      });
    }
  }
  return map;
}

interface JoinRequest {
  id: string;
  user_id: string;
  message?: string | null;
  in_other_team?: boolean;
  username?: string | null;
  avatar_url?: string | null;
  account_type?: string | null;
}

/**
 * هيدر شات الفريق وهيدر إعدادات الفريق بيشاركوا نفس الكارت، فالـsafe-area
 * العلوي بيتحسب هنا مرة واحدة بنفس معادلة CustomHeader (inset + مساحة
 * التنفس) بدل ما كل فرع يحسبه لوحده — قبل كده الهيدرين كانوا لازقين في
 * شريط الحالة (٢٧ ديسمبر).
 */
function TeamScreenHeader({
  topPad,
  style,
  children,
}: {
  topPad: number;
  style: StyleProp<ViewStyle>;
  children: React.ReactNode;
}) {
  return <View style={[style, { marginTop: topPad }]}>{children}</View>;
}

export default function TeamDetailScreen() {
  const { theme } = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);
  const route = useRoute<RouteProp<RootStackParamList, "TeamDetail">>();
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();

  /** رجوع لليستة الفرق مع تفريغ الستاك: الشات والإعدادات بتوع الفريق
   *  المحذوف مايفضلوش في التاريخ، فمستحيل حد يرجع لهم. */
  const exitToTeams = useCallback(() => {
    navigation.reset({ index: 0, routes: [{ name: "Tabs", params: { screen: "الفرق" } }] });
  }, [navigation]);
  const settingsOnly = !!route.params.settingsOnly;
  const insets = useSafeAreaInsets();
  const headerTopPad = Math.round(insets.top) + headerTopBreathing();
  const teamId: string = route.params.teamId;
  const session = useSelector((s: RootState) => s.auth.session);
  const userId = session?.user?.id ?? "";
  const [team, setTeam] = useState<Team | null>(null);
  // الفريق غير موجود في الداتا (اتحذف أو اللينك قديم): بنرجع لليستة
  // الفرق بدل ما نعرض شات فاضي أو إعدادات من غير تحكم (٢٧ ديسمبر).
  const [teamGone, setTeamGone] = useState(false);
  const [members, setMembers] = useState<TeamMember[]>([]);
  const [requests, setRequests] = useState<JoinRequest[]>([]);
  const [requestsSeen, setRequestsSeen] = useState<string | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  // المحظورين: رسايلهم بتختفي من الشات عند اللي حظرهم بس.
  const [blockedIds, setBlockedIds] = useState<Set<string>>(getBlockedIdSet());
  // «تحميل الأقدم»: بنجيب الرسائل اللي قبل أول رسالة محمّلة على دفعات.
  const [hasOlder, setHasOlder] = useState(false);
  const [olderLoading, setOlderLoading] = useState(false);
  // بنمنع النزول لآخر الشات لما بنزوّد رسائل فوق (وإلا القايمة تنطّ).
  const skipAutoScroll = useRef(false);
  // أول ما الشات يفتح: نعرض آخر رسايل محفوظة قبل أي طلب شبكة.
  useEffect(() => {
    let alive = true;
    void readCache<Message[]>(CACHE_KEYS.teamMessages(userId, teamId)).then((cached) => {
      if (alive && cached && cached.length)
        setMessages((current) => (current.length ? current : cached));
    });
    return () => {
      alive = false;
    };
  }, [teamId, userId]);
  const [draft, setDraft] = useState("");
  const [loading, setLoading] = useState(true);
  const isConnected = useNetworkStatus();
  const [emojiOpen, setEmojiOpen] = useState(false);
  const [emojiTab, setEmojiTab] = useState(0);
  const [confirmLeave, setConfirmLeave] = useState(false);
  const [kickTarget, setKickTarget] = useState<string | null>(null);
  const copyToClipboard = useCallback(async (value: string, note: string) => {
    await Clipboard.setStringAsync(value);
    Toast.show({ type: "success", text1: note });
  }, []);

  const [reportTarget, setReportTarget] = useState<Message | null>(null);
  const [cooldown, setCooldown] = useState(0);
  const [deleteText, setDeleteText] = useState("");
  const [messagesLoading, setMessagesLoading] = useState(true);

  useEffect(() => {
    void refreshBlockedIds().then(setBlockedIds);
    return subscribeBlocks(() => setBlockedIds(new Set(getBlockedIdSet())));
  }, []);
  const [editOpen, setEditOpen] = useState(false);
  const [editName, setEditName] = useState("");
  const [editDesc, setEditDesc] = useState("");
  const [editRoles, setEditRoles] = useState<string[]>([]);
  const [editQuestion, setEditQuestion] = useState("");
  const [editImage, setEditImage] = useState<string | null>(null);
  // الصورة اللي جاية من البيكر قبل ما تتقص في شاشتنا.
  const [cropUri, setCropUri] = useState<string | null>(null);
  const [editCountry, setEditCountry] = useState<string | null>(null);
  const [editTag, setEditTag] = useState("");
  const [tagStatus, setTagStatus] = useState<"idle" | "checking" | "available" | "taken">("idle");
  const [countryPickerOpen, setCountryPickerOpen] = useState(false);
  const [editSaving, setEditSaving] = useState(false);
  const listRef = useRef<FlatList<Message>>(null);

  // الكيبورد لما يفتح بيقصّ الليستة، فبننزّل لآخر رسالة عشان تفضل ظاهرة
  // زي واتساب. نفس الهوك بيغطي الموبايل والويب.
  const keyboardVisible = useKeyboardVisible();
  useEffect(() => {
    if (!keyboardVisible) return;
    const timer = setTimeout(() => listRef.current?.scrollToEnd({ animated: true }), 80);
    return () => clearTimeout(timer);
  }, [keyboardVisible]);

  const me = members.find((m) => m.user_id === session?.user.id);
  const isMember = !!me;
  const isLeader = me?.role === "leader";

  const load = useCallback(async () => {
    const [{ data: teamRow, error: teamError }, memberRows] = await Promise.all([
      supabase.from("teams").select("*").eq("id", teamId).maybeSingle(),
      fetchTeamMembers(teamId),
    ]);
    // «مفيش صف» مش زي «الطلب فشل»: لو الطلب نجح ومفيش صف يبقى الفريق اتحذف.
    setTeamGone(!teamError && !teamRow);
    if (teamRow) {
      setTeam({
        ...teamRow,
        needed_roles: teamRow.needed_roles ?? [],
        member_count: memberRows.length,
      });
    } else {
      setTeam(null);
    }
    setMembers(memberRows);
    setLoading(false);
  }, [teamId]);

  useEffect(() => {
    if (teamGone) exitToTeams();
  }, [teamGone, exitToTeams]);

  const openEdit = () => {
    if (!team) return;
    setEditName(team.name);
    setEditDesc(team.description ?? "");
    setEditRoles(team.needed_roles ?? []);
    setEditQuestion(team.join_question ?? "");
    setEditCountry(team.country ?? null);
    setEditTag(team.tag ?? "");
    setEditImage(team.image_url);
    setEditOpen(true);
  };
  // بيكر النظام بيفتح شاشة قص زرّها مش باين (أسود على أسود)، فبناخد الصورة
  // زي ما هي وبنقصها في شاشة من عندنا (ImageCropSheet) — JS بس، بتنزل مع الأوتا.
  const pickEditImage = async () => {
    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) return;
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ["images"],
      allowsEditing: false,
      quality: 1,
    });
    if (result.canceled) return;
    setCropUri(result.assets[0].uri);
  };
  // فحص التاج على السيرفر بعد الكتابة: متاح ولا محجوز.
  useEffect(() => {
    const value = normalizeTeamTag(editTag);
    if (!value || validateTeamTag(value)) {
      setTagStatus("idle");
      return;
    }
    setTagStatus("checking");
    let alive = true;
    const timer = setTimeout(() => {
      void isTeamTagAvailable(value, team?.id ?? null).then((available) => {
        if (!alive) return;
        setTagStatus(available === null ? "idle" : available ? "available" : "taken");
      });
    }, 450);
    return () => {
      alive = false;
      clearTimeout(timer);
    };
  }, [editTag, team?.id]);

  const saveEdit = async () => {
    if (!team || !session) return;
    if (editName.trim().length < 3) {
      Toast.show({ type: "error", text1: "اسم الفريق قصير" });
      return;
    }
    const tagValue = normalizeTeamTag(editTag);
    const tagError = tagValue ? validateTeamTag(tagValue) : null;
    if (tagError) {
      Toast.show({ type: "error", text1: tagError });
      return;
    }
    if (tagStatus === "taken") {
      Toast.show({ type: "error", text1: "هذا التاج مستخدم بالفعل", text2: "اختر تاجًا آخر" });
      return;
    }
    setEditSaving(true);
    try {
      let imageUrl = team.image_url;
      if (editImage && editImage !== team.image_url)
        imageUrl = await uploadImageAnywhere("account-images", editImage, session.user.id);
      const { error } = await supabase.rpc("update_team", {
        p_team_id: team.id,
        p_name: editName.trim(),
        p_description: editDesc.trim(),
        p_image_url: imageUrl,
        p_required_rank_id: team.required_rank_id,
        p_needed_roles: editRoles,
        p_join_question: editQuestion.trim(),
      });
      if (error) throw error;
      let extrasSaved = true;
      try {
        await updateTeamCountryAndTag(team.id, {
          country: editCountry || null,
          tag: tagValue || null,
        });
        invalidateTeamTags();
      } catch (extraError) {
        if (
          String((extraError as { message?: string } | null)?.message ?? "").includes("TAG_TAKEN")
        ) {
          Toast.show({ type: "error", text1: "هذا التاج مستخدم بالفعل", text2: "اختر تاجًا آخر" });
          setEditSaving(false);
          return;
        }
        extrasSaved = false;
      }
      Toast.show(
        extrasSaved
          ? { type: "success", text1: "تم تحديث الفريق" }
          : { type: "error", text1: "الفريق اتحفظ، لكن الدولة والتاج لم يتم حفظهم" },
      );
      setEditOpen(false);
      await load();
    } catch (e) {
      Toast.show({
        type: "error",
        text1: String((e as { message?: string } | null)?.message ?? "").includes("TEAM_NAME_TAKEN")
          ? "اسم الفريق مستخدم بالفعل"
          : "تعذر الحفظ",
      });
    } finally {
      setEditSaving(false);
    }
  };

  const newestRequestAt = useMemo(
    () =>
      (requests as (JoinRequest & { created_at?: string })[]).reduce(
        (max: string, r) => (!max || String(r.created_at) > max ? String(r.created_at) : max),
        "",
      ),
    [requests],
  );
  const hasUnseenRequests =
    isLeader && requests.length > 0 && (!requestsSeen || newestRequestAt > requestsSeen);

  // Opening the requests screen clears the gear dot: the dot marks new
  // requests, and the pending list itself still shows every open request.
  useEffect(() => {
    if (!settingsOnly || !newestRequestAt) return;
    setRequestsSeen(newestRequestAt);
    void AsyncStorage.setItem(`team-requests-seen-${teamId}`, newestRequestAt);
    notifyTeamBadgesChanged();
  }, [settingsOnly, newestRequestAt, teamId]);

  useEffect(() => {
    void AsyncStorage.getItem(`team-requests-seen-${teamId}`).then(setRequestsSeen);
  }, [teamId]);

  const loadMessages = useCallback(async () => {
    // آخر ٢٠٠ رسالة، مش أول ٢٠٠: الترتيب تنازلي مع limit بيجيب الأحدث، وبعدها
    // بنعكسها محليًا عشان تتعرض من الأقدم للأحدث. قبل كده كان تصاعدي + limit،
    // فالشات بيقف عند أقدم ٢٠٠ رسالة والجديد مايظهرش في فرقة نشطة.
    const { data } = await supabase
      .from("team_messages")
      .select("id, sender_id, message, created_at")
      .eq("team_id", teamId)
      .order("created_at", { ascending: false })
      .limit(200);
    const rows = orderMessagesAscending(data);
    const byId = await authorsFromStore(rows.map((m) => m.sender_id));
    const hydrated = rows.map((m) => ({
      ...m,
      username: byId.get(m.sender_id)?.username ?? null,
      avatar_url: byId.get(m.sender_id)?.avatar_url ?? null,
      account_type: byId.get(m.sender_id)?.account_type ?? null,
    }));
    setMessages(hydrated);
    // لو رجع ٢٠٠ بالظبط يبقى غالبًا فيه أقدم منهم.
    setHasOlder(rows.length >= 200);
    // آخر ٥٠ رسالة بتتحفظ عشان الشات يفتح من غير نت.
    void saveCache(
      CACHE_KEYS.teamMessages(userId, teamId),
      hydrated.slice(-TEAM_MESSAGES_CACHE_LIMIT),
    );
    setMessagesLoading(false);
    // Mark as read up to the newest message the server returned. Using the
    // device clock here leaves the badge stuck whenever the phone clock runs
    // behind the server clock.
    const newestAt = rows.reduce(
      (max: string, m: { created_at?: unknown }) =>
        !max || String(m.created_at) > max ? String(m.created_at) : max,
      "",
    );
    void AsyncStorage.setItem(`team-last-read-${teamId}`, newestAt || new Date().toISOString());
    notifyTeamBadgesChanged();
  }, [teamId, userId]);

  // رجوع النت = الشات والرسائل بيتحمّلوا تاني لوحدهم.
  useEffect(
    () =>
      subscribeReconnect(() => {
        void load();
        void loadMessages();
      }),
    [load, loadMessages],
  );

  const loadOlder = useCallback(async () => {
    if (olderLoading || !hasOlder || messages.length === 0) return;
    const oldest = messages[0]?.created_at;
    if (!oldest) return;
    setOlderLoading(true);
    try {
      const { data } = await supabase
        .from("team_messages")
        .select("id, sender_id, message, created_at")
        .eq("team_id", teamId)
        .lt("created_at", oldest)
        .order("created_at", { ascending: false })
        .limit(OLDER_PAGE_SIZE);
      const rows = orderMessagesAscending(data);
      setHasOlder(rows.length >= OLDER_PAGE_SIZE);
      if (rows.length === 0) return;
      const byId = await authorsFromStore(rows.map((m) => m.sender_id));
      const hydrated = rows.map((m) => ({
        ...m,
        username: byId.get(m.sender_id)?.username ?? null,
        avatar_url: byId.get(m.sender_id)?.avatar_url ?? null,
        account_type: byId.get(m.sender_id)?.account_type ?? null,
      }));
      skipAutoScroll.current = true;
      setMessages((previous) => [...hydrated, ...previous]);
    } catch {
      Toast.show({ type: "error", text1: "تعذر تحميل الرسائل الأقدم" });
    } finally {
      setOlderLoading(false);
    }
  }, [olderLoading, hasOlder, messages, teamId]);

  const loadRequests = useCallback(async () => {
    try {
      const { data, error } = await supabase
        .from("team_join_requests")
        .select("id, user_id, message, created_at")
        .eq("team_id", teamId)
        .eq("status", "pending")
        .order("created_at", { ascending: true });
      const ids = ((data ?? []) as { user_id: string }[]).map((r) => r.user_id);
      const byId = await authorsFromStore(ids);
      const { data: memberRows } = ids.length
        ? await supabase.from("team_members").select("user_id, team_id").in("user_id", ids)
        : { data: [] as { user_id: string; team_id: string }[] };
      const inOther = new Set(
        ((memberRows ?? []) as { team_id: string; user_id: string }[])
          .filter((m) => m.team_id !== teamId)
          .map((m) => m.user_id),
      );
      if (error) throw error;
      setRequests(
        ((data ?? []) as (JoinRequest & { user_id: string })[]).map((r) => ({
          ...r,
          message: r.message ?? null,
          in_other_team: inOther.has(r.user_id),
          username: byId.get(r.user_id)?.username ?? null,
          avatar_url: byId.get(r.user_id)?.avatar_url ?? null,
          account_type: byId.get(r.user_id)?.account_type ?? null,
        })),
      );
    } catch (e) {
      Toast.show({
        type: "error",
        text1: "تعذر تحميل الطلبات",
        text2: String((e as { message?: string } | null)?.message ?? ""),
      });
    }
  }, [teamId]);

  useEffect(() => {
    void load();
  }, [load]);
  // The chat must open on the newest message. The list content grows after the
  // first layout (avatars, day dividers, late messages), so a single
  // scrollToEnd on content size lands short; retry once the layout settles.
  useEffect(() => {
    if (!isMember || messages.length === 0) return;
    const scroll = () => listRef.current?.scrollToEnd({ animated: false });
    const timers = [60, 250, 600].map((delay) => setTimeout(scroll, delay));
    return () => timers.forEach(clearTimeout);
  }, [isMember, messages.length]);

  useEffect(() => {
    if (!isMember) return;
    void loadMessages();

    // رسالة جديدة: بنضيفها بس، مش بنعيد تحميل ٢٠٠ رسالة + بيانات الكتّاب كلهم.
    // قبل كده كل رسالة في الفرقة كانت بتعمل reload كامل للشات، وده اللي كان
    // بيخلي الكتابة تتلخبط والقايمة تنط لفوق.
    const appendMessage = async (row: Message | undefined) => {
      if (!row?.id) return;
      let author: {
        username?: string | null;
        avatar_url?: string | null;
        account_type?: string | null;
      } | null = null;
      try {
        author = (await authorsFromStore([row.sender_id])).get(row.sender_id) ?? null;
      } catch {
        author = null;
      }
      setMessages((current) => {
        if (current.some((m) => m.id === row.id)) return current;
        return [
          ...current,
          {
            id: row.id,
            sender_id: row.sender_id,
            message: row.message,
            created_at: row.created_at,
            username: author?.username ?? null,
            avatar_url: author?.avatar_url ?? null,
            account_type: author?.account_type ?? null,
          },
        ];
      });
      void AsyncStorage.setItem(
        `team-last-read-${teamId}`,
        String(row.created_at ?? new Date().toISOString()),
      );
      notifyTeamBadgesChanged();
    };

    const channel = supabase
      .channel(`team-chat-${teamId}`)
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "team_messages",
          filter: `team_id=eq.${teamId}`,
        },
        (payload) => void appendMessage(payload.new as unknown as Message),
      )
      .subscribe();
    // الشبكة الاحتياطية: إعادة مزامنة كل دقيقة بدل كل ١٥ ثانية (تغطي أي رسالة
    // ضاعت لو الـrealtime قطع، من غير ما نضرب السيرفر ٤ مرات في الدقيقة).
    // قناة الشات بتحط الرسائل الجديدة فورًا؛ البول ده شبكة أمان بس لو
    // الـsocket قطع (كان ٦٠ ثانية = طلب كل دقيقة بلا داعي).
    const timer = setInterval(() => {
      if (isAppActive()) void loadMessages();
    }, 300000);
    return () => {
      void supabase.removeChannel(channel);
      clearInterval(timer);
    };
  }, [isMember, teamId, loadMessages]);
  useEffect(() => {
    if (isLeader) void loadRequests();
  }, [isLeader, loadRequests]);

  const send = async () => {
    const text = draft.trim();
    if (!text) return;
    // أوفلاين: الإرسال محتاج شبكة — بنقولها صريحة بدل ما نستنى فشل الطلب.
    if (isConnected === false) {
      Toast.show({
        type: "error",
        text1: "مفيش نت",
        text2: "إرسال الرسالة محتاج اتصال بالإنترنت.",
      });
      return;
    }
    setDraft("");
    const { error } = await supabase.rpc("send_team_message", {
      p_team_id: teamId,
      p_message: text,
    });
    if (error) {
      setDraft(text);
      Toast.show({
        type: "error",
        text1: String(error.message).includes("MUTED")
          ? "أنت في وضع كتم مؤقت"
          : String(error.message).includes("BLOCKED_WORD")
            ? "الرسالة فيها كلمة ممنوعة، عدّلها وأرسلها مرة أخرى"
            : "تعذر إرسال الرسالة",
      });
      return;
    }
    await loadMessages();
    if (!isLeader) {
      setCooldown(5);
      const t = setInterval(
        () =>
          setCooldown((c) => {
            if (c <= 1) {
              clearInterval(t);
              return 0;
            }
            return c - 1;
          }),
        1000,
      );
    }
  };

  const report = async () => {
    if (!reportTarget) return;
    const { error } = await supabase.rpc("report_chat_message", {
      p_message_id: reportTarget.id,
      p_reason: "بلاغ من الشات",
    });
    setReportTarget(null);
    Toast.show(
      error
        ? { type: "error", text1: "تعذر إرسال البلاغ", text2: userErrorMessage(error) }
        : { type: "success", text1: "تم إرسال البلاغ للإدارة" },
    );
  };

  const respond = async (request: JoinRequest, approve: boolean) => {
    const { error } = await supabase.rpc("respond_join_request", {
      p_request_id: request.id,
      p_approve: approve,
    });
    if (error) {
      Toast.show({ type: "error", text1: "تعذر تنفيذ الطلب" });
      return;
    }
    await Promise.all([load(), loadRequests()]);
  };

  const leave = () => {
    showAppAlert(
      isLeader ? "حذف الفريق" : "مغادرة الفريق",
      isLeader ? "حذف الفريق هيمسح الأعضاء والشات نهائيًا." : "هتطلع من الفريق وتقدر تنضم لغيره.",
      [
        { text: "إلغاء", style: "cancel" },
        {
          text: isLeader ? "حذف" : "مغادرة",
          style: "destructive",
          onPress: async () => {
            const { error } = await supabase.rpc("leave_team");
            if (!error) {
              Toast.show({ type: "success", text1: isLeader ? "تم حذف الفريق" : "غادرت الفريق" });
              // الفريق خلاص راح: بنرجع لليستة فورًا بدل ما نعمل reload لصف
              // مش موجود ونسيب المستخدم في شات فاضي (٢٧ ديسمبر).
              exitToTeams();
            }
          },
        },
      ],
    );
  };

  const kick = async (member: TeamMember) => {
    const { error } = await supabase.rpc("kick_team_member", { p_user_id: member.user_id });
    setKickTarget(null);
    if (error)
      Toast.show({ type: "error", text1: "تعذر حذف العضو", text2: userErrorMessage(error) });
    else Toast.show({ type: "success", text1: "تم حذف العضو" });
    await load();
  };

  // شاشة «مفيش اتصال» بقت للحالة اللي مفيش فيها رسايل محفوظة.
  if (isConnected === false && messages.length === 0) {
    return (
      <ScreenContainer>
        <NoInternetState onRetry={() => void load()} />
      </ScreenContainer>
    );
  }
  if (loading) {
    return (
      <ScreenContainer>
        <AppLoader visible mode="fullscreen" text="جاري تحميل بيانات الفريق..." />
      </ScreenContainer>
    );
  }
  if (!team) {
    return (
      <ScreenContainer>
        <Text style={styles.empty}>الفريق غير موجود أو تم حذفه.</Text>
      </ScreenContainer>
    );
  }

  if (settingsOnly) {
    return (
      <ScreenContainer>
        <TeamScreenHeader topPad={headerTopPad} style={styles.chatHeader}>
          <TouchableOpacity style={styles.settingsButton} onPress={() => navigation.goBack()}>
            <Ionicons name="chevron-forward" size={22} color={theme.primary} />
          </TouchableOpacity>
          <View style={{ flex: 1, alignItems: "flex-end" }}>
            <Text numberOfLines={1} style={styles.teamName}>
              إعدادات الفريق
            </Text>
          </View>
          <ImageWithFallback uri={team.image_url} style={styles.headerImage} contentFit="cover" />
        </TeamScreenHeader>
        <ScrollView contentContainerStyle={{ padding: 14, paddingBottom: 60 }}>
          <View style={styles.settingsPanel}>
            <View style={styles.nameRow}>
              <Text style={styles.teamName}>{team.name}</Text>
              <TeamTagBadge tag={team.tag} />
            </View>
            {team.description ? <Text style={styles.description}>{team.description}</Text> : null}
            <Text style={styles.meta}>
              {members.length} من 10 أعضاء
              {(team.needed_roles ?? []).length
                ? ` · محتاج: ${(team.needed_roles ?? []).map(roleLabel).join("، ")}`
                : ""}
            </Text>
            {team.country ? (
              <Text style={styles.countryChip}>{countryLabel(team.country)}</Text>
            ) : null}
            {isLeader && !editOpen ? (
              <TouchableOpacity style={styles.leaveRow} onPress={openEdit}>
                <Text style={[styles.kickText, { color: theme.primary }]}>
                  إعدادات الفرقة — تعديل الاسم والصورة والرولات
                </Text>
              </TouchableOpacity>
            ) : null}
            {isLeader && editOpen ? (
              <View style={{ gap: 10 }}>
                <Text style={styles.sectionTitle}>إعدادات الفرقة</Text>
                <TouchableOpacity onPress={pickEditImage} style={{ alignSelf: "flex-end" }}>
                  <ImageWithFallback
                    uri={editImage}
                    style={{
                      width: 72,
                      height: 72,
                      borderRadius: RADIUS.card,
                      backgroundColor: theme.surface,
                    }}
                    contentFit="cover"
                  />
                  <Text style={styles.hint}>تغيير صورة الفريق</Text>
                </TouchableOpacity>
                <TextInput
                  value={editName}
                  onChangeText={setEditName}
                  style={styles.composerInput}
                  placeholder="اسم الفريق"
                  placeholderTextColor={theme.textMuted}
                />
                <TextInput
                  value={editDesc}
                  onChangeText={setEditDesc}
                  style={styles.composerInput}
                  placeholder="وصف الفريق"
                  placeholderTextColor={theme.textMuted}
                  multiline
                />
                <Text style={styles.hint}>تاج الفريق (من 2 إلى 4 حروف)</Text>
                <TextInput
                  value={editTag}
                  onChangeText={(value) => setEditTag(value.slice(0, TEAM_TAG_MAX))}
                  style={styles.composerInput}
                  maxLength={TEAM_TAG_MAX}
                  autoCapitalize="characters"
                  autoCorrect={false}
                  placeholder="مثال: HOK"
                  placeholderTextColor={theme.textMuted}
                />
                {editTag.trim() && validateTeamTag(editTag) ? (
                  <Text style={styles.fieldError}>{validateTeamTag(editTag)}</Text>
                ) : tagStatus === "taken" ? (
                  <Text style={styles.fieldError}>هذا التاج مستخدم بالفعل، اختر تاجًا آخر</Text>
                ) : tagStatus === "available" ? (
                  <Text style={styles.fieldOk}>التاج متاح ✓</Text>
                ) : tagStatus === "checking" ? (
                  <Text style={styles.hint}>بنتأكد إن التاج متاح...</Text>
                ) : null}
                <Text style={styles.hint}>دولة الفريق</Text>
                <TouchableOpacity
                  style={styles.pickerField}
                  onPress={() => setCountryPickerOpen(true)}
                >
                  <Text
                    style={[styles.pickerFieldText, !editCountry && { color: theme.textMuted }]}
                  >
                    {editCountry ? countryLabel(editCountry) : "اختر الدولة"}
                  </Text>
                  <Ionicons name="chevron-down" size={18} color={theme.primary} />
                </TouchableOpacity>
                <Text style={styles.hint}>الرولات اللي محتاجها الفريق:</Text>
                <View style={{ flexDirection: "row-reverse", flexWrap: "wrap", gap: 6 }}>
                  {TEAM_ROLES.map((r) => (
                    <TouchableOpacity
                      key={r.key}
                      onPress={() =>
                        setEditRoles((prev) =>
                          prev.includes(r.key) ? prev.filter((x) => x !== r.key) : [...prev, r.key],
                        )
                      }
                      style={{
                        minHeight: 36,
                        paddingHorizontal: 11,
                        paddingVertical: 4,
                        borderRadius: RADIUS.pill,
                        borderWidth: BORDER.hairline,
                        borderColor: theme.goldHairline,
                        backgroundColor: editRoles.includes(r.key)
                          ? theme.primaryFill
                          : theme.surface,
                        alignItems: "center",
                        justifyContent: "center",
                      }}
                    >
                      <Text
                        style={{
                          color: editRoles.includes(r.key)
                            ? theme.onPrimaryFill
                            : theme.textPrimary,
                          fontFamily: APP_FONT.semibold,
                          fontSize: 12.5,
                        }}
                      >
                        {r.label}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>
                <TextInput
                  value={editQuestion}
                  onChangeText={setEditQuestion}
                  style={styles.composerInput}
                  placeholder="سؤال للمنضمين (اختياري)"
                  placeholderTextColor={theme.textMuted}
                />
                <View style={styles.editActions}>
                  <TouchableOpacity
                    style={[styles.saveButton, editSaving ? { opacity: 0.6 } : null]}
                    disabled={editSaving}
                    onPress={() => void saveEdit()}
                    accessibilityRole="button"
                    accessibilityLabel="حفظ التعديل"
                  >
                    <Text style={styles.saveButtonText}>
                      {editSaving ? "جاري الحفظ..." : "حفظ التعديل"}
                    </Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={styles.cancelButton}
                    onPress={() => setEditOpen(false)}
                    accessibilityRole="button"
                    accessibilityLabel="إلغاء تعديل الفريق"
                  >
                    <Text style={styles.cancelButtonText}>إلغاء</Text>
                  </TouchableOpacity>
                </View>
              </View>
            ) : null}
            <Text style={styles.sectionTitle}>الأعضاء</Text>
            {members.map((member) => (
              <View key={member.user_id} style={styles.memberRow}>
                <View style={styles.memberMain}>
                  <OwnerIdentityRow
                    ownerId={member.user_id}
                    username={member.username}
                    avatarUrl={member.avatar_url}
                    accountType={member.account_type}
                    size={32}
                    showAdminFrame
                    adminVariant="b"
                  />
                  <Text style={styles.memberRole}>{member.role === "leader" ? "القائد" : "عضو"}</Text>
                </View>
                {isLeader && member.role === "member" && kickTarget !== member.user_id ? (
                  <TouchableOpacity
                    style={styles.kickButton}
                    onPress={() => setKickTarget(member.user_id)}
                    accessibilityRole="button"
                    accessibilityLabel={`حذف ${member.username ?? "العضو"}`}
                  >
                    <Ionicons name="trash-outline" size={13} color={theme.onError} />
                    <Text style={styles.kickButtonText}>حذف</Text>
                  </TouchableOpacity>
                ) : null}
                {isLeader && kickTarget === member.user_id ? (
                  <View style={styles.kickConfirm}>
                    <TouchableOpacity
                      style={styles.kickButton}
                      onPress={() => void kick(member)}
                      accessibilityRole="button"
                      accessibilityLabel={`تأكيد حذف ${member.username ?? "العضو"}`}
                    >
                      <Text style={styles.kickButtonText}>تأكيد الحذف</Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={styles.kickCancel}
                      onPress={() => setKickTarget(null)}
                      accessibilityRole="button"
                    >
                      <Text style={styles.meta}>إلغاء</Text>
                    </TouchableOpacity>
                  </View>
                ) : null}
              </View>
            ))}
            {isLeader ? (
              <>
                <Text style={styles.sectionTitle}>طلبات الانضمام ({requests.length})</Text>
                {requests.length === 0 ? (
                  <Text style={styles.hint}>لا توجد طلبات جديدة.</Text>
                ) : (
                  requests.map((request) => (
                    <View key={request.id} style={styles.requestCard}>
                      <View style={styles.memberRow}>
                        <OwnerIdentityRow
                          ownerId={request.user_id}
                          username={request.username}
                          avatarUrl={request.avatar_url}
                          accountType={request.account_type}
                          size={32}
                        />
                        {request.in_other_team ? (
                          <Text style={styles.kickText}>انضم لفريق آخر بالفعل</Text>
                        ) : (
                          <TouchableOpacity
                            style={styles.approveButton}
                            onPress={() => void respond(request, true)}
                          >
                            <Text style={styles.approveText}>قبول</Text>
                          </TouchableOpacity>
                        )}
                        <TouchableOpacity onPress={() => void respond(request, false)}>
                          <Text style={styles.kickText}>رفض</Text>
                        </TouchableOpacity>
                      </View>
                      {request.message ? (
                        <Text selectable style={styles.requestMessage}>
                          {String(request.message)}
                        </Text>
                      ) : null}
                    </View>
                  ))
                )}
              </>
            ) : null}
            {isMember && !confirmLeave ? (
              <TouchableOpacity style={styles.leaveRow} onPress={() => setConfirmLeave(true)}>
                <Text style={styles.kickText}>{isLeader ? "إزالة الفريق" : "مغادرة الفريق"}</Text>
              </TouchableOpacity>
            ) : null}
            {isMember && confirmLeave ? (
              <View style={{ gap: 8 }}>
                <Text style={styles.hint}>
                  {isLeader
                    ? "هيتم حذف الفريق نهائيًا. اكتب كلمة مسح للتأكيد:"
                    : "متأكد إنك عايز تغادر الفريق؟"}
                </Text>
                {isLeader ? (
                  <TextInput
                    value={deleteText}
                    onChangeText={setDeleteText}
                    style={styles.composerInput}
                    placeholder="مسح"
                    placeholderTextColor={theme.textMuted}
                  />
                ) : null}
                <TouchableOpacity
                  style={styles.leaveRow}
                  disabled={isLeader && deleteText.trim() !== "مسح"}
                  onPress={leave}
                >
                  <Text style={styles.kickText}>
                    {isLeader ? "تأكيد إزالة الفريق" : "تأكيد المغادرة"}
                  </Text>
                </TouchableOpacity>
                <TouchableOpacity style={styles.closeRow} onPress={() => setConfirmLeave(false)}>
                  <Text style={styles.meta}>إلغاء</Text>
                </TouchableOpacity>
              </View>
            ) : null}
          </View>
        </ScrollView>
        <CountryPicker
          visible={countryPickerOpen}
          selected={editCountry}
          onSelect={setEditCountry}
          onClose={() => setCountryPickerOpen(false)}
          title="دولة الفريق"
        />
      </ScreenContainer>
    );
  }

  return (
    <ScreenContainer>
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === "ios" ? "padding" : "height"}
        keyboardVerticalOffset={0}
      >
        <View style={{ gap: 8, marginBottom: 12 }}>
          <TeamScreenHeader topPad={headerTopPad} style={styles.chatHeader}>
            <TouchableOpacity
              style={styles.settingsButton}
              onPress={() => navigation.goBack()}
              accessibilityRole="button"
              accessibilityLabel="رجوع"
            >
              <Ionicons name="chevron-forward" size={22} color={theme.primary} />
            </TouchableOpacity>
            <ImageWithFallback uri={team.image_url} style={styles.headerImage} contentFit="cover" />
            <View style={{ flex: 1, alignItems: "flex-end" }}>
              <View style={styles.nameRow}>
                <Text numberOfLines={1} style={styles.teamName}>
                  {team.name}
                </Text>
                <TeamTagBadge tag={team.tag} />
              </View>
              <Text style={styles.meta}>{members.length}/10 أعضاء</Text>
            </View>
            {isMember ? (
              <TouchableOpacity
                style={styles.settingsButton}
                onPress={() => navigation.push("TeamDetail", { teamId, settingsOnly: true })}
                accessibilityRole="button"
                accessibilityLabel="إعدادات الفريق"
              >
                <Ionicons name="settings-outline" size={21} color={theme.textPrimary} />
                {hasUnseenRequests ? <View style={styles.redDot} /> : null}
              </TouchableOpacity>
            ) : null}
          </TeamScreenHeader>

          {isMember && messagesLoading ? (
            <View style={{ alignItems: "center", gap: 8, paddingVertical: 24 }}>
              <ActivityIndicator color={theme.primary} />
              <Text style={styles.hint}>جاري تحميل الرسائل...</Text>
            </View>
          ) : isMember ? (
            <Text style={styles.hint}>ضغطة طويلة على أي رسالة للإبلاغ عنها.</Text>
          ) : (
            <Text style={styles.empty}>الشات متاح لأعضاء الفريق فقط.</Text>
          )}
        </View>
        <FlatList
          ref={listRef}
          style={{ flex: 1 }}
          data={isMember ? messages : []}
          keyExtractor={(m) => m.id}
          contentContainerStyle={styles.list}
          onLayout={() => listRef.current?.scrollToEnd({ animated: false })}
          onContentSizeChange={() => {
            // لما بنضيف رسائل أقدم فوق، القايمة ما تنطّش لآخر الشات.
            if (skipAutoScroll.current) {
              skipAutoScroll.current = false;
              return;
            }
            listRef.current?.scrollToEnd({ animated: false });
          }}
          ListHeaderComponent={
            isMember && hasOlder ? (
              <TouchableOpacity
                style={[
                  styles.loadOlderButton,
                  (olderLoading || isConnected === false) && { opacity: 0.6 },
                ]}
                onPress={() => void loadOlder()}
                disabled={olderLoading || isConnected === false}
                accessibilityRole="button"
                accessibilityLabel="تحميل الرسائل الأقدم"
              >
                {olderLoading ? (
                  <ActivityIndicator color={theme.primary} size="small" />
                ) : (
                  <Text style={styles.loadOlderText}>تحميل الأقدم</Text>
                )}
              </TouchableOpacity>
            ) : null
          }
          renderItem={({ item, index }) => {
            const mine = item.sender_id === session?.user.id;
            const previous = index > 0 ? messages[index - 1] : undefined;
            const startsNewDay =
              index > 0 &&
              Boolean(previous) &&
              !isSameLocalDay(new Date(previous!.created_at), new Date(item.created_at));
            return (
              <>
                {startsNewDay ? (
                  <View style={styles.dayDivider}>
                    <View style={styles.dayDividerLine} />
                    <Text style={styles.dayDividerText}>{formatChatDayLabel(item.created_at)}</Text>
                    <View style={styles.dayDividerLine} />
                  </View>
                ) : null}
                <TouchableOpacity
                  activeOpacity={0.9}
                  onLongPress={() => setReportTarget(item)}
                  style={[styles.bubble, mine ? styles.myBubble : styles.otherBubble]}
                >
                  {!mine && item.username ? (
                    <View
                      style={{
                        flexDirection: "row-reverse",
                        alignItems: "center",
                        gap: 6,
                        marginBottom: 2,
                      }}
                    >
                      <OwnerIdentityRow
                        ownerId={item.sender_id}
                        username={item.username}
                        avatarUrl={item.avatar_url}
                        accountType={item.account_type}
                        size={28}
                        interactive={false}
                        avatarSide="end"
                      />
                    </View>
                  ) : null}
                  {blockedIds.has(item.sender_id) ? (
                    <Text style={[styles.blockedMessageText, mine && styles.myMessageText]}>
                      تم حظر هذا العضو
                    </Text>
                  ) : (
                    <Text selectable style={[styles.messageText, mine && styles.myMessageText]}>
                      {renderMessageBody(
                        item.message,
                        mine,
                        (value) => void copyToClipboard(value, "اتنسخ الرقم"),
                      )}
                    </Text>
                  )}
                  <Text style={[styles.messageTime, mine && styles.myMessageText]}>
                    {formatTime(item.created_at)}
                  </Text>
                </TouchableOpacity>
              </>
            );
          }}
        />
        {isMember && emojiOpen && cooldown === 0 ? (
          <Pressable style={StyleSheet.absoluteFill} onPress={() => setEmojiOpen(false)} />
        ) : null}
        {isMember && emojiOpen && cooldown === 0 ? (
          <View style={styles.emojiPanel}>
            <View
              style={{
                flexDirection: "row",
                gap: 14,
                justifyContent: "center",
                paddingVertical: 6,
              }}
            >
              {["😀 وجوه", "🎮 لعب", "❤️ قلوب"].map((t, i) => (
                <TouchableOpacity key={t} onPress={() => setEmojiTab(i)}>
                  <Text
                    style={{
                      color: emojiTab === i ? theme.primary : theme.textMuted,
                      fontFamily: APP_FONT.semibold,
                      fontSize: 13,
                    }}
                  >
                    {t}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
            <ScrollView style={{ maxHeight: 170 }}>
              <View style={styles.emojiRow}>
                {(emojiTab === 0
                  ? [
                      "😀",
                      "😁",
                      "😂",
                      "🤣",
                      "😊",
                      "😍",
                      "😘",
                      "😎",
                      "🤔",
                      "😴",
                      "😭",
                      "😡",
                      "🥳",
                      "😇",
                      "🙃",
                      "😉",
                      "😋",
                      "🤩",
                      "😏",
                      "😬",
                      "🙄",
                      "😱",
                      "🥺",
                      "😤",
                    ]
                  : emojiTab === 1
                    ? [
                        "🎮",
                        "🏆",
                        "🥇",
                        "⚔️",
                        "🛡️",
                        "🔥",
                        "💥",
                        "⚡",
                        "🎯",
                        "👑",
                        "💎",
                        "🚀",
                        "🐉",
                        "🦸",
                        "🏹",
                        "🗡️",
                        "🔮",
                        "💪",
                        "👏",
                        "🙌",
                        "🤝",
                        "✌️",
                        "👍",
                        "👎",
                      ]
                    : [
                        "❤️",
                        "🧡",
                        "💛",
                        "💚",
                        "💙",
                        "💜",
                        "🖤",
                        "🤍",
                        "💔",
                        "💖",
                        "💯",
                        "✨",
                        "⭐",
                        "🌟",
                        "🎉",
                        "🎊",
                        "🙏",
                        "🌹",
                        "🍀",
                        "☀️",
                        "🌙",
                        "⚡",
                        "🔥",
                        "💥",
                      ]
                ).map((e) => (
                  <TouchableOpacity key={e} onPress={() => setDraft((d) => d + e)}>
                    <Text style={{ fontSize: 27 }}>{e}</Text>
                  </TouchableOpacity>
                ))}
              </View>
            </ScrollView>
          </View>
        ) : null}
        {isMember ? (
          <View style={styles.composer}>
            <TouchableOpacity
              style={[styles.leaveButton, cooldown > 0 && { opacity: 0.35 }]}
              disabled={cooldown > 0}
              onPress={() => setEmojiOpen((v) => !v)}
            >
              <Ionicons name="happy-outline" size={22} color={theme.primary} />
            </TouchableOpacity>
            <TextInput
              value={draft}
              onChangeText={setDraft}
              style={styles.composerInput}
              placeholder={
                cooldown > 0 ? `يمكنك الإرسال مرة أخرى بعد ${cooldown}` : "اكتب رسالة للفريق..."
              }
              placeholderTextColor={theme.textMuted}
              multiline
              onFocus={() => setEmojiOpen(false)}
              editable={cooldown === 0}
              maxLength={2000}
            />
            <TouchableOpacity
              style={[styles.sendButton, cooldown > 0 && { opacity: 0.35 }]}
              disabled={cooldown > 0}
              onPress={() => void send()}
            >
              <Ionicons
                name="send"
                size={19}
                color={theme.onPrimaryFill}
                style={{ transform: [{ scaleX: -1 }] }}
              />
            </TouchableOpacity>
          </View>
        ) : null}

        {reportTarget ? (
          <View style={styles.reportSheet}>
            <Text style={styles.sectionTitle}>الإبلاغ عن الرسالة</Text>
            <Text selectable style={styles.requestMessage}>
              {reportTarget.message}
            </Text>
            <View style={styles.sheetActions}>
              <TouchableOpacity
                style={[styles.approveButton, styles.copyButton]}
                onPress={() => void copyToClipboard(reportTarget.message, "اتنسخت الرسالة كاملة")}
              >
                <Ionicons name="copy-outline" size={16} color={theme.textPrimary} />
                <Text style={styles.copyText}>نسخ</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.approveButton} onPress={() => void report()}>
                <Text style={styles.approveText}>إرسال البلاغ</Text>
              </TouchableOpacity>
            </View>
            <TouchableOpacity style={styles.closeRow} onPress={() => setReportTarget(null)}>
              <Text style={styles.meta}>إلغاء</Text>
            </TouchableOpacity>
          </View>
        ) : null}
      </KeyboardAvoidingView>

      <ImageCropSheet
        visible={!!cropUri}
        uri={cropUri}
        title="صورة الفريق"
        onCancel={() => setCropUri(null)}
        onDone={(cropped) => {
          setCropUri(null);
          setEditImage(cropped);
        }}
      />
    </ScreenContainer>
  );
}

/**
 * أيقونة النسخ تظهر على أي سلسلة أرقام فيها أكتر من ٧ أرقام (٨ وأكتر).
 * المسافات والشرطات والـ+ جوه الرقم مسموحة (أرقام موبايل أجنبية)، والنسخ بياخد
 * الرقم كامل زي ما هو مكتوب. التواريخ (٨ أرقام) والأسعار والأرقام القصيرة مستبعدة.
 */
const ID_SPAN_SOURCE = "\\+?[\\d\u0660-\u0669](?:[ \\-+()]*[\\d\u0660-\u0669])*";
const ID_MIN_DIGITS = 8;
/** رموز تاريخ/وقت/نسخة لو لازقت الرقم تبقى مش ID. */
const BAD_ID_NEIGHBOR = /[A-Za-z\u0600-\u06FF/:.]/;
/** عملات: رقم جنبها يبقى سعر مش ID. */
const CURRENCY_WORDS = [
  "جنيه",
  "ريال",
  "دولار",
  "درهم",
  "ج.م",
  "EGP",
  "SAR",
  "USD",
  "AED",
  "EUR",
  "$",
  "€",
  "£",
];

const digitCount = (value: string): number => value.replace(/\D/g, "").length;

/** تاريخ بشرطات (2026-12-29 أو 29-12-2026) مش رقم واحد، حتى لو عدّى حد الأرقام. */
const DATE_WITH_DASHES = /^(?:\d{4}-\d{1,2}-\d{1,2}|\d{1,2}-\d{1,2}-\d{4})$/;
/** تاريخ متصل زي 20261229 مش ID كمان. */
const COMPACT_DATE = /^(?:19|20)\d{2}(?:0[1-9]|1[0-2])(?:0[1-9]|[12]\d|3[01])$/;

/** هل السلسلة دي ID/رقم موبايل يستاهل أيقونة نسخ؟ أي شك = نص عادي. */
const isCopyableId = (text: string, start: number, value: string): boolean => {
  if (digitCount(value) < ID_MIN_DIGITS) return false;
  if (DATE_WITH_DASHES.test(value) || COMPACT_DATE.test(value)) return false;
  const before = text.slice(start - 1, start);
  const after = text.slice(start + value.length, start + value.length + 1);
  if (before && BAD_ID_NEIGHBOR.test(before)) return false;
  if (after && BAD_ID_NEIGHBOR.test(after)) return false;
  const head = text.slice(Math.max(0, start - 10), start).trim();
  const tail = text.slice(start + value.length, start + value.length + 10).trim();
  const touchesCurrency = (chunk: string): boolean =>
    CURRENCY_WORDS.some((word) => chunk.startsWith(word) || chunk.endsWith(word));
  if (touchesCurrency(head) || touchesCurrency(tail)) return false;
  return true;
};

/** نص الرسالة زي ما هو، بس الأرقام الطويلة بتتضغط وتتنسخ بضغطة (الرقم لوحده). */
const renderMessageBody = (
  text: string,
  mine: boolean,
  onCopyId: (value: string) => void,
): React.ReactNode[] => {
  const nodes: React.ReactNode[] = [];
  const pattern = new RegExp(ID_SPAN_SOURCE, "g");
  let last = 0;
  let key = 0;
  let match: RegExpExecArray | null = pattern.exec(text);
  while (match) {
    const value = match[0].trim();
    if (value && isCopyableId(text, match.index, value)) {
      if (match.index > last) {
        nodes.push(<Text key={`t-${key++}`}>{text.slice(last, match.index)}</Text>);
      }
      nodes.push(
        <Text
          key={`id-${key++}`}
          onPress={() => onCopyId(value)}
          style={[styles.inlineId, mine && styles.inlineIdMine]}
        >
          {value} نسخ
        </Text>,
      );
      last = match.index + match[0].length;
    }
    match = pattern.exec(text);
  }
  if (last < text.length) {
    nodes.push(<Text key={`t-${key++}`}>{text.slice(last)}</Text>);
  }
  return nodes;
};

const startOfLocalDay = (value: Date): Date => {
  const day = new Date(value);
  day.setHours(0, 0, 0, 0);
  return day;
};

const isSameLocalDay = (a: Date, b: Date): boolean =>
  a.getFullYear() === b.getFullYear() &&
  a.getMonth() === b.getMonth() &&
  a.getDate() === b.getDate();

/** «اليوم» / «أمس» / «الاثنين ١٥ ديسمبر ٢٠٢٦» — computed at render time, never stored. */
const formatChatDayLabel = (createdAt: string): string => {
  const messageDay = startOfLocalDay(new Date(createdAt));
  const today = startOfLocalDay(new Date());
  const dayDiff = Math.round((today.getTime() - messageDay.getTime()) / 86400000);
  if (dayDiff === 0) return "اليوم";
  if (dayDiff === 1) return "أمس";
  const parts = new Intl.DateTimeFormat("ar-EG", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  }).formatToParts(messageDay);
  return toLatinDigits(
    parts
      .filter((part) => part.type !== "literal")
      .map((part) => part.value)
      .join(" "),
  );
};

const createStyles = (theme: ThemeColors) =>
  StyleSheet.create({
    list: { padding: 16, paddingBottom: 24 },
    // زر «تحميل الأقدم» فوق أقدم رسالة — بيظهر بس لما يبقى فيه أقدم فعلًا.
    loadOlderButton: {
      alignSelf: "center",
      minHeight: 36,
      paddingHorizontal: 16,
      paddingVertical: 8,
      borderRadius: RADIUS.pill,
      borderWidth: BORDER.hairline,
      borderColor: theme.goldHairline,
      backgroundColor: theme.surface,
      alignItems: "center",
      justifyContent: "center",
      marginBottom: 12,
    },
    loadOlderText: { ...TYPOGRAPHY.caption, color: theme.primary, fontFamily: APP_FONT.semibold },
    empty: { ...TYPOGRAPHY.body, color: theme.textSecondary, textAlign: "center", marginTop: 30 },
    teamName: { ...TYPOGRAPHY.h4, color: theme.textPrimary, textAlign: "right" },
    description: {
      ...TYPOGRAPHY.body,
      color: theme.textSecondary,
      textAlign: "right",
      writingDirection: "rtl",
    },
    meta: { ...TYPOGRAPHY.bodySmall, color: theme.textSecondary, textAlign: "right" },
    sectionTitle: { ...TYPOGRAPHY.h4, color: theme.textPrimary, textAlign: "right", marginTop: 6 },
    hint: { ...TYPOGRAPHY.caption, color: theme.textMuted, textAlign: "right" },
    nameRow: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: 6,
      alignSelf: "flex-end",
      maxWidth: "100%",
    },
    countryChip: {
      ...TYPOGRAPHY.caption,
      color: theme.textPrimary,
      backgroundColor: theme.surfaceElevated,
      borderWidth: BORDER.hairline,
      borderColor: theme.goldRim,
      borderRadius: RADIUS.sm,
      paddingHorizontal: 8,
      paddingVertical: 2,
      overflow: "hidden",
      alignSelf: "flex-end",
    },
    pickerField: {
      flexDirection: "row-reverse",
      alignItems: "center",
      justifyContent: "space-between",
      minHeight: 46,
      borderWidth: BORDER.hairline,
      borderColor: theme.goldHairline,
      borderRadius: RADIUS.card,
      paddingHorizontal: 12,
      backgroundColor: theme.surface,
    },
    pickerFieldText: { ...TYPOGRAPHY.body, color: theme.textPrimary, textAlign: "right" },
    blockedMessageText: {
      ...TYPOGRAPHY.body,
      color: theme.textMuted,
      fontStyle: "italic",
      textAlign: "right",
    },
    fieldOk: { ...TYPOGRAPHY.caption, color: theme.success, textAlign: "right" },
    fieldError: { ...TYPOGRAPHY.caption, color: theme.error, textAlign: "right" },
    memberRow: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: 10,
      backgroundColor: theme.surface,
      borderWidth: BORDER.hairline,
      borderColor: theme.goldHairline,
      borderRadius: RADIUS.card,
      paddingHorizontal: 12,
      paddingVertical: 8,
    },
    memberMain: { flex: 1, flexDirection: "row-reverse", alignItems: "center", gap: 10 },
    editActions: { flexDirection: "row-reverse", alignItems: "center", gap: 10 },
    saveButton: {
      backgroundColor: theme.primaryFill,
      borderRadius: RADIUS.pill,
      paddingHorizontal: 18,
      minHeight: 34,
      alignItems: "center",
      justifyContent: "center",
    },
    saveButtonText: { ...TYPOGRAPHY.bodySmall, color: theme.onPrimaryFill, fontFamily: APP_FONT.bold },
    cancelButton: {
      alignItems: "center",
      justifyContent: "center",
      paddingHorizontal: 16,
      minHeight: 34,
      borderRadius: RADIUS.pill,
      borderWidth: BORDER.hairline,
      borderColor: theme.border,
    },
    cancelButtonText: { ...TYPOGRAPHY.bodySmall, color: theme.textPrimary, fontFamily: APP_FONT.bold },
    memberRole: { ...TYPOGRAPHY.caption, color: theme.primary, fontFamily: APP_FONT.bold },
    kickText: { ...TYPOGRAPHY.bodySmall, color: theme.error, fontFamily: APP_FONT.bold },
    kickButton: {
      flexDirection: "row-reverse",
      alignItems: "center",
      justifyContent: "center",
      gap: 5,
      backgroundColor: theme.error,
      borderRadius: RADIUS.pill,
      paddingHorizontal: 14,
      minWidth: 68,
      minHeight: 34,
    },
    kickButtonText: { ...TYPOGRAPHY.caption, color: theme.onError, fontFamily: APP_FONT.bold },
    kickConfirm: { flexDirection: "row-reverse", alignItems: "center", gap: 8 },
    kickCancel: {
      alignItems: "center",
      justifyContent: "center",
      paddingHorizontal: 8,
      minHeight: 34,
    },
    approveButton: {
      backgroundColor: theme.primaryFill,
      borderRadius: RADIUS.pill,
      paddingHorizontal: 14,
      minHeight: 36,
      alignItems: "center",
      justifyContent: "center",
    },
    approveText: { ...TYPOGRAPHY.bodySmall, color: theme.onPrimaryFill, fontFamily: APP_FONT.bold },
    bubble: {
      maxWidth: "82%",
      borderRadius: RADIUS.lg,
      paddingHorizontal: 13,
      paddingVertical: 9,
      marginBottom: 8,
      gap: 2,
    },
    myBubble: { alignSelf: "flex-start", backgroundColor: theme.primaryFill },
    otherBubble: {
      alignSelf: "flex-end",
      backgroundColor: theme.surface,
      borderWidth: BORDER.hairline,
      borderColor: theme.goldHairline,
    },
    senderName: {
      ...TYPOGRAPHY.caption,
      color: theme.primary,
      fontFamily: APP_FONT.bold,
      textAlign: "right",
    },
    messageText: {
      ...TYPOGRAPHY.body,
      color: theme.textPrimary,
      textAlign: "right",
      writingDirection: "rtl",
    },
    myMessageText: { color: theme.onPrimaryFill },
    messageTime: { ...TYPOGRAPHY.caption, color: theme.textMuted, textAlign: "left" },
    dayDivider: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: SPACING.sm,
      marginTop: SPACING.sm,
      marginBottom: SPACING.md,
    },
    dayDividerLine: {
      flex: 1,
      height: BORDER.hairline,
      backgroundColor: theme.goldHairline,
      borderRadius: RADIUS.xs,
    },
    dayDividerText: {
      ...TYPOGRAPHY.caption,
      color: theme.textSecondary,
      textAlign: "center",
      writingDirection: "rtl",
      paddingHorizontal: SPACING.xs,
    },
    composer: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: 8,
      paddingHorizontal: 12,
      paddingVertical: 10,
      borderTopWidth: BORDER.hairline,
      borderTopColor: theme.goldHairline,
      backgroundColor: theme.surface,
    },
    composerInput: {
      flex: 1,
      ...TYPOGRAPHY.body,
      maxHeight: 110,
      minHeight: 46,
      borderWidth: BORDER.hairline,
      borderColor: theme.goldHairline,
      borderRadius: RADIUS.card,
      paddingHorizontal: 13,
      paddingVertical: 10,
      backgroundColor: theme.surface,
      color: theme.textPrimary,
      textAlign: "right",
      writingDirection: "rtl",
    },
    sendButton: {
      width: 46,
      height: 46,
      borderRadius: RADIUS.pill,
      backgroundColor: theme.primaryFill,
      alignItems: "center",
      justifyContent: "center",
    },
    leaveButton: {
      width: 46,
      height: 46,
      borderRadius: RADIUS.pill,
      borderWidth: BORDER.hairline,
      borderColor: theme.goldHairline,
      alignItems: "center",
      justifyContent: "center",
    },
    chatHeader: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: 10,
      backgroundColor: theme.surface,
      borderWidth: BORDER.hairline,
      borderColor: theme.goldHairline,
      borderRadius: RADIUS.lg,
      padding: 10,
    },
    headerImage: {
      width: 44,
      height: 44,
      borderRadius: RADIUS.card,
      overflow: "hidden",
      backgroundColor: theme.surface,
    },
    settingsButton: {
      width: 42,
      height: 42,
      borderRadius: RADIUS.pill,
      borderWidth: BORDER.hairline,
      borderColor: theme.goldHairline,
      alignItems: "center",
      justifyContent: "center",
    },
    redDot: {
      position: "absolute",
      top: 6,
      left: 6,
      width: 10,
      height: 10,
      borderRadius: 5,
      backgroundColor: theme.error,
    },
    modalBackdrop: { flex: 1, backgroundColor: theme.backdrop, justifyContent: "flex-end" },
    modalCard: {
      backgroundColor: theme.background,
      borderTopLeftRadius: RADIUS.xxl,
      borderTopRightRadius: RADIUS.xxl,
      maxHeight: "92%",
    },
    requestCard: { gap: 6 },
    requestMessage: {
      ...TYPOGRAPHY.bodySmall,
      color: theme.textSecondary,
      textAlign: "right",
      writingDirection: "rtl",
      paddingHorizontal: 6,
    },
    leaveRow: { minHeight: 46, alignItems: "center", justifyContent: "center" },
    closeRow: { minHeight: 46, alignItems: "center", justifyContent: "center" },
    sheetActions: { flexDirection: "row-reverse", alignItems: "center", gap: 8 },
    copyButton: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: 6,
      backgroundColor: theme.card,
      borderWidth: BORDER.hairline,
      borderColor: theme.goldHairline,
    },
    copyText: { ...TYPOGRAPHY.bodySmall, color: theme.textPrimary },
    inlineId: {
      color: theme.primary,
      fontFamily: APP_FONT.semibold,
      textDecorationLine: "underline",
    },
    inlineIdMine: { color: theme.onPrimaryFill },
    reportSheet: {
      gap: 8,
      padding: 16,
      backgroundColor: theme.surface,
      borderTopWidth: BORDER.hairline,
      borderColor: theme.goldHairline,
    },
    emojiPanel: {
      backgroundColor: theme.surface,
      borderTopWidth: BORDER.hairline,
      borderColor: theme.goldHairline,
      paddingHorizontal: 10,
    },
    emojiRow: {
      flexDirection: "row-reverse",
      flexWrap: "wrap",
      gap: 10,
      paddingHorizontal: 16,
      paddingVertical: 8,
      justifyContent: "center",
    },
    settingsPanel: {
      gap: 10,
      backgroundColor: theme.surface,
      borderWidth: BORDER.hairline,
      borderColor: theme.goldHairline,
      borderRadius: RADIUS.lg,
      padding: 14,
    },
  });

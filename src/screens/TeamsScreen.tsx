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
import { useSelector } from "react-redux";
import Toast from "react-native-toast-message";
import ScreenContainer from "../components/shared/ScreenContainer";
import ImageWithFallback from "../components/shared/ImageWithFallback";
import TeamTagBadge from "../components/shared/TeamTagBadge";
import CountryPicker from "../components/shared/CountryPicker";
import OwnerIdentityRow from "../components/shared/OwnerIdentityRow";
import { useTheme } from "../context/ThemeContext";
import { TeamsSkeleton, EventsSkeleton, AccountsSkeleton } from "../components/shared/ScreenSkeletons";
import NoInternetState from "../components/shared/NoInternetState";
import { useNetworkStatus } from "../hooks/useNetworkStatus";
import { ThemeColors } from "../theme/theme";
import { TYPOGRAPHY } from "../theme/typography";
import { RootState } from "../store/store";
import { supabase } from "../lib/supabaseClient";
import { HOK_RANKS } from "../constants/ranks";
import { deriveTeamTag,  fetchMyTeamId, fetchTeams, findMyTeamIdForLeader, normalizeTeamTag, roleLabel, Team, TEAM_ROLES, TEAM_TAG_MAX, updateTeamCountryAndTag, validateTeamTag } from "../services/teams";

/** A team created without a country gets مصر. */
const DEFAULT_TEAM_COUNTRY = "EG";
import { countryLabel } from "../constants/countries";
import { invalidateTeamTags } from "../hooks/useTeamTags";
import * as ImagePicker from "expo-image-picker";
import { uploadImageAnywhere } from "../lib/storage";

const rankLabel = (key: string | null) =>
  HOK_RANKS.find((r) => r.rank_key === key)?.name_ar ?? null;

export default function TeamsScreen() {
  const { theme } = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);
  const navigation = useNavigation<any>();
  const session = useSelector((s: RootState) => s.auth.session);
  const profile = useSelector((s: RootState) => s.profile.profile);
  const [teams, setTeams] = useState<Team[]>([]);
  const [myTeamId, setMyTeamId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const isConnected = useNetworkStatus();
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
  const [countryPickerOpen, setCountryPickerOpen] = useState(false);
  const [countryFilter, setCountryFilter] = useState<string | null>(null);
  const [filterPickerOpen, setFilterPickerOpen] = useState(false);
  const [imageUri, setImageUri] = useState<string | null>(null);
  const [myRequests, setMyRequests] = useState<any[]>([]);
  const [requestsOpen, setRequestsOpen] = useState(false);
  const [joinTarget, setJoinTarget] = useState<Team | null>(null);
  const [joinMessage, setJoinMessage] = useState("");
  const [activeTab, setActiveTab] = useState<"mine" | "others">("others");

  const myRoles = useMemo(() => {
    const raw = (profile?.tags?.roles ?? []) as string[];
    const map: Record<string, string> = {
      "مدرّع": "tank", "مدافع": "tank", tank: "tank",
      "مقاتل": "fighter", fighter: "fighter",
      "قاتل": "assassin", "سفاح": "assassin", assassin: "assassin",
      "ساحر": "mage", mage: "mage",
      "قناص": "marksman", "رامي": "marksman", marksman: "marksman",
      "داعم": "support", support: "support",
    };
    return raw.map((r) => map[r] ?? r.toLowerCase());
  }, [profile?.tags?.roles]);

  const load = useCallback(async () => {
    try {
      const [list, mine] = await Promise.all([
        fetchTeams(),
        session?.user.id ? fetchMyTeamId(session.user.id) : Promise.resolve(null),
      ]);
      setTeams(list);
      setMyTeamId(mine);
      if (session?.user.id) {
        const { data: reqs } = await supabase
          .from("team_join_requests")
          .select("id, team_id, status, message, created_at")
          .eq("user_id", session.user.id)
          .in("status", ["pending", "rejected"])
          .order("created_at", { ascending: false });
        setMyRequests((reqs ?? []).map((r: any) => ({
          ...r,
          team_name: list.find((t) => t.id === r.team_id)?.name ?? "فريق",
        })));
      } else {
        setMyRequests([]);
      }
    } catch {
      Toast.show({ type: "error", text1: "تعذر تحميل الفرق" });
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [session?.user.id]);

  useFocusEffect(useCallback(() => { void load(); }, [load]));

  const sorted = [...teams].sort((a, b) =>
    a.id === myTeamId ? -1 : b.id === myTeamId ? 1 : 0,
  );
  const visible = sorted.filter((t) => {
    if (activeTab === "mine" && t.id !== myTeamId) return false;
    if (activeTab === "others" && t.id === myTeamId) return false;
    if (search.trim() && !t.name.toLowerCase().includes(search.trim().toLowerCase())) return false;
    if (availableOnly && t.member_count >= 10) return false;
    if (countryFilter && (t.country ?? "") !== countryFilter) return false;
    if (forMe && t.needed_roles.length > 0 &&
        !t.needed_roles.some((r) => myRoles.includes(r))) return false;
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
        const createdId = typeof rpcData === "string"
          ? rpcData
          : (rpcData as any)?.id ?? (rpcData as any)?.team_id ?? null;
        const teamId = editing?.id
          ?? createdId
          ?? (session ? await findMyTeamIdForLeader(session.user.id) : null);
        if (teamId) {
          await updateTeamCountryAndTag(teamId, { country: countryValue || null, tag: tagValue || null });
          invalidateTeamTags();
        } else {
          extrasSaved = false;
        }
      } catch {
        extrasSaved = false;
      }
      setFormOpen(false);
      Toast.show(extrasSaved
        ? { type: "success", text1: editing ? "تم تحديث الفريق" : "تم إنشاء فريقك" }
        : { type: "error", text1: "الفريق اتحفظ، لكن الدولة والتاج لم يتم حفظهم" });
      await load();
    } catch (e: any) {
      Toast.show({
        type: "error",
        text1: String(e?.message ?? "").includes("ALREADY_IN_TEAM")
          ? "أنت في فريق بالفعل"
          : String(e?.message ?? "").includes("TEAM_NAME_TAKEN")
            ? "اسم الفريق مستخدم بالفعل"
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

  const sendJoinRequest = async () => {
    if (!joinTarget) return;
    const { error } = await supabase.rpc("request_join_team", {
      p_team_id: joinTarget.id,
      p_message: joinMessage.trim(),
    });
    if (error) {
      Toast.show({
        type: "error",
        text1: String(error.message).includes("TEAM_FULL")
          ? "الفريق ممتلئ"
          : String(error.message).includes("REQUEST_LIMIT")
            ? "وصلت لحد 5 طلبات معلقة"
            : String(error.message).includes("ALREADY_IN_TEAM")
              ? "أنت في فريق بالفعل"
              : "تعذر إرسال الطلب",
      });
      return;
    }
    setJoinTarget(null);
    Toast.show({ type: "success", text1: "تم إرسال طلب الانضمام" });
    await load();
  };

  const pickTeamImage = async () => {
    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) {
      Toast.show({ type: "error", text1: "نحتاج إذن الوصول للصور" });
      return;
    }
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ["images"],
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.7,
    });
    if (!result.canceled) setImageUri(result.assets[0].uri);
  };

  if (isConnected === false) {
    return (
      <ScreenContainer>
        <NoInternetState onRetry={() => void load()} />
      </ScreenContainer>
    );
  }
  if (loading) {
    return (
      <ScreenContainer>
        <View style={{ flex: 1 }}>
          <Text style={[styles.empty, { textAlign: "center", marginTop: 16 }]}>جاري تحميل الفرق...</Text>
          <TeamsSkeleton />
        </View>
      </ScreenContainer>
    );
  }

  return (
    <ScreenContainer>
      <View style={styles.header}>
        <Text style={styles.title}>الفرق</Text>
        <View style={{ flexDirection: "row-reverse", gap: 8 }}>
          {session && !myTeamId ? (
            <TouchableOpacity style={styles.requestsButton} onPress={() => setRequestsOpen(true)}>
              <Text style={styles.requestsText}>
                الطلبات ({myRequests.filter((r) => r.status === "pending").length}/5)
              </Text>
            </TouchableOpacity>
          ) : null}
          {!myTeamId ? (
            <TouchableOpacity style={styles.createButton} onPress={() => openForm()}>
              <Ionicons name="add" size={16} color={theme.onPrimary} />
              <Text style={styles.createText}>إنشاء فريق</Text>
            </TouchableOpacity>
          ) : null}
        </View>
      </View>
      <View style={styles.searchWrap}>
        {search.length > 0 ? (
          <TouchableOpacity onPress={() => setSearch("")} hitSlop={8}>
            <Ionicons name="close-circle" size={20} color={theme.textMuted} />
          </TouchableOpacity>
        ) : (
          <Ionicons name="search" size={17} color={theme.textMuted} />
        )}
        <TextInput
          value={search}
          onChangeText={setSearch}
          style={styles.searchInput}
          placeholder="ابحث عن فريق بالاسم..."
          placeholderTextColor={theme.textMuted}
        />
      </View>
      <View style={styles.tabsRow}>
        <TouchableOpacity
          style={[styles.tabButton, activeTab === "mine" && styles.tabButtonActive]}
          onPress={() => {
            if (myTeamId) {
              navigation.navigate("TeamDetail", { teamId: myTeamId });
            } else {
              setActiveTab("mine");
            }
          }}
        >
          <Text style={[styles.tabText, activeTab === "mine" && styles.tabTextActive]}>فريقي</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.tabButton, activeTab === "others" && styles.tabButtonActive]}
          onPress={() => setActiveTab("others")}
        >
          <Text style={[styles.tabText, activeTab === "others" && styles.tabTextActive]}>فرق أخرى</Text>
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
          <Ionicons name="chevron-down" size={13} color={countryFilter ? theme.onPrimary : theme.textSecondary} />
        </TouchableOpacity>
      </View>
      {(
        <FlatList
          data={visible}
          keyExtractor={(t) => t.id}
          contentContainerStyle={styles.list}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); void load(); }} />}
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
              <TouchableOpacity
                style={[styles.card, mine && styles.myCard]}
                onPress={() => navigation.navigate("TeamDetail", { teamId: item.id })}
              >
                <View style={styles.cardTop}>
                  <ImageWithFallback uri={item.image_url} style={styles.teamImage} contentFit="cover" />
                  <View style={styles.cardInfo}>
                    <View style={styles.nameRow}>
                      <Text numberOfLines={1} style={styles.teamName}>{item.name}</Text>
                      <TeamTagBadge tag={item.tag} />
                    </View>
                    <OwnerIdentityRow
                      ownerId={item.leader_id}
                      username={item.leader_username}
                      avatarUrl={item.leader_avatar_url}
                      accountType={item.leader_account_type}
                      size={24}
                    />
                    <Text style={styles.meta}>
                      {item.member_count} من 10 أعضاء
                      {rankLabel(item.required_rank_id) ? ` · رانك ${rankLabel(item.required_rank_id)}+` : ""}
                    </Text>
                    {item.country ? (
                      <Text style={styles.countryChip}>{countryLabel(item.country)}</Text>
                    ) : null}
                  </View>
                  <Text style={[styles.countBadge, full && styles.fullBadge]}>
                    {full ? "ممتلئ" : `${item.member_count}/10`}
                  </Text>
                </View>
                {item.description ? (
                  <Text numberOfLines={2} style={styles.description}>{item.description}</Text>
                ) : null}
                <View style={styles.rolesRow}>
                  {(item.needed_roles.length ? item.needed_roles : TEAM_ROLES.map((r) => r.key)).map((r) => (
                    <Text key={r} style={styles.roleChip}>{roleLabel(r)}</Text>
                  ))}
                </View>
                {mine ? (
                  <View style={{ flexDirection: "row-reverse", alignItems: "center", justifyContent: "space-between" }}>
                    <Text style={styles.mineText}>تم الانضمام — اضغط لفتح الشات</Text>
                    {item.leader_id === session?.user.id ? (
                      <TouchableOpacity style={styles.editIcon} onPress={() => openForm(item)}>
                        <Ionicons name="create-outline" size={18} color={theme.primary} />
                      </TouchableOpacity>
                    ) : null}
                  </View>
                ) : myRequests.some((r) => r.team_id === item.id && r.status === "pending") ? (
                  <View style={styles.sentButton}>
                    <Ionicons name="checkmark-circle" size={16} color={theme.primary} />
                    <Text style={styles.sentText}>تم إرسال الطلب</Text>
                  </View>
                ) : !myTeamId && !full ? (
                  <TouchableOpacity style={styles.joinButton} onPress={() => requestJoin(item)}>
                    <Text style={styles.joinText}>طلب انضمام</Text>
                  </TouchableOpacity>
                ) : null}
              </TouchableOpacity>
            );
          }}
        />
      )}

      <Modal visible={formOpen} transparent animationType="slide" onRequestClose={() => setFormOpen(false)}>
        <View style={styles.modalBackdrop}>
          <ScrollView style={styles.modalCard} contentContainerStyle={{ gap: 10, padding: 20 }}>
            <Text style={styles.modalTitle}>{editing ? "تعديل الفريق" : "إنشاء فريق"}</Text>
            <Text style={styles.label}>اسم الفريق</Text>
            <TextInput value={name} onChangeText={setName} style={styles.input} maxLength={40} placeholder="اسم الفريق" placeholderTextColor={theme.textMuted} />
            <Text style={styles.label}>الوصف (اختياري)</Text>
            <TextInput value={description} onChangeText={setDescription} style={[styles.input, { minHeight: 70 }]} multiline maxLength={300} placeholder="نبذة عن الفريق ومواعيد اللعب" placeholderTextColor={theme.textMuted} />
            <Text style={styles.label}>صورة الفريق</Text>
            <TouchableOpacity style={styles.imagePick} onPress={() => void pickTeamImage()}>
              {imageUri ? (
                <ImageWithFallback uri={imageUri} style={styles.imagePickPreview} contentFit="cover" />
              ) : (
                <Ionicons name="image-outline" size={26} color={theme.primary} />
              )}
              <Text style={styles.imagePickText}>{imageUri ? "تغيير الصورة" : "اختيار صورة"}</Text>
            </TouchableOpacity>
            <Text style={styles.label}>سؤال للمتقدمين (اختياري)</Text>
            <TextInput value={joinQuestion} onChangeText={setJoinQuestion} style={styles.input} maxLength={200} placeholder="مثال: مواعيد اللعب مناسبة ليك؟" placeholderTextColor={theme.textMuted} />
            <Text style={styles.label}>الدولة</Text>
            <TouchableOpacity style={styles.pickerField} onPress={() => setCountryPickerOpen(true)}>
              <Text style={[styles.pickerFieldText, !country && { color: theme.textMuted }]}>
                {country ? countryLabel(country) : "اختر الدولة"}
              </Text>
              <Ionicons name="chevron-down" size={18} color={theme.textSecondary} />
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
            ) : (
              <Text style={styles.fieldHint}>التاج بيظهر جنب اسم اللاعب في الشات والأحداث.</Text>
            )}
            <Text style={styles.label}>الأدوار المطلوبة</Text>
            <View style={styles.filterRow}>
              {TEAM_ROLES.map((r) => {
                const active = neededRoles.includes(r.key);
                return (
                  <TouchableOpacity
                    key={r.key}
                    style={[styles.chip, active && styles.chipActive]}
                    onPress={() => setNeededRoles((cur) => active ? cur.filter((x) => x !== r.key) : [...cur, r.key])}
                  >
                    <Text style={[styles.chipText, active && styles.chipTextActive]}>{r.label}</Text>
                  </TouchableOpacity>
                );
              })}
            </View>
            <Text style={styles.label}>الحد الأدنى للرانك (اختياري)</Text>
            <View style={styles.filterRow}>
              <TouchableOpacity style={[styles.chip, !requiredRank && styles.chipActive]} onPress={() => setRequiredRank(null)}>
                <Text style={[styles.chipText, !requiredRank && styles.chipTextActive]}>الكل</Text>
              </TouchableOpacity>
              {HOK_RANKS.slice(4).map((r) => (
                <TouchableOpacity
                  key={r.rank_key}
                  style={[styles.chip, requiredRank === r.rank_key && styles.chipActive]}
                  onPress={() => setRequiredRank(r.rank_key)}
                >
                  <Text style={[styles.chipText, requiredRank === r.rank_key && styles.chipTextActive]}>{r.name_ar}</Text>
                </TouchableOpacity>
              ))}
            </View>
            <TouchableOpacity style={styles.saveButton} onPress={() => void save()} disabled={saving}>
              {saving ? <ActivityIndicator color={theme.onPrimary} /> : <Text style={styles.saveText}>{editing ? "حفظ التعديل" : "إنشاء الفريق"}</Text>}
            </TouchableOpacity>
            <TouchableOpacity style={styles.cancelButton} onPress={() => setFormOpen(false)}>
              <Text style={styles.cancelText}>إلغاء</Text>
            </TouchableOpacity>
          </ScrollView>
        </View>
      </Modal>

      <Modal visible={!!joinTarget} transparent animationType="slide" onRequestClose={() => setJoinTarget(null)}>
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

      <Modal visible={requestsOpen} transparent animationType="slide" onRequestClose={() => setRequestsOpen(false)}>        <View style={styles.modalBackdrop}>
          <ScrollView style={styles.modalCard} contentContainerStyle={{ gap: 10, padding: 20 }}>
            <Text style={styles.modalTitle}>طلباتي</Text>
            {myRequests.length === 0 ? (
              <Text style={styles.empty}>لا توجد طلبات بعد.</Text>
            ) : myRequests.map((request) => (
              <View key={request.id} style={styles.requestRow}>
                <View style={{ flex: 1, alignItems: "flex-end" }}>
                  <Text style={styles.teamName}>{request.team_name}</Text>
                  <Text style={[styles.meta, request.status === "rejected" && { color: theme.error }]}>
                    {request.status === "rejected" ? "مرفوض" : "قيد الانتظار"}
                  </Text>
                </View>
                <TouchableOpacity
                  onPress={async () => {
                    await supabase.rpc("cancel_join_request", { p_request_id: request.id });
                    await load();
                  }}
                >
                  <Text style={{ color: theme.error, fontWeight: "700" }}>
                    {request.status === "rejected" ? "مسح" : "إلغاء الطلب"}
                  </Text>
                </TouchableOpacity>
              </View>
            ))}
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
        title="فلترة الفرق بالدولة"
        allowAll
        allLabel="كل الدول"
      />
    </ScreenContainer>
  );
}

const createStyles = (theme: ThemeColors) => StyleSheet.create({
  header: { flexDirection: "row-reverse", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 16, paddingTop: 14 },
  title: { ...TYPOGRAPHY.h3, color: theme.textPrimary },
  createButton: { flexDirection: "row-reverse", alignItems: "center", gap: 4, backgroundColor: theme.primary, borderRadius: 999, paddingHorizontal: 14, minHeight: 40 },
  createText: { ...TYPOGRAPHY.bodySmall, color: theme.onPrimary, fontWeight: "700" },
  filterRow: { flexDirection: "row-reverse", flexWrap: "wrap", gap: 8, paddingHorizontal: 16, paddingVertical: 10 },
  chip: { minHeight: 34, paddingHorizontal: 14, borderRadius: 999, borderWidth: 1, borderColor: theme.border, backgroundColor: theme.surface, alignItems: "center", justifyContent: "center" },
  chipWithIcon: { flexDirection: "row-reverse", gap: 4 },
  nameRow: { flexDirection: "row-reverse", alignItems: "center", gap: 6, maxWidth: "100%" },
  countryChip: { ...TYPOGRAPHY.caption, color: theme.textPrimary, backgroundColor: theme.surfaceElevated, borderWidth: 1, borderColor: "rgba(204,156,83,0.45)", borderRadius: 8, paddingHorizontal: 8, paddingVertical: 2, overflow: "hidden" },
  pickerField: { flexDirection: "row-reverse", alignItems: "center", justifyContent: "space-between", minHeight: 50, borderWidth: 1, borderColor: theme.border, borderRadius: 12, paddingHorizontal: 14, backgroundColor: theme.surface },
  pickerFieldText: { ...TYPOGRAPHY.body, color: theme.textPrimary, textAlign: "right" },
  fieldError: { ...TYPOGRAPHY.caption, color: theme.error, textAlign: "right" },
  fieldHint: { ...TYPOGRAPHY.caption, color: theme.textMuted, textAlign: "right" },
  chipActive: { backgroundColor: theme.primary, borderColor: theme.primary },
  chipText: { ...TYPOGRAPHY.bodySmall, color: theme.textPrimary, fontWeight: "700" },
  chipTextActive: { color: theme.onPrimary },
  list: { padding: 16, gap: 12, paddingBottom: 110 },
  empty: { ...TYPOGRAPHY.body, color: theme.textSecondary, textAlign: "center", marginTop: 40 },
  loadingGate: { flex: 1, alignItems: "center", justifyContent: "center", gap: 6 },
  card: { backgroundColor: theme.surface, borderWidth: 1, borderColor: theme.border, borderRadius: 16, padding: 14, gap: 10 },
  myCard: { borderColor: theme.primary },
  cardTop: { flexDirection: "row-reverse", alignItems: "center", gap: 12 },
  teamImage: { width: 48, height: 48, borderRadius: 16, overflow: "hidden" },
  cardInfo: { flex: 1, alignItems: "flex-end", gap: 3 },
  teamName: { ...TYPOGRAPHY.body, fontWeight: "800", color: theme.textPrimary, textAlign: "right" },
  meta: { ...TYPOGRAPHY.caption, color: theme.textSecondary },
  countBadge: { ...TYPOGRAPHY.caption, color: theme.primary, fontWeight: "800" },
  fullBadge: { color: theme.error },
  description: { ...TYPOGRAPHY.bodySmall, color: theme.textSecondary, textAlign: "right", writingDirection: "rtl" },
  rolesRow: { flexDirection: "row-reverse", flexWrap: "wrap", gap: 6 },
  roleChip: { ...TYPOGRAPHY.caption, color: theme.textPrimary, backgroundColor: theme.surfaceElevated, borderRadius: 999, paddingHorizontal: 10, paddingVertical: 4, overflow: "hidden" },
  mineText: { ...TYPOGRAPHY.bodySmall, color: theme.primary, fontWeight: "700", textAlign: "right" },
  joinButton: { backgroundColor: theme.primary, borderRadius: 12, minHeight: 40, alignItems: "center", justifyContent: "center" },
  joinText: { ...TYPOGRAPHY.button, color: theme.onPrimary },
  modalBackdrop: { flex: 1, backgroundColor: "rgba(0,0,0,0.55)", justifyContent: "flex-end" },
  modalCard: { backgroundColor: theme.background, borderTopLeftRadius: 24, borderTopRightRadius: 24, maxHeight: "92%" },
  modalTitle: { ...TYPOGRAPHY.h3, color: theme.textPrimary, textAlign: "right" },
  label: { ...TYPOGRAPHY.h5, color: theme.textPrimary, textAlign: "right" },
  input: { ...TYPOGRAPHY.body, minHeight: 50, borderWidth: 1, borderColor: theme.border, borderRadius: 12, paddingHorizontal: 14, paddingVertical: 10, backgroundColor: theme.surface, color: theme.textPrimary, textAlign: "right", writingDirection: "rtl" },
  saveButton: { backgroundColor: theme.primary, borderRadius: 12, minHeight: 50, alignItems: "center", justifyContent: "center" },
  saveText: { ...TYPOGRAPHY.button, color: theme.onPrimary },
  cancelButton: { minHeight: 46, alignItems: "center", justifyContent: "center" },
  cancelText: { ...TYPOGRAPHY.body, color: theme.textSecondary },
  requestsButton: { borderWidth: 1, borderColor: theme.border, borderRadius: 999, paddingHorizontal: 12, minHeight: 38, alignItems: "center", justifyContent: "center", backgroundColor: theme.surface },
  requestsText: { ...TYPOGRAPHY.bodySmall, color: theme.textPrimary, fontWeight: "700" },
  searchWrap: { flexDirection: "row-reverse", alignItems: "center", gap: 8, marginHorizontal: 16, marginTop: 10, borderWidth: 1, borderColor: theme.border, borderRadius: 12, backgroundColor: theme.surface, paddingHorizontal: 12, minHeight: 42 },
  searchInput: { flex: 1, ...TYPOGRAPHY.bodySmall, color: theme.textPrimary, textAlign: "right", writingDirection: "rtl", paddingVertical: 8 },
  sentButton: { flexDirection: "row-reverse", alignItems: "center", justifyContent: "center", gap: 6, borderWidth: 1, borderColor: theme.primary, borderRadius: 12, minHeight: 40 },
  sentText: { ...TYPOGRAPHY.bodySmall, color: theme.primary, fontWeight: "800" },
  imagePick: { flexDirection: "row-reverse", alignItems: "center", gap: 10, borderWidth: 1, borderStyle: "dashed", borderColor: theme.border, borderRadius: 12, padding: 10 },
  imagePickPreview: { width: 44, height: 44, borderRadius: 12, overflow: "hidden" },
  imagePickText: { ...TYPOGRAPHY.bodySmall, color: theme.textPrimary, fontWeight: "700" },
  tabsRow: { flexDirection: "row-reverse", gap: 8, paddingHorizontal: 16, paddingTop: 12 },
  tabButton: { flex: 1, minHeight: 40, borderRadius: 12, borderWidth: 1, borderColor: theme.border, backgroundColor: theme.surface, alignItems: "center", justifyContent: "center" },
  tabButtonActive: { backgroundColor: theme.primary, borderColor: theme.primary },
  tabText: { ...TYPOGRAPHY.bodySmall, color: theme.textPrimary, fontWeight: "800" },
  tabTextActive: { color: theme.onPrimary },
  editIcon: { width: 36, height: 36, borderRadius: 18, borderWidth: 1, borderColor: theme.border, alignItems: "center", justifyContent: "center" },
  requestRow: { flexDirection: "row-reverse", alignItems: "center", gap: 10, backgroundColor: theme.surface, borderWidth: 1, borderColor: theme.border, borderRadius: 14, padding: 12 },
});

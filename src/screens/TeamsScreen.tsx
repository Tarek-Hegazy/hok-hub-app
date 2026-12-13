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
import OwnerIdentityRow from "../components/shared/OwnerIdentityRow";
import { useTheme } from "../context/ThemeContext";
import { ThemeColors } from "../theme/theme";
import { TYPOGRAPHY } from "../theme/typography";
import { RootState } from "../store/store";
import { supabase } from "../lib/supabaseClient";
import { HOK_RANKS } from "../constants/ranks";
import { fetchMyTeamId, fetchTeams, roleLabel, Team, TEAM_ROLES } from "../services/teams";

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
    } catch {
      Toast.show({ type: "error", text1: "تعذر تحميل الفرق" });
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [session?.user.id]);

  useFocusEffect(useCallback(() => { void load(); }, [load]));

  const visible = teams.filter((t) => {
    if (availableOnly && t.member_count >= 10) return false;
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
    setFormOpen(true);
  };

  const save = async () => {
    if (name.trim().length < 3) {
      Toast.show({ type: "error", text1: "اسم الفريق قصير" });
      return;
    }
    setSaving(true);
    try {
      const args = {
        p_name: name.trim(),
        p_description: description.trim(),
        p_image_url: editing?.image_url ?? null,
        p_required_rank_id: requiredRank,
        p_needed_roles: neededRoles,
      };
      const { error } = editing
        ? await supabase.rpc("update_team", { p_team_id: editing.id, ...args })
        : await supabase.rpc("create_team", args);
      if (error) throw error;
      setFormOpen(false);
      Toast.show({ type: "success", text1: editing ? "تم تحديث الفريق" : "تم إنشاء فريقك" });
      await load();
    } catch (e: any) {
      Toast.show({
        type: "error",
        text1: String(e?.message ?? "").includes("ALREADY_IN_TEAM")
          ? "أنت في فريق بالفعل"
          : "تعذر الحفظ",
      });
    } finally {
      setSaving(false);
    }
  };

  const requestJoin = async (team: Team) => {
    if (!session) {
      Toast.show({ type: "info", text1: "الانضمام يتطلب تسجيل دخول" });
      navigation.navigate("Login");
      return;
    }
    const { error } = await supabase.rpc("request_join_team", { p_team_id: team.id });
    if (error) {
      Toast.show({
        type: "error",
        text1: String(error.message).includes("TEAM_FULL")
          ? "الفريق ممتلئ"
          : String(error.message).includes("ALREADY_IN_TEAM")
            ? "أنت في فريق بالفعل"
            : "تعذر إرسال الطلب",
      });
      return;
    }
    Toast.show({ type: "success", text1: "تم إرسال طلب الانضمام" });
  };

  return (
    <ScreenContainer>
      <View style={styles.header}>
        <Text style={styles.title}>الفرق</Text>
        {!myTeamId ? (
          <TouchableOpacity style={styles.createButton} onPress={() => openForm()}>
            <Ionicons name="add" size={18} color={theme.onPrimary} />
            <Text style={styles.createText}>إنشاء فريق</Text>
          </TouchableOpacity>
        ) : null}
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
      </View>
      {loading ? (
        <ActivityIndicator color={theme.primary} size="large" style={{ marginTop: 40 }} />
      ) : (
        <FlatList
          data={visible}
          keyExtractor={(t) => t.id}
          contentContainerStyle={styles.list}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); void load(); }} />}
          ListEmptyComponent={<Text style={styles.empty}>لا توجد فرق مطابقة حاليًا. كن أول من ينشئ فريقًا.</Text>}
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
                    <Text numberOfLines={1} style={styles.teamName}>{item.name}</Text>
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
                    <Text key={r} style={styles.roleChip}>محتاج {roleLabel(r)}</Text>
                  ))}
                </View>
                {mine ? (
                  <Text style={styles.mineText}>فريقك الحالي — اضغط للدخول</Text>
                ) : !myTeamId && !full ? (
                  <TouchableOpacity style={styles.joinButton} onPress={() => void requestJoin(item)}>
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
    </ScreenContainer>
  );
}

const createStyles = (theme: ThemeColors) => StyleSheet.create({
  header: { flexDirection: "row-reverse", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 16, paddingTop: 14 },
  title: { ...TYPOGRAPHY.h2, color: theme.textPrimary },
  createButton: { flexDirection: "row-reverse", alignItems: "center", gap: 4, backgroundColor: theme.primary, borderRadius: 999, paddingHorizontal: 14, minHeight: 40 },
  createText: { ...TYPOGRAPHY.bodySmall, color: theme.onPrimary, fontWeight: "700" },
  filterRow: { flexDirection: "row-reverse", flexWrap: "wrap", gap: 8, paddingHorizontal: 16, paddingVertical: 10 },
  chip: { minHeight: 38, paddingHorizontal: 14, borderRadius: 999, borderWidth: 1, borderColor: theme.border, backgroundColor: theme.surface, alignItems: "center", justifyContent: "center" },
  chipActive: { backgroundColor: theme.primary, borderColor: theme.primary },
  chipText: { ...TYPOGRAPHY.bodySmall, color: theme.textPrimary, fontWeight: "700" },
  chipTextActive: { color: theme.onPrimary },
  list: { padding: 16, gap: 12, paddingBottom: 110 },
  empty: { ...TYPOGRAPHY.body, color: theme.textSecondary, textAlign: "center", marginTop: 40 },
  card: { backgroundColor: theme.surface, borderWidth: 1, borderColor: theme.border, borderRadius: 16, padding: 14, gap: 10 },
  myCard: { borderColor: theme.primary },
  cardTop: { flexDirection: "row-reverse", alignItems: "center", gap: 12 },
  teamImage: { width: 56, height: 56, borderRadius: 16, overflow: "hidden" },
  cardInfo: { flex: 1, alignItems: "flex-end", gap: 3 },
  teamName: { ...TYPOGRAPHY.h4, color: theme.textPrimary, textAlign: "right" },
  meta: { ...TYPOGRAPHY.caption, color: theme.textSecondary },
  countBadge: { ...TYPOGRAPHY.caption, color: theme.primary, fontWeight: "800" },
  fullBadge: { color: theme.error },
  description: { ...TYPOGRAPHY.bodySmall, color: theme.textSecondary, textAlign: "right", writingDirection: "rtl" },
  rolesRow: { flexDirection: "row-reverse", flexWrap: "wrap", gap: 6 },
  roleChip: { ...TYPOGRAPHY.caption, color: theme.textPrimary, backgroundColor: theme.surfaceElevated, borderRadius: 999, paddingHorizontal: 10, paddingVertical: 4, overflow: "hidden" },
  mineText: { ...TYPOGRAPHY.bodySmall, color: theme.primary, fontWeight: "700", textAlign: "right" },
  joinButton: { backgroundColor: theme.primary, borderRadius: 12, minHeight: 44, alignItems: "center", justifyContent: "center" },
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
});

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ActivityIndicator, FlatList, Image, KeyboardAvoidingView, Linking, Platform, Pressable,
  RefreshControl, ScrollView, StyleSheet, Switch, Text, TextInput, View,
} from "react-native";
import * as ImagePicker from "expo-image-picker";
import * as Clipboard from "expo-clipboard";
import { Ionicons } from "@expo/vector-icons";
import Toast from "react-native-toast-message";
import { useFocusEffect } from "@react-navigation/native";
import { useSelector } from "react-redux";
import { RootState } from "../store/store";
import TeamTagBadge from "../components/shared/TeamTagBadge";
import useTeamTags from "../hooks/useTeamTags";
import { useTheme } from "../context/ThemeContext";
import { TeamsSkeleton, EventsSkeleton, AccountsSkeleton } from "../components/shared/ScreenSkeletons";
import NoInternetState from "../components/shared/NoInternetState";
import { useNetworkStatus } from "../hooks/useNetworkStatus";
import AppLoader from "../components/shared/AppLoader";
import { useBottomSafeAreaPadding } from "../hooks/useBottomSafeAreaPadding";
import { ThemeColors } from "../theme/theme";
import { TYPOGRAPHY } from "../theme/typography";
import {
  CommunityAuthor, ACCOUNT_TYPE_LABELS, getAccountTypeNameColors, getAccessibleNameColors, getCommunityAccountType,
} from "../constants/communityRoles";
import {
  CommunityEvent, CommunityEventEntry, CommunityEventInput, createCommunityEvent,
  deleteCommunityEvent, deleteCommunityEventEntry, fetchCommunityEvents,
  cleanupExpiredCommunityEvents, formatCommunityError, recordCommunityEventView, setCommunityEventActive, updateCommunityEvent,
  upsertMyCommunityEventEntry, uploadEventImage,
} from "../services/eventsService";
import ToastAwareModal from "../components/shared/ToastAwareModal";
import ImageWithFallback from "../components/shared/ImageWithFallback";
import PublicProfileBottomSheet from "../components/community/PublicProfileBottomSheet";
import GradientText from "../components/shared/GradientText";
import UserAvatar from "../components/profile/UserAvatar";
import ConfirmationModal from "../components/shared/ConfirmationModal";

const EVENT_LABEL_SUGGESTIONS = ["بطولة", "تقديم", "بث مباشر", "تبادل أكواد", "تنويه"];
const EXPIRATION_OPTIONS = [
  { value: "never", label: "بدون انتهاء", hours: null },
  { value: "24h", label: "بعد 24 ساعة", hours: 24 },
  { value: "3d", label: "بعد 3 أيام", hours: 72 },
  { value: "7d", label: "بعد 7 أيام", hours: 168 },
  { value: "14d", label: "بعد 14 يوم", hours: 336 },
] as const;
type ExpirationChoice = typeof EXPIRATION_OPTIONS[number]["value"];

interface Props {
  route?: { params?: { eventId?: string } };
}

export default function CommunityScreen({ route }: Props) {
  const { theme } = useTheme();
  const bottom = useBottomSafeAreaPadding();
  const styles = useMemo(() => createStyles(theme, bottom), [theme, bottom]);
  const teamTags = useTeamTags();
  const sessionUser = useSelector((state: RootState) => state.auth.session?.user);
  const profile = useSelector((state: RootState) => state.profile.profile);
  const accountType = String(profile?.account_type ?? "").toUpperCase();
  const isManager = accountType === "ADMIN" || accountType === "MODERATOR";

  const [events, setEvents] = useState<CommunityEvent[]>([]);
  const [showArchived, setShowArchived] = useState(false);
  const [loading, setLoading] = useState(true);
  const isConnected = useNetworkStatus();
  const [refreshing, setRefreshing] = useState(false);
  const [expandedEventIds, setExpandedEventIds] = useState<string[]>([]);
  const [modalVisible, setModalVisible] = useState(false);
  const [editingEvent, setEditingEvent] = useState<CommunityEvent | null>(null);
  const [activeAuthor, setActiveAuthor] = useState<CommunityAuthor | null>(null);
  const [entryEvent, setEntryEvent] = useState<CommunityEvent | null>(null);
  const [ownEntry, setOwnEntry] = useState<CommunityEventEntry | null>(null);
  const [entryText, setEntryText] = useState("");
  const [eventPendingDelete, setEventPendingDelete] = useState<CommunityEvent | null>(null);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [eventLabel, setEventLabel] = useState("");
  const [allowComments, setAllowComments] = useState(true);
  const [streamUrl, setStreamUrl] = useState("");
  const [expirationChoice, setExpirationChoice] = useState<ExpirationChoice>("never");
  const [imageUri, setImageUri] = useState<string | null>(null);
  const [imageUrl, setImageUrl] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const handledNotificationEventId = useRef<string | null>(null);

  const load = useCallback(async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    try {
      if (isManager) {
        const cleanup = await cleanupExpiredCommunityEvents();
      }
      setEvents(await fetchCommunityEvents(showArchived));
    } catch (error) {
      Toast.show({ type: "error", text1: "تعذر تحميل الأحداث", text2: formatCommunityError(error) });
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [isManager, showArchived]);

  useFocusEffect(useCallback(() => {
    void load();
  }, [load]));

  useEffect(() => {
    if (!entryEvent || !sessionUser?.id) {
      setOwnEntry(null);
      return;
    }
    const existing = entryEvent.entries.find((entry) => entry.user_id === sessionUser.id) ?? null;
    setOwnEntry(existing);
    setEntryText(existing?.code_or_text ?? "");
  }, [entryEvent, sessionUser?.id]);

  const getExpirationChoice = (expiresAt: string | null): ExpirationChoice => {
    if (!expiresAt) return "never";
    const remainingHours = Math.max(0, (new Date(expiresAt).getTime() - Date.now()) / 3_600_000);
    return [...EXPIRATION_OPTIONS].filter((option) => option.hours !== null)
      .sort((a, b) => Math.abs(a.hours! - remainingHours) - Math.abs(b.hours! - remainingHours))[0]?.value ?? "never";
  };

  const openComposer = (event: CommunityEvent | null = null) => {
    setEditingEvent(event);
    setTitle(event?.title ?? "");
    setDescription(event?.description ?? "");
    setEventLabel(event?.event_label ?? "");
    setAllowComments(event?.allow_comments ?? true);
    setStreamUrl(event?.stream_url ?? "");
    setExpirationChoice(getExpirationChoice(event?.expires_at ?? null));
    setImageUrl(event?.image_url ?? null);
    setImageUri(null);
    setModalVisible(true);
  };

  const pickBanner = async () => {
    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) {
      Toast.show({ type: "error", text1: "إذن الصور مطلوب" });
      return;
    }
    const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ["images"], allowsEditing: true, quality: 0.8 });
    if (!result.canceled) setImageUri(result.assets[0].uri);
  };

  const saveEvent = async () => {
    if (!sessionUser?.id || !title.trim() || !description.trim() || !eventLabel.trim()) {
      Toast.show({ type: "error", text1: "أكمل نوع الحدث والعنوان والوصف" });
      return;
    }
    setBusy(true);
    try {
      let uploadedImageUrl = imageUrl;
      if (imageUri) uploadedImageUrl = await uploadEventImage(imageUri, sessionUser.id);
      const input: CommunityEventInput = {
        title: title.trim(),
        description: description.trim(),
        event_label: eventLabel.trim(),
        image_url: uploadedImageUrl,
        stream_url: streamUrl.trim() || null,
        allow_comments: allowComments,
        expires_at: expirationChoice === "never"
          ? null
          : new Date(Date.now() + EXPIRATION_OPTIONS.find((option) => option.value === expirationChoice)!.hours! * 3_600_000).toISOString(),
      };
      if (editingEvent) await updateCommunityEvent(editingEvent.id, input);
      else await createCommunityEvent(input, sessionUser.id);
      setModalVisible(false);
      Toast.show({ type: "success", text1: editingEvent ? "تم تحديث الحدث" : "تم إنشاء الحدث" });
      await load();
    } catch (error) {
      Toast.show({ type: "error", text1: "تعذر حفظ الحدث", text2: formatCommunityError(error) });
    } finally {
      setBusy(false);
    }
  };

  const submitEntry = async () => {
    if (!entryEvent || !sessionUser?.id || !entryText.trim()) {
      Toast.show({ type: "error", text1: "اكتب الكود أو الرد أولاً" });
      return;
    }
    setBusy(true);
    try {
      await upsertMyCommunityEventEntry(entryEvent.id, sessionUser.id, entryText.trim());
      Toast.show({ type: "success", text1: "تم حفظ ردك" });
      setEntryEvent(null);
      await load();
    } catch (error) {
      Toast.show({ type: "error", text1: "تعذر حفظ الرد", text2: formatCommunityError(error) });
    } finally {
      setBusy(false);
    }
  };

  const openEvent = async (eventId: string) => {
    const isOpening = !expandedEventIds.includes(eventId);
    setExpandedEventIds((current) => isOpening ? [...current, eventId] : current.filter((id) => id !== eventId));
    if (!isOpening || showArchived) return;
    try {
      const viewsCount = await recordCommunityEventView(eventId);
      setEvents((current) => current.map((event) => event.id === eventId ? { ...event, views_count: viewsCount } : event));
    } catch (error) {
      Toast.show({ type: "error", text1: "تعذر تسجيل مشاهدة الحدث", text2: formatCommunityError(error) });
    }
  };

  const notificationEventId = route?.params?.eventId;
  useEffect(() => {
    if (!notificationEventId || handledNotificationEventId.current === notificationEventId) return;
    if (!events.some((event) => event.id === notificationEventId)) return;
    handledNotificationEventId.current = notificationEventId;
    if (!expandedEventIds.includes(notificationEventId)) void openEvent(notificationEventId);
  }, [notificationEventId, events, expandedEventIds]);

  const toggleEventArchived = async (event: CommunityEvent) => {
    try {
      await setCommunityEventActive(event.id, !event.is_active);
      await load();
    } catch (error) {
      Toast.show({ type: "error", text1: "تعذر تحديث حالة الحدث", text2: formatCommunityError(error) });
    }
  };

  const removeEvent = async () => {
    if (!eventPendingDelete) return;
    try {
      await deleteCommunityEvent(eventPendingDelete.id);
      Toast.show({ type: "success", text1: "تم حذف الحدث" });
      setEventPendingDelete(null);
      await load();
    } catch (error) {
      Toast.show({ type: "error", text1: "تعذر حذف الحدث", text2: formatCommunityError(error) });
    }
  };

  const copyEntry = async (value: string) => {
    await Clipboard.setStringAsync(value);
    Toast.show({ type: "success", text1: "تم نسخ الكود!" });
  };

  const openStreamUrl = async (value: string) => {
    const url = value.trim();
    if (!/^https?:\/\//i.test(url)) {
      Toast.show({ type: "error", text1: "الرابط غير صالح" });
      return;
    }
    try { await Linking.openURL(url); }
    catch { Toast.show({ type: "error", text1: "تعذر فتح الرابط" }); }
  };

  const authorName = (author: CommunityAuthor | null, onPress: () => void) => {
    if (!author) return null;
    const communityType = getCommunityAccountType(author.account_type);
    const colors = communityType
      ? getAccountTypeNameColors(communityType, theme.textPrimary === "#FFFFFF")
      : [theme.textPrimary];
    return (
      <Pressable onPress={onPress} style={styles.authorRow}>
        <UserAvatar avatarUri={author.avatar_url} border={null} size={32} />
        {colors.length > 1
          ? <GradientText colors={colors} style={styles.authorName}>{author.username}</GradientText>
          : (
            <View style={styles.authorNamePill}>
              <Text style={[styles.authorName, styles.authorNameOnPill]}>{author.username}</Text>
            </View>
          )}
        <TeamTagBadge tag={teamTags[author.id]} compact />
        {communityType && <Text style={styles.roleBadge}>{ACCOUNT_TYPE_LABELS[communityType]}</Text>}
      </Pressable>
    );
  };

  const renderEntry = (entry: CommunityEventEntry) => (
    <View key={entry.id} style={styles.entryCard}>
      {authorName(entry.author, () => entry.author && setActiveAuthor(entry.author))}
      <Text selectable style={styles.codeText}>{entry.code_or_text}</Text>
      <View style={styles.entryActions}>
        <Pressable style={styles.copyButton} onPress={() => void copyEntry(entry.code_or_text)}>
          <Ionicons name="copy-outline" size={15} color={theme.primary} />
          <Text style={styles.copyText}>نسخ</Text>
        </Pressable>
        {(entry.user_id === sessionUser?.id || isManager) && (
          <Pressable onPress={async () => {
            try { await deleteCommunityEventEntry(entry.id); await load(); }
            catch { Toast.show({ type: "error", text1: "تعذر حذف المشاركة" }); }
          }}>
            <Ionicons name="trash-outline" size={17} color={theme.error} />
          </Pressable>
        )}
      </View>
    </View>
  );

  const renderEvent = ({ item }: { item: CommunityEvent }) => {
    const expanded = expandedEventIds.includes(item.id);
    return (
      <View style={styles.card}>
        {item.image_url ? (
          <View>
            <ImageWithFallback uri={item.image_url} style={styles.banner} contentFit="cover" />
            <View style={styles.bannerOverlay}>
              <Text style={styles.labelBadge}>{item.event_label}</Text>
              <View style={[styles.viewCount, styles.viewCountPill]}>
                <Ionicons name="eye-outline" size={15} color="#FFFFFF" />
                <Text style={[styles.viewCountText, { color: "#FFFFFF" }]}>{item.views_count.toLocaleString("ar-EG")}</Text>
              </View>
            </View>
          </View>
        ) : null}
        <View style={styles.cardBody}>
          <View style={styles.cardTop}>
            {!item.image_url ? (
              <View style={styles.metadataRow}>
                <Text style={styles.labelBadge}>{item.event_label}</Text>
                <View style={styles.viewCount}>
                  <Ionicons name="eye-outline" size={15} color={theme.textMuted} />
                  <Text style={styles.viewCountText}>{item.views_count.toLocaleString("ar-EG")}</Text>
                </View>
              </View>
            ) : <View />}
            {isManager && (
              <View style={styles.managerActions}>
                <Pressable onPress={() => openComposer(item)} accessibilityLabel="تعديل الحدث"><Ionicons name="create-outline" size={20} color={theme.textSecondary} /></Pressable>
                <Pressable onPress={() => void toggleEventArchived(item)} accessibilityLabel={item.is_active ? "أرشفة الحدث" : "استعادة الحدث"}>
                  <Ionicons name={item.is_active ? "archive-outline" : "refresh-outline"} size={20} color={theme.textSecondary} />
                </Pressable>
                <Pressable onPress={() => setEventPendingDelete(item)} accessibilityLabel="حذف الحدث"><Ionicons name="trash-outline" size={19} color={theme.error} /></Pressable>
              </View>
            )}
          </View>
          <Text style={styles.eventTitle}>{item.title}</Text>
          <Text style={styles.description} numberOfLines={expanded ? undefined : 3}>{item.description}</Text>
          {authorName(item.creator, () => item.creator && setActiveAuthor(item.creator))}
          <View style={styles.cardActions}>
            <Pressable style={styles.expandButton} onPress={() => void openEvent(item.id)}>
              <Ionicons name={expanded ? "chevron-up" : "chevron-down"} size={17} color={theme.primary} />
              <Text style={styles.expandText}>{expanded ? "إخفاء التفاصيل" : "عرض التفاصيل"}</Text>
            </Pressable>
            {/^https?:\/\//i.test(item.stream_url ?? "") && (
              <Pressable style={styles.streamButton} onPress={() => void openStreamUrl(item.stream_url!)}>
                <Ionicons name="open-outline" size={16} color={theme.onPrimary} />
                <Text style={styles.streamButtonText}>رابط البث / التقديم</Text>
              </Pressable>
            )}
          </View>
          {expanded && (
            <View style={styles.expandedContent}>
              {!item.allow_comments && (
                <View style={styles.closedNotice}>
                  <Ionicons name="lock-closed-outline" size={17} color={theme.warning} />
                  <Text style={styles.closedNoticeText}>المشاركات مقفولة لهذا الحدث.</Text>
                </View>
              )}
              {item.allow_comments && sessionUser?.id && (
                <Pressable style={styles.entryButton} onPress={() => setEntryEvent(item)}>
                  <Ionicons name={item.entries.some((entry) => entry.user_id === sessionUser.id) ? "create-outline" : "add-circle-outline"} size={18} color={theme.onPrimary} />
                  <Text style={styles.entryButtonText}>{item.entries.some((entry) => entry.user_id === sessionUser.id) ? "تعديل ردي / مشاركتي" : "إضافة ردي / مشاركتي"}</Text>
                </Pressable>
              )}
              <Text style={styles.entriesHeading}>المشاركات ({item.entries.length})</Text>
              {item.entries.length === 0
                ? <Text style={styles.emptyEntries}>{item.allow_comments ? "لا توجد مشاركات بعد." : "لا توجد مشاركات سابقة."}</Text>
                : <ScrollView style={{ maxHeight: 340 }} nestedScrollEnabled showsVerticalScrollIndicator={false}>{item.entries.map(renderEntry)}</ScrollView>}
            </View>
          )}
        </View>
      </View>
    );
  };

  return (
    <View style={styles.root}>
      <View style={styles.header}>
        <View>
          <Text style={styles.heading}>الأحداث</Text>
          <Text style={styles.subheading}>أخبار ومشاركات مجتمع HOK Hub</Text>
        </View>
        {isManager && (
          <Pressable style={styles.createButton} onPress={() => openComposer()}>
            <Ionicons name="add" size={19} color={theme.onPrimary} />
            <Text style={styles.createText}>إنشاء حدث</Text>
          </Pressable>
        )}
      </View>
      {isManager && (
        <View style={styles.archiveFilters}>
          <Pressable onPress={() => setShowArchived(false)} style={[styles.archiveFilter, !showArchived && styles.archiveFilterActive]}>
            <Text style={[styles.archiveFilterText, !showArchived && styles.archiveFilterTextActive]}>النشطة</Text>
          </Pressable>
          <Pressable onPress={() => setShowArchived(true)} style={[styles.archiveFilter, showArchived && styles.archiveFilterActive]}>
            <Text style={[styles.archiveFilterText, showArchived && styles.archiveFilterTextActive]}>المؤرشفة</Text>
          </Pressable>
        </View>
      )}
      {isConnected === false
        ? <NoInternetState onRetry={() => void load()} />
        : loading
        ? <View style={{ flex: 1 }}><Text style={{ textAlign: "center", marginTop: 16, color: theme.textSecondary }}>جاري تحديث الأحداث...</Text><EventsSkeleton /></View>
        : (
          <FlatList
            data={events}
            keyExtractor={(event) => event.id}
            renderItem={renderEvent}
            refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => void load(true)} tintColor={theme.primary} />}
            contentContainerStyle={events.length ? styles.list : styles.emptyList}
            ListEmptyComponent={<View style={styles.empty}><Ionicons name="calendar-outline" size={42} color={theme.textMuted} /><Text style={styles.emptyTitle}>لا توجد أحداث نشطة حالياً</Text></View>}
            showsVerticalScrollIndicator={false}
          />
        )}

      <ToastAwareModal visible={modalVisible} transparent animationType="slide" onRequestClose={() => setModalVisible(false)}>
        <KeyboardAvoidingView style={styles.backdrop} behavior={Platform.OS === "ios" ? "padding" : undefined}>
          <Pressable style={StyleSheet.absoluteFill} onPress={() => setModalVisible(false)} />
          <View style={styles.sheet}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>{editingEvent ? "تعديل الحدث" : "إنشاء حدث"}</Text>
              <Pressable onPress={() => setModalVisible(false)}><Ionicons name="close" size={24} color={theme.textPrimary} /></Pressable>
            </View>
            <ScrollView keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
              <Text style={styles.fieldLabel}>نوع الحدث</Text>
              <TextInput style={styles.input} value={eventLabel} onChangeText={setEventLabel} placeholder="مثال: بطولة" placeholderTextColor={theme.textMuted} />
              <View style={styles.suggestionRow}>
                {EVENT_LABEL_SUGGESTIONS.map((label) => (
                  <Pressable key={label} onPress={() => setEventLabel(label)} style={[styles.suggestionChip, eventLabel === label && styles.suggestionChipActive]}>
                    <Text style={[styles.suggestionText, eventLabel === label && styles.suggestionTextActive]}>{label}</Text>
                  </Pressable>
                ))}
              </View>
              <TextInput style={styles.input} value={title} onChangeText={setTitle} placeholder="عنوان الحدث" placeholderTextColor={theme.textMuted} />
              <TextInput style={[styles.input, styles.multiline]} value={description} onChangeText={setDescription} placeholder="وصف الحدث" placeholderTextColor={theme.textMuted} multiline />
              <TextInput style={styles.input} value={streamUrl} onChangeText={setStreamUrl} placeholder="رابط البث أو التقديم (اختياري)" placeholderTextColor={theme.textMuted} autoCapitalize="none" keyboardType="url" />
              <View style={styles.switchRow}>
                <View style={styles.switchLabels}>
                  <Text style={styles.switchTitle}>التعليقات / المشاركات</Text>
                  <Text style={styles.switchDescription}>{allowComments ? "مفتوحة" : "مقفولة"}</Text>
                </View>
                <Switch value={allowComments} onValueChange={setAllowComments} trackColor={{ false: theme.border, true: theme.primary }} thumbColor="#fff" />
              </View>
              <Text style={styles.fieldLabel}>موعد انتهاء الحدث</Text>
              <View style={styles.suggestionRow}>
                {EXPIRATION_OPTIONS.map((option) => (
                  <Pressable key={option.value} onPress={() => setExpirationChoice(option.value)} style={[styles.suggestionChip, expirationChoice === option.value && styles.suggestionChipActive]}>
                    <Text style={[styles.suggestionText, expirationChoice === option.value && styles.suggestionTextActive]}>{option.label}</Text>
                  </Pressable>
                ))}
              </View>
              <Pressable style={styles.imagePicker} onPress={() => void pickBanner()}>
                <Ionicons name="image-outline" size={18} color={theme.primary} />
                <Text style={styles.pickText}>{imageUri || imageUrl ? "تغيير صورة الغلاف" : "إضافة صورة غلاف (اختياري)"}</Text>
              </Pressable>
              {imageUri ? <Image source={{ uri: imageUri }} style={styles.preview} /> : null}
              <Pressable style={styles.saveButton} onPress={() => void saveEvent()} disabled={busy}>
                {busy ? <ActivityIndicator color={theme.onPrimary} /> : <Text style={styles.createText}>حفظ</Text>}
              </Pressable>
            </ScrollView>
          </View>
        </KeyboardAvoidingView>
      </ToastAwareModal>

      <ToastAwareModal visible={!!entryEvent} transparent animationType="slide" onRequestClose={() => setEntryEvent(null)}>
        <KeyboardAvoidingView style={styles.backdrop} behavior={Platform.OS === "ios" ? "padding" : undefined}>
          <Pressable style={StyleSheet.absoluteFill} onPress={() => setEntryEvent(null)} />
          <View style={styles.sheet}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>{ownEntry ? "تعديل ردي / مشاركتي" : "إضافة ردي / مشاركتي"}</Text>
              <Pressable onPress={() => setEntryEvent(null)}><Ionicons name="close" size={24} color={theme.textPrimary} /></Pressable>
            </View>
            <TextInput style={[styles.input, styles.multiline]} value={entryText} onChangeText={setEntryText} placeholder="اكتب ردك أو مشاركتك هنا (100 حرف كحد أقصى)" placeholderTextColor={theme.textMuted} multiline maxLength={100} />
            <Text style={{ color: theme.textMuted, textAlign: "left", fontSize: 11 }}>{entryText.length}/100</Text>
            <Pressable style={styles.saveButton} onPress={() => void submitEntry()} disabled={busy}>
              {busy ? <ActivityIndicator color={theme.onPrimary} /> : <Text style={styles.createText}>حفظ المشاركة</Text>}
            </Pressable>
          </View>
        </KeyboardAvoidingView>
      </ToastAwareModal>
      <ConfirmationModal
        visible={!!eventPendingDelete}
        title="حذف الحدث"
        message="سيتم حذف الحدث وصورة الغلاف والمشاركات المرتبطة به. هل تريد المتابعة؟"
        confirmText="حذف"
        cancelText="إلغاء"
        onCancel={() => setEventPendingDelete(null)}
        onConfirm={() => void removeEvent()}
      />
      <PublicProfileBottomSheet visible={!!activeAuthor} author={activeAuthor} onClose={() => setActiveAuthor(null)} />
    </View>
  );
}

const createStyles = (theme: ThemeColors, bottom: number) => StyleSheet.create({
  root: { flex: 1, backgroundColor: theme.background },
  header: { flexDirection: "row-reverse", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 16, paddingVertical: 14 },
  heading: { ...TYPOGRAPHY.h2, color: theme.textPrimary, textAlign: "right" },
  subheading: { ...TYPOGRAPHY.caption, color: theme.textSecondary, textAlign: "right", marginTop: 3 },
  createButton: { flexDirection: "row-reverse", alignItems: "center", gap: 4, backgroundColor: theme.primary, borderRadius: 18, paddingHorizontal: 11, paddingVertical: 9 },
  createText: { ...TYPOGRAPHY.caption, color: theme.onPrimary, fontWeight: "700" },
  archiveFilters: { flexDirection: "row-reverse", gap: 8, paddingHorizontal: 14, paddingBottom: 10 },
  archiveFilter: { borderRadius: 14, backgroundColor: theme.surface, paddingHorizontal: 12, paddingVertical: 7, borderWidth: StyleSheet.hairlineWidth, borderColor: theme.border },
  archiveFilterActive: { backgroundColor: theme.primary, borderColor: theme.primary },
  archiveFilterText: { ...TYPOGRAPHY.caption, color: theme.textSecondary },
  archiveFilterTextActive: { color: theme.onPrimary, fontWeight: "700" },
  list: { paddingHorizontal: 14, paddingTop: 2, paddingBottom: bottom + 90 },
  emptyList: { flexGrow: 1, justifyContent: "center", paddingBottom: bottom },
  empty: { alignItems: "center", gap: 10 },
  emptyTitle: { ...TYPOGRAPHY.body, color: theme.textSecondary },
  card: { backgroundColor: theme.surface, borderRadius: 17, overflow: "hidden", marginBottom: 14, borderWidth: StyleSheet.hairlineWidth, borderColor: theme.border },
  bannerOverlay: { position: "absolute", top: 10, left: 10, right: 10, flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  viewCountPill: { backgroundColor: "rgba(0,0,0,0.55)", paddingHorizontal: 8, paddingVertical: 3, borderRadius: 12 },
  banner: { width: "100%", height: 150, backgroundColor: theme.surfaceElevated },
  cardBody: { padding: 12, gap: 7 },
  cardTop: { flexDirection: "row-reverse", alignItems: "center", justifyContent: "space-between" },
  metadataRow: { flexDirection: "row-reverse", alignItems: "center", gap: 10 },
  labelBadge: { ...TYPOGRAPHY.caption, color: theme.primary, backgroundColor: theme.surfaceElevated, paddingHorizontal: 9, paddingVertical: 4, borderRadius: 12 },
  viewCount: { flexDirection: "row", alignItems: "center", gap: 4 },
  viewCountText: { ...TYPOGRAPHY.caption, color: theme.textMuted },
  managerActions: { flexDirection: "row", gap: 12 },
  eventTitle: { ...TYPOGRAPHY.h3, color: theme.textPrimary, textAlign: "right" },
  description: { ...TYPOGRAPHY.body, color: theme.textSecondary, textAlign: "right", lineHeight: 22 },
  authorRow: { flexDirection: "row-reverse", alignItems: "center", gap: 7, alignSelf: "flex-start", paddingVertical: 2 },
  authorName: { ...TYPOGRAPHY.caption, fontWeight: "700" },
  authorNamePill: { backgroundColor: "rgba(0,0,0,0.55)", borderRadius: 999, paddingHorizontal: 10, paddingVertical: 3 },
  authorNameOnPill: { color: "#FFFFFF" },
  roleBadge: { ...TYPOGRAPHY.caption, fontSize: 10, color: theme.textPrimary, backgroundColor: theme.surfaceElevated, paddingHorizontal: 7, paddingVertical: 2, borderRadius: 8, overflow: "hidden" },
  cardActions: { flexDirection: "row-reverse", justifyContent: "space-between", alignItems: "center", gap: 8 },
  expandButton: { flexDirection: "row-reverse", alignItems: "center", gap: 4, paddingVertical: 5 },
  expandText: { ...TYPOGRAPHY.caption, color: theme.primary, fontWeight: "700" },
  streamButton: { flexDirection: "row-reverse", alignItems: "center", gap: 5, backgroundColor: theme.primary, borderRadius: 10, paddingHorizontal: 9, paddingVertical: 7 },
  streamButtonText: { ...TYPOGRAPHY.caption, color: theme.onPrimary, fontWeight: "700" },
  expandedContent: { gap: 9, paddingTop: 8, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: theme.border },
  closedNotice: { flexDirection: "row-reverse", alignItems: "center", gap: 7, backgroundColor: theme.surfaceElevated, borderRadius: 10, padding: 10 },
  closedNoticeText: { ...TYPOGRAPHY.caption, color: theme.warning, textAlign: "right" },
  entryButton: { flexDirection: "row-reverse", justifyContent: "center", alignItems: "center", gap: 6, backgroundColor: theme.primary, borderRadius: 12, paddingVertical: 10 },
  entryButtonText: { ...TYPOGRAPHY.caption, color: theme.onPrimary, fontWeight: "700" },
  entriesHeading: { ...TYPOGRAPHY.caption, color: theme.textPrimary, fontWeight: "700", textAlign: "right" },
  emptyEntries: { ...TYPOGRAPHY.caption, color: theme.textMuted, textAlign: "right" },
  entryCard: { backgroundColor: theme.background, borderRadius: 12, padding: 10, gap: 7, borderWidth: StyleSheet.hairlineWidth, borderColor: theme.border },
  codeText: { ...TYPOGRAPHY.body, color: theme.textPrimary, textAlign: "right", writingDirection: "auto" },
  noteText: { ...TYPOGRAPHY.caption, color: theme.textSecondary, textAlign: "right" },
  entryActions: { flexDirection: "row-reverse", alignItems: "center", justifyContent: "space-between" },
  copyButton: { flexDirection: "row-reverse", alignItems: "center", gap: 5, padding: 5 },
  copyText: { ...TYPOGRAPHY.caption, color: theme.primary, fontWeight: "700" },
  backdrop: { flex: 1, justifyContent: "flex-end", backgroundColor: "rgba(0,0,0,0.55)" },
  sheet: { backgroundColor: theme.background, borderTopLeftRadius: 22, borderTopRightRadius: 22, padding: 18, paddingBottom: bottom + 18, maxHeight: "90%", gap: 10 },
  modalHeader: { flexDirection: "row-reverse", justifyContent: "space-between", alignItems: "center", marginBottom: 9 },
  modalTitle: { ...TYPOGRAPHY.h3, color: theme.textPrimary },
  fieldLabel: { ...TYPOGRAPHY.caption, color: theme.textSecondary, textAlign: "right", marginBottom: 5 },
  input: { ...TYPOGRAPHY.body, color: theme.textPrimary, textAlign: "right", backgroundColor: theme.surface, borderRadius: 11, paddingHorizontal: 12, paddingVertical: 11, borderWidth: 1, borderColor: theme.border, marginBottom: 9 },
  multiline: { minHeight: 110, textAlignVertical: "top" },
  suggestionRow: { flexDirection: "row-reverse", flexWrap: "wrap", gap: 6, marginBottom: 10 },
  suggestionChip: { borderRadius: 14, backgroundColor: theme.surfaceElevated, paddingHorizontal: 9, paddingVertical: 6 },
  suggestionChipActive: { backgroundColor: theme.primary },
  suggestionText: { ...TYPOGRAPHY.caption, color: theme.textSecondary },
  suggestionTextActive: { color: theme.onPrimary },
  switchRow: { flexDirection: "row-reverse", alignItems: "center", justifyContent: "space-between", paddingVertical: 6 },
  switchLabels: { alignItems: "flex-end", gap: 2 },
  switchTitle: { ...TYPOGRAPHY.caption, color: theme.textPrimary, fontWeight: "700" },
  switchDescription: { ...TYPOGRAPHY.caption, color: theme.textSecondary },
  imagePicker: { flexDirection: "row-reverse", alignItems: "center", gap: 7, padding: 10 },
  pickText: { ...TYPOGRAPHY.caption, color: theme.textSecondary },
  preview: { width: "100%", height: 130, borderRadius: 12, marginBottom: 10, backgroundColor: theme.surfaceElevated },
  saveButton: { alignItems: "center", justifyContent: "center", minHeight: 44, backgroundColor: theme.primary, borderRadius: 12, marginTop: 5, marginBottom: 8 },
});

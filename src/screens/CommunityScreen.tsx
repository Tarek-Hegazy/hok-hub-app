import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  Image,
  KeyboardAvoidingView,
  Linking,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from "react-native";
import * as ImagePicker from "expo-image-picker";
import * as Clipboard from "expo-clipboard";
import { Ionicons } from "@expo/vector-icons";
import Toast from "react-native-toast-message";
import { useFocusEffect, useNavigation } from "@react-navigation/native";
import { resolveDestination } from "../services/destinations";
import { subscribeReconnect } from "../lib/reconnectBus";
import { useSelector } from "react-redux";
import { RootState } from "../store/store";
import TeamTagBadge from "../components/shared/TeamTagBadge";
import AdminRing, { isAdminAccount } from "../components/shared/AdminIdentity";
import useAccountTypeStyles from "../hooks/useAccountTypeStyles";
import { RADIUS } from "../theme/layout";
import { relativeArabic } from "../utils/relativeTime";
import { CHIP } from "../theme/chips";
import useTeamTags from "../hooks/useTeamTags";
import { useTheme } from "../context/ThemeContext";
import {
  CACHE_KEYS,
  COMMUNITY_EVENTS_CACHE_LIMIT,
  readCache,
  saveCache,
} from "../lib/offlineCache";
import { formatNumber } from "../lib/format";
import { SKELETON_DEFAULTS, readSkeletonCounts, saveSkeletonCounts } from "../lib/skeletonCounts";
import { EventsSkeleton, LoadingSkeleton } from "../components/shared/ScreenSkeletons";
import FitText from "../components/shared/FitText";
import NoInternetState from "../components/shared/NoInternetState";
import { useNetworkStatus } from "../hooks/useNetworkStatus";
import { useBottomSafeAreaPadding } from "../hooks/useBottomSafeAreaPadding";
import PageHeader from "../components/shared/PageHeader";
import useUiStrings from "../hooks/useUiStrings";
import { getBlockedIdSet, refreshBlockedIds, subscribeBlocks } from "../services/blocks";
import { ThemeColors } from "../theme/theme";
import { TYPOGRAPHY, SECTION_TYPE, APP_FONT, TYPE } from "../theme/typography";
import {
  CommunityAuthor,
  ACCOUNT_TYPE_LABELS,
  getCommunityAccountType,
} from "../constants/communityRoles";
import {
  CommunityEvent,
  CommunityEventEntry,
  CommunityEventInput,
  createCommunityEvent,
  deleteCommunityEvent,
  deleteCommunityEventEntry,
  fetchCommunityEvents,
  cleanupExpiredCommunityEvents,
  formatCommunityError,
  recordCommunityEventView,
  setCommunityEventActive,
  updateCommunityEvent,
  upsertMyCommunityEventEntry,
  uploadEventImage,
} from "../services/eventsService";
import ToastAwareModal from "../components/shared/ToastAwareModal";
import ImageWithFallback from "../components/shared/ImageWithFallback";
import PublicProfileBottomSheet from "../components/community/PublicProfileBottomSheet";
import { LinearGradient } from "expo-linear-gradient";
import UserAvatar from "../components/profile/UserAvatar";
import UserName from "../components/shared/UserName";
import { bylineNamePill } from "../components/shared/OwnerIdentityRow";
import ConfirmationModal from "../components/shared/ConfirmationModal";
import { useImageConfirm } from "../components/shared/ImageConfirmProvider";

const EVENT_LABEL_SUGGESTIONS = ["بطولة", "تقديم", "بث مباشر", "تبادل أكواد", "تنويه"];
const EXPIRATION_OPTIONS = [
  { value: "never", label: "بدون انتهاء", hours: null },
  { value: "24h", label: "بعد 24 ساعة", hours: 24 },
  { value: "3d", label: "بعد 3 أيام", hours: 72 },
  { value: "7d", label: "بعد 7 أيام", hours: 168 },
  { value: "14d", label: "بعد 14 يوم", hours: 336 },
] as const;
type ExpirationChoice = (typeof EXPIRATION_OPTIONS)[number]["value"];

interface Props {
  route?: { params?: { eventId?: string } };
}

const EVENTS_STRINGS: Record<string, string> = {
  "events.title": "الأحداث",
  "events.subtitle": "أخبار ومشاركات مجتمع HOK Hub",
  "events.create": "إنشاء حدث",
  "events.tab_active": "النشطة",
  "events.tab_archived": "المؤرشفة",
};

/** اسم زرار اللينك حسب نوع الوجهة — نفس صيغة الوجهات المخزنة في destinations. */
function linkButtonLabel(destination: string): string {
  if (destination.startsWith("EquipmentDetail")) return "افتح المعدة";
  if (destination.startsWith("HeroDetail")) return "افتح البطل";
  return "افتح التفاصيل";
}

export default function CommunityScreen({ route }: Props) {
  const { theme, mode } = useTheme();
  const strings = useUiStrings(EVENTS_STRINGS);
  // المحظورين: منشوراتهم بتختفي عند اللي حظرهم بس.
  const [blockedIds, setBlockedIds] = useState<Set<string>>(getBlockedIdSet());
  useAccountTypeStyles();
  const bottom = useBottomSafeAreaPadding();
  const styles = useMemo(() => createStyles(theme, bottom), [theme, bottom]);
  const teamTags = useTeamTags();
  const sessionUser = useSelector((state: RootState) => state.auth.session?.user);
  const profile = useSelector((state: RootState) => state.profile.profile);
  const accountType = String(profile?.account_type ?? "").toUpperCase();
  const isManager = accountType === "ADMIN" || accountType === "MODERATOR";

  const [events, setEvents] = useState<CommunityEvent[]>([]);

  useEffect(() => {
    void refreshBlockedIds().then(setBlockedIds);
    return subscribeBlocks(() => setBlockedIds(new Set(getBlockedIdSet())));
  }, []);
  // أول ما الشاشة تفتح: آخر أحداث محفوظة بتتعرض قبل أي طلب شبكة.
  useEffect(() => {
    let alive = true;
    void readCache<CommunityEvent[]>(CACHE_KEYS.communityEvents).then((cached) => {
      if (alive && cached && cached.length)
        setEvents((current) => (current.length ? current : cached));
    });
    return () => {
      alive = false;
    };
  }, []);
  const [showArchived, setShowArchived] = useState(false);
  const [loading, setLoading] = useState(true);
  // عدد سكلتون الأحداث = آخر عدد بوستات حقيقي.
  const [skeletonCounts, setSkeletonCounts] = useState(SKELETON_DEFAULTS);

  useEffect(() => {
    void readSkeletonCounts().then(setSkeletonCounts);
  }, []);

  useEffect(() => {
    if (loading) return;
    if (events.length > 0) saveSkeletonCounts({ events: events.length });
  }, [loading, events.length]);
  const isConnected = useNetworkStatus();
  const [refreshing, setRefreshing] = useState(false);
  // تحميل تدريجي للأحداث: ٢٠ في الصفحة، وصفحة كمان لما نوصل لآخر القايمة.
  const [page, setPage] = useState(0);
  const [hasMore, setHasMore] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [expandedEventIds, setExpandedEventIds] = useState<string[]>([]);
  const [modalVisible, setModalVisible] = useState(false);
  const [editingEvent, setEditingEvent] = useState<CommunityEvent | null>(null);
  const [activeAuthor, setActiveAuthor] = useState<CommunityAuthor | null>(null);
  // الشاشة بتتنقّل لتبويبات بالاسم العربي (زي «الحساب»)، والتبويبات مش جزء من
  // RootStackParamList، فبنوصّف اللي بنستخدمه بس بدل any.
  const navigation = useNavigation<{
    navigate: (name: string, params?: object) => void;
    push: (name: string, params?: object) => void;
    goBack: () => void;
  }>();
  const myId = useSelector(
    (state: RootState) => state.auth.session?.user?.id ?? state.profile.profile?.id ?? null,
  );
  const openAuthor = (author: CommunityAuthor | null) => {
    if (!author) return;
    if (myId && author.id === myId) {
      navigation.navigate("الحساب");
      return;
    }
    setActiveAuthor(author);
  };
  const [entryEvent, setEntryEvent] = useState<CommunityEvent | null>(null);
  const [ownEntry, setOwnEntry] = useState<CommunityEventEntry | null>(null);
  const [entryText, setEntryText] = useState("");
  const [eventPendingDelete, setEventPendingDelete] = useState<CommunityEvent | null>(null);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [eventLabel, setEventLabel] = useState("");
  const [badgeLabel, setBadgeLabel] = useState("");
  // النقاط القصيرة: سطر لكل نقطة — أسهل في الكتابة من مصفوفة في فورم موبايل.
  const [bulletsText, setBulletsText] = useState("");
  const [allowComments, setAllowComments] = useState(true);
  const [streamUrl, setStreamUrl] = useState("");
  const [expirationChoice, setExpirationChoice] = useState<ExpirationChoice>("never");
  const [imageUri, setImageUri] = useState<string | null>(null);
  const [imageUrl, setImageUrl] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const handledNotificationEventId = useRef<string | null>(null);

  const load = useCallback(
    async (isRefresh = false) => {
      if (isRefresh) setRefreshing(true);
      try {
        if (isManager) {
          await cleanupExpiredCommunityEvents();
        }
        const firstPage = await fetchCommunityEvents(showArchived, 0);
        setEvents(firstPage);
        // آخر ٢٠ حدث بيتحفظوا عشان الشاشة تفتح من غير نت.
        if (!showArchived)
          void saveCache(
            CACHE_KEYS.communityEvents,
            firstPage.slice(0, COMMUNITY_EVENTS_CACHE_LIMIT),
          );
        setPage(0);
        setHasMore(firstPage.length >= 20);
      } catch (error) {
        Toast.show({
          type: "error",
          text1: "تعذر تحميل الأحداث",
          text2: formatCommunityError(error),
        });
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [isManager, showArchived],
  );

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  // شات الفريق/المجتمع بيعيد تحميل أول صفحة لما النت يرجع.
  useEffect(() => subscribeReconnect(() => void load()), [load]);

  const loadMore = useCallback(async () => {
    if (loadingMore || !hasMore) return;
    setLoadingMore(true);
    try {
      const next = await fetchCommunityEvents(showArchived, page + 1);
      setEvents((current) => {
        const seen = new Set(current.map((event) => event.id));
        return [...current, ...next.filter((event) => !seen.has(event.id))];
      });
      setPage((current) => current + 1);
      setHasMore(next.length >= 20);
    } catch {
      // فشل تحميل صفحة زيادة مش خطأ بيكسر الشاشة — اللي اتحمّل بيفضل معروض.
    } finally {
      setLoadingMore(false);
    }
  }, [hasMore, loadingMore, page, showArchived]);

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
    return (
      [...EXPIRATION_OPTIONS]
        .filter((option) => option.hours !== null)
        .sort(
          (a, b) => Math.abs(a.hours! - remainingHours) - Math.abs(b.hours! - remainingHours),
        )[0]?.value ?? "never"
    );
  };

  const openComposer = (event: CommunityEvent | null = null) => {
    setEditingEvent(event);
    setTitle(event?.title ?? "");
    setDescription(event?.description ?? "");
    setEventLabel(event?.event_label ?? "");
    setBadgeLabel(event?.badge_label ?? "");
    setBulletsText((event?.bullets ?? []).join("\n"));
    setAllowComments(event?.allow_comments ?? true);
    setStreamUrl(event?.stream_url ?? "");
    setExpirationChoice(getExpirationChoice(event?.expires_at ?? null));
    setImageUrl(event?.image_url ?? null);
    setImageUri(null);
    setModalVisible(true);
  };

  const confirmImage = useImageConfirm();
  const pickBanner = async () => {
    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) {
      Toast.show({ type: "error", text1: "إذن الصور مطلوب" });
      return;
    }
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ["images"],
      allowsEditing: true,
      quality: 0.8,
    });
    if (result.canceled) return;
    if (!(await confirmImage(result.assets[0].uri, "صورة الفعالية"))) return;
    setImageUri(result.assets[0].uri);
  };

  const saveEvent = async () => {
    // أوفلاين: إنشاء/تعديل حدث محتاج شبكة.
    if (isConnected === false) {
      Toast.show({
        type: "error",
        text1: "مفيش نت",
        text2: "إنشاء أو تعديل حدث محتاج اتصال بالإنترنت.",
      });
      return;
    }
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
        badge_label: badgeLabel.trim() || null,
        bullets: bulletsText
          .split("\n")
          .map((line) => line.trim())
          .filter(Boolean),
        image_url: uploadedImageUrl,
        stream_url: streamUrl.trim() || null,
        allow_comments: allowComments,
        expires_at:
          expirationChoice === "never"
            ? null
            : new Date(
                Date.now() +
                  EXPIRATION_OPTIONS.find((option) => option.value === expirationChoice)!.hours! *
                    3_600_000,
              ).toISOString(),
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
    // أوفلاين: الرد على حدث محتاج شبكة.
    if (isConnected === false) {
      Toast.show({ type: "error", text1: "مفيش نت", text2: "الرد على حدث محتاج اتصال بالإنترنت." });
      return;
    }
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
      Toast.show({
        type: "error",
        text1: String(error).includes("BLOCKED_WORD")
          ? "الرد فيه كلمة ممنوعة، عدّله وحاول مرة أخرى"
          : "تعذر حفظ الرد",
        text2: formatCommunityError(error),
      });
    } finally {
      setBusy(false);
    }
  };

  const openEvent = async (eventId: string) => {
    const isOpening = !expandedEventIds.includes(eventId);
    setExpandedEventIds((current) =>
      isOpening ? [...current, eventId] : current.filter((id) => id !== eventId),
    );
    if (!isOpening || showArchived) return;
    try {
      const viewsCount = await recordCommunityEventView(eventId);
      setEvents((current) =>
        current.map((event) =>
          event.id === eventId ? { ...event, views_count: viewsCount } : event,
        ),
      );
    } catch (error) {
      Toast.show({
        type: "error",
        text1: "تعذر تسجيل مشاهدة الحدث",
        text2: formatCommunityError(error),
      });
    }
  };

  const notificationEventId = route?.params?.eventId;
  useEffect(() => {
    if (!notificationEventId || handledNotificationEventId.current === notificationEventId) return;
    if (!events.some((event) => event.id === notificationEventId)) return;
    handledNotificationEventId.current = notificationEventId;
    if (!expandedEventIds.includes(notificationEventId)) void openEvent(notificationEventId);
    // openEvent دالة في الكومبوننت؛ الاعتماد عليها كان هيعيد التنفيذ كل رندر.
    // التنفيذ محمي بـhandledNotificationEventId (ref) فمفيش تكرار.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [notificationEventId, events, expandedEventIds]);

  const toggleEventArchived = async (event: CommunityEvent) => {
    try {
      await setCommunityEventActive(event.id, !event.is_active);
      await load();
    } catch (error) {
      Toast.show({
        type: "error",
        text1: "تعذر تحديث حالة الحدث",
        text2: formatCommunityError(error),
      });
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
    try {
      await Linking.openURL(url);
    } catch {
      Toast.show({ type: "error", text1: "تعذر فتح الرابط" });
    }
  };

  const authorName = (author: CommunityAuthor | null, onPress: () => void) => {
    if (!author) return null;
    const communityType = getCommunityAccountType(author.account_type);
    const admin = isAdminAccount(author.account_type);
    return (
      <Pressable onPress={onPress} style={styles.authorRow}>
        <AdminRing accountType={author.account_type} radius={16}>
          <UserAvatar avatarUri={author.avatar_url} border={null} size={32} showBorder={!admin} />
        </AdminRing>
        <View
          style={[
            styles.authorNamePill,
            bylineNamePill(theme, mode === "light" ? "light" : "dark"),
          ]}
        >
          <UserName
            name={author.username}
            accountType={author.account_type}
            bold={admin}
            numberOfLines={1}
            style={[styles.authorName]}
          />
        </View>
        {teamTags[author.id] || communityType ? (
          <View style={styles.badgeCluster}>
            <TeamTagBadge tag={teamTags[author.id]} compact />
            {communityType && (
              <Text style={styles.roleBadge}>{ACCOUNT_TYPE_LABELS[communityType]}</Text>
            )}
          </View>
        ) : null}
      </Pressable>
    );
  };

  const renderEntry = (entry: CommunityEventEntry) => (
    <View key={entry.id} style={styles.entryCard}>
      {authorName(entry.author, () => openAuthor(entry.author))}
      <Text selectable style={styles.codeText}>
        {entry.code_or_text}
      </Text>
      <View style={styles.entryActions}>
        <Pressable style={styles.copyButton} onPress={() => void copyEntry(entry.code_or_text)}>
          <Ionicons name="copy-outline" size={15} color={theme.primary} />
          <Text style={styles.copyText}>نسخ</Text>
        </Pressable>
        {(entry.user_id === sessionUser?.id || isManager) && (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="حذف المشاركة"
            onPress={async () => {
              try {
                await deleteCommunityEventEntry(entry.id);
                await load();
              } catch {
                Toast.show({ type: "error", text1: "تعذر حذف المشاركة" });
              }
            }}
          >
            <Ionicons name="trash-outline" size={17} color={theme.error} />
          </Pressable>
        )}
      </View>
    </View>
  );

  const renderExpanded = (item: CommunityEvent) => {
    if (!expandedEventIds.includes(item.id)) return null;
    // الوجهة بتتحسب مرة واحدة هنا: جوه الـclosure النوع مش بيتضيّق، فبنحتفظ
    // بالنتيجة نفسها بدل ما نعيد الحساب في مكانين.
    const linkTarget = item.link_destination ? resolveDestination(item.link_destination) : null;
    return (
      <View style={styles.expandedContent}>
        {isManager && (
          <View style={styles.managerActions}>
            <Pressable onPress={() => openComposer(item)} accessibilityLabel="تعديل الحدث">
              <Ionicons name="create-outline" size={20} color={theme.textSecondary} />
            </Pressable>
            <Pressable
              onPress={() => void toggleEventArchived(item)}
              accessibilityLabel={item.is_active ? "أرشفة الحدث" : "استعادة الحدث"}
            >
              <Ionicons
                name={item.is_active ? "archive-outline" : "refresh-outline"}
                size={20}
                color={theme.textSecondary}
              />
            </Pressable>
            <Pressable onPress={() => setEventPendingDelete(item)} accessibilityLabel="حذف الحدث">
              <Ionicons name="trash-outline" size={19} color={theme.error} />
            </Pressable>
          </View>
        )}
        {linkTarget ? (
          <Pressable
            style={styles.linkButton}
            accessibilityRole="button"
            accessibilityLabel={linkButtonLabel(item.link_destination ?? "")}
            onPress={() => navigation.push(linkTarget.route, linkTarget.params)}
          >
            <Ionicons name="pricetag-outline" size={14} color={theme.onPrimaryFill} />
            <Text style={styles.linkButtonText}>
              {linkButtonLabel(item.link_destination ?? "")}
            </Text>
          </Pressable>
        ) : null}
        {(item.bullets ?? []).length ? (
          <View style={styles.bulletsBox}>
            {(item.bullets ?? []).map((line, index) => (
              <View key={`${item.id}-bullet-${index}`} style={styles.bulletRow}>
                <View style={styles.bulletDot} />
                <Text style={styles.bulletText}>{line}</Text>
              </View>
            ))}
          </View>
        ) : null}
        {!item.allow_comments && (
          <View style={styles.closedNotice}>
            <Ionicons name="lock-closed-outline" size={17} color={theme.warning} />
            <Text style={styles.closedNoticeText}>المشاركات مقفولة لهذا الحدث.</Text>
          </View>
        )}
        {item.allow_comments && sessionUser?.id && (
          <Pressable style={styles.entryButton} onPress={() => setEntryEvent(item)}>
            <Ionicons
              name={
                item.entries.some((entry) => entry.user_id === sessionUser.id)
                  ? "create-outline"
                  : "add-circle-outline"
              }
              size={18}
              color={theme.onPrimaryFill}
            />
            <Text style={styles.entryButtonText}>
              {item.entries.some((entry) => entry.user_id === sessionUser.id)
                ? "تعديل ردي / مشاركتي"
                : "إضافة ردي / مشاركتي"}
            </Text>
          </Pressable>
        )}
        <Text style={styles.entriesHeading}>المشاركات ({item.entries.length})</Text>
        {item.entries.length === 0 ? (
          <Text style={styles.emptyEntries}>
            {item.allow_comments ? "لا توجد مشاركات بعد." : "لا توجد مشاركات سابقة."}
          </Text>
        ) : (
          <ScrollView
            style={{ maxHeight: 340 }}
            nestedScrollEnabled
            showsVerticalScrollIndicator={false}
          >
            {item.entries.map(renderEntry)}
          </ScrollView>
        )}
      </View>
    );
  };

  const entriesLabel = (count: number) => `${count} مشاركة`;

  const postBadges = (item: CommunityEvent, onImage = false) => {
    const freeBadge = (item.badge_label ?? "").trim();
    if (item.is_pinned !== true && item.is_official !== true && !freeBadge) return null;
    const textColor = onImage ? theme.onImage : theme.primary;
    return (
      <View style={styles.badgeRow}>
        {freeBadge ? (
          <View style={[styles.badge, onImage ? styles.badgeOnImage : styles.badgePlain]}>
            <Text style={[styles.badgeText, { color: textColor }]}>{freeBadge}</Text>
          </View>
        ) : null}
        {item.is_pinned === true && (
          <View style={[styles.badge, onImage ? styles.badgeOnImage : styles.badgePlain]}>
            <Ionicons name="pin" size={9} color={textColor} />
            <Text style={[styles.badgeText, { color: textColor }]}>مثبّت</Text>
          </View>
        )}
        {item.is_official === true && (
          <View style={[styles.badge, onImage ? styles.badgeOnImage : styles.badgePlain]}>
            <Ionicons name="shield-checkmark" size={9} color={textColor} />
            <Text style={[styles.badgeText, { color: textColor }]}>إعلان رسمي</Text>
          </View>
        )}
      </View>
    );
  };

  const renderFeatured = (item: CommunityEvent) => {
    const expanded = expandedEventIds.includes(item.id);
    const hasStream = /^https?:\/\//i.test(item.stream_url ?? "");
    return (
      <View style={styles.feat}>
        <View style={styles.featCover}>
          {item.image_url ? (
            <ImageWithFallback
              uri={item.image_url}
              style={StyleSheet.absoluteFillObject}
              contentFit="cover"
            />
          ) : (
            <LinearGradient
              colors={[theme.primary + "4D", theme.card, theme.background]}
              start={{ x: 1, y: 0 }}
              end={{ x: 0.2, y: 1 }}
              style={StyleSheet.absoluteFillObject}
            />
          )}
          <LinearGradient
            colors={theme.scrim as unknown as [string, string, string]}
            locations={[0, 0.42, 1]}
            style={StyleSheet.absoluteFillObject}
          />
          <View style={styles.coverTop}>
            <View style={styles.badgeRow}>
              <Text style={styles.coverLabel}>{item.event_label}</Text>
              {postBadges(item, true)}
            </View>
            <View style={styles.viewPill}>
              <Ionicons name="eye-outline" size={12} color={theme.onImage} />
              <Text style={styles.viewPillText}>{formatNumber(item.views_count)}</Text>
            </View>
          </View>
          <Text style={styles.featTitle} numberOfLines={2}>
            {item.title}
          </Text>
        </View>
        <View style={styles.featBody}>
          <Text style={styles.featDesc} numberOfLines={expanded ? undefined : 2}>
            {item.description}
          </Text>
          {/* صف الهوية لوحده والوقت والعدّاد في صف تحته: أي زحمة في صف واحد
              كانت بتقطّع «منذ …» على سطرين. */}
          <View style={styles.featMeta}>
            {authorName(item.creator, () => openAuthor(item.creator))}
          </View>
          <View style={styles.featSubMeta}>
            <View style={styles.entriesCount}>
              <Ionicons
                name="chatbubble-ellipses-outline"
                size={12}
                color={theme.sectionSubtitle}
              />
              <Text style={styles.entriesCountText} numberOfLines={1}>
                {entriesLabel(item.entries.length)}
              </Text>
            </View>
            <Text style={styles.featDot}>·</Text>
            <Text style={styles.featTime} numberOfLines={1}>
              {relativeArabic(item.created_at)}
            </Text>
          </View>
          <View style={styles.featActions}>
            <Pressable style={styles.ghostButton} onPress={() => void openEvent(item.id)}>
              <Text style={styles.ghostButtonText}>
                {expanded ? "إخفاء التفاصيل" : "عرض التفاصيل"}
              </Text>
              <Ionicons
                name={expanded ? "chevron-up" : "chevron-down"}
                size={12}
                color={theme.primary}
              />
            </Pressable>
            {hasStream && (
              <Pressable
                style={styles.streamButton}
                onPress={() => void openStreamUrl(item.stream_url!)}
              >
                <Text style={styles.streamButtonText}>رابط البث / التقديم</Text>
                <Ionicons name="open-outline" size={11} color={theme.onPrimaryFill} />
              </Pressable>
            )}
          </View>
          {renderExpanded(item)}
        </View>
      </View>
    );
  };

  const renderEvent = ({ item }: { item: CommunityEvent }) => {
    const expanded = expandedEventIds.includes(item.id);
    const creatorName = item.creator?.username ?? "عضو";
    return (
      <View style={styles.evCard}>
        <Pressable style={styles.evRow} onPress={() => void openEvent(item.id)}>
          <View style={styles.thumb}>
            {item.image_url ? (
              <ImageWithFallback
                uri={item.image_url}
                style={StyleSheet.absoluteFillObject}
                contentFit="cover"
              />
            ) : (
              <LinearGradient
                colors={[theme.primary + "40", theme.card]}
                start={{ x: 1, y: 0 }}
                end={{ x: 0, y: 1 }}
                style={StyleSheet.absoluteFillObject}
              />
            )}
          </View>
          <View style={styles.evInfo}>
            <View style={styles.evTop}>
              <Text style={styles.evLabel}>{item.event_label}</Text>
              {postBadges(item)}
              <View style={styles.evViews}>
                <Ionicons name="eye-outline" size={11} color={theme.textMuted} />
                <Text style={styles.evViewsText}>{formatNumber(item.views_count)}</Text>
              </View>
            </View>
            <Text style={styles.evTitle} numberOfLines={1}>
              {item.title}
            </Text>
            <Text style={styles.evDesc} numberOfLines={1}>
              {item.description}
            </Text>
            <View style={styles.evMeta}>
              <View style={styles.metaAv}>
                <Text style={styles.metaAvText}>{creatorName.charAt(0)}</Text>
              </View>
              <Text style={styles.evMetaText}>{creatorName}</Text>
              <Text style={styles.evSep}>·</Text>
              <Text style={styles.evMetaText}>{entriesLabel(item.entries.length)}</Text>
              <Text style={styles.evSep}>·</Text>
              <Text style={styles.evMetaText}>{relativeArabic(item.created_at)}</Text>
            </View>
          </View>
          <Ionicons
            name={expanded ? "chevron-up" : "chevron-back"}
            size={16}
            color={theme.primary}
            style={styles.chev}
          />
        </Pressable>
        {renderExpanded(item)}
      </View>
    );
  };

  return (
    <View style={styles.root}>
      <PageHeader
        title={strings["events.title"]}
        subtitle={strings["events.subtitle"]}
        right={
          isManager ? (
            <Pressable style={styles.createButton} onPress={() => openComposer()}>
              <Ionicons name="add" size={17} color={theme.onPrimaryFill} />
              <Text style={styles.createText}>{strings["events.create"]}</Text>
            </Pressable>
          ) : null
        }
      />
      {isManager && (
        <View style={styles.archiveFilters}>
          <Pressable
            onPress={() => setShowArchived(false)}
            style={[styles.archiveFilter, !showArchived && styles.archiveFilterActive]}
          >
            <FitText
              label={strings["events.tab_active"]}
              style={[styles.archiveFilterText, !showArchived && styles.archiveFilterTextActive]}
            />
          </Pressable>
          <Pressable
            onPress={() => setShowArchived(true)}
            style={[styles.archiveFilter, showArchived && styles.archiveFilterActive]}
          >
            <FitText
              label={strings["events.tab_archived"]}
              style={[styles.archiveFilterText, showArchived && styles.archiveFilterTextActive]}
            />
          </Pressable>
        </View>
      )}
      {isConnected === false && events.length === 0 ? (
        <NoInternetState onRetry={() => void load()} />
      ) : loading ? (
        <LoadingSkeleton label="جاري تحديث الأحداث...">
          <EventsSkeleton count={skeletonCounts.events} />
        </LoadingSkeleton>
      ) : (
        <FlatList
          data={events.filter((event) => !blockedIds.has(event.created_by)).slice(1)}
          keyExtractor={(event) => event.id}
          renderItem={renderEvent}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => void load(true)}
              tintColor={theme.primary}
            />
          }
          onEndReached={() => void loadMore()}
          onEndReachedThreshold={0.4}
          ListFooterComponent={
            loadingMore ? (
              <ActivityIndicator color={theme.primary} style={{ marginVertical: 16 }} />
            ) : null
          }
          contentContainerStyle={styles.list}
          ListHeaderComponent={
            <View>
              {events.filter((event) => !blockedIds.has(event.created_by))[0]
                ? renderFeatured(events.filter((event) => !blockedIds.has(event.created_by))[0])
                : null}
              {events.length > 1 && (
                <View style={styles.sectionHead}>
                  <View style={styles.sectionRule} />
                  <View>
                    <Text style={styles.sectionTitle}>أحداث أخرى</Text>
                    <Text style={styles.sectionSub}>اضغط على أي حدث لعرض التفاصيل والمشاركات</Text>
                  </View>
                </View>
              )}
            </View>
          }
          ListEmptyComponent={
            events.length ? null : (
              <View style={styles.empty}>
                <Ionicons name="calendar-outline" size={42} color={theme.textMuted} />
                <Text style={styles.emptyTitle}>لا توجد أحداث نشطة حالياً</Text>
              </View>
            )
          }
          showsVerticalScrollIndicator={false}
        />
      )}

      <ToastAwareModal
        visible={modalVisible}
        transparent
        animationType="slide"
        onRequestClose={() => setModalVisible(false)}
      >
        <KeyboardAvoidingView
          style={styles.backdrop}
          behavior={Platform.OS === "ios" ? "padding" : "height"}
        >
          <Pressable style={StyleSheet.absoluteFill} onPress={() => setModalVisible(false)} />
          <View style={styles.sheet}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>{editingEvent ? "تعديل الحدث" : "إنشاء حدث"}</Text>
              <Pressable onPress={() => setModalVisible(false)}>
                <Ionicons name="close" size={24} color={theme.textPrimary} />
              </Pressable>
            </View>
            <ScrollView
              keyboardShouldPersistTaps="handled"
              automaticallyAdjustKeyboardInsets
              showsVerticalScrollIndicator={false}
            >
              <Text style={styles.fieldLabel}>نوع الحدث</Text>
              <TextInput
                style={styles.input}
                value={eventLabel}
                onChangeText={setEventLabel}
                placeholder="مثال: بطولة"
                placeholderTextColor={theme.textMuted}
              />
              <View style={styles.suggestionRow}>
                {EVENT_LABEL_SUGGESTIONS.map((label) => (
                  <Pressable
                    key={label}
                    onPress={() => setEventLabel(label)}
                    style={[
                      styles.suggestionChip,
                      eventLabel === label && styles.suggestionChipActive,
                    ]}
                  >
                    <Text
                      style={[
                        styles.suggestionText,
                        eventLabel === label && styles.suggestionTextActive,
                      ]}
                    >
                      {label}
                    </Text>
                  </Pressable>
                ))}
              </View>
              <Text style={styles.fieldLabel}>الشارة (اختياري)</Text>
              <TextInput
                style={styles.input}
                value={badgeLabel}
                onChangeText={setBadgeLabel}
                placeholder="مثال: جديد / موسمي"
                placeholderTextColor={theme.textMuted}
              />
              <Text style={styles.fieldLabel}>نقاط قصيرة (سطر لكل نقطة)</Text>
              <TextInput
                style={[styles.input, styles.multilineInput]}
                value={bulletsText}
                onChangeText={setBulletsText}
                placeholder="مدافع: عاصفة ثلجية 5 ث\nمقاتل: استعادة صحة وهجوم أعلى"
                placeholderTextColor={theme.textMuted}
                multiline
                textAlignVertical="top"
              />
              <TextInput
                style={styles.input}
                value={title}
                onChangeText={setTitle}
                placeholder="عنوان الحدث"
                placeholderTextColor={theme.textMuted}
              />
              <TextInput
                style={[styles.input, styles.multiline]}
                value={description}
                onChangeText={setDescription}
                placeholder="وصف الحدث"
                placeholderTextColor={theme.textMuted}
                multiline
              />
              <TextInput
                style={styles.input}
                value={streamUrl}
                onChangeText={setStreamUrl}
                placeholder="رابط البث أو التقديم (اختياري)"
                placeholderTextColor={theme.textMuted}
                autoCapitalize="none"
                keyboardType="url"
              />
              <View style={styles.switchRow}>
                <View style={styles.switchLabels}>
                  <Text style={styles.switchTitle}>التعليقات / المشاركات</Text>
                  <Text style={styles.switchDescription}>
                    {allowComments ? "مفتوحة" : "مقفولة"}
                  </Text>
                </View>
                <Switch
                  value={allowComments}
                  onValueChange={setAllowComments}
                  trackColor={{ false: theme.border, true: theme.primary }}
                  thumbColor={theme.onImage}
                />
              </View>
              <Text style={styles.fieldLabel}>موعد انتهاء الحدث</Text>
              <View style={styles.suggestionRow}>
                {EXPIRATION_OPTIONS.map((option) => (
                  <Pressable
                    key={option.value}
                    onPress={() => setExpirationChoice(option.value)}
                    style={[
                      styles.suggestionChip,
                      expirationChoice === option.value && styles.suggestionChipActive,
                    ]}
                  >
                    <Text
                      style={[
                        styles.suggestionText,
                        expirationChoice === option.value && styles.suggestionTextActive,
                      ]}
                    >
                      {option.label}
                    </Text>
                  </Pressable>
                ))}
              </View>
              <Pressable style={styles.imagePicker} onPress={() => void pickBanner()}>
                <Ionicons name="image-outline" size={18} color={theme.primary} />
                <Text style={styles.pickText}>
                  {imageUri || imageUrl ? "تغيير صورة الغلاف" : "إضافة صورة غلاف (اختياري)"}
                </Text>
              </Pressable>
              {imageUri ? <Image source={{ uri: imageUri }} style={styles.preview} /> : null}
              <Pressable style={styles.saveButton} onPress={() => void saveEvent()} disabled={busy}>
                {busy ? (
                  <ActivityIndicator color={theme.onPrimaryFill} />
                ) : (
                  <Text style={styles.createText}>حفظ</Text>
                )}
              </Pressable>
            </ScrollView>
          </View>
        </KeyboardAvoidingView>
      </ToastAwareModal>

      <ToastAwareModal
        visible={!!entryEvent}
        transparent
        animationType="slide"
        onRequestClose={() => setEntryEvent(null)}
      >
        <KeyboardAvoidingView
          style={styles.backdrop}
          behavior={Platform.OS === "ios" ? "padding" : "height"}
        >
          <Pressable style={StyleSheet.absoluteFill} onPress={() => setEntryEvent(null)} />
          <View style={styles.sheet}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>
                {ownEntry ? "تعديل ردي / مشاركتي" : "إضافة ردي / مشاركتي"}
              </Text>
              <Pressable onPress={() => setEntryEvent(null)}>
                <Ionicons name="close" size={24} color={theme.textPrimary} />
              </Pressable>
            </View>
            <TextInput
              style={[styles.input, styles.multiline]}
              value={entryText}
              onChangeText={setEntryText}
              placeholder="اكتب ردك أو مشاركتك هنا (100 حرف كحد أقصى)"
              placeholderTextColor={theme.textMuted}
              multiline
              maxLength={100}
            />
            <Text
              style={{
                fontFamily: APP_FONT.regular,
                color: theme.textMuted,
                textAlign: "left",
                fontSize: TYPE.label,
              }}
            >
              {entryText.length}/100
            </Text>
            <Pressable style={styles.saveButton} onPress={() => void submitEntry()} disabled={busy}>
              {busy ? (
                <ActivityIndicator color={theme.onPrimaryFill} />
              ) : (
                <Text style={styles.createText}>حفظ المشاركة</Text>
              )}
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
      <PublicProfileBottomSheet
        visible={!!activeAuthor}
        author={activeAuthor}
        onClose={() => setActiveAuthor(null)}
      />
    </View>
  );
}

const createStyles = (theme: ThemeColors, bottom: number) =>
  StyleSheet.create({
    root: { flex: 1, backgroundColor: theme.background },
    createButton: {
      flexDirection: "row-reverse",
      alignItems: "center",
      justifyContent: "center",
      gap: 4,
      backgroundColor: theme.primaryFill,
      borderRadius: RADIUS.md,
      paddingHorizontal: 12,
      minHeight: 36,
      paddingVertical: 8,
    },
    createText: { ...TYPOGRAPHY.caption, color: theme.onPrimaryFill, fontFamily: APP_FONT.bold },
    archiveFilters: {
      flexDirection: "row-reverse",
      gap: 8,
      paddingHorizontal: 15,
      paddingBottom: 8,
    },
    archiveFilter: {
      borderRadius: RADIUS.card,
      backgroundColor: theme.surface,
      paddingHorizontal: 12,
      minHeight: 36,
      justifyContent: "center",
      paddingVertical: 8,
      borderWidth: StyleSheet.hairlineWidth,
      borderColor: theme.border,
    },
    archiveFilterActive: { backgroundColor: theme.selectedFill, borderColor: theme.primaryFill },
    archiveFilterText: { ...TYPOGRAPHY.caption, color: theme.textSecondary },
    archiveFilterTextActive: { color: theme.onSelectedFill, fontFamily: APP_FONT.bold },
    // مسافة فوق أول بوست عشان مايلزقش في خط الفاصل تحت الهيدر.
    list: { paddingHorizontal: 15, paddingTop: 12, paddingBottom: bottom + 90 },
    empty: { alignItems: "center", gap: 10, paddingVertical: 40 },
    emptyTitle: { ...TYPOGRAPHY.body, color: theme.textSecondary },
    managerActions: { flexDirection: "row-reverse", gap: 12 },
    authorRow: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: 4,
      alignSelf: "flex-start",
      paddingVertical: 2,
      flexWrap: "nowrap",
      maxWidth: "100%",
    },
    authorName: { fontFamily: APP_FONT.bold, fontSize: TYPE.body },
    authorNamePill: {
      borderRadius: RADIUS.pill,
      flexShrink: 1,
    },
    badgeCluster: { flexDirection: "row-reverse", alignItems: "center", gap: 3 },
    authorNameOnPill: { color: theme.onImage },
    roleBadge: {
      fontSize: TYPE.label,
      fontFamily: APP_FONT.semibold,
      color: theme.textPrimary,
      backgroundColor: theme.surfaceElevated,
      paddingHorizontal: 8,
      paddingVertical: 3,
      borderRadius: 8,
      overflow: "hidden",
    },
    streamButton: {
      flex: 1,
      flexDirection: "row-reverse",
      alignItems: "center",
      justifyContent: "center",
      gap: 5,
      height: 38,
      borderRadius: RADIUS.chip,
      backgroundColor: theme.primaryFill,
    },
    streamButtonText: {
      fontSize: TYPE.caption,
      fontFamily: APP_FONT.bold,
      color: theme.onPrimaryFill,
    },
    expandedContent: {
      gap: 9,
      paddingTop: 9,
      paddingHorizontal: 10,
      paddingBottom: 10,
      borderTopWidth: StyleSheet.hairlineWidth,
      borderTopColor: theme.border,
    },
    closedNotice: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: 7,
      backgroundColor: theme.surfaceElevated,
      borderRadius: 10,
      padding: 10,
    },
    closedNoticeText: { ...TYPOGRAPHY.caption, color: theme.warning, textAlign: "right" },
    entryButton: {
      flexDirection: "row-reverse",
      justifyContent: "center",
      alignItems: "center",
      gap: 6,
      backgroundColor: theme.primaryFill,
      borderRadius: RADIUS.md,
      minHeight: 40,
      paddingVertical: 10,
    },
    entryButtonText: {
      ...TYPOGRAPHY.caption,
      color: theme.onPrimaryFill,
      fontFamily: APP_FONT.bold,
    },
    multilineInput: { minHeight: 86, paddingTop: 10 },
    bulletsBox: { gap: 6 },
    bulletRow: { flexDirection: "row-reverse", alignItems: "flex-start", gap: 7 },
    bulletDot: {
      width: 5,
      height: 5,
      borderRadius: 3,
      marginTop: 7,
      backgroundColor: theme.primary,
    },
    bulletText: {
      flex: 1,
      fontFamily: APP_FONT.regular,
      fontSize: 13,
      lineHeight: 21,
      color: theme.textPrimary,
      writingDirection: "rtl",
      textAlign: "right",
    },
    linkButton: {
      flexDirection: "row-reverse",
      justifyContent: "center",
      alignItems: "center",
      gap: 6,
      backgroundColor: theme.primaryFill,
      borderRadius: RADIUS.md,
      minHeight: 38,
      paddingVertical: 8,
    },
    linkButtonText: {
      ...TYPOGRAPHY.caption,
      color: theme.onPrimaryFill,
      fontFamily: APP_FONT.bold,
    },
    entriesHeading: {
      ...TYPOGRAPHY.caption,
      color: theme.textPrimary,
      fontFamily: APP_FONT.bold,
      textAlign: "right",
    },
    emptyEntries: { ...TYPOGRAPHY.caption, color: theme.textMuted, textAlign: "right" },
    entryCard: {
      backgroundColor: theme.background,
      borderRadius: 12,
      padding: 10,
      gap: 7,
      borderWidth: StyleSheet.hairlineWidth,
      borderColor: theme.border,
    },
    codeText: {
      ...TYPOGRAPHY.body,
      color: theme.textPrimary,
      textAlign: "right",
      writingDirection: "auto",
    },
    entryActions: {
      flexDirection: "row-reverse",
      alignItems: "center",
      justifyContent: "space-between",
    },
    copyButton: { flexDirection: "row-reverse", alignItems: "center", gap: 5, padding: 5 },
    copyText: { ...TYPOGRAPHY.caption, color: theme.primary, fontFamily: APP_FONT.bold },
    backdrop: { flex: 1, justifyContent: "flex-end", backgroundColor: "rgba(0,0,0,0.55)" },
    sheet: {
      backgroundColor: theme.background,
      borderTopLeftRadius: 22,
      borderTopRightRadius: 22,
      padding: 18,
      paddingBottom: bottom + 18,
      maxHeight: "90%",
      gap: 10,
    },
    modalHeader: {
      flexDirection: "row-reverse",
      justifyContent: "space-between",
      alignItems: "center",
      marginBottom: 9,
    },
    modalTitle: { ...TYPOGRAPHY.h3, color: theme.textPrimary },
    fieldLabel: {
      ...TYPOGRAPHY.caption,
      color: theme.textSecondary,
      textAlign: "right",
      marginBottom: 5,
    },
    input: {
      ...TYPOGRAPHY.body,
      color: theme.textPrimary,
      textAlign: "right",
      writingDirection: "rtl",
      backgroundColor: theme.surface,
      borderRadius: 11,
      paddingHorizontal: 12,
      paddingVertical: 11,
      borderWidth: 1,
      borderColor: theme.border,
      marginBottom: 9,
    },
    multiline: { minHeight: 110, textAlignVertical: "top" },
    suggestionRow: { flexDirection: "row-reverse", flexWrap: "wrap", gap: 6, marginBottom: 10 },
    suggestionChip: {
      borderRadius: RADIUS.card,
      backgroundColor: theme.surfaceElevated,
      paddingHorizontal: 10,
      minHeight: 36,
      justifyContent: "center",
      paddingVertical: 8,
    },
    suggestionChipActive: { backgroundColor: theme.selectedFill },
    suggestionText: { ...TYPOGRAPHY.caption, color: theme.textSecondary },
    suggestionTextActive: { color: theme.onSelectedFill },
    switchRow: {
      flexDirection: "row-reverse",
      alignItems: "center",
      justifyContent: "space-between",
      paddingVertical: 6,
    },
    switchLabels: { alignItems: "flex-end", gap: 2 },
    switchTitle: { ...TYPOGRAPHY.caption, color: theme.textPrimary, fontFamily: APP_FONT.bold },
    switchDescription: { ...TYPOGRAPHY.caption, color: theme.textSecondary },
    imagePicker: { flexDirection: "row-reverse", alignItems: "center", gap: 7, padding: 10 },
    pickText: { ...TYPOGRAPHY.caption, color: theme.textSecondary },
    preview: {
      width: "100%",
      height: 130,
      borderRadius: 12,
      marginBottom: 10,
      backgroundColor: theme.surfaceElevated,
    },
    saveButton: {
      alignItems: "center",
      justifyContent: "center",
      minHeight: 44,
      backgroundColor: theme.primaryFill,
      borderRadius: 12,
      marginTop: 5,
      marginBottom: 8,
    },
    headerText: { alignItems: "flex-end" },
    feat: {
      backgroundColor: theme.card,
      borderRadius: 18,
      overflow: "hidden",
      borderWidth: 1,
      borderColor: theme.primary + "4D",
    },
    featCover: { height: 150, justifyContent: "flex-end" },
    coverTop: {
      position: "absolute",
      top: 10,
      right: 11,
      left: 11,
      flexDirection: "row-reverse",
      alignItems: "center",
      justifyContent: "space-between",
    },
    coverLabel: {
      fontSize: TYPE.caption,
      lineHeight: 20,
      paddingHorizontal: 8,
      borderRadius: 6,
      overflow: "hidden",
      color: theme.onPrimaryFill,
      fontFamily: APP_FONT.bold,
      backgroundColor: theme.primaryFill,
    },
    viewPill: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: 4,
      height: 20,
      paddingHorizontal: 8,
      borderRadius: RADIUS.pill,
      backgroundColor: theme.inkPill,
      borderWidth: 1,
      borderColor: theme.goldRim,
    },
    viewPillText: { fontSize: TYPE.caption, fontFamily: APP_FONT.semibold, color: theme.onImage },
    featTitle: {
      position: "absolute",
      right: 12,
      left: 12,
      bottom: 10,
      fontFamily: APP_FONT.bold,
      fontSize: TYPE.section,
      lineHeight: 25,
      color: theme.onImage,
      textAlign: "right",
      textShadowColor: theme.textShadowInk,
      textShadowOffset: { width: 0, height: 2 },
      textShadowRadius: 10,
    },
    featBody: { paddingHorizontal: 12, paddingTop: 10, paddingBottom: 11 },
    featDesc: {
      fontFamily: APP_FONT.regular,
      fontSize: TYPE.label,
      lineHeight: 18,
      color: theme.textSecondary,
      textAlign: "right",
    },
    featMeta: {
      flexDirection: "row-reverse",
      alignItems: "center",
      marginTop: 9,
      paddingTop: 9,
      borderTopWidth: StyleSheet.hairlineWidth,
      borderTopColor: theme.border,
    },
    featSubMeta: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: 6,
      marginTop: 6,
      flexWrap: "nowrap",
    },
    featDot: { fontFamily: APP_FONT.regular, fontSize: TYPE.label, color: theme.textMuted },
    entriesCount: { flexDirection: "row-reverse", alignItems: "center", gap: 4 },
    featTime: {
      fontSize: TYPE.label,
      fontFamily: APP_FONT.regular,
      color: theme.textMuted,
      flexShrink: 0,
    },
    entriesCountText: {
      fontSize: TYPE.label,
      fontFamily: APP_FONT.semibold,
      color: theme.sectionSubtitle,
      flexShrink: 0,
    },
    featActions: { flexDirection: "row-reverse", alignItems: "center", gap: 8, marginTop: 9 },
    ghostButton: {
      flex: 1,
      flexDirection: "row-reverse",
      alignItems: "center",
      justifyContent: "center",
      gap: 5,
      height: 38,
      borderRadius: RADIUS.chip,
      borderWidth: 1,
      borderColor: theme.primary + "66",
      backgroundColor: theme.primaryFill + "14",
    },
    ghostButtonText: {
      fontSize: TYPE.caption,
      fontFamily: APP_FONT.semibold,
      color: theme.primary,
    },
    evCard: {
      backgroundColor: theme.card,
      borderRadius: 15,
      borderWidth: 1,
      borderColor: theme.primary + "3D",
      overflow: "hidden",
      marginBottom: 10,
    },
    evRow: { flexDirection: "row-reverse", alignItems: "flex-start", gap: 10, padding: 10 },
    thumb: {
      width: 62,
      height: 62,
      borderRadius: 12,
      overflow: "hidden",
      borderWidth: 1,
      borderColor: theme.primary + "59",
      backgroundColor: theme.surfaceElevated,
    },
    evInfo: { flex: 1, minWidth: 0 },
    evTop: { flexDirection: "row-reverse", alignItems: "center", gap: 6 },
    badgeRow: { flexDirection: "row-reverse", alignItems: "center", gap: 4 },
    badge: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: 3,
      height: 18,
      paddingHorizontal: 6,
      borderRadius: RADIUS.pill,
      borderWidth: 1,
    },
    badgeOnImage: { backgroundColor: theme.inkPill, borderColor: theme.goldRim },
    badgePlain: { backgroundColor: theme.primaryFill + "1A", borderColor: theme.primary + "33" },
    badgeText: { ...CHIP, fontSize: 9, lineHeight: 12 },
    evLabel: {
      fontSize: TYPE.caption,
      lineHeight: 18,
      paddingHorizontal: 6,
      borderRadius: 6,
      overflow: "hidden",
      color: theme.primary,
      fontFamily: APP_FONT.bold,
      backgroundColor: theme.primaryFill + "1A",
      borderWidth: 1,
      borderColor: theme.primary + "33",
    },
    evViews: { flexDirection: "row-reverse", alignItems: "center", gap: 3 },
    evViewsText: { fontSize: TYPE.caption, fontFamily: APP_FONT.semibold, color: theme.textMuted },
    evTitle: {
      fontFamily: APP_FONT.bold,
      fontSize: TYPE.sub,
      lineHeight: 21,
      color: theme.textPrimary,
      textAlign: "right",
      marginTop: 3,
    },
    evDesc: {
      fontFamily: APP_FONT.regular,
      fontSize: TYPE.caption,
      lineHeight: 16,
      color: theme.textSecondary,
      textAlign: "right",
      marginTop: 2,
    },
    evMeta: { flexDirection: "row-reverse", alignItems: "center", gap: 5, marginTop: 5 },
    metaAv: {
      width: 16,
      height: 16,
      borderRadius: 8,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: theme.surfaceElevated,
      borderWidth: 1,
      borderColor: theme.primary + "6B",
    },
    metaAvText: { fontSize: 8, fontFamily: APP_FONT.bold, color: theme.primary },
    evMetaText: {
      fontSize: TYPE.caption,
      fontFamily: APP_FONT.semibold,
      color: theme.textSecondary,
    },
    evSep: { fontFamily: APP_FONT.regular, fontSize: TYPE.caption, color: theme.textMuted },
    chev: { alignSelf: "center" },
    sectionHead: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: 8,
      marginTop: 14,
      marginBottom: 8,
    },
    sectionRule: { ...SECTION_TYPE.rule, backgroundColor: theme.primary },
    sectionTitle: { ...SECTION_TYPE.title, color: theme.textPrimary, textAlign: "right" },
    sectionSub: {
      ...SECTION_TYPE.subtitle,
      color: theme.sectionSubtitle,
      textAlign: "right",
      marginTop: -1,
    },
  });

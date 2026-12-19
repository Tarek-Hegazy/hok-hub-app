import React, { useMemo } from "react";
import {
  Linking,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import ToastAwareModal from "../shared/ToastAwareModal";
import * as FileSystem from "expo-file-system/legacy";
import { Hero } from "../../store/slices/heroesSlice";
import { APP_FONT, TYPOGRAPHY } from "../../theme/typography";
import { useTheme } from "../../context/ThemeContext";
import { ThemeColors } from "../../theme/theme";
import ImageWithFallback from "../shared/ImageWithFallback";
import { Ionicons } from "@expo/vector-icons";
import { decodeUnicodeEscapes } from "./heroData";
import SkillDescriptionText from "./SkillDescriptionText";
import { RADIUS, BORDER } from "../../theme/layout";
import { showAppAlert } from "../../lib/appAlert";

interface Props {
  hero: Hero;
  hideStoryVideo?: boolean;
  onPlayVideo?: (target: string, title: string, subtitle: string) => void;
}
type RecordValue = Record<string, unknown>;

function parseRecord(value: unknown): unknown {
  if (typeof value !== "string") return value;
  try {
    return JSON.parse(value) as unknown;
  } catch {
    return value;
  }
}

function cleanText(value: unknown): string {
  const parsed = parseRecord(value);
  if (typeof parsed === "string")
    return /^https?:\/\//i.test(parsed) ? "" : decodeUnicodeEscapes(parsed);
  if (Array.isArray(parsed)) return parsed.map(cleanText).filter(Boolean).join("\n");
  if (!parsed || typeof parsed !== "object") return "";
  const record = parsed as RecordValue;
  for (const key of ["ar", "text", "story", "content", "description", "title", "name", "en"]) {
    if (record[key] != null) {
      const text = cleanText(record[key]);
      if (text) return text;
    }
  }
  return "";
}

function isExpiredVideoUrl(url: string, expireTime?: unknown): boolean {
  const toTimestamp = (value: unknown): number | null => {
    if (typeof value !== "string" && typeof value !== "number") return null;
    const numeric = Number(value);
    if (Number.isFinite(numeric) && numeric > 0) return numeric < 1e12 ? numeric * 1000 : numeric;
    const parsed = Date.parse(String(value));
    return Number.isFinite(parsed) ? parsed : null;
  };
  const expiresAt = toTimestamp(expireTime);
  if (expiresAt != null && expiresAt <= Date.now()) return true;
  try {
    const query = new URL(url).searchParams;
    const tokenExpiry = toTimestamp(query.get("t"));
    return tokenExpiry != null && tokenExpiry <= Date.now();
  } catch {
    return false;
  }
}

function getVideoTarget(value: unknown, depth = 0, inheritedExpiry?: unknown): string | null {
  if (depth > 8) return null;
  const parsed = parseRecord(value);
  if (typeof parsed === "string") {
    const target = decodeUnicodeEscapes(parsed);
    return target && !isExpiredVideoUrl(target, inheritedExpiry) ? target : null;
  }
  if (Array.isArray(parsed)) {
    const candidates = parsed.flatMap((entry) => {
      const target = getVideoTarget(entry, depth + 1, inheritedExpiry);
      return target ? [target] : [];
    });
    return (
      candidates.find((candidate) => /\.mp4(?:[?#]|$)/i.test(candidate)) || candidates[0] || null
    );
  }
  if (!parsed || typeof parsed !== "object") return null;
  const record = parsed as RecordValue;
  const recordExpiry = record.expireTime ?? record.expire_time;
  const hasStableStream = ["mediaURL", "mediaUrl", "videoUrl", "video_url"].some(
    (key) => record[key] != null,
  );
  // Prefer stable media/transcode URLs over signed playback URLs.
  for (const key of [
    "mediaURL",
    "mediaUrl",
    "transcodeInfo",
    "transcode_info",
    "world",
    "video",
    "storyVideo",
    "videoUrl",
    "video_url",
    "url",
    "uri",
    "src",
    "playURLInfoList",
    "playUrlInfoList",
    "play_url_info_list",
    "playURL",
    "playUrl",
    "youtube",
    "youtubeId",
    "youtube_id",
    "videoId",
    "video_id",
  ]) {
    const isSignedOrTranscode =
      /^(?:transcodeInfo|transcode_info|playURL|playUrl|playURLInfoList|playUrlInfoList|play_url_info_list)$/.test(
        key,
      );
    const keyExpiry = isSignedOrTranscode
      ? (recordExpiry ?? inheritedExpiry)
      : (inheritedExpiry ?? (!hasStableStream ? recordExpiry : undefined));
    const target = getVideoTarget(record[key], depth + 1, keyExpiry);
    if (target) return target;
  }
  return null;
}

function mediaEntries(value: unknown) {
  const parsed = parseRecord(value);
  const items = Array.isArray(parsed)
    ? parsed
    : parsed && typeof parsed === "object"
      ? (["items", "images", "skins", "wallpapers", "data"]
          .map((key) => (parsed as RecordValue)[key])
          .find(Array.isArray) as unknown[] | undefined) || []
      : [];
  return items.flatMap((raw, index) => {
    const entry = parseRecord(raw);
    if (typeof entry === "string" && /^https?:\/\//i.test(entry))
      return [{ key: String(index), uri: entry, title: "" }];
    if (!entry || typeof entry !== "object") return [];
    const record = entry as RecordValue;
    const uri = [
      record.full_image_url,
      record.image_url,
      record.imageUrl,
      record.url,
      record.image,
      record.src,
    ].find((item) => typeof item === "string" && /^https?:\/\//i.test(item));
    if (typeof uri !== "string") return [];
    return [
      { key: String(record.id ?? index), uri, title: cleanText(record.name ?? record.title) },
    ];
  });
}

function mediaUri(value: unknown): string | null {
  const parsed = parseRecord(value);
  if (!parsed || typeof parsed !== "object") return null;
  const record = parsed as RecordValue;
  const candidates = [
    record.videoCover,
    record.video_cover,
    record.cover,
    record.coverUrl,
    record.cover_url,
    record.image,
    record.imageUrl,
    record.image_url,
    record.thumbnail,
    record.thumbnailUrl,
  ].flatMap((item) => {
    const cover = parseRecord(item);
    if (typeof cover === "string") return [cover];
    if (cover && typeof cover === "object" && !Array.isArray(cover)) {
      const coverRecord = cover as RecordValue;
      return [
        coverRecord.url,
        coverRecord.uri,
        coverRecord.src,
        coverRecord.imageUrl,
        coverRecord.image_url,
      ];
    }
    return [];
  });
  const uri = candidates.find((item) => typeof item === "string" && /^https?:\/\//i.test(item));
  return typeof uri === "string" ? uri : null;
}

function combinedMedia(skins: unknown, wallpapers: unknown) {
  const byUri = new Map<string, ReturnType<typeof mediaEntries>[number]>();
  [...mediaEntries(skins), ...mediaEntries(wallpapers)].forEach((entry) => {
    const previous = byUri.get(entry.uri);
    byUri.set(entry.uri, previous ? { ...previous, title: previous.title || entry.title } : entry);
  });
  return Array.from(byUri.values());
}

function videoEntries(value: unknown) {
  const parsed = parseRecord(value);
  const videos = Array.isArray(parsed) ? parsed : parsed ? [parsed] : [];
  return videos.flatMap((raw, index) => {
    const target = getVideoTarget(raw);
    if (!target) return [];
    return [
      {
        key: String(index),
        target,
        title: decodeUnicodeEscapes(cleanText(raw)) || `Video ${index + 1}`,
      },
    ];
  });
}

function openVideo(target: string) {
  const url = /^https?:\/\//i.test(target) ? target : `https://www.youtube.com/watch?v=${target}`;
  void Linking.openURL(url);
}

export default function HeroStoryAndGuide({ hero, hideStoryVideo = false, onPlayVideo }: Props) {
  const { theme } = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);
  const [previewUri, setPreviewUri] = React.useState<string | null>(null);
  const [downloading, setDownloading] = React.useState(false);
  const description = cleanText(hero.description);
  const playstyle = cleanText(hero.playstyleGuide);
  const story = parseRecord(hero.hero_story);
  const storyRecord =
    story && typeof story === "object" && !Array.isArray(story) ? (story as RecordValue) : null;
  const cgValue = parseRecord(storyRecord?.cg);
  const cgRecord =
    cgValue && typeof cgValue === "object" && !Array.isArray(cgValue)
      ? (cgValue as RecordValue)
      : null;
  const storyText = storyRecord
    ? cgRecord
      ? cleanText(cgRecord.description ?? cgRecord.story ?? cgRecord.text)
      : cleanText(cgValue)
    : cleanText(story);
  const worldText = storyRecord ? cleanText(storyRecord.world) : "";
  const storyDetails = storyRecord
    ? ["title", "region", "identity", "description"].flatMap((key) => {
        const text = cleanText(storyRecord[key]);
        return text ? [{ key, text }] : [];
      })
    : [];
  const rawVideoData =
    cgRecord?.video ?? storyRecord?.cgVideo ?? storyRecord?.storyVideo ?? storyRecord?.video;
  const hasInlineCgVideo = !!(
    cgRecord &&
    (getVideoTarget(cgRecord) || cgRecord.videoCover || cgRecord.video_cover || cgRecord.title)
  );
  const storyVideoData = parseRecord(rawVideoData ?? (hasInlineCgVideo ? cgRecord : null));
  const storyVideo = getVideoTarget(storyVideoData) ?? (cgRecord ? getVideoTarget(cgRecord) : null);
  const storyVideoCover = mediaUri(storyVideoData) || mediaUri(cgRecord);
  const storyVideoTitle =
    cleanText(
      (storyVideoData as RecordValue | null)?.title ??
        (storyVideoData as RecordValue | null)?.name ??
        cgRecord?.title,
    ) || "فيديو البطل";
  const storyVideoSubtitle = cleanText(
    (storyVideoData as RecordValue | null)?.subtitle ??
      (storyVideoData as RecordValue | null)?.description ??
      cgRecord?.subtitle,
  );
  const techVideos = storyRecord ? videoEntries(storyRecord.techVideos) : [];
  const galleryItems = combinedMedia(hero.skins, hero.wallpapers);
  const downloadPreview = async () => {
    if (!previewUri || downloading) return;
    if (Platform.OS === "web") {
      void Linking.openURL(previewUri);
      return;
    }
    try {
      setDownloading(true);
      const directory = FileSystem.documentDirectory;
      if (!directory) throw new Error("Storage is unavailable");
      const extension = previewUri.match(/\.(jpg|jpeg|png|webp)(?:[?#]|$)/i)?.[1] || "jpg";
      const destination = `${directory}hokhub-${Date.now()}.${extension}`;
      await FileSystem.downloadAsync(previewUri, destination);
      showAppAlert("تم التحميل", "تم حفظ الصورة في مساحة تخزين التطبيق.");
    } catch {
      showAppAlert("تعذر التحميل", "لم نتمكن من حفظ الصورة. حاول مرة أخرى.");
    } finally {
      setDownloading(false);
    }
  };
  const strengths = (hero.strengths || [])
    .map((item) => decodeUnicodeEscapes(item))
    .filter(Boolean);
  const weaknesses = (hero.weaknesses || [])
    .map((item) => decodeUnicodeEscapes(item))
    .filter(Boolean);
  const hasContent = !!(
    description ||
    storyVideo ||
    playstyle ||
    storyText ||
    worldText ||
    storyDetails.length ||
    techVideos.length ||
    galleryItems.length ||
    strengths.length ||
    weaknesses.length
  );

  if (!hasContent) return null;

  const renderGallery = (title: string, entries: ReturnType<typeof mediaEntries>) =>
    entries.length ? (
      <View style={styles.gallerySection}>
        <Text style={styles.sectionTitle}>{title}</Text>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.gallery}
        >
          {entries.map((entry) => (
            <TouchableOpacity
              key={entry.key}
              style={styles.galleryItem}
              activeOpacity={0.85}
              onPress={() => setPreviewUri(entry.uri)}
            >
              <ImageWithFallback
                uri={entry.uri}
                offlineHint
                noCache
                style={styles.galleryImage}
                contentFit="cover"
              />
              {!!entry.title && (
                <Text numberOfLines={1} style={styles.galleryTitle}>
                  {entry.title}
                </Text>
              )}
            </TouchableOpacity>
          ))}
        </ScrollView>
      </View>
    ) : null;

  return (
    <>
      <View style={styles.container}>
        {!!description && (
          <SkillDescriptionText description={description} style={styles.descriptionText} />
        )}
        {!!storyVideo && !hideStoryVideo && (
          <TouchableOpacity
            style={styles.storyVideoCard}
            onPress={() => onPlayVideo?.(storyVideo, storyVideoTitle, storyVideoSubtitle)}
            activeOpacity={0.85}
            accessibilityRole="button"
            accessibilityLabel="تشغيل فيديو القصة"
          >
            {storyVideoCover ? (
              <ImageWithFallback
                uri={storyVideoCover}
                style={styles.storyVideoCover}
                contentFit="cover"
              >
                <View style={styles.playOverlay}>
                  <Ionicons name="play-circle" size={44} color={theme.onImage} />
                </View>
              </ImageWithFallback>
            ) : (
              <View style={[styles.storyVideoCover, styles.storyVideoPlaceholder]}>
                <Ionicons name="play-circle" size={44} color={theme.onImage} />
              </View>
            )}
            <Text style={styles.videoActionText}>{storyVideoTitle}</Text>
            {!!storyVideoSubtitle && (
              <Text style={styles.descriptionText}>{storyVideoSubtitle}</Text>
            )}
          </TouchableOpacity>
        )}
        {!!playstyle && (
          <>
            <Text style={styles.sectionTitle}>أسلوب اللعب</Text>
            <SkillDescriptionText description={playstyle} style={styles.descriptionText} />
          </>
        )}
        {!!storyText && (
          <>
            <Text style={styles.sectionTitle}>القصة</Text>
            <Text style={styles.descriptionText}>{storyText}</Text>
          </>
        )}
        {!!storyDetails.length && (
          <View style={styles.storyDetails}>
            {storyDetails.map(({ key, text }) => (
              <Text key={key} style={styles.descriptionText}>
                <Text style={styles.detailLabel}>
                  {key === "title"
                    ? "القصة: "
                    : key === "region"
                      ? "المنطقة: "
                      : key === "identity"
                        ? "الهوية: "
                        : "الوصف: "}
                </Text>
                {text}
              </Text>
            ))}
          </View>
        )}
        {!!worldText && (
          <>
            <Text style={styles.sectionTitle}>العالم</Text>
            <Text style={styles.descriptionText}>{worldText}</Text>
          </>
        )}
        {!!techVideos.length && (
          <View style={styles.gallerySection}>
            <Text style={styles.sectionTitle}>فيديوهات تقنية</Text>
            {techVideos.map((video) => (
              <TouchableOpacity
                key={video.key}
                style={styles.videoAction}
                onPress={() => openVideo(video.target)}
              >
                <Text style={styles.videoActionText}>{video.title}</Text>
              </TouchableOpacity>
            ))}
          </View>
        )}
        {renderGallery("الأزياء والخلفيات", galleryItems)}
        {!!strengths.length && (
          <>
            <Text style={styles.sectionTitle}>نقاط القوة</Text>
            <View style={styles.tagsContainer}>
              {strengths.map((item, index) => (
                <Text key={index} style={styles.strengthText}>
                  ✓ {item}
                </Text>
              ))}
            </View>
          </>
        )}
        {!!weaknesses.length && (
          <>
            <Text style={styles.sectionTitle}>نقاط الضعف</Text>
            <View style={styles.tagsContainer}>
              {weaknesses.map((item, index) => (
                <Text key={index} style={styles.weaknessText}>
                  ⚠ {item}
                </Text>
              ))}
            </View>
          </>
        )}
      </View>
      <ToastAwareModal
        visible={!!previewUri}
        transparent
        animationType="fade"
        onRequestClose={() => setPreviewUri(null)}
      >
        <View style={styles.previewOverlay}>
          <Pressable style={StyleSheet.absoluteFill} onPress={() => setPreviewUri(null)} />
          <View style={styles.previewContent}>
            <TouchableOpacity
              accessibilityLabel="إغلاق"
              style={styles.previewClose}
              onPress={() => setPreviewUri(null)}
            >
              <Ionicons name="close" size={28} color={theme.onImage} />
            </TouchableOpacity>
            {previewUri && (
              <ImageWithFallback
                uri={previewUri}
                offlineHint
                noCache
                style={styles.previewImage}
                contentFit="contain"
              />
            )}
            <TouchableOpacity
              style={styles.downloadButton}
              onPress={downloadPreview}
              disabled={downloading}
            >
              <Ionicons name="download-outline" size={20} color={theme.onImage} />
              <Text style={styles.downloadText}>{downloading ? "جارٍ التحميل..." : "تحميل"}</Text>
            </TouchableOpacity>
          </View>
        </View>
      </ToastAwareModal>
    </>
  );
}

const createStyles = (theme: ThemeColors) =>
  StyleSheet.create({
    container: {
      marginBottom: 10,
      backgroundColor: theme.surface,
      borderWidth: BORDER.hairline,
      borderColor: theme.border,
      borderRadius: RADIUS.lg,
      paddingHorizontal: 12,
      paddingVertical: 10,
      gap: 7,
    },
    sectionTitle: {
      ...TYPOGRAPHY.bigCaption,
      color: theme.textHighlight,
      writingDirection: "rtl",
      marginTop: 4,
    },
    descriptionText: {
      ...TYPOGRAPHY.caption,
      color: theme.textSecondary,
      fontSize: 11,
      lineHeight: 19,
      writingDirection: "rtl",
    },
    storyDetails: { gap: 4 },
    detailLabel: { color: theme.textHighlight },
    videoAction: {
      alignSelf: "flex-start",
      borderRadius: RADIUS.chip,
      borderWidth: BORDER.hairline,
      borderColor: theme.border,
      backgroundColor: theme.badgeBackground,
      paddingHorizontal: 12,
      paddingVertical: 8,
    },
    videoActionText: { ...TYPOGRAPHY.caption, color: theme.textHighlight },
    videoNotice: { ...TYPOGRAPHY.chip, color: theme.warning },
    storyVideoCard: {
      alignSelf: "flex-start",
      gap: 6,
      padding: 8,
      borderRadius: RADIUS.md,
      borderWidth: BORDER.hairline,
      borderColor: theme.border,
      backgroundColor: theme.surfaceElevated,
    },
    storyVideoCover: { width: 220, height: 124, borderRadius: RADIUS.sm, overflow: "hidden" },
    storyVideoPlaceholder: {
      justifyContent: "center",
      alignItems: "center",
      backgroundColor: "#111827",
    },
    playOverlay: {
      ...StyleSheet.absoluteFillObject,
      justifyContent: "center",
      alignItems: "center",
      backgroundColor: "rgba(0,0,0,0.2)",
    },
    gallerySection: { gap: 8 },
    gallery: { gap: 10, paddingVertical: 2 },
    galleryItem: { width: 150 },
    galleryImage: {
      width: 150,
      height: 100,
      borderRadius: RADIUS.chip,
      backgroundColor: theme.surfaceElevated,
    },
    previewOverlay: {
      flex: 1,
      backgroundColor: "rgba(0,0,0,0.94)",
      justifyContent: "center",
      padding: 16,
    },
    previewContent: {
      width: "100%",
      height: "82%",
      alignItems: "center",
      justifyContent: "center",
      gap: 16,
    },
    previewClose: {
      position: "absolute",
      zIndex: 1,
      right: 0,
      top: 0,
      width: 44,
      height: 44,
      borderRadius: RADIUS.pill,
      backgroundColor: theme.inkPill,
      alignItems: "center",
      justifyContent: "center",
    },
    previewImage: { width: "100%", flex: 1 },
    downloadButton: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: 8,
      backgroundColor: theme.primary,
      borderRadius: RADIUS.md,
      paddingHorizontal: 24,
      paddingVertical: 12,
    },
    downloadText: { ...TYPOGRAPHY.caption, color: theme.onPrimary, fontFamily: APP_FONT.bold },
    galleryTitle: { ...TYPOGRAPHY.chip, color: theme.textSecondary, marginTop: 4 },
    tagsContainer: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
    strengthText: { ...TYPOGRAPHY.chip, color: theme.success },
    weaknessText: { ...TYPOGRAPHY.chip, color: theme.warning },
  });

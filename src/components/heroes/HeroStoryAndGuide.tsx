import React, { useMemo } from "react";
import { Alert, Image, Linking, Modal, Platform, Pressable, ScrollView, StyleSheet, Text, TouchableOpacity, View } from "react-native";
import * as FileSystem from "expo-file-system/legacy";
import { Hero } from "../../store/slices/heroesSlice";
import { TYPOGRAPHY } from "../../theme/typography";
import { useTheme } from "../../context/ThemeContext";
import { ThemeColors } from "../../theme/theme";
import ImageWithFallback from "../shared/ImageWithFallback";
import { Ionicons } from "@expo/vector-icons";
import { decodeUnicodeEscapes } from "./heroData";

interface Props { hero: Hero }
type RecordValue = Record<string, unknown>;

function parseRecord(value: unknown): unknown {
  if (typeof value !== "string") return value;
  try { return JSON.parse(value) as unknown; } catch { return value; }
}

function cleanText(value: unknown): string {
  const parsed = parseRecord(value);
  if (typeof parsed === "string") return /^https?:\/\//i.test(parsed) ? "" : decodeUnicodeEscapes(parsed);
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

function getVideoTarget(value: unknown): string | null {
  const parsed = parseRecord(value);
  if (typeof parsed === "string") return parsed.trim() || null;
  if (!parsed || typeof parsed !== "object") return null;
  const record = parsed as RecordValue;
  const target = record.youtubeId ?? record.youtube_id ?? record.videoId ?? record.video_id ?? record.url ?? record.videoUrl ?? record.video_url ?? record.playUrl;
  if (typeof target === "string" && target.trim()) return target.trim();
  for (const key of ["video", "storyVideo", "youtube"]) {
    const nested = getVideoTarget(record[key]);
    if (nested) return nested;
  }
  return null;
}

function mediaEntries(value: unknown) {
  const parsed = parseRecord(value);
  const items = Array.isArray(parsed) ? parsed : parsed && typeof parsed === "object"
    ? (["items", "images", "skins", "wallpapers", "data"].map((key) => (parsed as RecordValue)[key]).find(Array.isArray) as unknown[] | undefined) || []
    : [];
  return items.flatMap((raw, index) => {
    const entry = parseRecord(raw);
    if (typeof entry === "string" && /^https?:\/\//i.test(entry)) return [{ key: String(index), uri: entry, title: "" }];
    if (!entry || typeof entry !== "object") return [];
    const record = entry as RecordValue;
    const uri = [record.full_image_url, record.image_url, record.imageUrl, record.url, record.image, record.src].find((item) => typeof item === "string" && /^https?:\/\//i.test(item));
    if (typeof uri !== "string") return [];
    return [{ key: String(record.id ?? index), uri, title: cleanText(record.name ?? record.title) }];
  });
}

function mediaUri(value: unknown): string | null {
  const parsed = parseRecord(value);
  if (!parsed || typeof parsed !== "object") return null;
  const record = parsed as RecordValue;
  const uri = [record.cover, record.coverUrl, record.cover_url, record.image, record.imageUrl, record.image_url, record.thumbnail, record.thumbnailUrl].find((item) => typeof item === "string" && /^https?:\/\//i.test(item));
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
    return [{ key: String(index), target, title: decodeUnicodeEscapes(cleanText(raw)) || `Video ${index + 1}` }];
  });
}

function openVideo(target: string) {
  const url = /^https?:\/\//i.test(target) ? target : `https://www.youtube.com/watch?v=${target}`;
  void Linking.openURL(url);
}

export default function HeroStoryAndGuide({ hero }: Props) {
  const { theme } = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);
  const [previewUri, setPreviewUri] = React.useState<string | null>(null);
  const [downloading, setDownloading] = React.useState(false);
  const description = cleanText(hero.description);
  const playstyle = cleanText(hero.playstyleGuide);
  const story = parseRecord(hero.hero_story);
  const storyRecord = story && typeof story === "object" && !Array.isArray(story) ? story as RecordValue : null;
  const storyText = storyRecord ? cleanText(storyRecord.cg) : cleanText(story);
  const worldText = storyRecord ? cleanText(storyRecord.world) : "";
  const storyDetails = storyRecord ? ["title", "region", "identity", "description"].flatMap((key) => {
    const text = cleanText(storyRecord[key]);
    return text ? [{ key, text }] : [];
  }) : [];
  const cgRecord = storyRecord?.cg && typeof storyRecord.cg === "object" ? storyRecord.cg as RecordValue : null;
  const storyVideoData = storyRecord?.cgVideo ?? storyRecord?.storyVideo ?? storyRecord?.video ?? cgRecord?.video;
  const storyVideo = getVideoTarget(storyVideoData) ?? (cgRecord ? getVideoTarget(cgRecord) : null);
  const storyVideoCover = mediaUri(storyVideoData);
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
      Alert.alert("تم التحميل", "تم حفظ الصورة في مساحة تخزين التطبيق.");
    } catch {
      Alert.alert("تعذر التحميل", "لم نتمكن من حفظ الصورة. حاول مرة أخرى.");
    } finally {
      setDownloading(false);
    }
  };
  const strengths = (hero.strengths || []).map((item) => decodeUnicodeEscapes(item)).filter(Boolean);
  const weaknesses = (hero.weaknesses || []).map((item) => decodeUnicodeEscapes(item)).filter(Boolean);
  const hasContent = !!(description || playstyle || storyText || worldText || storyDetails.length || storyVideo || techVideos.length || galleryItems.length || strengths.length || weaknesses.length);

  if (!hasContent) return null;

  const renderGallery = (title: string, entries: ReturnType<typeof mediaEntries>) => entries.length ? (
    <View style={styles.gallerySection}>
      <Text style={styles.sectionTitle}>{title}</Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.gallery}>
        {entries.map((entry) => (
          <TouchableOpacity key={entry.key} style={styles.galleryItem} activeOpacity={0.85} onPress={() => setPreviewUri(entry.uri)}>
            <ImageWithFallback uri={entry.uri} style={styles.galleryImage} contentFit="cover" />
            {!!entry.title && <Text numberOfLines={1} style={styles.galleryTitle}>{entry.title}</Text>}
          </TouchableOpacity>
        ))}
      </ScrollView>
    </View>
  ) : null;

  return (
    <>
    <View style={styles.container}>
      {!!description && <><Text style={styles.sectionTitle}>نبذة</Text><Text style={styles.descriptionText}>{description}</Text></>}
      {!!playstyle && <><Text style={styles.sectionTitle}>أسلوب اللعب</Text><Text style={styles.descriptionText}>{playstyle}</Text></>}
      {!!storyText && <><Text style={styles.sectionTitle}>القصة</Text><Text style={styles.descriptionText}>{storyText}</Text></>}
      {!!storyDetails.length && <View style={styles.storyDetails}>{storyDetails.map(({ key, text }) => <Text key={key} style={styles.descriptionText}><Text style={styles.detailLabel}>{key === "title" ? "Story: " : key === "region" ? "Region: " : key === "identity" ? "Identity: " : "Description: "}</Text>{text}</Text>)}</View>}
      {!!storyVideo && <TouchableOpacity style={styles.storyVideoCard} onPress={() => openVideo(storyVideo)} activeOpacity={0.85}>
        {storyVideoCover ? <ImageWithFallback uri={storyVideoCover} style={styles.storyVideoCover} contentFit="cover"><View style={styles.playOverlay}><Ionicons name="play-circle" size={44} color="#FFFFFF" /></View></ImageWithFallback> : <View style={[styles.storyVideoCover, styles.storyVideoPlaceholder]}><Ionicons name="play-circle" size={44} color="#FFFFFF" /></View>}
        <Text style={styles.videoActionText}>Watch story video</Text>
      </TouchableOpacity>}
      {!!worldText && <><Text style={styles.sectionTitle}>العالم</Text><Text style={styles.descriptionText}>{worldText}</Text></>}
      {!!techVideos.length && <View style={styles.gallerySection}><Text style={styles.sectionTitle}>فيديوهات تقنية</Text>{techVideos.map((video) => <TouchableOpacity key={video.key} style={styles.videoAction} onPress={() => openVideo(video.target)}><Text style={styles.videoActionText}>{video.title}</Text></TouchableOpacity>)}</View>}
      {renderGallery("الأزياء والخلفيات", galleryItems)}
      {!!strengths.length && <><Text style={styles.sectionTitle}>نقاط القوة</Text><View style={styles.tagsContainer}>{strengths.map((item, index) => <Text key={index} style={styles.strengthText}>✓ {item}</Text>)}</View></>}
      {!!weaknesses.length && <><Text style={styles.sectionTitle}>نقاط الضعف</Text><View style={styles.tagsContainer}>{weaknesses.map((item, index) => <Text key={index} style={styles.weaknessText}>⚠ {item}</Text>)}</View></>}
    </View>
    <Modal visible={!!previewUri} transparent animationType="fade" onRequestClose={() => setPreviewUri(null)}>
      <View style={styles.previewOverlay}>
        <Pressable style={StyleSheet.absoluteFill} onPress={() => setPreviewUri(null)} />
        <View style={styles.previewContent}>
          <TouchableOpacity accessibilityLabel="إغلاق" style={styles.previewClose} onPress={() => setPreviewUri(null)}><Ionicons name="close" size={28} color="#FFFFFF" /></TouchableOpacity>
          {previewUri && <Image source={{ uri: previewUri }} style={styles.previewImage} resizeMode="contain" />}
          <TouchableOpacity style={styles.downloadButton} onPress={downloadPreview} disabled={downloading}>
            <Ionicons name="download-outline" size={20} color="#FFFFFF" />
            <Text style={styles.downloadText}>{downloading ? "جارٍ التحميل..." : "تحميل"}</Text>
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
    </>
  );
}

const createStyles = (theme: ThemeColors) => StyleSheet.create({
  container: { marginBottom: 15, backgroundColor: theme.surface, borderWidth: 0.7, borderColor: theme.border, borderRadius: 16, paddingHorizontal: 15, paddingVertical: 12, gap: 8 },
  sectionTitle: { ...TYPOGRAPHY.bigCaption, color: theme.textHighlight, writingDirection: "rtl", marginTop: 4 },
  descriptionText: { ...TYPOGRAPHY.caption, color: theme.textSecondary, writingDirection: "rtl" },
  storyDetails: { gap: 4 },
  detailLabel: { color: theme.textHighlight },
  videoAction: { alignSelf: "flex-start", borderRadius: 10, borderWidth: 1, borderColor: theme.border, backgroundColor: theme.badgeBackground, paddingHorizontal: 12, paddingVertical: 8 },
  videoActionText: { ...TYPOGRAPHY.caption, color: theme.textHighlight },
  storyVideoCard: { alignSelf: "flex-start", gap: 6, padding: 8, borderRadius: 12, borderWidth: 1, borderColor: theme.border, backgroundColor: theme.surfaceElevated },
  storyVideoCover: { width: 220, height: 124, borderRadius: 8, overflow: "hidden" },
  storyVideoPlaceholder: { justifyContent: "center", alignItems: "center", backgroundColor: "#111827" },
  playOverlay: { ...StyleSheet.absoluteFillObject, justifyContent: "center", alignItems: "center", backgroundColor: "rgba(0,0,0,0.2)" },
  gallerySection: { gap: 8 },
  gallery: { gap: 10, paddingVertical: 2 },
  galleryItem: { width: 150 },
  galleryImage: { width: 150, height: 100, borderRadius: 10, backgroundColor: theme.surfaceElevated },
  previewOverlay: { flex: 1, backgroundColor: "rgba(0,0,0,0.94)", justifyContent: "center", padding: 16 },
  previewContent: { width: "100%", height: "82%", alignItems: "center", justifyContent: "center", gap: 16 },
  previewClose: { position: "absolute", zIndex: 1, right: 0, top: 0, width: 44, height: 44, borderRadius: 22, backgroundColor: "rgba(30,30,30,0.9)", alignItems: "center", justifyContent: "center" },
  previewImage: { width: "100%", flex: 1 },
  downloadButton: { flexDirection: "row-reverse", alignItems: "center", gap: 8, backgroundColor: theme.primary, borderRadius: 12, paddingHorizontal: 24, paddingVertical: 12 },
  downloadText: { ...TYPOGRAPHY.caption, color: "#FFFFFF", fontFamily: "Cairo-Bold" },
  galleryTitle: { ...TYPOGRAPHY.chip, color: theme.textSecondary, marginTop: 4 },
  tagsContainer: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  strengthText: { ...TYPOGRAPHY.chip, color: theme.success },
  weaknessText: { ...TYPOGRAPHY.chip, color: theme.warning },
});

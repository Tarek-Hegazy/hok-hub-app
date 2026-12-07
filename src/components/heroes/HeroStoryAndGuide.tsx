import React, { useMemo } from "react";
import { Linking, ScrollView, StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { Hero } from "../../store/slices/heroesSlice";
import { TYPOGRAPHY } from "../../theme/typography";
import { useTheme } from "../../context/ThemeContext";
import { ThemeColors } from "../../theme/theme";
import ImageWithFallback from "../shared/ImageWithFallback";

interface Props { hero: Hero }
type RecordValue = Record<string, unknown>;

function parseRecord(value: unknown): unknown {
  if (typeof value !== "string") return value;
  try { return JSON.parse(value) as unknown; } catch { return value; }
}

function cleanText(value: unknown): string {
  const parsed = parseRecord(value);
  if (typeof parsed === "string") return /^https?:\/\//i.test(parsed) ? "" : parsed.trim();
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
  const target = record.youtubeId ?? record.youtube_id ?? record.videoId ?? record.video_id ?? record.url ?? record.videoUrl;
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

function videoEntries(value: unknown) {
  const parsed = parseRecord(value);
  if (!Array.isArray(parsed)) return [];
  return parsed.flatMap((raw, index) => {
    const target = getVideoTarget(raw);
    if (!target) return [];
    return [{ key: String(index), target, title: cleanText(raw) || `Video ${index + 1}` }];
  });
}

function openVideo(target: string) {
  const url = /^https?:\/\//i.test(target) ? target : `https://www.youtube.com/watch?v=${target}`;
  void Linking.openURL(url);
}

export default function HeroStoryAndGuide({ hero }: Props) {
  const { theme } = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);
  const description = cleanText(hero.description);
  const playstyle = cleanText(hero.playstyleGuide);
  const story = parseRecord(hero.hero_story);
  const storyRecord = story && typeof story === "object" && !Array.isArray(story) ? story as RecordValue : null;
  const storyText = storyRecord ? cleanText(storyRecord.cg) : cleanText(story);
  const worldText = storyRecord ? cleanText(storyRecord.world) : "";
  const storyVideo = storyRecord ? getVideoTarget(storyRecord.cgVideo ?? storyRecord.storyVideo ?? storyRecord.video ?? storyRecord.cg) : null;
  const techVideos = storyRecord ? videoEntries(storyRecord.techVideos) : [];
  const skins = mediaEntries(hero.skins);
  const wallpapers = mediaEntries(hero.wallpapers);
  const strengths = hero.strengths || [];
  const weaknesses = hero.weaknesses || [];
  const hasContent = !!(description || playstyle || storyText || worldText || storyVideo || techVideos.length || skins.length || wallpapers.length || strengths.length || weaknesses.length);

  if (!hasContent) return null;

  const renderGallery = (title: string, entries: ReturnType<typeof mediaEntries>) => entries.length ? (
    <View style={styles.gallerySection}>
      <Text style={styles.sectionTitle}>{title}</Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.gallery}>
        {entries.map((entry) => (
          <View key={entry.key} style={styles.galleryItem}>
            <ImageWithFallback uri={entry.uri} style={styles.galleryImage} contentFit="cover" />
            {!!entry.title && <Text numberOfLines={1} style={styles.galleryTitle}>{entry.title}</Text>}
          </View>
        ))}
      </ScrollView>
    </View>
  ) : null;

  return (
    <View style={styles.container}>
      {!!description && <><Text style={styles.sectionTitle}>نبذة</Text><Text style={styles.descriptionText}>{description}</Text></>}
      {!!playstyle && <><Text style={styles.sectionTitle}>أسلوب اللعب</Text><Text style={styles.descriptionText}>{playstyle}</Text></>}
      {!!storyText && <><Text style={styles.sectionTitle}>القصة</Text><Text style={styles.descriptionText}>{storyText}</Text></>}
      {!!storyVideo && <TouchableOpacity style={styles.videoAction} onPress={() => openVideo(storyVideo)}><Text style={styles.videoActionText}>مشاهدة فيديو القصة</Text></TouchableOpacity>}
      {!!worldText && <><Text style={styles.sectionTitle}>العالم</Text><Text style={styles.descriptionText}>{worldText}</Text></>}
      {!!techVideos.length && <View style={styles.gallerySection}><Text style={styles.sectionTitle}>فيديوهات تقنية</Text>{techVideos.map((video) => <TouchableOpacity key={video.key} style={styles.videoAction} onPress={() => openVideo(video.target)}><Text style={styles.videoActionText}>{video.title}</Text></TouchableOpacity>)}</View>}
      {renderGallery("الأزياء", skins)}
      {renderGallery("الخلفيات", wallpapers)}
      {!!strengths.length && <><Text style={styles.sectionTitle}>نقاط القوة</Text><View style={styles.tagsContainer}>{strengths.map((item, index) => <Text key={index} style={styles.strengthText}>✓ {item}</Text>)}</View></>}
      {!!weaknesses.length && <><Text style={styles.sectionTitle}>نقاط الضعف</Text><View style={styles.tagsContainer}>{weaknesses.map((item, index) => <Text key={index} style={styles.weaknessText}>⚠ {item}</Text>)}</View></>}
    </View>
  );
}

const createStyles = (theme: ThemeColors) => StyleSheet.create({
  container: { marginBottom: 15, backgroundColor: theme.surface, borderWidth: 0.7, borderColor: theme.border, borderRadius: 16, paddingHorizontal: 15, paddingVertical: 12, gap: 8 },
  sectionTitle: { ...TYPOGRAPHY.bigCaption, color: theme.textHighlight, writingDirection: "rtl", marginTop: 4 },
  descriptionText: { ...TYPOGRAPHY.caption, color: theme.textSecondary, writingDirection: "rtl" },
  videoAction: { alignSelf: "flex-start", borderRadius: 10, borderWidth: 1, borderColor: theme.border, backgroundColor: theme.badgeBackground, paddingHorizontal: 12, paddingVertical: 8 },
  videoActionText: { ...TYPOGRAPHY.caption, color: theme.textHighlight },
  gallerySection: { gap: 8 },
  gallery: { gap: 10, paddingVertical: 2 },
  galleryItem: { width: 150 },
  galleryImage: { width: 150, height: 100, borderRadius: 10, backgroundColor: theme.surfaceElevated },
  galleryTitle: { ...TYPOGRAPHY.chip, color: theme.textSecondary, marginTop: 4 },
  tagsContainer: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  strengthText: { ...TYPOGRAPHY.chip, color: theme.success },
  weaknessText: { ...TYPOGRAPHY.chip, color: theme.warning },
});

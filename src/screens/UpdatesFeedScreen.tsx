import React, { useCallback, useMemo, useRef, useState } from "react";
import {
  Image,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useDispatch, useSelector } from "react-redux";
import { useFocusEffect } from "@react-navigation/native";
import ScreenContainer from "../components/shared/ScreenContainer";
import { useTheme } from "../context/ThemeContext";
import { RootState, AppDispatch } from "../store/store";
import {
  decodeHokFeedText,
  fetchHokFeed,
  HokFeedItem,
  markHokFeedSeen,
  normalizeHokFeedItems,
} from "../store/slices/hokFeedSlice";
import { ThemeColors } from "../theme/theme";
import { TYPOGRAPHY } from "../theme/typography";
import { RADIUS, SPACING } from "../theme/layout";

type FeedObject = Record<string, unknown>;

function asObject(value: unknown): FeedObject {
  return value && typeof value === "object" && !Array.isArray(value)
    ? value as FeedObject
    : {};
}

function cleanText(value: unknown, depth = 0): string | null {
  if (depth > 32) return null;
  if (typeof value === "string" || typeof value === "number") {
    return decodeHokFeedText(String(value)).trim() || null;
  }
  if (Array.isArray(value)) {
    return value.slice(0, 100).map((entry) => cleanText(entry, depth + 1)).filter((entry): entry is string => !!entry).join("، ") || null;
  }
  if (value && typeof value === "object") {
    const object = value as FeedObject;
    return cleanText(object.ar, depth + 1) ?? cleanText(object.en, depth + 1) ?? cleanText(object.name, depth + 1) ?? cleanText(object.title, depth + 1);
  }
  return null;
}

function firstText(record: FeedObject, keys: string[]): string | null {
  for (const key of keys) {
    const value = cleanText(record[key]);
    if (value) return value;
  }
  return null;
}

function labelsFrom(value: unknown, depth = 0): string[] {
  if (depth > 12) return [];
  const candidates = Array.isArray(value) ? value.slice(0, 100) : value == null ? [] : [value];
  return [...new Set(candidates.flatMap((candidate) => {
    if (typeof candidate === "string" || typeof candidate === "number") {
      return cleanText(candidate) ? [cleanText(candidate)!] : [];
    }
    const record = asObject(candidate);
    const label = firstText(record, ["name", "title", "label", "hero_name", "ar", "en"]);
    if (label) return [label];
    return Object.values(record).slice(0, 100).flatMap((entry) => labelsFrom(entry, depth + 1));
  }))];
}

function imageUrlsFrom(payload: FeedObject): string[] {
  const value = payload.images ?? payload.image_urls ?? payload.image_url ?? payload.imageUrl
    ?? payload.cover_image_url ?? payload.thumbnail_url ?? payload.image;
  const collect = (entry: unknown, depth = 0): string[] => {
    if (depth > 12) return [];
    if (typeof entry === "string") {
      const url = cleanText(entry);
      return url && /^https?:\/\//i.test(url) ? [url] : [];
    }
    if (Array.isArray(entry)) return entry.slice(0, 30).flatMap((child) => collect(child, depth + 1));
    const object = asObject(entry);
    return collect(object.url ?? object.src ?? object.uri ?? object.image_url ?? object.imageUrl, depth + 1);
  };
  return [...new Set(collect(value))];
}

function displayFeedTitle(item: HokFeedItem, payload: FeedObject = {}): string {
  if (item.title) return item.title;
  const payloadTitle = firstText(payload, ["title", "heading", "name"]);
  if (payloadTitle) return payloadTitle;
  if (item.season_name) return item.season_name;
  return item.feed_type === "homepage_posts"
    ? "\u062a\u062d\u062f\u064a\u062b \u0627\u0644\u0635\u0641\u062d\u0629 \u0627\u0644\u0631\u0626\u064a\u0633\u064a\u0629"
    : "\u062a\u062d\u062f\u064a\u062b \u062c\u062f\u064a\u062f";
}

function FeedTags({ values, styles }: { values: string[]; styles: ReturnType<typeof createStyles> }) {
  if (values.length === 0) return null;
  return (
    <View style={styles.tags}>
      {values.map((value, index) => (
        <View key={`${value}-${index}`} style={styles.tag}>
          <Text style={styles.tagText}>{value}</Text>
        </View>
      ))}
    </View>
  );
}

function InformationCard({
  value,
  titleFallback,
  styles,
  depth = 0,
}: {
  value: unknown;
  titleFallback?: string;
  styles: ReturnType<typeof createStyles>;
  depth?: number;
}) {
  const object = asObject(value);
  const title = firstText(object, ["category_name", "category", "name", "title", "heading"]) ?? titleFallback;
  const body = firstText(object, ["guide_text", "guideText", "guide", "description", "text", "body", "content", "instructions"]);
  const tags = labelsFrom(object.hero_badges ?? object.hero_tags ?? object.badges ?? object.tags ?? object.heroes);
  const nested = depth < 6
    ? (Array.isArray(object.cards) ? object.cards : Array.isArray(object.items) ? object.items : []).slice(0, 30)
    : [];
  const textValue = typeof value === "string" ? cleanText(value) : null;

  return (
    <View style={styles.categoryCard}>
      {title ? <Text style={styles.categoryTitle}>{title}</Text> : null}
      {body || textValue ? <Text style={styles.body}>{body ?? textValue}</Text> : null}
      <FeedTags values={tags} styles={styles} />
      {nested.map((entry, index) => (
        <InformationCard key={`nested-${index}`} value={entry} styles={styles} depth={depth + 1} />
      ))}
    </View>
  );
}

function FeedItemCard({ item, styles }: { item: HokFeedItem; styles: ReturnType<typeof createStyles> }) {
  const payload = asObject(item.payload);
  const isPost = item.feed_type === "homepage_posts";
  const title = displayFeedTitle(item, payload);
  const body = firstText(payload, ["guide_text", "guideText", "guide", "description", "text", "body", "content", "message"])
    ?? (typeof item.payload === "string" ? cleanText(item.payload) : null);
  const tags = labelsFrom(payload.tags ?? payload.hero_tags ?? payload.badges ?? payload.heroes);
  const images = imageUrlsFrom(payload);

  if (isPost) {
    const metadata = firstText(payload, ["author", "channel_name", "channelName", "subtitle", "category"]);
    return (
      <View style={styles.postCard}>
        <Text style={styles.cardTitle}>{title}</Text>
        {metadata ? <Text style={styles.metadata}>{metadata}</Text> : null}
        {body ? <Text style={styles.body}>{body}</Text> : null}
        <FeedTags values={tags} styles={styles} />
        {images.length ? (
          <View style={styles.images}>
            {images.map((url, index) => (
              <Image key={`${item.id}-image-${index}`} source={{ uri: url }} style={styles.postImage} resizeMode="cover" />
            ))}
          </View>
        ) : null}
        {item.season_name ? <Text style={styles.metadata}>{item.season_name}</Text> : null}
      </View>
    );
  }

  const rawCategories = payload.categories ?? payload.sections ?? payload.cards;
  const categories = Array.isArray(rawCategories) && rawCategories.length > 0
    ? rawCategories.slice(0, 50)
    : Object.keys(asObject(rawCategories)).length
      ? Object.entries(asObject(rawCategories)).map(([name, content]) => ({ name, content }))
      : [typeof item.payload === "string" ? item.payload : payload];

  return (
    <View style={styles.informationCard}>
      <Text style={styles.cardTitle}>{title}</Text>
      {item.season_name && item.season_name !== title ? <Text style={styles.metadata}>{item.season_name}</Text> : null}
      {categories.map((category, index) => {
        if (category && typeof category === "object" && !Array.isArray(category)) {
          const object = category as FeedObject;
          if (object.content !== undefined && object.name !== undefined) {
            return <InformationCard key={`${item.id}-category-${index}`} value={object.content} titleFallback={cleanText(object.name) ?? undefined} styles={styles} />;
          }
        }
        return <InformationCard key={`${item.id}-category-${index}`} value={category} styles={styles} />;
      })}
    </View>
  );
}

export default function UpdatesFeedScreen() {
  const { theme } = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);
  const dispatch = useDispatch<AppDispatch>();
  const feedState = useSelector((state: RootState) => state?.hokFeed);
  const data = useMemo(() => normalizeHokFeedItems(feedState?.data), [feedState?.data]);
  const lastSync = typeof feedState?.lastSync === "string" ? feedState.lastSync : null;
  const status = feedState?.status === "loading" ? "loading" : "idle";
  const [refreshing, setRefreshing] = useState(false);
  const lastSyncRef = useRef(lastSync);
  lastSyncRef.current = lastSync;

  useFocusEffect(useCallback(() => {
    let focused = true;
    dispatch(markHokFeedSeen(new Date().toISOString()));
    dispatch(fetchHokFeed(lastSyncRef.current)).finally(() => {
      if (focused) dispatch(markHokFeedSeen(new Date().toISOString()));
    });
    return () => { focused = false; };
  }, [dispatch]));

  const refresh = useCallback(async () => {
    setRefreshing(true);
    try {
      await dispatch(fetchHokFeed(lastSync)).unwrap();
    } catch {
      // Cached feed content remains visible when refresh is offline.
    } finally {
      dispatch(markHokFeedSeen(new Date().toISOString()));
      setRefreshing(false);
    }
  }, [dispatch, lastSync]);

  return (
    <ScreenContainer>
      <ScrollView
        contentContainerStyle={styles.content}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={theme.primary} colors={[theme.primary]} />}
      >
        <Text style={styles.intro}>{"\u0622\u062e\u0631 \u0623\u062e\u0628\u0627\u0631 \u0648\u062a\u062d\u062f\u064a\u062b\u0627\u062a \u0627\u0644\u0644\u0639\u0628\u0629"}</Text>
        {data.length > 0 ? data.slice(0, 200).map((item) => (
          <FeedItemCard key={item.id} item={item} styles={styles} />
        )) : (
          <View style={styles.emptyCard}>
            <Text style={styles.emptyTitle}>{status === "loading" ? "\u062c\u0627\u0631\u064a \u062a\u062d\u0645\u064a\u0644 \u0627\u0644\u062a\u062d\u062f\u064a\u062b\u0627\u062a..." : "\u0644\u0627 \u062a\u0648\u062c\u062f \u062a\u062d\u062f\u064a\u062b\u0627\u062a \u062d\u0627\u0644\u064a\u0627\u064b"}</Text>
            <Text style={styles.body}>{"\u0627\u0633\u062d\u0628 \u0644\u0644\u062a\u062d\u062f\u064a\u062b \u0623\u0648 \u062d\u0627\u0648\u0644 \u0645\u0631\u0629 \u0623\u062e\u0631\u0649 \u0639\u0646\u062f \u0627\u062a\u0635\u0627\u0644\u0643 \u0628\u0627\u0644\u0625\u0646\u062a\u0631\u0646\u062a."}</Text>
          </View>
        )}
      </ScrollView>
    </ScreenContainer>
  );
}

const createStyles = (theme: ThemeColors) => StyleSheet.create({
  content: { padding: SPACING.md, paddingBottom: 36, gap: SPACING.md },
  intro: { ...TYPOGRAPHY.caption, color: theme.textSecondary, textAlign: "right", marginBottom: SPACING.xs },
  postCard: { backgroundColor: theme.surface, borderColor: theme.border, borderWidth: 1, borderRadius: RADIUS.lg, padding: SPACING.md, gap: SPACING.sm },
  informationCard: { backgroundColor: theme.surface, borderColor: theme.border, borderWidth: 1, borderRadius: RADIUS.lg, padding: SPACING.md, gap: SPACING.sm },
  categoryCard: { backgroundColor: theme.surfaceElevated, borderRadius: RADIUS.md, padding: SPACING.sm, gap: SPACING.xs },
  cardTitle: { ...TYPOGRAPHY.h4, color: theme.textPrimary, textAlign: "right" },
  categoryTitle: { ...TYPOGRAPHY.bigCaption, color: theme.textHighlight, textAlign: "right" },
  body: { ...TYPOGRAPHY.body, color: theme.textSecondary, textAlign: "right" },
  metadata: { ...TYPOGRAPHY.caption, color: theme.textMuted, textAlign: "right" },
  tags: { flexDirection: "row-reverse", flexWrap: "wrap", gap: SPACING.xs },
  tag: { backgroundColor: theme.badgeBackground, borderColor: theme.badgeBorder, borderWidth: 1, borderRadius: RADIUS.pill, paddingHorizontal: 10, paddingVertical: 4 },
  tagText: { ...TYPOGRAPHY.chip, color: theme.textPrimary },
  images: { gap: SPACING.sm },
  postImage: { width: "100%", height: 190, borderRadius: RADIUS.md, backgroundColor: theme.surfaceElevated },
  emptyCard: { marginTop: SPACING.xl, backgroundColor: theme.surface, borderColor: theme.border, borderWidth: 1, borderRadius: RADIUS.lg, padding: SPACING.lg, gap: SPACING.sm, alignItems: "center" },
  emptyTitle: { ...TYPOGRAPHY.h4, color: theme.textPrimary, textAlign: "center" },
});

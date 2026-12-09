import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Image,
  ImageStyle,
  RefreshControl,
  ScrollView,
  StyleProp,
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

function parseStructuredValue(value: unknown): unknown {
  let parsed = value;
  for (let depth = 0; depth < 2 && typeof parsed === "string"; depth += 1) {
    const candidate = decodeHokFeedText(parsed).trim();
    if (!candidate.startsWith("{") && !candidate.startsWith("[")) break;
    try {
      parsed = JSON.parse(candidate) as unknown;
    } catch {
      break;
    }
  }
  return parsed;
}

function asObject(value: unknown): FeedObject {
  const parsed = parseStructuredValue(value);
  return parsed && typeof parsed === "object" && !Array.isArray(parsed)
    ? parsed as FeedObject
    : {};
}

function asArray(value: unknown): unknown[] {
  const parsed = parseStructuredValue(value);
  return Array.isArray(parsed) ? parsed : [];
}

function cleanText(value: unknown, depth = 0): string | null {
  if (depth > 32) return null;
  if (typeof value === "string" || typeof value === "number") {
    const text = cleanRichText(String(value));
    if (!text || /^#[\da-f]{3,8}$/i.test(text) || /^[+-]?(?:\d+(?:\.\d+)?|\.\d+)(?:%|x)?$/i.test(text)) return null;
    return text;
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

function decodeHtmlEntities(value: string): string {
  let output = value;
  for (let pass = 0; pass < 2; pass += 1) {
    output = output.replace(/&(?:amp|lt|gt|quot|apos|#39|#x27|nbsp);/gi, (entity) => {
      const normalized = entity.toLowerCase();
      if (normalized === "&amp;") return "&";
      if (normalized === "&lt;") return "<";
      if (normalized === "&gt;") return ">";
      if (normalized === "&quot;") return '"';
      if (normalized === "&apos;" || normalized === "&#39;" || normalized === "&#x27;") return "'";
      return " ";
    });
    output = output.replace(/&#(\d+);|&#x([\da-f]+);/gi, (_entity, decimal: string | undefined, hex: string | undefined) => {
      const codePoint = Number.parseInt(decimal ?? hex ?? "", decimal ? 10 : 16);
      return Number.isFinite(codePoint) && codePoint >= 0 && codePoint <= 0x10ffff
        ? String.fromCodePoint(codePoint)
        : "";
    });
  }
  return output;
}

function cleanRichText(value: string): string {
  return decodeHtmlEntities(decodeHokFeedText(value))
    .replace(/\\r\\n|\\n|\\r/g, "\n")
    .replace(/\r\n?/g, "\n")
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<\/(?:p|div|li|h[1-6]|section|article)>/gi, "\n")
    .replace(/<[^>]*>/g, "")
    .replace(/\n[ \t]+/g, "\n")
    .replace(/[ \t]{2,}/g, " ")
    .trim();
}

function richTextFrom(value: unknown, depth = 0): string | null {
  if (depth > 16) return null;
  if (typeof value === "string") {
    const parsed = parseStructuredValue(value);
    return parsed !== value ? richTextFrom(parsed, depth + 1) : cleanText(value, depth);
  }
  if (typeof value === "number") return cleanText(value, depth);
  if (Array.isArray(value)) {
    const segments = value.slice(0, 80).map((part) => richTextFrom(part, depth + 1)).filter((part): part is string => !!part);
    return segments.join("\n").trim() || null;
  }
  const object = asObject(value);
  if (object.ar !== undefined || object.en !== undefined) {
    return richTextFrom(object.ar ?? object.en, depth + 1);
  }
  const preferredKeys = ["text", "content", "htmlStr", "html_str", "description", "desc", "body", "summary", "guide", "guideText", "guide_text", "patchNote", "patch_note", "changeText", "change_text", "message", "detail", "effect", "itemParts", "item_parts", "parts"];
  const preferred = preferredKeys.flatMap((key) => object[key] === undefined ? [] : [object[key]]);
  const containerKeys = ["data", "list", "items", "itemList", "contentList", "cards", "cardList", "card_list", "categories", "sections", "changes", "updates", "patchList", "patchNotes", "patch_notes", "heroChanges", "hero_changes", "itemChanges", "item_changes", "adjustments", "seasonChanges", "season_changes"];
  const source = preferred.length > 0
    ? preferred
    : containerKeys.flatMap((key) => object[key] === undefined ? [] : [object[key]]);
  const segments = source.map((part) => richTextFrom(part, depth + 1)).filter((part): part is string => !!part);
  return [...new Set(segments)].join("\n").trim() || null;
}

function firstRichText(values: unknown[]): string | null {
  for (const value of values) {
    const text = richTextFrom(value);
    if (text) return text;
  }
  return null;
}

function genericTextFrom(value: unknown, depth = 0): string | null {
  if (depth > 12) return null;
  const parsed = parseStructuredValue(value);
  if (typeof parsed === "string" || typeof parsed === "number") {
    return richTextFrom(parsed, depth + 1);
  }
  if (Array.isArray(parsed)) {
    const segments = parsed.slice(0, 80).map((entry) => genericTextFrom(entry, depth + 1)).filter((entry): entry is string => !!entry);
    return [...new Set(segments)].join("\n").trim() || null;
  }
  const object = asObject(parsed);
  if (object.ar !== undefined || object.en !== undefined) {
    return genericTextFrom(object.ar ?? object.en, depth + 1);
  }
  const parts = [richTextFrom(object)].filter((entry): entry is string => !!entry);
  return [...new Set(parts)].join("\n").trim() || null;
}

function firstText(record: FeedObject, keys: string[]): string | null {
  for (const key of keys) {
    const value = cleanText(record[key]);
    if (value) return value;
  }
  return null;
}

interface FeedTagData {
  label: string;
  bgColor?: string;
  fontColor?: string;
}

function safeColor(value: unknown): string | undefined {
  if (typeof value !== "string") return undefined;
  const color = value.trim();
  return /^#(?:[\da-f]{3}|[\da-f]{4}|[\da-f]{6}|[\da-f]{8})$/i.test(color) || /^rgba?\([\d.,%\s]+\)$/i.test(color)
    ? color
    : undefined;
}

function tagsFrom(value: unknown, depth = 0): FeedTagData[] {
  value = parseStructuredValue(value);
  if (depth > 10 || value == null) return [];
  const candidates = Array.isArray(value) ? value.slice(0, 100) : [value];
  return candidates.flatMap((candidate): FeedTagData[] => {
    const label = typeof candidate === "string" || typeof candidate === "number"
      ? cleanText(candidate)
      : firstText(asObject(candidate), ["tag", "name", "title", "label", "hero_name", "ar", "en"]);
    if (label) {
      const record = asObject(candidate);
      return [{ label, bgColor: safeColor(record.bgColor ?? record.backgroundColor), fontColor: safeColor(record.fontColor ?? record.textColor) }];
    }
    if (Array.isArray(candidate)) return tagsFrom(candidate, depth + 1);
    return Object.entries(asObject(candidate))
      .filter(([key]) => !["bgColor", "backgroundColor", "fontColor", "textColor"].includes(key))
      .slice(0, 100)
      .flatMap(([, entry]) => tagsFrom(entry, depth + 1));
  });
}

function imageUrlsFrom(value: unknown): string[] {
  const collect = (entry: unknown, depth = 0): string[] => {
    if (depth > 12) return [];
    entry = parseStructuredValue(entry);
    if (typeof entry === "string") {
      const url = cleanText(entry);
      return url && /^https?:\/\//i.test(url) ? [url] : [];
    }
    if (Array.isArray(entry)) return entry.slice(0, 30).flatMap((child) => collect(child, depth + 1));
    const object = asObject(entry);
    const nested = object.pic ?? object.itemParts ?? object.item_parts;
    if (nested !== undefined) return collect(nested, depth + 1);
    const original = object.original ?? object.image_url ?? object.imageUrl ?? object.url ?? object.src ?? object.uri;
    const thumbnail = object.thumb ?? object.thumbnail ?? object.thumbnail_url;
    return [...collect(original, depth + 1), ...collect(thumbnail, depth + 1)];
  };
  return [...new Set(collect(value))];
}

function imageUrlFrom(value: unknown): string | null {
  return imageUrlsFrom(value)[0] ?? null;
}

function postImageGroups(post: FeedObject): string[][] {
  const picValue = post.pic;
  const pics = Array.isArray(picValue) ? picValue.slice(0, 20) : picValue == null ? [] : [picValue];
  const groups = pics.map((pic) => {
    if (typeof pic === "string") return imageUrlsFrom(pic);
    const object = asObject(pic);
    const primary = imageUrlsFrom(object.original ?? object.url ?? object.image_url ?? object.imageUrl);
    const fallback = imageUrlsFrom(object.thumb ?? object.thumbnail ?? object.thumbnail_url);
    return [...new Set([...primary, ...fallback])];
  }).filter((group) => group.length > 0);
  const extra = imageUrlsFrom(post.images ?? post.image_urls ?? post.image_url ?? post.imageUrl
    ?? post.cover_image_url ?? post.thumbnail_url ?? post.image ?? post["camp-image"] ?? post.campImage);
  const collectPartImages = (value: unknown, depth = 0): string[][] => {
    if (depth > 10) return [];
    value = parseStructuredValue(value);
    if (Array.isArray(value)) return value.slice(0, 40).flatMap((part) => collectPartImages(part, depth + 1));
    const object = asObject(value);
    const directImage = object.pic ?? object["camp-image"] ?? object.campImage ?? object.image ?? object.image_url ?? object.imageUrl;
    if (directImage !== undefined) {
      const urls = imageUrlsFrom(directImage);
      return urls.length ? [urls] : [];
    }
    return Object.values(object)
      .filter((entry) => entry && typeof entry === "object")
      .slice(0, 40)
      .flatMap((entry) => collectPartImages(entry, depth + 1));
  };
  const partGroups = collectPartImages(post.itemParts ?? post.item_parts);
  return [...groups, ...extra.map((url) => [url]), ...partGroups];
}

function displayFeedTitle(item: HokFeedItem, payload: FeedObject = {}): string {
  const rowTitle = cleanText(item.title);
  if (rowTitle) return rowTitle;
  const payloadTitle = firstText(payload, ["title", "heading", "name"]);
  if (payloadTitle) return payloadTitle;
  const seasonName = cleanText(item.season_name);
  if (seasonName) return seasonName;
  return item.feed_type === "homepage_posts"
    ? "\u062a\u062d\u062f\u064a\u062b \u0627\u0644\u0635\u0641\u062d\u0629 \u0627\u0644\u0631\u0626\u064a\u0633\u064a\u0629"
    : "\u062a\u062d\u062f\u064a\u062b \u062c\u062f\u064a\u062f";
}

const patchContainerKeys = [
  "data", "list", "items", "itemList", "contentList", "sections", "changes", "updates", "patchList",
  "heroAdjustments", "hero_adjustments", "itemAdjustments", "item_adjustments", "featureChanges", "feature_changes",
  "balanceChanges", "balance_changes", "patchNotes", "patch_notes", "heroChanges", "hero_changes", "itemChanges", "item_changes",
  "adjustments", "seasonChanges", "season_changes", "heroes", "equipment", "features",
];

function patchEntries(value: unknown, depth = 0): FeedObject[] {
  if (depth > 6 || value == null) return [];
  const parsed = parseStructuredValue(value);
  if (Array.isArray(parsed)) return parsed.slice(0, 100).flatMap((entry) => patchEntries(entry, depth + 1));
  const object = asObject(parsed);
  if (Object.keys(object).length === 0) return [];
  const hasEntryLabel = ["title", "name", "heroName", "hero_name", "itemName", "item_name", "featureName", "feature_name", "description", "desc", "content", "changeText", "change_text", "note", "effect", "summary"]
    .some((key) => object[key] !== undefined);
  const entries = patchContainerKeys.flatMap((key) => object[key] === undefined ? [] : [object[key]]);
  const discovered = entries.length > 0
    ? entries.flatMap((entry) => patchEntries(entry, depth + 1))
    : Object.entries(object)
    .filter(([key, entry]) => /(?:patch|change|adjust|hero|item|feature|section|content|update)/i.test(key) && entry && typeof entry === "object")
    .slice(0, 40)
    .flatMap(([, entry]) => patchEntries(entry, depth + 1));
  return hasEntryLabel ? [object, ...discovered] : discovered;
}

function PatchFeedContent({ payload, item, styles }: { payload: FeedObject; item: HokFeedItem; styles: ReturnType<typeof createStyles> }) {
  const data = asObject(payload.data);
  const candidates = [data.list, payload.list, payload.items, payload.sections, payload.changes, payload.updates, payload.patchList, payload.patch_list, payload.patch, payload.data];
  let entries: FeedObject[] = [];
  for (const candidate of candidates) {
    entries = patchEntries(candidate);
    if (entries.length > 0) break;
  }
  if (entries.length === 0) entries = patchEntries(payload);
  const rows = entries.map((entry) => {
    const heroInfo = asObject(entry.heroInfo ?? entry.hero_info);
    const title = firstText(entry, ["title", "heroName", "hero_name", "itemName", "item_name", "featureName", "feature_name", "name", "heading"])
      ?? firstText(heroInfo, ["heroName", "hero_name", "name"]);
    const body = firstRichText([entry.description, entry.desc, entry.content, entry.changeText, entry.change_text, entry.note, entry.effect, entry.summary, entry.text, entry.htmlStr, entry.html_str, entry.itemParts, entry.item_parts, entry.detail]);
    const tags = tagsFrom(entry.tags ?? entry.tag ?? entry.labels);
    return { entry, title, body, tags };
  }).filter((row) => row.title || row.body || row.tags.length > 0);
  const fallbackText = genericTextFrom(payload);

  return (
    <View style={styles.informationCard}>
      <Text style={styles.cardTitle}>{displayFeedTitle(item, payload)}</Text>
      {cleanText(item.season_name) && cleanText(item.season_name) !== displayFeedTitle(item, payload) ? <Text style={styles.metadata}>{cleanText(item.season_name)}</Text> : null}
      {rows.map((row, index) => (
        <View key={`${item.id}-patch-${index}`} style={styles.patchEntry}>
          {row.title ? <Text style={styles.postTitle}>{row.title}</Text> : null}
          <FeedTags values={row.tags} styles={styles} />
          {row.body ? <Text style={styles.body}>{row.body}</Text> : null}
        </View>
      ))}
      {rows.length === 0 && fallbackText ? <Text style={styles.body}>{fallbackText}</Text> : null}
    </View>
  );
}

function FeedTags({ values, styles }: { values: FeedTagData[]; styles: ReturnType<typeof createStyles> }) {
  if (values.length === 0) return null;
  return (
    <View style={styles.tags}>
      {values.map((value, index) => (
        <View key={`${value.label}-${index}`} style={[styles.tag, value.bgColor ? { backgroundColor: value.bgColor } : null]}>
          <Text style={[styles.tagText, value.fontColor ? { color: value.fontColor } : null]}>{value.label}</Text>
        </View>
      ))}
    </View>
  );
}

function FeedImage({ uris, style }: { uris: string[]; style: StyleProp<ImageStyle> }) {
  const [uriIndex, setUriIndex] = useState(0);
  const uriKey = uris.join("|");
  useEffect(() => setUriIndex(0), [uriKey]);
  const uri = uris[uriIndex];
  if (!uri) return null;
  return (
    <Image
      source={{ uri }}
      style={style}
      resizeMode="cover"
      onError={() => setUriIndex((index) => index + 1)}
    />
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
  const title = firstText(object, ["category_name", "categoryName", "category", "name", "title", "heading"]) ?? titleFallback;
  const heroInfo = asObject(object.heroInfo ?? object.hero_info);
  const explicitBody = firstRichText([
    object.content, object.guide_text, object.guideText, object.guide,
    object.description, object.text, object.body, object.instructions,
    object.itemParts, object.htmlStr,
  ]);
  const heroName = firstText(heroInfo, ["heroName", "hero_name", "name"]) ?? firstText(object, ["heroName", "hero_name"]);
  const mainJobName = firstText(object, ["mainJobName", "main_job_name"]) ?? firstText(heroInfo, ["mainJobName", "main_job_name", "mainJob", "role"]);
  const recommendRoadName = firstText(object, ["recommendRoadName", "recommend_road_name"]) ?? firstText(heroInfo, ["recommendRoadName", "recommend_road_name", "recommendRoad"]);
  const iconUrl = imageUrlFrom(heroInfo.icon ?? object.icon ?? object.heroIcon ?? object.hero_icon);
  const tags = tagsFrom(object.tags ?? object.tag ?? object.hero_badges ?? object.hero_tags ?? object.badges ?? heroInfo.tags);
  const nestedValue = parseStructuredValue(object.cardList ?? object.card_list ?? object.cards ?? object.items);
  const nested = depth >= 6 || nestedValue == null
    ? []
    : Array.isArray(nestedValue)
      ? nestedValue.slice(0, 30)
      : [nestedValue];
  const body = explicitBody ?? (nested.length === 0 ? genericTextFrom(value) : null);
  const textValue = typeof value === "string" ? cleanText(value) : null;

  return (
    <View style={depth === 0 ? styles.categoryCard : styles.heroUpdateCard}>
      {title ? <Text style={styles.categoryTitle}>{title}</Text> : null}
      {(heroName || iconUrl || mainJobName || recommendRoadName) ? (
        <View style={styles.heroDetails}>
          {iconUrl ? <FeedImage uris={[iconUrl]} style={styles.heroIcon} /> : null}
          <View style={styles.heroText}>
            {heroName ? <Text style={styles.heroName}>{heroName}</Text> : null}
            {(mainJobName || recommendRoadName) ? (
              <Text style={styles.metadata}>
                {[mainJobName, recommendRoadName].filter((entry): entry is string => !!entry).join(" • ")}
              </Text>
            ) : null}
          </View>
        </View>
      ) : null}
      <FeedTags values={tags} styles={styles} />
      {body || textValue ? <Text style={styles.body}>{body ?? textValue}</Text> : null}
      {nested.map((entry, index) => (
        <InformationCard key={`nested-${index}`} value={entry} titleFallback={undefined} styles={styles} depth={depth + 1} />
      ))}
    </View>
  );
}

function FeedItemCard({ item, styles }: { item: HokFeedItem; styles: ReturnType<typeof createStyles> }) {
  const payload = asObject(item.payload);
  const isPost = item.feed_type === "homepage_posts";
  const title = displayFeedTitle(item, payload);

  if (isPost) {
    const data = asObject(payload.data);
    const rawList = parseStructuredValue(data.list ?? payload.list);
    const listArray = asArray(rawList);
    const rawPosts = listArray.length > 0
      ? listArray
      : rawList == null
        ? []
        : Object.keys(asObject(rawList)).some((key) => ["title", "name", "heading", "itemParts", "item_parts", "htmlStr", "content", "text", "pic"].includes(key))
          ? [rawList]
          : Object.values(asObject(rawList)).slice(0, 50);
    const posts = rawPosts.length > 0 ? rawPosts.slice(0, 50) : [payload];
    return (
      <View style={styles.postCard}>
        <Text style={styles.cardTitle}>{title}</Text>
        {posts.map((postValue, postIndex) => {
          const postEnvelope = asObject(postValue);
          const nestedPost = asObject(postEnvelope.post);
          const post = Object.keys(nestedPost).length > 0 ? { ...postEnvelope, ...nestedPost } : postEnvelope;
          const postTitle = firstText(post, ["title", "name", "heading"]);
          const publisherInfo = asObject(post.publisherInfo ?? post.publisher_info);
          const publisher = firstText(publisherInfo, ["nickname", "name", "title"])
            ?? firstText(post, ["author", "publisher", "channel_name", "channelName"]);
          const publishTime = firstText(post, ["publishTime", "publish_time", "published_at", "created_at"]);
          const metadata = [publisher, publishTime].filter((entry): entry is string => !!entry).join(" · ")
            || firstText(post, ["subtitle", "category"]);
          const body = firstRichText([post.itemParts, post.item_parts, post.htmlStr, post.html_str,
            post.content, post.text, post.description, post.body])
            ?? (typeof postValue === "string" ? cleanText(postValue) : null);
          const tags = tagsFrom(post.tags ?? post.tag ?? post.hero_tags ?? post.badges);
          const images = postImageGroups(post);
          return (
            <View key={`${item.id}-post-${postIndex}`} style={styles.postEntry}>
              {postTitle && postTitle !== title ? <Text style={styles.postTitle}>{postTitle}</Text> : null}
              {metadata ? <Text style={styles.metadata}>{metadata}</Text> : null}
              {body ? <Text style={styles.body}>{body}</Text> : null}
              <FeedTags values={tags} styles={styles} />
              {images.length ? (
                <View style={styles.images}>
                  {images.slice(0, 12).map((url, index) => (
                    <FeedImage key={`${item.id}-image-${postIndex}-${index}-${url}`} uris={url} style={styles.postImage} />
                  ))}
                </View>
              ) : null}
            </View>
          );
        })}
        {cleanText(item.season_name) ? <Text style={styles.metadata}>{cleanText(item.season_name)}</Text> : null}
      </View>
    );
  }

  if (item.feed_type !== "information_cards") {
    return <PatchFeedContent payload={payload} item={item} styles={styles} />;
  }

  const rawCategories = parseStructuredValue(payload.categories ?? payload.sections ?? payload.cards);
  const categoryRecord = asObject(rawCategories);
  const isSingleCategory = ["cardList", "card_list", "cards", "items", "content", "category_name", "categoryName", "name", "title"]
    .some((key) => categoryRecord[key] !== undefined);
  const categories = Array.isArray(rawCategories) && rawCategories.length > 0
    ? rawCategories.slice(0, 50)
    : Object.keys(categoryRecord).length
      ? isSingleCategory
        ? [rawCategories]
        : Object.entries(categoryRecord).slice(0, 50).map(([name, content]) => ({ name, content }))
      : [typeof item.payload === "string" ? item.payload : payload];
  return (
    <View style={styles.informationCard}>
      <Text style={styles.cardTitle}>{title}</Text>
      {cleanText(item.season_name) && cleanText(item.season_name) !== title ? <Text style={styles.metadata}>{cleanText(item.season_name)}</Text> : null}
      {categories.map((category, index) => {
        if (category && typeof category === "object" && !Array.isArray(category)) {
          const object = category as FeedObject;
          if (object.content !== undefined && object.name !== undefined) {
            const categoryName = cleanText(object.name) ?? undefined;
            const content = object.content;
            const categoryValue = Array.isArray(content)
              ? { category_name: categoryName, cardList: content }
              : content && typeof content === "object"
                ? { ...(content as FeedObject), category_name: categoryName ?? (content as FeedObject).category_name }
                : content;
            return <InformationCard key={`${item.id}-category-${index}`} value={categoryValue} titleFallback={categoryName} styles={styles} />;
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
  heroUpdateCard: { backgroundColor: theme.surface, borderColor: theme.border, borderWidth: 1, borderRadius: RADIUS.md, padding: SPACING.sm, gap: SPACING.xs },
  postEntry: { gap: SPACING.sm, paddingTop: SPACING.sm },
  patchEntry: { backgroundColor: theme.surfaceElevated, borderRadius: RADIUS.md, padding: SPACING.sm, gap: SPACING.xs },
  cardTitle: { ...TYPOGRAPHY.h4, color: theme.textPrimary, textAlign: "right" },
  postTitle: { ...TYPOGRAPHY.bigCaption, color: theme.textHighlight, textAlign: "right" },
  categoryTitle: { ...TYPOGRAPHY.bigCaption, color: theme.textHighlight, textAlign: "right" },
  heroDetails: { flexDirection: "row-reverse", alignItems: "center", gap: SPACING.sm },
  heroIcon: { width: 48, height: 48, borderRadius: 24, borderWidth: 1, borderColor: theme.border, backgroundColor: theme.surface },
  heroText: { flex: 1, gap: 2 },
  heroName: { ...TYPOGRAPHY.bigCaption, color: theme.textPrimary, textAlign: "right" },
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

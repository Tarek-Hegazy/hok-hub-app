import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Image,
  ImageStyle,
  FlatList,
  Pressable,
  RefreshControl,
  StyleProp,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useDispatch, useSelector } from "react-redux";
import { useFocusEffect, useNavigation, useRoute } from "@react-navigation/native";
import { Ionicons } from "@expo/vector-icons";
import ScreenContainer from "../components/shared/ScreenContainer";
import { useTheme } from "../context/ThemeContext";
import LoadErrorState from "../components/shared/LoadErrorState";
import { useNetworkStatus } from "../hooks/useNetworkStatus";
import { RootState, AppDispatch } from "../store/store";
import {
  decodeHokFeedText,
  fetchHokFeed,
  HokFeedItem,
  markHokFeedSeen,
  normalizeHokFeedItems,
} from "../store/slices/hokFeedSlice";
import { ThemeColors } from "../theme/theme";
import { APP_FONT, TYPE, TYPOGRAPHY } from "../theme/typography";
import { BORDER, RADIUS, SPACING, SCREEN_TOP_GAP } from "../theme/layout";
import { Hero } from "../store/slices/heroesSlice";
import { getHeroWorldIcon, localizedText } from "../components/heroes/heroData";
import PatchSeasonHeroes from "../components/patch/PatchSeasonHeroes";
import { patchSourceNote } from "../components/patch/PatchChangeCard";
import { usePatchNotes } from "../hooks/usePatchNotes";
import ShareFloatingButton from "../components/share/ShareFloatingButton";
import SharePosterModal from "../share/SharePosterModal";
import { useSharePoster } from "../share/useSharePoster";
import { useShareExpanded } from "../share/shareMode";
import { useLatestAppUpdate } from "../hooks/useLatestAppUpdate";
import {
  attachSeasonHeroes,
  changeCountLabel,
  heroCountLabel,
  skillCountLabel,
  skillRoleLabel,
  totalChanges,
} from "../lib/patchNotes";
import type { PosterSection } from "../share/types";
import { formatDate } from "../lib/format";
import { prefetchHeroDetails } from "../store/slices/heroesSlice";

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
    ? (parsed as FeedObject)
    : {};
}

function cleanText(value: unknown, depth = 0): string | null {
  if (depth > 32) return null;
  if (typeof value === "string" || typeof value === "number") {
    const text = cleanRichText(String(value));
    if (
      !text ||
      /^#[\da-f]{3,8}$/i.test(text) ||
      /^[+-]?(?:\d+(?:\.\d+)?|\.\d+)(?:%|x)?$/i.test(text)
    )
      return null;
    return text;
  }
  if (Array.isArray(value)) {
    return (
      value
        .slice(0, 100)
        .map((entry) => cleanText(entry, depth + 1))
        .filter((entry): entry is string => !!entry)
        .join("، ") || null
    );
  }
  if (value && typeof value === "object") {
    const object = value as FeedObject;
    return (
      cleanText(object.ar, depth + 1) ??
      cleanText(object.en, depth + 1) ??
      cleanText(object.name, depth + 1) ??
      cleanText(object.title, depth + 1)
    );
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
    output = output.replace(
      /&#(\d+);|&#x([\da-f]+);/gi,
      (_entity, decimal: string | undefined, hex: string | undefined) => {
        const codePoint = Number.parseInt(decimal ?? hex ?? "", decimal ? 10 : 16);
        return Number.isFinite(codePoint) && codePoint >= 0 && codePoint <= 0x10ffff
          ? String.fromCodePoint(codePoint)
          : "";
      },
    );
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
    const segments = value
      .slice(0, 80)
      .map((part) => richTextFrom(part, depth + 1))
      .filter((part): part is string => !!part);
    return segments.join("\n").trim() || null;
  }
  const object = asObject(value);
  if (object.ar !== undefined || object.en !== undefined) {
    return richTextFrom(object.ar ?? object.en, depth + 1);
  }
  const preferredKeys = [
    "text",
    "content",
    "htmlStr",
    "html_str",
    "description",
    "desc",
    "body",
    "summary",
    "guide",
    "guideText",
    "guide_text",
    "patchNote",
    "patch_note",
    "changeText",
    "change_text",
    "message",
    "detail",
    "effect",
    "itemParts",
    "item_parts",
    "parts",
  ];
  const preferred = preferredKeys.flatMap((key) =>
    object[key] === undefined ? [] : [object[key]],
  );
  const containerKeys = [
    "data",
    "list",
    "items",
    "itemList",
    "contentList",
    "cards",
    "cardList",
    "card_list",
    "categories",
    "sections",
    "changes",
    "updates",
    "patchList",
    "patchNotes",
    "patch_notes",
    "heroChanges",
    "hero_changes",
    "itemChanges",
    "item_changes",
    "adjustments",
    "seasonChanges",
    "season_changes",
  ];
  const source =
    preferred.length > 0
      ? preferred
      : containerKeys.flatMap((key) => (object[key] === undefined ? [] : [object[key]]));
  const segments = source
    .map((part) => richTextFrom(part, depth + 1))
    .filter((part): part is string => !!part);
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
    const segments = parsed
      .slice(0, 80)
      .map((entry) => genericTextFrom(entry, depth + 1))
      .filter((entry): entry is string => !!entry);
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
  return /^#(?:[\da-f]{3}|[\da-f]{4}|[\da-f]{6}|[\da-f]{8})$/i.test(color) ||
    /^rgba?\([\d.,%\s]+\)$/i.test(color)
    ? color
    : undefined;
}

function tagsFrom(value: unknown, depth = 0): FeedTagData[] {
  value = parseStructuredValue(value);
  if (depth > 10 || value == null) return [];
  const candidates = Array.isArray(value) ? value.slice(0, 100) : [value];
  return candidates.flatMap((candidate): FeedTagData[] => {
    const label =
      typeof candidate === "string" || typeof candidate === "number"
        ? cleanText(candidate)
        : firstText(asObject(candidate), [
            "tag",
            "name",
            "title",
            "label",
            "hero_name",
            "ar",
            "en",
          ]);
    if (label) {
      const record = asObject(candidate);
      return [
        {
          label,
          bgColor: safeColor(record.bgColor ?? record.backgroundColor),
          fontColor: safeColor(record.fontColor ?? record.textColor),
        },
      ];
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
    if (Array.isArray(entry))
      return entry.slice(0, 30).flatMap((child) => collect(child, depth + 1));
    const object = asObject(entry);
    const nested = object.pic ?? object.itemParts ?? object.item_parts;
    if (nested !== undefined) return collect(nested, depth + 1);
    const original =
      object.original ??
      object.image_url ??
      object.imageUrl ??
      object.url ??
      object.src ??
      object.uri;
    const thumbnail = object.thumb ?? object.thumbnail ?? object.thumbnail_url;
    return [...collect(original, depth + 1), ...collect(thumbnail, depth + 1)];
  };
  return [...new Set(collect(value))];
}

function imageUrlFrom(value: unknown): string | null {
  return imageUrlsFrom(value)[0] ?? null;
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
  "data",
  "list",
  "items",
  "itemList",
  "contentList",
  "sections",
  "changes",
  "updates",
  "patchList",
  "heroAdjustments",
  "hero_adjustments",
  "itemAdjustments",
  "item_adjustments",
  "featureChanges",
  "feature_changes",
  "skillChanges",
  "skill_changes",
  "skillAdjustments",
  "skill_adjustments",
  "statChanges",
  "stat_changes",
  "balanceChanges",
  "balance_changes",
  "patchNotes",
  "patch_notes",
  "heroChanges",
  "hero_changes",
  "itemChanges",
  "item_changes",
  "adjustments",
  "seasonChanges",
  "season_changes",
  "heroes",
  "equipment",
  "features",
];

function patchEntries(value: unknown, depth = 0): FeedObject[] {
  if (depth > 6 || value == null) return [];
  const parsed = parseStructuredValue(value);
  if (Array.isArray(parsed))
    return parsed.slice(0, 100).flatMap((entry) => patchEntries(entry, depth + 1));
  const object = asObject(parsed);
  if (Object.keys(object).length === 0) return [];
  const hasEntryLabel = [
    "title",
    "name",
    "heroName",
    "hero_name",
    "itemName",
    "item_name",
    "featureName",
    "feature_name",
    "description",
    "desc",
    "shortDesc",
    "short_desc",
    "content",
    "changeText",
    "change_text",
    "note",
    "effect",
    "summary",
    "adjustmentType",
    "adjustment_type",
  ].some((key) => object[key] !== undefined);
  const entries = patchContainerKeys.flatMap((key) =>
    object[key] === undefined ? [] : [object[key]],
  );
  const discovered =
    entries.length > 0
      ? entries.flatMap((entry) => patchEntries(entry, depth + 1))
      : Object.entries(object)
          .filter(
            ([key, entry]) =>
              /(?:patch|change|adjust|hero|item|feature|section|content|update)/i.test(key) &&
              entry &&
              typeof entry === "object",
          )
          .slice(0, 40)
          .flatMap(([, entry]) => patchEntries(entry, depth + 1));
  return hasEntryLabel ? [object, ...discovered] : discovered;
}

function patchAdjustmentLabel(value: string | null): string | null {
  if (!value) return null;
  if (/quality\s*upgrade|upgrade\s*quality|ترقية\s*الجودة/i.test(value)) return "ترقية الجودة";
  if (/skill.*effect|effect.*skill|تأثير\s*المهارة/i.test(value)) return "تعديل تأثير المهارة";
  if (/(stat|attribute).*(adjust|change)|تعديل\s*(الإحصاءات|الاحصائيات)/i.test(value))
    return "تعديل الإحصاءات";
  if (/(stat|attribute).*(buff|increase|enhance)|تعزيز\s*(الإحصاءات|الاحصائيات)/i.test(value))
    return "تعزيز الإحصاءات";
  if (/buff|تعزيز|زيادة|تقوية/i.test(value)) return "تعزيز الإحصاءات";
  if (/nerf|weaken|إضعاف|اضعاف|تقليل/i.test(value)) return "تعديل الإحصاءات";
  if (/mechanic|mechanics|ميكانيك/i.test(value)) return "تعديل تأثير المهارة";
  if (/adjust|change|تعديل|تغيير|موازنة/i.test(value)) return "تعديلات أخرى";
  if (/^(hero|item|feature|patch|season|adjustment|change)$/i.test(value.trim())) return null;
  return value;
}

function normalizedHeroName(value: unknown): string {
  const text = cleanText(value) ?? "";
  return text
    .normalize("NFKC")
    .toLocaleLowerCase()
    .replace(/[\u064b-\u065f\u0670\s.,،؛:!?()[\]{}'"`~\-_/\\]+/g, "");
}

function resolvePatchHero(
  entry: FeedObject,
  heroes: Hero[],
  name: string | null,
): Hero | undefined {
  const heroInfo = asObject(entry.heroInfo ?? entry.hero_info);
  const id = entry.heroId ?? entry.hero_id ?? heroInfo.id;
  const byId =
    id === undefined || id === null
      ? undefined
      : heroes.find((hero) => String(hero.id) === String(id));
  if (byId) return byId;
  const targetName = normalizedHeroName(
    name ?? heroInfo.heroName ?? heroInfo.hero_name ?? heroInfo.name,
  );
  if (!targetName) return undefined;
  const matches = heroes.filter((hero) => {
    const heroName = asObject(hero.name);
    const heroTitle = asObject(hero.hero_title);
    return [heroName.ar, heroName.en, heroTitle.ar, heroTitle.en].some(
      (candidate) => normalizedHeroName(candidate) === targetName,
    );
  });
  if (matches.length === 1) return matches[0];
  const partialMatches = heroes.filter((hero) => {
    const heroName = asObject(hero.name);
    const heroTitle = asObject(hero.hero_title);
    return [heroName.ar, heroName.en, heroTitle.ar, heroTitle.en].some((candidate) => {
      const normalized = normalizedHeroName(candidate);
      return (
        normalized.length > 0 &&
        (normalized.includes(targetName) || targetName.includes(normalized))
      );
    });
  });
  return partialMatches.length === 1 ? partialMatches[0] : undefined;
}

function PatchHeroPortrait({
  uri,
  name,
  styles,
}: {
  uri?: string | null;
  name: string;
  styles: ReturnType<typeof createStyles>;
}) {
  const [failed, setFailed] = useState(!uri);
  useEffect(() => setFailed(!uri), [uri]);
  const initial = [...name.trim()][0] ?? "•";
  return (
    <View style={styles.patchPortrait}>
      {failed || !uri ? (
        <Text style={styles.patchPortraitFallback}>{initial}</Text>
      ) : (
        <Image
          source={{ uri }}
          style={styles.patchPortraitImage}
          resizeMode="cover"
          onError={() => setFailed(true)}
        />
      )}
    </View>
  );
}

function PatchFeedContent({
  payload,
  item,
  heroes,
  styles,
}: {
  payload: FeedObject;
  item: HokFeedItem;
  heroes: Hero[];
  styles: ReturnType<typeof createStyles>;
}) {
  const data = asObject(payload.data);
  const candidates = [
    data.list,
    payload.list,
    payload.items,
    payload.sections,
    payload.changes,
    payload.updates,
    payload.patchList,
    payload.patch_list,
    payload.patch,
    payload.data,
  ];
  let entries: FeedObject[] = [];
  for (const candidate of candidates) {
    entries = patchEntries(candidate);
    if (entries.length > 0) break;
  }
  if (entries.length === 0) entries = patchEntries(payload);
  const groups = new Map<
    string,
    {
      label: string;
      heroes: Map<
        string,
        { name: string; portraitUri?: string | null; notes: Set<string>; winRate?: number }
      >;
    }
  >();
  entries.forEach((entry, index) => {
    const heroInfo = asObject(entry.heroInfo ?? entry.hero_info);
    const title =
      firstText(entry, [
        "title",
        "heroName",
        "hero_name",
        "itemName",
        "item_name",
        "featureName",
        "feature_name",
        "name",
        "heading",
      ]) ?? firstText(heroInfo, ["heroName", "hero_name", "name"]);
    const matchedHero = resolvePatchHero(entry, heroes, title);
    const heroName = title ?? localizedText(matchedHero?.name);
    const portraitUri =
      matchedHero?.image_url ||
      matchedHero?.full_image_url ||
      (matchedHero ? getHeroWorldIcon(matchedHero) : null) ||
      imageUrlFrom(heroInfo.icon ?? entry.icon);
    const body = firstRichText([
      entry.shortDesc,
      entry.short_desc,
      entry.adjustmentSummary,
      entry.adjustment_summary,
      entry.adjustmentDescription,
      entry.adjustment_description,
      entry.changeSummary,
      entry.change_summary,
      entry.description,
      entry.desc,
      entry.content,
      entry.change,
      entry.changeText,
      entry.change_text,
      entry.skillChange,
      entry.skill_change,
      entry.skillChanges,
      entry.skill_changes,
      entry.statChange,
      entry.stat_change,
      entry.changeNotes,
      entry.change_notes,
      entry.note,
      entry.effect,
      entry.summary,
      entry.text,
      entry.htmlStr,
      entry.html_str,
      entry.itemParts,
      entry.item_parts,
      entry.detail,
      entry.changeInfo,
      entry.change_info,
    ]);
    const typeValue = firstText(entry, [
      "adjustmentType",
      "adjustment_type",
      "changeType",
      "change_type",
      "adjustment",
      "changeKind",
      "change_kind",
      "type",
    ]);
    const rawTags = tagsFrom(entry.tags ?? entry.tag ?? entry.labels);
    const typeText =
      patchAdjustmentLabel(typeValue) ??
      rawTags
        .map((tag) => patchAdjustmentLabel(tag.label))
        .find((label): label is string => !!label);
    if (!body && !typeText) return;
    const normalizedTitle = normalizedHeroName(heroName);
    const rawHeroId = entry.heroId ?? entry.hero_id ?? heroInfo.id;
    const rawItemId = entry.itemId ?? entry.item_id;
    const heroId =
      typeof rawHeroId === "string" || typeof rawHeroId === "number"
        ? String(rawHeroId).trim()
        : "";
    const itemId =
      typeof rawItemId === "string" || typeof rawItemId === "number"
        ? String(rawItemId).trim()
        : "";
    const groupLabel = typeText ?? "تعديلات أخرى";
    const group = groups.get(groupLabel) ?? {
      label: groupLabel,
      heroes: new Map<
        string,
        { name: string; portraitUri?: string | null; notes: Set<string>; winRate?: number }
      >(),
    };
    const key =
      normalizedTitle || (heroId ? `hero:${heroId}` : itemId ? `item:${itemId}` : `patch-${index}`);
    const heroKey = key;
    const hero = group.heroes.get(heroKey) ?? {
      name: heroName,
      portraitUri,
      notes: new Set<string>(),
    };
    const wr = Number(heroInfo.winningProbability ?? entry.winningProbability);
    if (Number.isFinite(wr) && wr > 0) hero.winRate = wr;
    if (heroName && !hero.name) hero.name = heroName;
    if (!hero.portraitUri && portraitUri) hero.portraitUri = portraitUri;
    if (body) hero.notes.add(body);
    group.heroes.set(heroKey, hero);
    groups.set(groupLabel, group);
  });
  // «تعديلات أخرى» = المجموعة اللي بتلم أي تعديل من غير فئة. أي بطل اتلم هناك
  // وموجود كمان تحت فئة مسمّاة، بنشيله من «تعديلات أخرى» (التكرار اللي طارق
  // شافه). اللي مالوش أي فئة تانية بيفضل مكانه — مفيش تعديل بيضيع.
  const fallbackGroup = groups.get("تعديلات أخرى");
  if (fallbackGroup && groups.size > 1) {
    const categorized = new Set<string>();
    groups.forEach((group, label) => {
      if (label === "تعديلات أخرى") return;
      group.heroes.forEach((_value, key) => categorized.add(key));
    });
    fallbackGroup.heroes.forEach((_value, key) => {
      if (categorized.has(key)) fallbackGroup.heroes.delete(key);
    });
    if (fallbackGroup.heroes.size === 0) groups.delete("تعديلات أخرى");
  }

  const groupedEntries = [...groups.values()];
  const fallbackText = genericTextFrom(payload);

  return (
    <View style={styles.informationCard}>
      <Text style={styles.cardTitle}>{displayFeedTitle(item, payload)}</Text>
      {cleanText(item.season_name) &&
      cleanText(item.season_name) !== displayFeedTitle(item, payload) ? (
        <Text style={styles.metadata}>{cleanText(item.season_name)}</Text>
      ) : null}
      {groupedEntries.map((group) => (
        <View key={`${item.id}-patch-${group.label}`} style={styles.patchGroup}>
          <Text style={styles.categoryTitle}>{group.label}</Text>
          <View style={styles.patchHeroes}>
            {[...group.heroes.values()]
              .filter((hero) => hero.name || hero.notes.size > 0)
              .map((hero, index) => (
                <View key={`${group.label}-${hero.name || index}`} style={styles.patchHeroChip}>
                  {hero.name ? (
                    <View style={styles.patchHeroHeader}>
                      <PatchHeroPortrait uri={hero.portraitUri} name={hero.name} styles={styles} />
                      <Text style={styles.patchHeroName}>{hero.name}</Text>
                    </View>
                  ) : null}
                  {[...hero.notes].map((note) => (
                    <Text key={note} style={styles.patchHeroNote}>
                      {note}
                    </Text>
                  ))}
                  {hero.winRate ? (
                    <Text style={styles.patchHeroNote}>
                      الفوز {(hero.winRate * 100).toFixed(1)}%
                    </Text>
                  ) : null}
                </View>
              ))}
          </View>
        </View>
      ))}
      {groupedEntries.length === 0 && fallbackText ? (
        <Text style={styles.body}>{fallbackText}</Text>
      ) : null}
    </View>
  );
}

function FeedTags({
  values,
  styles,
}: {
  values: FeedTagData[];
  styles: ReturnType<typeof createStyles>;
}) {
  if (values.length === 0) return null;
  return (
    <View style={styles.tags}>
      {values.map((value, index) => (
        <View
          key={`${value.label}-${index}`}
          style={[styles.tag, value.bgColor ? { backgroundColor: value.bgColor } : null]}
        >
          <Text style={[styles.tagText, value.fontColor ? { color: value.fontColor } : null]}>
            {value.label}
          </Text>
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
  const title =
    firstText(object, ["category_name", "categoryName", "category", "name", "title", "heading"]) ??
    titleFallback;
  const heroInfo = asObject(object.heroInfo ?? object.hero_info);
  const explicitBody = firstRichText([
    object.content,
    object.guide_text,
    object.guideText,
    object.guide,
    object.description,
    object.text,
    object.body,
    object.instructions,
    object.itemParts,
    object.htmlStr,
  ]);
  const heroName =
    firstText(heroInfo, ["heroName", "hero_name", "name"]) ??
    firstText(object, ["heroName", "hero_name"]);
  const mainJobName =
    firstText(object, ["mainJobName", "main_job_name"]) ??
    firstText(heroInfo, ["mainJobName", "main_job_name", "mainJob", "role"]);
  const recommendRoadName =
    firstText(object, ["recommendRoadName", "recommend_road_name"]) ??
    firstText(heroInfo, ["recommendRoadName", "recommend_road_name", "recommendRoad"]);
  const iconUrl = imageUrlFrom(heroInfo.icon ?? object.icon ?? object.heroIcon ?? object.hero_icon);
  const tags = tagsFrom(
    object.tags ??
      object.tag ??
      object.hero_badges ??
      object.hero_tags ??
      object.badges ??
      heroInfo.tags,
  );
  const nestedValue = parseStructuredValue(
    object.cardList ?? object.card_list ?? object.cards ?? object.items,
  );
  const nested =
    depth >= 6 || nestedValue == null
      ? []
      : Array.isArray(nestedValue)
        ? nestedValue.slice(0, 30)
        : [nestedValue];
  const body = explicitBody ?? (nested.length === 0 ? genericTextFrom(value) : null);
  const textValue = typeof value === "string" ? cleanText(value) : null;

  return (
    <View style={depth === 0 ? styles.categoryCard : styles.heroUpdateCard}>
      {title ? <Text style={styles.categoryTitle}>{title}</Text> : null}
      {heroName || iconUrl || mainJobName || recommendRoadName ? (
        <View style={styles.heroDetails}>
          {iconUrl ? <FeedImage uris={[iconUrl]} style={styles.heroIcon} /> : null}
          <View style={styles.heroText}>
            {heroName ? <Text style={styles.heroName}>{heroName}</Text> : null}
            {mainJobName || recommendRoadName ? (
              <Text style={styles.metadata}>
                {[mainJobName, recommendRoadName]
                  .filter((entry): entry is string => !!entry)
                  .join(" • ")}
              </Text>
            ) : null}
          </View>
        </View>
      ) : null}
      <FeedTags values={tags} styles={styles} />
      {body || textValue ? <Text style={styles.body}>{body ?? textValue}</Text> : null}
      {nested.map((entry, index) => (
        <InformationCard
          key={`nested-${index}`}
          value={entry}
          titleFallback={undefined}
          styles={styles}
          depth={depth + 1}
        />
      ))}
    </View>
  );
}

function FeedItemCard({
  item,
  heroes,
  styles,
}: {
  item: HokFeedItem;
  heroes: Hero[];
  styles: ReturnType<typeof createStyles>;
}) {
  const payload = asObject(item.payload);
  if (item.feed_type === "homepage_posts") return null;
  const title = displayFeedTitle(item, payload);

  if (item.feed_type !== "information_cards") {
    return <PatchFeedContent payload={payload} item={item} heroes={heroes} styles={styles} />;
  }

  const rawCategories = parseStructuredValue(
    payload.categories ?? payload.sections ?? payload.cards,
  );
  const categoryRecord = asObject(rawCategories);
  const isSingleCategory = [
    "cardList",
    "card_list",
    "cards",
    "items",
    "content",
    "category_name",
    "categoryName",
    "name",
    "title",
  ].some((key) => categoryRecord[key] !== undefined);
  const categories =
    Array.isArray(rawCategories) && rawCategories.length > 0
      ? rawCategories.slice(0, 50)
      : Object.keys(categoryRecord).length
        ? isSingleCategory
          ? [rawCategories]
          : Object.entries(categoryRecord)
              .slice(0, 50)
              .map(([name, content]) => ({ name, content }))
        : [typeof item.payload === "string" ? item.payload : payload];
  return (
    <View style={styles.informationCard}>
      <Text style={styles.cardTitle}>{title}</Text>
      {cleanText(item.season_name) && cleanText(item.season_name) !== title ? (
        <Text style={styles.metadata}>{cleanText(item.season_name)}</Text>
      ) : null}
      {categories.map((category, index) => {
        if (category && typeof category === "object" && !Array.isArray(category)) {
          const object = category as FeedObject;
          if (object.content !== undefined && object.name !== undefined) {
            const categoryName = cleanText(object.name) ?? undefined;
            const content = object.content;
            const categoryValue = Array.isArray(content)
              ? { category_name: categoryName, cardList: content }
              : content && typeof content === "object"
                ? {
                    ...(content as FeedObject),
                    category_name: categoryName ?? (content as FeedObject).category_name,
                  }
                : content;
            return (
              <InformationCard
                key={`${item.id}-category-${index}`}
                value={categoryValue}
                titleFallback={categoryName}
                styles={styles}
              />
            );
          }
        }
        return (
          <InformationCard key={`${item.id}-category-${index}`} value={category} styles={styles} />
        );
      })}
    </View>
  );
}

const MemoizedFeedItemCard = React.memo(FeedItemCard);

export default function UpdatesFeedScreen() {
  const { theme } = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);
  const dispatch = useDispatch<AppDispatch>();
  const isConnected = useNetworkStatus();
  const feedState = useSelector((state: RootState) => state?.hokFeed);
  const heroes = useSelector((state: RootState) => state.heroes?.data ?? []);
  const route = useRoute();
  const navigation = useNavigation();
  // فلتر الموسم: سلايد الموسم في الرئيسية بيفتح الشاشة دي على نفس الموسم
  // اللي مكتوب على السلايد، والفيد بيتفلتر على season_id بتاعه.
  const seasonParam = (route.params as { seasonId?: string } | undefined)?.seasonId;
  const [seasonFilter, setSeasonFilter] = useState<string | null>(
    typeof seasonParam === "string" && seasonParam ? seasonParam : null,
  );
  useEffect(() => {
    setSeasonFilter(typeof seasonParam === "string" && seasonParam ? seasonParam : null);
  }, [seasonParam]);

  // المواسم في شاشة «التحديثات والباتشات»: الأحدث مفتوح افتراضيًا والباقي صفوف
  // مقفولة بتتفتح وتتقفل بالضغط. المفتاح = رقم الموسم أو اسمه.
  const [openSeasons, setOpenSeasons] = useState<Record<string, boolean>>({});
  // أنواع مش بتتعرض في الشاشة دي (قرار طارق ٢٥ ديسمبر):
  // homepage_posts = «محتوى وأخبار الصفحة الرئيسية» (مش جزء من التحديثات)،
  // seasonal_adjustments = «تعديلات الموسم N» (ملخص قصير مكرر، التفصيل فوقه كفاية)،
  // information_cards = «بطاقات الأدلة والميتا» (مالهاش لازمة عنده).
  // الفلتر هنا مش على مستوى الداتا، فلو الصف رجع تاني من السحب مش بيظهر.
  const HIDDEN_FEED_TYPES = ["homepage_posts", "seasonal_adjustments", "information_cards"];
  const allRows = useMemo(
    () =>
      normalizeHokFeedItems(feedState?.data).filter(
        (item) => !HIDDEN_FEED_TYPES.includes(item.feed_type),
      ),
    [feedState?.data],
  );
  const data = useMemo(() => {
    const rows = seasonFilter ? allRows.filter((item) => item.season_id === seasonFilter) : allRows;
    return rows.slice(0, 200);
  }, [allRows, seasonFilter]);
  const seasonLabel = useMemo(() => {
    if (!seasonFilter) return null;
    const named = allRows.find((item) => item.season_id === seasonFilter && item.season_name);
    return named?.season_name ?? `الموسم ${seasonFilter}`;
  }, [allRows, seasonFilter]);
  const { seasons } = usePatchNotes();
  // مشاركة شاشة التحديثات كبوستر: بنفتح القايمة كلها وقت التصوير عشان
  // الـFlatList مايقصّرش المحتوى على العناصر المرسومة.
  const shareExpanded = useShareExpanded();
  const latestUpdate = useLatestAppUpdate();
  // القايمة الخفيفة فيها الاسم بس من غير مهارات، وأيقونة المهارة بتيجي من
  // تفاصيل البطل. فبنجيب تفاصيل أبطال الموسم مرة واحدة ونستخدمها في الربط.
  const heroDetails = useSelector((state: RootState) => state.heroes?.details ?? {});
  useEffect(() => {
    const missing = seasons
      .flatMap((season) => season.heroes.map((hero) => hero.heroId))
      .filter((id): id is string => !!id && !heroDetails[id]);
    if (missing.length === 0) return;
    void dispatch(prefetchHeroDetails([...new Set(missing)]));
  }, [seasons, heroDetails, dispatch]);
  const seasonCards = useMemo(() => {
    const enriched = heroes.map((hero) => heroDetails[String(hero.id)] ?? hero);
    return seasons.map((season) => attachSeasonHeroes(season, enriched));
  }, [seasons, heroes, heroDetails]);

  // بوستر شاشة التحديثات بقى مرسوم من الداتا (قرار طارق ٢٨ ديسمبر): ٣ كروت
  // كاملة من غير أي قص، كل كارت عنوان وصفوف بأرقام الموسم.
  const posterSections = useMemo<PosterSection[]>(() => {
    const season = seasonCards[0];
    if (!season) return [];
    const heroes = season.heroes ?? [];
    const changes = totalChanges(season);
    const published = season.publishedAt ? new Date(season.publishedAt) : null;
    const dateText =
      published && !Number.isNaN(published.getTime()) ? formatDate(published) : "";
    const heroChangeCount = (hero: (typeof heroes)[number]) =>
      hero.skills.reduce((sum, skill) => sum + skill.changes.length, 0) + hero.general.length;
    const sections: PosterSection[] = [
      {
        title: `الموسم ${season.season ?? 17}`,
        meta: season.seasonName || undefined,
        rows: [
          ...(dateText ? [{ label: "تاريخ التحديث", value: dateText }] : []),
          { label: "أبطال اتغيروا", value: heroCountLabel(heroes.length) },
          { label: "إجمالي التعديلات", value: changeCountLabel(changes) },
          ...heroes.slice(0, 4).map((hero) => ({
            label: hero.nameAr || hero.nameEn || "",
            value: changeCountLabel(heroChangeCount(hero)),
          })),
        ],
      },
    ];
    // كارت التعديلات: أول بطل عنده تغييرات على مهاراته، بأرقام قبل/بعد.
    const detailed = heroes.find((hero) => hero.skills.some((skill) => skill.changes.length));
    if (detailed) {
      const rows: PosterSection["rows"] = [];
      detailed.skills.forEach((skill, index) => {
        skill.changes.slice(0, 2).forEach((change) => {
          rows.push({
            label: `${skillRoleLabel(skill, index)} · ${change.field}`,
            value:
              change.before && change.after ? `${change.before} → ${change.after}` : change.after,
            tone: change.kind === "buff" ? "up" : change.kind === "nerf" ? "down" : "flat",
            note: change.note ? change.note.slice(0, 90) : undefined,
          });
        });
      });
      detailed.general.slice(0, 2).forEach((change) => {
        rows.push({
          label: change.field,
          value:
            change.before && change.after ? `${change.before} → ${change.after}` : change.after,
          tone: change.kind === "buff" ? "up" : change.kind === "nerf" ? "down" : "flat",
        });
      });
      sections.push({
        title: detailed.nameAr || detailed.nameEn || "تعديلات الأرقام",
        meta: "أرقام قبل وبعد التعديل",
        rows: rows.slice(0, 7),
      });
    }
    // كارت الأبطال: كل بطل وعدد مهاراته وتعديلاته.
    sections.push({
      title: "تعديلات الأبطال",
      meta: `${heroCountLabel(heroes.length)} في الموسم`,
      rows: heroes.slice(0, 7).map((hero) => ({
        label: hero.nameAr || hero.nameEn || "",
        value: skillCountLabel(hero.skills.length),
        note: changeCountLabel(heroChangeCount(hero)) || undefined,
      })),
    });
    return sections;
  }, [seasonCards]);

  const share = useSharePoster({
    title: "تحديثات الموسم",
    subtitle: "آخر تحديثات الموسم",
    tagline: "تابع تحديثات هوك هاب من التطبيق",
    // هيدر أصغر من القاعدة: عنوان «تحديثات الموسم» كان بيطغى على كروت
    // الشاشة، وسطر تعريفي قصير في سطر واحد بدل الطويل (مراجعة ٢٨ ديسمبر).
    headerScale: 1.5,
    intro: "",
    // طارق: الجملة الطويلة فوق الكروت تتشال — الكروت بتحكي لوحدها.
    hideCta: true,
    sections: posterSections,
  });

  const lastSync = typeof feedState?.lastSync === "string" ? feedState.lastSync : null;
  // كان "loading" أو "idle" بس — يعني الفشل كان بيظهر كأنه «لا توجد تحديثات».
  const status =
    feedState?.status === "loading"
      ? "loading"
      : feedState?.status === "failed"
        ? "failed"
        : "idle";
  const [refreshing, setRefreshing] = useState(false);
  const lastSyncRef = useRef(lastSync);
  lastSyncRef.current = lastSync;

  useFocusEffect(
    useCallback(() => {
      let focused = true;
      dispatch(markHokFeedSeen(new Date().toISOString()));
      dispatch(fetchHokFeed(lastSyncRef.current)).finally(() => {
        if (focused) dispatch(markHokFeedSeen(new Date().toISOString()));
      });
      return () => {
        focused = false;
      };
    }, [dispatch]),
  );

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

  const renderItem = useCallback(
    ({ item }: { item: HokFeedItem }) => (
      <MemoizedFeedItemCard item={item} heroes={heroes} styles={styles} />
    ),
    [heroes, styles],
  );
  const listHeader = useMemo(
    () => (
      <View>
        {latestUpdate ? (
          <View style={styles.appUpdateCard}>
            <View style={styles.appUpdateHead}>
              <View style={styles.appUpdateTitles}>
                <Text style={styles.appUpdateKicker}>آخر تحديث</Text>
                <Text style={styles.appUpdateTitle}>{latestUpdate.title}</Text>
              </View>
              {latestUpdate.version ? (
                <View style={styles.appUpdateVersion}>
                  <Text style={styles.appUpdateVersionText}>{latestUpdate.version}</Text>
                </View>
              ) : null}
            </View>
            {latestUpdate.points.length > 0 ? (
              <View style={styles.appUpdatePoints}>
                {latestUpdate.points.map((point, pointIndex) => (
                  <View key={`app-update-point-${pointIndex}`} style={styles.appUpdatePoint}>
                    <Ionicons name="checkmark-circle" size={13} color={theme.primary} />
                    <Text style={styles.appUpdatePointText}>{point}</Text>
                  </View>
                ))}
              </View>
            ) : null}
          </View>
        ) : null}
        {seasonCards.map((season, index) => {
          const total = totalChanges(season);
          const published = season.publishedAt ? new Date(season.publishedAt) : null;
          const title =
            published && !Number.isNaN(published.getTime())
              ? `تحديث ${formatDate(published)}`
              : season.seasonName || "تحديث جديد";
          // السطر كان بيكرر الاسم مرتين («الموسم 17 · الموسم 17») لأن seasonName
          // نفسه «الموسم 17». بنشيل التكرار وبنسيب الموسم مرة واحدة.
          const seasonTag = season.season ? `الموسم ${season.season}` : "";
          const nameText = String(season.seasonName ?? "").trim();
          // سطر تحت العنوان: اسم الموسم بس لو مختلف فعلاً (زي «Flow As One»).
          // لو الاسم هو نفسه «الموسم 17» مفيش سطر خالص — العنوان فوقه بيقوله.
          const subtitle = nameText && nameText !== seasonTag ? `${seasonTag} · ${nameText}` : "";
          return (
            <View
              key={`season-card-${season.season ?? index}`}
              style={styles.seasonCard}
            >
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={title}
                onPress={() =>
                  setOpenSeasons((current) => {
                    const key = String(season.season ?? index);
                    const isOpen = current[key] ?? index === 0;
                    return { ...current, [key]: !isOpen };
                  })
                }
                style={styles.seasonCardHead}
              >
                <View style={styles.seasonCardTitles}>
                  <Text style={styles.seasonCardTitle}>{title}</Text>
                  {subtitle ? <Text style={styles.seasonCardSub}>{subtitle}</Text> : null}
                </View>
                <Text style={styles.patchTotalChip}>
                  {[heroCountLabel(season.heroes.length), changeCountLabel(total)]
                    .filter(Boolean)
                    .join(" · ")}
                </Text>
                <Ionicons
                  name={
                    (openSeasons[String(season.season ?? index)] ?? index === 0)
                      ? "chevron-up"
                      : "chevron-down"
                  }
                  size={16}
                  color={theme.primary}
                />
              </Pressable>
              {(openSeasons[String(season.season ?? index)] ?? index === 0) ? (
                <>
                  <View style={styles.seasonCardBody}>
                    <PatchSeasonHeroes season={season} />
                  </View>
                  <Text style={styles.patchSourceNote}>{patchSourceNote}</Text>
                </>
              ) : null}
            </View>
          );
        })}
        {/* «آخر أخبار وتحديثات اللعبة» اتشال (قرار طارق ٢٥ ديسمبر). العنوان
            بيفضل بس لما يكون فيه فلتر موسم، عشان يبان إنت في أنهي موسم. */}
        {seasonLabel ? <Text style={styles.intro}>{`تحديثات ${seasonLabel}`}</Text> : null}
        {seasonLabel ? (
          <Pressable
            onPress={() => {
              setSeasonFilter(null);
              // بنشيل الفلتر من الـparams كمان، عشان الرجوع للشاشة مايرجّعش الفلتر.
              navigation.setParams({ seasonId: undefined } as never);
            }}
            accessibilityRole="button"
            accessibilityLabel="كل التحديثات"
            style={styles.seasonChip}
          >
            <Text style={styles.seasonChipText}>كل التحديثات</Text>
          </Pressable>
        ) : null}
      </View>
    ),
    // openSeasons لازم تكون هنا: الهيدر كله useMemo، وبدون المفتاح ده الضغط
    // على رأس الموسم بيغيّر الستيت من غير ما الشاشة ترسم تاني — وده اللي كان
    // مخلي موسم ١٧ ما يقفلش وموسم ١٦ ما يفتحش.
    [styles, seasonLabel, navigation, seasonCards, latestUpdate, theme, openSeasons],
  );
  // لو فيه محتوى معروض فوق (مواسم أو عناصر) فالسطر اللي تحت اللستة معناه
  // «مفيش أقدم»، مش «مفيش تحديثات» — الرسالة القديمة كانت بتظهر تحت المواسم
  // وتقول إن مفيش تحديثات خالص (شكوى طارق ٢٥ ديسمبر).
  const hasShownContent = seasonCards.length > 0 || data.length > 0;
  const listEmpty = useMemo(() => {
    if (status === "failed") {
      return (
        <LoadErrorState
          message="تعذر تحميل التحديثات. حاول مرة أخرى."
          offline={isConnected === false}
          onRetry={() => void dispatch(fetchHokFeed(null))}
        />
      );
    }
    if (hasShownContent) {
      return (
        <View style={styles.endOfList}>
          <Text style={styles.endOfListText}>مفيش تحديثات أقدم</Text>
        </View>
      );
    }
    return (
      <View style={styles.emptyCard}>
        <Text style={styles.emptyTitle}>
          {status === "loading"
            ? "\u062c\u0627\u0631\u064a \u062a\u062d\u0645\u064a\u0644 \u0627\u0644\u062a\u062d\u062f\u064a\u062b\u0627\u062a..."
            : "\u0644\u0627 \u062a\u0648\u062c\u062f \u062a\u062d\u062f\u064a\u062b\u0627\u062a \u062d\u0627\u0644\u064a\u0627\u064b"}
        </Text>
        <Text style={styles.body}>
          {
            "\u0627\u0633\u062d\u0628 \u0644\u0644\u062a\u062d\u062f\u064a\u062b \u0623\u0648 \u062d\u0627\u0648\u0644 \u0645\u0631\u0629 \u0623\u062e\u0631\u0649 \u0639\u0646\u062f \u0627\u062a\u0635\u0627\u0644\u0643 \u0628\u0627\u0644\u0625\u0646\u062a\u0631\u0646\u062a."
          }
        </Text>
      </View>
    );
  }, [status, styles, dispatch, isConnected, hasShownContent]);

  return (
    <ScreenContainer>
      <View
        ref={share.contentRef}
        collapsable={false}
        onLayout={share.onContentLayout}
        style={{ flex: 1 }}
      >
        <FlatList
          data={data}
          renderItem={renderItem}
          keyExtractor={(item) => item.id}
          ListHeaderComponent={listHeader}
          ListEmptyComponent={listEmpty}
          extraData={heroes}
          contentContainerStyle={styles.content}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={refresh}
              tintColor={theme.primary}
              colors={[theme.primary]}
            />
          }
          // وقت تصوير البوستر بنرسم كل حاجة: القايمة كانت بتتصوّر بالعناصر
          // اللي في الشاشة بس.
          initialNumToRender={shareExpanded ? data.length : 8}
          windowSize={shareExpanded ? 61 : 7}
          removeClippedSubviews={!shareExpanded}
        />
      </View>
      <ShareFloatingButton onPress={share.capture} busy={share.preparing} />
      <SharePosterModal data={share.posterData} onClose={share.closePoster} />
    </ScreenContainer>
  );
}

const createStyles = (theme: ThemeColors) =>
  StyleSheet.create({
    content: {
      padding: SPACING.md,
      paddingBottom: 36,
      gap: SPACING.md,
      paddingTop: SCREEN_TOP_GAP,
    },
    intro: {
      ...TYPOGRAPHY.caption,
      color: theme.textSecondary,
      textAlign: "right",
      marginBottom: SPACING.xs,
    },
    // شيب فلتر الموسم: بيوضّح إن الشاشة مفلترة، والضغط عليه بيرجّع كل التحديثات.
    seasonChip: {
      alignSelf: "flex-end",
      flexDirection: "row-reverse",
      alignItems: "center",
      paddingHorizontal: SPACING.md,
      paddingVertical: 4,
      borderRadius: RADIUS.pill,
      borderWidth: 1,
      borderColor: theme.primary,
      marginBottom: SPACING.sm,
    },
    patchTotalChip: {
      fontFamily: APP_FONT.regular,
      fontSize: TYPE.caption,
      color: theme.primary,
      backgroundColor: theme.goldWash,
      borderWidth: BORDER.hairline,
      borderColor: theme.goldHairline,
      borderRadius: RADIUS.pill,
      paddingHorizontal: 9,
      paddingVertical: 2,
      writingDirection: "rtl",
      overflow: "hidden",
    },
    appUpdateCard: {
      marginBottom: 12,
      borderRadius: RADIUS.xl,
      borderWidth: BORDER.hairline,
      borderColor: theme.goldBorder,
      backgroundColor: theme.surface,
      overflow: "hidden",
    },
    appUpdateHead: {
      flexDirection: "row-reverse",
      alignItems: "center",
      justifyContent: "space-between",
      gap: 8,
      paddingHorizontal: 13,
      paddingTop: 11,
      paddingBottom: 9,
      backgroundColor: theme.surfaceElevated,
    },
    appUpdateTitles: { flex: 1, alignItems: "flex-end" },
    appUpdateKicker: {
      fontFamily: APP_FONT.regular,
      fontSize: 9.5,
      color: theme.primary,
      writingDirection: "rtl",
    },
    appUpdateTitle: {
      fontFamily: APP_FONT.bold,
      fontSize: 15,
      lineHeight: 23,
      color: theme.textPrimary,
      writingDirection: "rtl",
      textAlign: "right",
    },
    appUpdateVersion: {
      paddingHorizontal: 8,
      paddingVertical: 2,
      borderRadius: RADIUS.pill,
      borderWidth: BORDER.hairline,
      borderColor: theme.goldHairline,
      backgroundColor: theme.goldWash,
    },
    appUpdateVersionText: {
      fontFamily: APP_FONT.semibold,
      fontSize: 10,
      color: theme.primary,
      writingDirection: "ltr",
    },
    appUpdatePoints: {
      paddingHorizontal: 13,
      paddingBottom: 11,
      paddingTop: 9,
      gap: 7,
      borderTopWidth: BORDER.hairline,
      borderTopColor: theme.separator,
    },
    appUpdatePoint: { flexDirection: "row-reverse", alignItems: "flex-start", gap: 7 },
    appUpdatePointText: {
      flex: 1,
      fontFamily: APP_FONT.regular,
      fontSize: 12.5,
      lineHeight: 20,
      color: theme.textSecondary,
      writingDirection: "rtl",
      textAlign: "right",
    },
    seasonCard: {
      marginBottom: 12,
      borderRadius: RADIUS.xl,
      borderWidth: BORDER.hairline,
      borderColor: theme.goldHairline,
      backgroundColor: theme.surface,
      overflow: "hidden",
    },
    seasonCardHead: {
      flexDirection: "row-reverse",
      alignItems: "center",
      justifyContent: "space-between",
      gap: 8,
      padding: 13,
      backgroundColor: theme.surfaceElevated,
    },
    seasonCardTitles: { flexShrink: 1, alignItems: "flex-end" },
    seasonCardTitle: {
      fontFamily: APP_FONT.bold,
      fontSize: TYPE.sub,
      color: theme.textPrimary,
      writingDirection: "rtl",
      textAlign: "right",
    },
    seasonCardSub: {
      fontFamily: APP_FONT.regular,
      fontSize: TYPE.caption,
      color: theme.textSecondary,
      writingDirection: "rtl",
      textAlign: "right",
    },
    seasonCardBody: {
      padding: 11,
      gap: 9,
      borderTopWidth: BORDER.hairline,
      borderTopColor: theme.separator,
      backgroundColor: theme.backgroundSecondary,
    },
    patchSourceNote: {
      fontFamily: APP_FONT.regular,
      fontSize: 9.5,
      lineHeight: 15,
      color: theme.textMuted,
      textAlign: "center",
      writingDirection: "rtl",
      paddingBottom: 8,
    },
    seasonChipText: {
      ...TYPOGRAPHY.caption,
      color: theme.primary,
      writingDirection: "rtl",
    },
    informationCard: {
      backgroundColor: theme.surface,
      borderColor: theme.border,
      borderWidth: 1,
      borderRadius: RADIUS.lg,
      padding: SPACING.md,
      gap: SPACING.sm,
    },
    categoryCard: {
      backgroundColor: theme.surfaceElevated,
      borderRadius: RADIUS.md,
      padding: SPACING.sm,
      gap: SPACING.xs,
    },
    heroUpdateCard: {
      backgroundColor: theme.surface,
      borderColor: theme.border,
      borderWidth: 1,
      borderRadius: RADIUS.md,
      padding: SPACING.sm,
      gap: SPACING.xs,
    },
    patchGroup: {
      backgroundColor: theme.surfaceElevated,
      borderRadius: RADIUS.md,
      padding: SPACING.sm,
      gap: SPACING.xs,
    },
    patchHeroes: { flexDirection: "row-reverse", flexWrap: "wrap", gap: SPACING.xs },
    patchHeroChip: {
      maxWidth: "100%",
      backgroundColor: theme.surface,
      borderColor: theme.border,
      borderWidth: 1,
      borderRadius: RADIUS.md,
      paddingHorizontal: SPACING.sm,
      paddingVertical: SPACING.xs,
      gap: 2,
    },
    patchHeroHeader: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: SPACING.xs,
      maxWidth: "100%",
    },
    patchPortrait: {
      width: 30,
      height: 30,
      borderRadius: 999,
      overflow: "hidden",
      backgroundColor: theme.badgeBackground,
      borderColor: theme.border,
      borderWidth: 1,
      alignItems: "center",
      justifyContent: "center",
    },
    patchPortraitImage: { width: "100%", height: "100%", borderRadius: 999 },
    patchPortraitFallback: {
      ...TYPOGRAPHY.caption,
      color: theme.textHighlight,
      textAlign: "center",
    },
    patchHeroName: {
      ...TYPOGRAPHY.bigCaption,
      color: theme.textPrimary,
      textAlign: "right",
      flexShrink: 1,
    },
    patchHeroNote: { ...TYPOGRAPHY.caption, color: theme.textSecondary, textAlign: "right" },
    cardTitle: { ...TYPOGRAPHY.h4, color: theme.textPrimary, textAlign: "right" },
    postTitle: { ...TYPOGRAPHY.bigCaption, color: theme.textHighlight, textAlign: "right" },
    categoryTitle: { ...TYPOGRAPHY.bigCaption, color: theme.textHighlight, textAlign: "right" },
    heroDetails: { flexDirection: "row-reverse", alignItems: "center", gap: SPACING.sm },
    heroIcon: {
      width: 48,
      height: 48,
      borderRadius: 24,
      borderWidth: 1,
      borderColor: theme.border,
      backgroundColor: theme.surface,
    },
    heroText: { flex: 1, gap: 2 },
    heroName: { ...TYPOGRAPHY.bigCaption, color: theme.textPrimary, textAlign: "right" },
    body: { ...TYPOGRAPHY.body, color: theme.textSecondary, textAlign: "right" },
    metadata: { ...TYPOGRAPHY.caption, color: theme.textMuted, textAlign: "right" },
    tags: { flexDirection: "row-reverse", flexWrap: "wrap", gap: SPACING.xs },
    tag: {
      backgroundColor: theme.badgeBackground,
      borderColor: theme.badgeBorder,
      borderWidth: 1,
      borderRadius: RADIUS.pill,
      paddingHorizontal: 10,
      paddingVertical: 4,
    },
    tagText: { ...TYPOGRAPHY.chip, color: theme.textPrimary },
    emptyCard: {
      marginTop: SPACING.xl,
      backgroundColor: theme.surface,
      borderColor: theme.border,
      borderWidth: 1,
      borderRadius: RADIUS.lg,
      padding: SPACING.lg,
      gap: SPACING.sm,
      alignItems: "center",
    },
    emptyTitle: { ...TYPOGRAPHY.h4, color: theme.textPrimary, textAlign: "center" },
    endOfList: { paddingVertical: 18, alignItems: "center" },
    endOfListText: {
      ...TYPOGRAPHY.caption,
      color: theme.textMuted,
      textAlign: "center",
    },
  });

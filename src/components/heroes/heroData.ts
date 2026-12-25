import { formatPercent } from "../../utils/formatNumber";
import {
  ComboStep,
  GuideVideo,
  Hero,
  HeroBuild,
  HeroCombo,
  HeroSkill,
  HeroSkillTag,
  LocalizedText,
} from "../../store/slices/heroesSlice";

export function decodeUnicodeEscapes(value: unknown, fallback = ""): string {
  if (typeof value !== "string") return fallback;
  let decoded = value;
  for (let pass = 0; pass < 3; pass += 1) {
    const next = decoded.replace(/\\+u([\da-f]{4})/gi, (_match, hex: string) =>
      String.fromCharCode(parseInt(hex, 16)),
    );
    if (next === decoded) break;
    decoded = next;
  }
  if (/\\+u(?![\da-f]{4})/i.test(decoded)) return fallback;
  return decoded.trim() || fallback;
}

export function localizedText(value: unknown, fallback = ""): string {
  const safeFallback = decodeUnicodeEscapes(fallback);
  if (typeof value === "string") return decodeUnicodeEscapes(value, safeFallback);
  if (!value || typeof value !== "object" || Array.isArray(value)) return safeFallback;
  const text = value as LocalizedText;
  return decodeUnicodeEscapes(text.ar) || decodeUnicodeEscapes(text.en) || safeFallback;
}

export function getHeroWorldIcon(hero: Hero): string | null {
  const value = typeof hero.wallpapers === "string" ? jsonValue(hero.wallpapers) : hero.wallpapers;
  const entries = Array.isArray(value)
    ? value
    : value && typeof value === "object"
      ? Object.values(value as Record<string, unknown>)
      : [];
  for (const raw of entries) {
    const item = raw && typeof raw === "object" ? (raw as Record<string, unknown>) : null;
    if (!item) continue;
    const source = item.source;
    const isWorldIcon =
      source === "displayData.heroWorldIcon" ||
      (typeof source === "string" && source.includes("heroWorldIcon"));
    const uri = [item.url, item.image_url, item.imageUrl, item.src, item.full_image_url].find(
      (entry) => typeof entry === "string" && /^https?:\/\//i.test(entry),
    );
    if (isWorldIcon && typeof uri === "string") return uri;
  }
  return null;
}

export function getSkillTagPresentation(
  tag: HeroSkillTag,
  fallbackText: string,
  fallbackBackground: string,
) {
  const label =
    typeof tag === "string"
      ? decodeUnicodeEscapes(tag)
      : tag && typeof tag === "object"
        ? localizedText(tag.name)
        : "";
  return {
    label,
    // Use theme-controlled foreground/background to keep tags legible regardless of source colors.
    textColor: fallbackText,
    backgroundColor: fallbackBackground,
  };
}

export function parseSkillDescription(value: unknown): Array<{ text: string; color?: string }> {
  const source = decodeUnicodeEscapes(typeof value === "string" ? value : localizedText(value))
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<\/(?:p|div|li)\s*>/gi, "\n");
  const token = /<color\s*=\s*["']?([^>"']+)["']?\s*>|<\/color\s*>|<color\s*\/>/gi;
  const segments: Array<{ text: string; color?: string }> = [];
  let currentColor: string | undefined;
  let cursor = 0;
  for (const match of source.matchAll(token)) {
    const index = match.index ?? 0;
    if (index > cursor) segments.push({ text: source.slice(cursor, index), color: currentColor });
    if (match[0].toLowerCase().startsWith("</") || /<color\s*\/>/i.test(match[0]))
      currentColor = undefined;
    else
      currentColor = /^#[\da-f]{3,8}$/i.test(match[1]?.trim() || "") ? match[1].trim() : undefined;
    cursor = index + match[0].length;
  }
  if (cursor < source.length) {
    const remainder = source.slice(cursor).replace(/<[^>]*>/g, "");
    if (remainder) segments.push({ text: remainder, color: currentColor });
  }
  for (const segment of segments) segment.text = segment.text.replace(/<[^>]*>/g, "");
  return segments.length ? segments : [{ text: source }];
}

// نفس قراءة parseSkillDescription بس من غير تجزئة: نص عادي من غير تاجات ألوان.
// بيستخدم في حقول التعديل عشان الأدمن يشوف الكلام مش التاجات.
export function stripColorTags(value: unknown): string {
  const source = decodeUnicodeEscapes(typeof value === "string" ? value : localizedText(value))
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<\/(?:p|div|li)\s*>/gi, "\n");
  return source.replace(/<[^>]*>/g, "");
}

function jsonValue(value: unknown): unknown {
  if (typeof value !== "string") return value;
  try {
    return JSON.parse(value) as unknown;
  } catch {
    return value;
  }
}

export function getRoleLabels(value: Hero["role"]): LocalizedText[] {
  const role = jsonValue(value);
  const normalizeLabel = (item: unknown): LocalizedText | null => {
    if (typeof item === "string") {
      const decoded = decodeUnicodeEscapes(item);
      return decoded ? { ar: decoded, en: decoded } : null;
    }
    if (!item || typeof item !== "object" || Array.isArray(item)) return null;
    const record = item as Record<string, unknown>;
    const ar = decodeUnicodeEscapes(record.ar);
    const en = decodeUnicodeEscapes(record.en);
    return ar || en ? { ar, en } : null;
  };
  if (Array.isArray(role))
    return role.map(normalizeLabel).filter((item): item is LocalizedText => item !== null);
  if (role && typeof role === "object") {
    const record = role as LocalizedText & { all?: unknown };
    if (Array.isArray(record.all) && record.all.length)
      return record.all.map(normalizeLabel).filter((item): item is LocalizedText => item !== null);
    const label = normalizeLabel(record);
    return label ? [label] : [];
  }
  return [];
}

export function getLaneLabels(value: Hero["lane"]): LocalizedText[] {
  const lane = jsonValue(value);
  const normalizeLabel = (item: unknown): LocalizedText | null => {
    if (typeof item === "string") {
      const decoded = decodeUnicodeEscapes(item);
      return decoded ? { ar: decoded, en: decoded } : null;
    }
    if (!item || typeof item !== "object" || Array.isArray(item)) return null;
    const record = item as Record<string, unknown>;
    const ar = decodeUnicodeEscapes(record.ar);
    const en = decodeUnicodeEscapes(record.en);
    return ar || en ? { ar, en } : null;
  };
  if (Array.isArray(lane))
    return lane.map(normalizeLabel).filter((item): item is LocalizedText => item !== null);
  const label = normalizeLabel(lane);
  return label ? [label] : [];
}

export function getHeroSkills(value: Hero["skills"]): HeroSkill[] {
  const skills = jsonValue(value);
  if (!Array.isArray(skills)) return [];
  return skills
    .filter((skill) => !!skill && typeof skill === "object" && !Array.isArray(skill))
    .map((raw, index) => {
      const skill = raw as Record<string, unknown>;
      const idValue = skill.skillId ?? skill.id ?? index;
      const id =
        typeof idValue === "string" || typeof idValue === "number"
          ? String(idValue)
          : String(index);
      const normalizeText = (candidate: unknown): LocalizedText | null => {
        if (typeof candidate === "string") {
          const decoded = decodeUnicodeEscapes(candidate);
          return decoded ? { ar: decoded } : null;
        }
        if (!candidate || typeof candidate !== "object" || Array.isArray(candidate)) return null;
        const record = candidate as Record<string, unknown>;
        const ar = decodeUnicodeEscapes(record.ar);
        const en = decodeUnicodeEscapes(record.en);
        return ar || en ? { ar, en } : null;
      };
      const name = normalizeText(skill.skillName) || normalizeText(skill.name);
      const description = normalizeText(skill.skillDesc) || normalizeText(skill.description);
      const rawTags = skill.skillTag ?? skill.tags;
      const tags = (Array.isArray(rawTags) ? rawTags : rawTags == null ? [] : [rawTags]).flatMap(
        (tag): HeroSkillTag[] => {
          if (typeof tag === "string") {
            const label = decodeUnicodeEscapes(tag);
            return label ? [label] : [];
          }
          if (!tag || typeof tag !== "object" || Array.isArray(tag)) return [];
          const tagName = (tag as Record<string, unknown>).name;
          const label = localizedText(tagName);
          return label ? [{ name: label }] : [];
        },
      );
      const normalizeMedia = (candidate: unknown): string | null => {
        if (typeof candidate === "string") return decodeUnicodeEscapes(candidate) || null;
        if (!candidate || typeof candidate !== "object" || Array.isArray(candidate)) return null;
        const record = candidate as Record<string, unknown>;
        for (const key of [
          "url",
          "uri",
          "src",
          "videoUrl",
          "video_url",
          "href",
          "youtubeId",
          "youtube_id",
          "videoId",
          "video_id",
          "playUrl",
        ]) {
          if (typeof record[key] === "string") {
            const media = decodeUnicodeEscapes(record[key]);
            if (media) return media;
          }
        }
        return null;
      };
      const normalizeNumber = (candidate: unknown): number | undefined => {
        if (typeof candidate === "number" && Number.isFinite(candidate)) return candidate;
        if (typeof candidate === "string" && candidate.trim() && Number.isFinite(Number(candidate)))
          return Number(candidate);
        return undefined;
      };
      const cooldown = skill.cooldown ?? skill.skillCd;
      const safeCooldown =
        typeof cooldown === "string" || typeof cooldown === "number" ? cooldown : null;
      const skillType =
        typeof skill.skillType === "string" ? decodeUnicodeEscapes(skill.skillType) || null : null;
      return {
        ...skill,
        id,
        skillId:
          typeof skill.skillId === "string" || typeof skill.skillId === "number"
            ? skill.skillId
            : undefined,
        skillIndex: normalizeNumber(skill.skillIndex),
        name,
        description,
        image_url: normalizeMedia(skill.skillIcon) || normalizeMedia(skill.image_url),
        tags,
        isPassive: skill.isPassive === true,
        isUlt: skill.isUlt === true,
        skillType,
        cooldown: safeCooldown == null ? null : String(safeCooldown),
        skillCd: safeCooldown,
        skillVideo: normalizeMedia(skill.skillVideo),
        defaultSkillVideo: normalizeMedia(skill.defaultSkillVideo),
      } as HeroSkill;
    });
}

export function getHeroCombos(value: Hero["combo"]): HeroCombo[] {
  const combos = jsonValue(value);
  if (!Array.isArray(combos)) return [];
  // Legacy combo is one ordered list of steps; new schema stores named combos.
  const records = combos.filter((item) => !!item && typeof item === "object") as Array<
    Record<string, unknown>
  >;
  const isStepList =
    records.length > 0 && records.every((item) => "type" in item || "skillId" in item);
  const groups = isStepList ? [{ name: { ar: "الكومبو" }, steps: records }] : records;
  return groups.map((combo) => {
    const steps = Array.isArray(combo.steps)
      ? combo.steps.filter((step) => !!step && typeof step === "object" && !Array.isArray(step))
      : [];
    return {
      ...combo,
      name:
        typeof combo.name === "string"
          ? { ar: combo.name }
          : combo.name && typeof combo.name === "object" && !Array.isArray(combo.name)
            ? {
                ar:
                  typeof (combo.name as Record<string, unknown>).ar === "string"
                    ? (combo.name as Record<string, string>).ar
                    : undefined,
                en:
                  typeof (combo.name as Record<string, unknown>).en === "string"
                    ? (combo.name as Record<string, string>).en
                    : undefined,
              }
            : undefined,
      steps: steps.map((raw) => {
        const step = raw as Record<string, unknown>;
        const rawId = step.skillId ?? step.skill_id;
        return {
          ...step,
          type: step.type === "basic_attack" || rawId === "basic_attack" ? "basic_attack" : "skill",
          skillId: rawId == null ? undefined : String(rawId),
        } as ComboStep;
      }),
    };
  });
}

export function getHeroBuilds(value: Hero["builds"]): HeroBuild[] {
  const builds = jsonValue(value);
  if (!Array.isArray(builds)) return [];
  return builds
    .filter((build) => !!build && typeof build === "object")
    .map((raw) => {
      const build = raw as Record<string, unknown>;
      const description =
        typeof build.description === "string"
          ? { ar: build.description }
          : (build.description as LocalizedText);
      const arcanas = Array.isArray(build.arcanas)
        ? build.arcanas
            .map((arcana) => {
              const entry = arcana as Record<string, unknown>;
              return {
                arcanaId: String(entry.arcanaId ?? entry.arcana_id ?? entry.id ?? ""),
                count: Number(entry.count ?? 1),
              };
            })
            .filter((arcana) => arcana.arcanaId)
        : [];
      return {
        ...build,
        name: (typeof build.name === "string" ? { ar: build.name } : build.name) as LocalizedText,
        description,
        itemIds: Array.isArray(build.itemIds)
          ? build.itemIds.map(String)
          : Array.isArray(build.item_ids)
            ? (build.item_ids as unknown[]).map(String)
            : [],
        spellId:
          build.spellId == null
            ? build.spell_id == null
              ? null
              : String(build.spell_id)
            : String(build.spellId),
        arcanas,
      } as HeroBuild;
    });
}

export function getHeroVideos(value: Hero["guideVideos"]): GuideVideo[] {
  const videos = jsonValue(value);
  if (!Array.isArray(videos)) return [];
  return videos
    .filter((video) => !!video && typeof video === "object")
    .map((raw) => {
      const video = raw as Record<string, unknown>;
      const id = video.youtubeId ?? video.videoId ?? video.id;
      const youtubeId = typeof id === "string" || typeof id === "number" ? String(id).trim() : "";
      const title = video.title as GuideVideo["title"];
      const channelName =
        typeof video.channelName === "string" ? decodeUnicodeEscapes(video.channelName) : "";
      if (!youtubeId && !localizedText(title) && !channelName) return null;
      return { ...video, youtubeId, title, channelName } as GuideVideo;
    })
    .filter((video): video is GuideVideo => video !== null);
}

export function getTopHeroStats(hero: Hero): Array<{ label: string; value: string }> {
  const parsedStats = jsonValue(hero.stats);
  const parsedMeta = jsonValue(hero.metaBaseData);
  const stats =
    parsedStats && typeof parsedStats === "object" ? (parsedStats as Record<string, unknown>) : {};
  const meta =
    parsedMeta && typeof parsedMeta === "object" ? (parsedMeta as Record<string, unknown>) : {};
  const nestedMeta =
    stats.metaBaseData && typeof stats.metaBaseData === "object"
      ? (stats.metaBaseData as Record<string, unknown>)
      : {};
  // نسبة الاختيار بقت عمود على صف البطل (بالنسبة المئوية) — بنقراها لو مفيش showRate.
  const rowPickRate = (hero as unknown as { pick_rate?: unknown }).pick_rate;
  const root: Record<string, unknown> = {
    ...nestedMeta,
    ...stats,
    ...meta,
    ...(typeof rowPickRate === "number" && Number.isFinite(rowPickRate)
      ? { pickRate: rowPickRate }
      : {}),
  };
  const source =
    root.rates && typeof root.rates === "object"
      ? { ...root, ...(root.rates as Record<string, unknown>) }
      : root;
  const fields = [
    // الترتيب اللي طارق طلبه (٢٥ ديسمبر): الفوز، بعده الحظر، وبعدين الاختيار.
    // الترتيب هنا هو اللي بيحدد ترتيب الشيبس في هيدر البطل.
    { label: "نسبة الفوز", keys: ["winrate", "win_rate", "win rate"] },
    { label: "نسبة الحظر", keys: ["banrate", "ban_rate", "ban rate"] },
    {
      label: "نسبة الاختيار",
      keys: ["pickrate", "pick_rate", "pick rate", "showrate", "show_rate", "show rate"],
    },
  ];
  return fields.flatMap(({ label, keys }) => {
    const key = Object.keys(source).find(
      (candidate) =>
        keys.includes(
          candidate
            .replace(/([a-z])([A-Z])/g, "$1_$2")
            .toLowerCase()
            .replace(/__/g, "_")
            .replace(/_/g, " "),
        ) || keys.includes(candidate.toLowerCase()),
    );
    if (!key) return [];
    const raw = source[key];
    const nested = raw && typeof raw === "object" ? (raw as Record<string, unknown>) : null;
    const statValue = nested?.value ?? nested?.rate ?? nested?.percent ?? raw;
    const numeric =
      typeof statValue === "number"
        ? statValue
        : typeof statValue === "string" && /^\d*\.?\d+$/.test(statValue.trim())
          ? Number(statValue)
          : null;
    const valueText = numeric !== null ? formatPercent(numeric) : localizedText(statValue);
    return valueText ? [{ label, value: valueText }] : [];
  });
}

export function getHeroTextList(value: unknown): string[] {
  const parsed = jsonValue(value);
  if (Array.isArray(parsed))
    return parsed
      .map((item) => {
        const text = localizedText(item);
        if (text) return text;
        return item && typeof item === "object"
          ? Object.entries(item as Record<string, unknown>)
              .map(([key, entry]) => `${key}: ${localizedText(entry, String(entry ?? ""))}`)
              .join(" • ")
          : "";
      })
      .filter(Boolean);
  if (parsed && typeof parsed === "object") {
    const text = localizedText(parsed);
    if (text) return [text];
    return Object.entries(parsed as Record<string, unknown>)
      .map(([key, entry]) => `${key}: ${localizedText(entry, String(entry ?? ""))}`)
      .filter((line) => !line.endsWith(": "));
  }
  const text = localizedText(parsed);
  return text ? [text] : [];
}

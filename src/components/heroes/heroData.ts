import { ComboStep, GuideVideo, Hero, HeroBuild, HeroCombo, HeroSkill, LocalizedText } from "../../store/slices/heroesSlice";

export function localizedText(value: unknown, fallback = ""): string {
  if (typeof value === "string") return value;
  if (!value || typeof value !== "object") return fallback;
  const text = value as LocalizedText;
  return text.ar || text.en || fallback;
}

function jsonValue(value: unknown): unknown {
  if (typeof value !== "string") return value;
  try { return JSON.parse(value) as unknown; } catch { return value; }
}

export function getRoleLabels(value: Hero["role"]): LocalizedText[] {
  const role = jsonValue(value);
  if (Array.isArray(role)) return role.filter((item): item is LocalizedText => !!item && typeof item === "object");
  if (role && typeof role === "object") {
    const record = role as LocalizedText & { all?: unknown };
    if (Array.isArray(record.all) && record.all.length) return record.all.map((item) => typeof item === "string" ? { ar: item, en: item } : item).filter(Boolean) as LocalizedText[];
    return [record];
  }
  return [];
}

export function getLaneLabels(value: Hero["lane"]): LocalizedText[] {
  const lane = jsonValue(value);
  if (Array.isArray(lane)) return lane.filter((item): item is LocalizedText => !!item && typeof item === "object");
  return lane && typeof lane === "object" ? [lane as LocalizedText] : [];
}

export function getHeroSkills(value: Hero["skills"]): HeroSkill[] {
  const skills = jsonValue(value);
  if (!Array.isArray(skills)) return [];
  return skills.filter((skill) => !!skill && typeof skill === "object").map((raw, index) => {
    const skill = raw as HeroSkill;
    const id = String(skill.skillId ?? skill.id ?? index);
    const name = typeof skill.skillName === "string" ? { ar: skill.skillName } : skill.skillName || skill.name;
    const description = typeof skill.skillDesc === "string" ? { ar: skill.skillDesc } : skill.skillDesc || skill.description;
    const tags = Array.isArray(skill.skillTag) ? skill.skillTag : typeof skill.skillTag === "string" ? [skill.skillTag] : skill.tags || [];
    return { ...skill, id, name, description, image_url: skill.skillIcon || skill.image_url, tags };
  });
}

export function getHeroCombos(value: Hero["combo"]): HeroCombo[] {
  const combos = jsonValue(value);
  if (!Array.isArray(combos)) return [];
  // Legacy combo is one ordered list of steps; new schema stores named combos.
  const records = combos.filter((item) => !!item && typeof item === "object") as Array<Record<string, unknown>>;
  const isStepList = records.length > 0 && records.every((item) => "type" in item || "skillId" in item);
  const groups = isStepList ? [{ name: { ar: "الكومبو" }, steps: records }] : records;
  return groups.map((combo) => {
    const steps = Array.isArray(combo.steps) ? combo.steps : [];
    return {
      ...combo,
      name: combo.name as LocalizedText | null | undefined,
      steps: steps.map((raw) => {
        const step = raw as Record<string, unknown>;
        const rawId = step.skillId ?? step.skill_id;
        return { ...step, type: step.type === "basic_attack" || rawId === "basic_attack" ? "basic_attack" : "skill", skillId: rawId == null ? undefined : String(rawId) } as ComboStep;
      }),
    };
  });
}

export function getHeroBuilds(value: Hero["builds"]): HeroBuild[] {
  const builds = jsonValue(value);
  if (!Array.isArray(builds)) return [];
  return builds.filter((build) => !!build && typeof build === "object").map((raw) => {
    const build = raw as Record<string, unknown>;
    const description = typeof build.description === "string" ? { ar: build.description } : build.description as LocalizedText;
    const arcanas = Array.isArray(build.arcanas) ? build.arcanas.map((arcana) => {
      const entry = arcana as Record<string, unknown>;
      return { arcanaId: String(entry.arcanaId ?? entry.arcana_id ?? entry.id ?? ""), count: Number(entry.count ?? 1) };
    }).filter((arcana) => arcana.arcanaId) : [];
    return { ...build, name: (typeof build.name === "string" ? { ar: build.name } : build.name) as LocalizedText, description, itemIds: Array.isArray(build.itemIds) ? build.itemIds.map(String) : Array.isArray(build.item_ids) ? (build.item_ids as unknown[]).map(String) : [], spellId: build.spellId == null ? (build.spell_id == null ? null : String(build.spell_id)) : String(build.spellId), arcanas } as HeroBuild;
  });
}

export function getHeroVideos(value: Hero["guideVideos"]): GuideVideo[] {
  const videos = jsonValue(value);
  if (!Array.isArray(videos)) return [];
  return videos.filter((video) => !!video && typeof video === "object").map((raw) => {
    const video = raw as Record<string, unknown>;
    const id = video.youtubeId ?? video.videoId ?? video.id;
    if (id == null || String(id).trim() === "") return null;
    return { ...video, youtubeId: String(id), title: video.title as GuideVideo["title"], channelName: video.channelName == null ? undefined : String(video.channelName) } as GuideVideo;
  }).filter((video): video is GuideVideo => video !== null);
}

export function getHeroTextList(value: unknown): string[] {
  const parsed = jsonValue(value);
  if (Array.isArray(parsed)) return parsed.map((item) => {
    const text = localizedText(item);
    if (text) return text;
    return item && typeof item === "object" ? Object.entries(item as Record<string, unknown>).map(([key, entry]) => `${key}: ${localizedText(entry, String(entry ?? ""))}`).join(" • ") : "";
  }).filter(Boolean);
  if (parsed && typeof parsed === "object") {
    const text = localizedText(parsed);
    if (text) return [text];
    return Object.entries(parsed as Record<string, unknown>).map(([key, entry]) => `${key}: ${localizedText(entry, String(entry ?? ""))}`).filter((line) => !line.endsWith(": "));
  }
  const text = localizedText(parsed);
  return text ? [text] : [];
}

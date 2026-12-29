import { createSlice, createAsyncThunk } from "@reduxjs/toolkit";
import { isHeroDetailStale } from "../../lib/heroDetailFreshness";
import { supabase } from "../../lib/supabaseClient";
import { loadDeltaDataset } from "../../lib/datasetVersion";
import { withWebpImages } from "../../lib/imageUrl";
import { applyHeroOverrides, fetchHeroOverrides } from "../../services/heroContentOverrides";
import { CACHE_KEYS, saveCache } from "../../lib/offlineCache";

export type LocalizedText = { ar?: string; en?: string };
export interface PlaystyleGuide {
  earlyGame: LocalizedText;
  midGame: LocalizedText;
  lateGame: LocalizedText;
}
export type HeroSkillTag =
  string | { name?: string | null; textColor?: string | null; backgroundColor?: string | null };
export interface HeroSkill {
  id?: string;
  name?: LocalizedText | null;
  description?: LocalizedText | null;
  image_url?: string | null;
  tags?: HeroSkillTag[] | null;
  cooldown?: string | null;
  skillId?: string | number;
  skillName?: LocalizedText | string | null;
  skillDesc?: LocalizedText | string | null;
  skillIcon?: string | null;
  skillTag?: HeroSkillTag[] | HeroSkillTag | string | null;
  isUlt?: boolean;
  isPassive?: boolean;
  skillCd?: string | number | null;
  skillVideo?: string | null;
  defaultSkillVideo?: string | null;
  skillIndex?: number;
  skillType?: string | null;
  [key: string]: unknown;
}
export interface BuildArcana {
  arcanaId: string;
  count: number;
}
export interface HeroBuild {
  name?: LocalizedText | null;
  source?: LocalizedText | null;
  itemIds?: string[];
  spellId?: string | null;
  arcanas?: BuildArcana[];
  description?: LocalizedText | null;
}
export interface GuideVideo {
  title?: LocalizedText | string | null;
  youtubeId?: string | null;
  videoId?: string | null;
  channelName?: string | null;
  [key: string]: unknown;
}
export interface ComboStep {
  type: "skill" | "basic_attack";
  skillId?: string | number;
}
export interface HeroCombo {
  name?: LocalizedText | null;
  steps?: ComboStep[];
}
export interface RecommendedEmblem {
  emblemId: string;
  talents: string[];
}
export type HeroRole = LocalizedText | (LocalizedText[] & { all?: string[] });
export type HeroLane = LocalizedText | LocalizedText[];
/** سبب علاقة مواجهة واحدة: من كيت البطلين، مع مصادرها. */
export interface MatchupReason {
  dir: "beats" | "losesTo";
  level?: "A" | "B";
  sources?: string[];
  ar: string;
  basis?: string;
  mechanism?: string;
}

export interface Hero {
  id: string;
  created_at?: string;
  updated_at?: string;
  name?: LocalizedText | null;
  role?: HeroRole | null;
  lane?: HeroLane | null;
  image_url?: string | null;
  full_image_url?: string | null;
  description?: LocalizedText | string | null;
  playstyleGuide?: LocalizedText | string | null;
  skills?: HeroSkill[] | null;
  combo?: HeroCombo[] | null;
  builds?: HeroBuild[] | null;
  goodAgainstHeroIds?: string[] | null;
  weakAgainstHeroIds?: string[] | null;
  /** أسباب المواجهات: id البطل التاني ← سبب عربي + مصادره (بيتحسب في السحب) */
  matchupReasons?: Record<string, MatchupReason> | null;
  guideVideos?: GuideVideo[] | null;
  heartsCount?: number | null;
  difficulty?: number | null;
  hero_title?: LocalizedText | null;
  hero_story?: LocalizedText | { cg?: unknown; world?: unknown; techVideos?: unknown } | null;
  skins?: unknown[] | null;
  hero_tags?: string[] | null;
  strengths?: string[] | null;
  weaknesses?: string[] | null;
  partnerHeroIds?: string[] | null;
  recommended_arcana?: { red?: string[]; blue?: string[]; green?: string[] } | null;
  playstyle_tips?: string[] | LocalizedText | null;
  pick_when?: string[] | null;
  avoid_when?: string[] | null;
  power_spikes?: string[] | null;
  common_mistakes?: string[] | null;
  tier?: string | null;
  stats?: unknown;
  patch_history?: unknown;
  wallpapers?: unknown;
  arabic_comments?: unknown;
  recommendedEmblems?: RecommendedEmblem[] | null;
  [key: string]: unknown;
}
interface HeroesState {
  data: Hero[];
  /** التفاصيل الكاملة لكل بطل، بتتجاب لما شاشة البطل تفتح بس. */
  details: Record<string, Hero>;
  detailStatus: Record<string, "idle" | "loading" | "succeeded" | "failed">;
  status: "idle" | "loading" | "succeeded" | "failed";
  error: string | null;
  lastSync: string | null;
  /** بصمة إصدار قايمة الأبطال على السيرفر (عدد الصفوف:آخر updated_at). */
  datasetVersion: string | null;
}
const initialState: HeroesState = {
  // مفيش سنابشوت مدمج: الداتا بتيجي من السيرفر وبتتحفظ على الجهاز، فالفتحة
  // الأولى من غير نت بتفضل فاضية لحد أول فتحة أونلاين.
  data: [],
  details: {},
  detailStatus: {},
  status: "idle",
  error: null,
  lastSync: null,
  datasetVersion: null,
};

/**
 * أعمدة القايمة بس. `select("*")` كان بينزّل كل حاجة لكل الأبطال (~٣ ميجا:
 * skills, builds, hero_story, wallpapers, skins, patch_history…) والتفاصيل دي
 * مش مستخدمة غير في شاشة البطل. الباقي بيتجاب في `fetchHeroDetail`.
 */
export const HERO_LIST_COLUMNS = [
  "id",
  "created_at",
  "updated_at",
  "name",
  "role",
  "lane",
  "image_url",
  "full_image_url",
  // نسخ WebP الداخلية: withWebpImages بيستبدل بيها الأصلي لما تكون موجودة.
  "image_webp_url",
  "full_image_webp_url",
  "tier",
  "difficulty",
  "hero_title",
  "hero_tags",
].join(",");

/**
 * أعمدة تفاصيل البطل اللي الشاشات محتاجاها في الـprefetch.
 *
 * مابناخدش skins/hero_skins/wallpapers/patch_history هنا: دول أعمدة ضخمة
 * (حوالى ٣.٧ ميجا من الـ٤ اللي بيتحملوا) وبيستخدموا في شاشة البطل بس،
 * فبيتجابوا وقت فتح الشاشة (fetchHeroDetail بـselect *) ويتخزنوا في كاشها.
 * الصفوف اللي بتتخزن بالطريقة دي بتتعلم بـdetail_core عشان شاشة البطل تعرف
 * إنها ناقصة وتجيب الصف الكامل أول ما تفتح.
 *
 * كمان مابنخزّنش matchupReasons (0.44 م.ب لكل الأبطال): كاش المواجهات
 * (heroMatchups) شايله بالفعل، وشاشات الكونتر بتقرا منه مش من هنا.
 * hero_story بيفضل متخزّن عشان قسم القصة يشتغل أوفلاين من غير ما يحتاج نت.
 */
export const HERO_DETAIL_COLUMNS = [
  "id",
  "created_at",
  "updated_at",
  "name",
  "role",
  "lane",
  "image_url",
  "full_image_url",
  "image_webp_url",
  "full_image_webp_url",
  "description",
  "playstyleGuide",
  "skills",
  "combo",
  "builds",
  "goodAgainstHeroIds",
  "weakAgainstHeroIds",
  "guideVideos",
  "heartsCount",
  "hero_title",
  "hero_story",
  "difficulty",
  "hero_tags",
  "strengths",
  "weaknesses",
  "partnerHeroIds",
  "recommended_arcana",
  "playstyle_tips",
  "pick_when",
  "avoid_when",
  "power_spikes",
  "common_mistakes",
  "tier",
  "stats",
  "arabic_comments",
  "tier_locked",
  "tier_locked_at",
  "base_stats",
  "pick_rate",
].join(",");

// Supabase JSON columns and older cached/API payloads can arrive as JSON text.
function parseJson(value: unknown): unknown {
  if (typeof value !== "string") return value;
  try {
    return JSON.parse(value) as unknown;
  } catch {
    return value;
  }
}
function normalizeHero(value: unknown): Hero | null {
  const parsed = parseJson(value);
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return null;
  const record = { ...(parsed as Record<string, unknown>) };
  if (record.id == null) return null;
  record.id = String(record.id);
  for (const key of [
    "name",
    "role",
    "lane",
    "skills",
    "combo",
    "builds",
    "hero_story",
    "recommended_arcana",
    "goodAgainstHeroIds",
    "weakAgainstHeroIds",
    "partnerHeroIds",
    "hero_tags",
    "strengths",
    "weaknesses",
    "guideVideos",
    "pick_when",
    "avoid_when",
    "power_spikes",
    "common_mistakes",
    "playstyle_tips",
    "stats",
    "patch_history",
    "wallpapers",
    "arabic_comments",
    "hero_title",
    "description",
    "playstyleGuide",
  ]) {
    if (Object.prototype.hasOwnProperty.call(record, key)) record[key] = parseJson(record[key]);
  }
  return record as unknown as Hero;
}

/**
 * طلب واحد للأبطال في المرة الواحدة.
 *
 * تسع شاشات (الرئيسية، الأدوات، دليل اللاعب، الإعدادات، التنقّل، prewarm،
 * إعادة الاتصال، الريال تايم، أول تشغيل) بتنادي fetchHeroes في أول ثانية من
 * فتح التطبيق. من غير الحارس ده كل واحدة بتبدأ سحب كامل لوحدها لأن المخزن لسه
 * فاضي (شرط «مفيش تغيير» بيتطلب صفوف موجودة) — وده سبب إن اللوج بيوري أبطال
 * مسحوبة أكتر من مرة في الفتحة الواحدة.
 */
type HeroesFetchResult = {
  heroes: Hero[];
  overrides: Awaited<ReturnType<typeof fetchHeroOverrides>> | null;
  version: string | null;
  unchanged: boolean;
  syncTime: string;
};

let inflightFetch: Promise<HeroesFetchResult> | null = null;

export const fetchHeroes = createAsyncThunk(
  "heroes/fetchHeroes",
  async (_lastSyncTimestamp: string | null, { getState }): Promise<HeroesFetchResult> => {
    if (inflightFetch) return inflightFetch;
    inflightFetch = runFetchHeroes(getState as () => unknown);
    try {
      return await inflightFetch;
    } finally {
      inflightFetch = null;
    }
  },
);

async function runFetchHeroes(getState: () => unknown): Promise<HeroesFetchResult> {
  const current = (
    getState() as Record<string, { datasetVersion: string | null; data: unknown[] }>
  )["heroes"];
  const load = await loadDeltaDataset<Hero>({
    table: "heroes",
    // تعديلات النصوص في جدول تاني: أي تعديل فيه لازم يحرّك الإصدار كمان،
    // وإلا التعديل ماكانش هيوصل للجهاز لأن قايمة الأبطال نفسها ماتغيّرتش.
    versionTables: [{ table: "heroes" }, { table: "hero_content_overrides" }],
    select: HERO_LIST_COLUMNS,
    knownRows: (current?.data as Hero[] | undefined) ?? [],
    knownVersion: current?.datasetVersion ?? null,
    idOf: (hero) => String(hero.id),
    updatedAtOf: (hero) => hero.updated_at ?? null,
    normalize: (rows) => rows.map(normalizeHero).filter((hero): hero is Hero => hero !== null),
  });
  // تعديلات النصوص اللي الأدمن/المشرف كتبها بتتقرا هنا وبتغلب الأصل.
  const overrides = load.unchanged ? null : await fetchHeroOverrides();
  return {
    heroes: load.rows,
    overrides,
    version: load.version,
    unchanged: load.unchanged,
    syncTime: new Date().toISOString(),
  };
}

export const fetchHeroDetail = createAsyncThunk(
  "heroes/fetchHeroDetail",
  async (heroId: string) => {
    const { data, error } = await supabase
      .from("heroes")
      .select("*")
      .eq("id", heroId)
      .maybeSingle();
    if (error) throw new Error(error.message);
    const hero = normalizeHero(
      data ? withWebpImages(data as unknown as Record<string, unknown>) : data,
    );
    if (!hero) return { heroId, hero: null as Hero | null };
    const overrides = await fetchHeroOverrides();
    return { heroId, hero: applyHeroOverrides(hero, overrides?.[String(heroId)]) };
  },
);

/**
 * دفعة تفاصيل أبطال في طلب واحد (بنتستخدمها في الـprefetch في الخلفية بعد ما
 * القايمة الخفيفة تظهر، عشان التصفح أوفلاين يشتغل كامل من الفتحة التانية).
 */
export const prefetchHeroDetails = createAsyncThunk(
  "heroes/prefetchHeroDetails",
  async (ids: string[]) => {
    if (ids.length === 0) return [] as Hero[];
    const { data, error } = await supabase
      .from("heroes")
      .select(HERO_DETAIL_COLUMNS)
      .in("id", ids);
    if (error) throw new Error(error.message);
    const heroes = (data ?? [])
      .map(normalizeHero)
      .filter((hero): hero is Hero => hero !== null)
      // علامة إن الصف ده نسخة "أساسية" من غير skins/wallpapers/patch_history،
      // فشاشة البطل تجيب الصف الكامل أول ما تفتح.
      .map((hero) => ({ ...hero, detail_core: true }) as Hero);
    const overrides = await fetchHeroOverrides();
    return heroes.map((hero) => applyHeroOverrides(hero, overrides?.[String(hero.id)]));
  },
);

function mergeHero(existing: Hero, incoming: Hero): Hero {
  const merged: Record<string, unknown> = { ...(existing ?? {}) };
  // الرد الجزئي ممكن يجي من غير كائن (أو null) — Object.entries(null) بترمي.
  for (const [key, value] of Object.entries(incoming ?? {})) {
    // Null/missing values in partial sync payloads do not erase offline data;
    // empty arrays/objects and other concrete values remain explicit updates.
    if (value !== null && value !== undefined) merged[key] = value;
  }
  return merged as Hero;
}

const heroesSlice = createSlice({
  name: "heroes",
  initialState,
  reducers: {
    /** بترجّع التفاصيل المتخزنة محليًا (IndexedDB/ملفات) للستور عند الفتح. */
    hydrateHeroDetails(state, action: { payload: Hero[] }) {
      for (const hero of action.payload) {
        const id = String(hero.id);
        // اللي جاي من السيرفر أحدث، فالمتخزن مايمسحوش.
        if (!state.details[id]) state.details[id] = hero;
      }
    },
    /** قايمة الأبطال الخفيفة من الكاش: بتتعرض أوفلاين بدل ما الشاشة تطلب نت. */
    seedHeroesFromCache(state, action: { payload: Hero[] }) {
      if (state.data.length > 0) return;
      if (!action.payload?.length) return;
      state.data = action.payload;
      if (state.status === "idle" || state.status === "failed") state.status = "succeeded";
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(fetchHeroes.pending, (state) => {
        if (state.data.length === 0) state.status = "loading";
      })
      .addCase(fetchHeroes.fulfilled, (state, action) => {
        state.status = "succeeded";
        state.error = null;
        // نفس البصمة: مفيش تنزيل ومفيش تغيير.
        if (action.payload.unchanged) return;
        // استبدال كامل للقايمة: البطل اللي اتشال من السيرفر بيختفي من الجهاز.
        // الحقول الأغنى اللي اتنزّلت قبل كده بتتحفظ للأبطال اللي لسه موجودين.
        const previous = new Map(state.data.map((hero) => [String(hero.id), hero]));
        state.data = action.payload.heroes.map((hero) => {
          const existing = previous.get(String(hero.id));
          const merged = existing ? mergeHero(existing, hero) : hero;
          return applyHeroOverrides(merged, action.payload.overrides?.[String(hero.id)]);
        });
        state.datasetVersion = action.payload.version;
        state.lastSync = action.payload.syncTime;
        // كاش التفاصيل القديم بيتشال لو السيرفر عنده نسخة أحدث: البطل اللي
        // اتفتح قبل ما بياناته تتكتب كان بيفضل فاضي للأبد (حصّل مع مياو سين
        // بعد ما اتكتب كومبو/بيلد جديد). الشاشة بتجيب التفاصيل من جديد.
        for (const hero of state.data) {
          const heroId = String(hero.id);
          const cached = state.details[heroId];
          if (!cached) continue;
          if (isHeroDetailStale(cached, hero)) {
            delete state.details[heroId];
            state.detailStatus[heroId] = "idle";
          }
        }
        // كاش خفيف للقايمة: الشاشة بتعرض منه أوفلاين بدل ما تطلب نت.
        void saveCache(
          CACHE_KEYS.heroesList,
          state.data.map((hero) => ({
            id: hero.id,
            name: hero.name,
            image_url: hero.image_url,
            role: hero.role,
            lane: hero.lane,
            tier: hero.tier,
          })),
        );
      })
      .addCase(fetchHeroes.rejected, (state, action) => {
        state.status = "failed";
        state.error = action.error.message || "An unknown error occurred";
      })
      .addCase(fetchHeroDetail.pending, (state, action) => {
        state.detailStatus[String(action.meta.arg)] = "loading";
      })
      .addCase(fetchHeroDetail.fulfilled, (state, action) => {
        const { heroId, hero } = action.payload;
        state.detailStatus[String(heroId)] = "succeeded";
        if (hero) {
          state.details[String(heroId)] = hero;
          // القايمة بتفضل خفيفة؛ لو البطل موجود فيها بنحدّث الحقول الخفيفة بس.
          const index = state.data.findIndex((item) => String(item.id) === String(heroId));
          if (index >= 0) state.data[index] = hero;
        }
      })
      .addCase(fetchHeroDetail.rejected, (state, action) => {
        state.detailStatus[String(action.meta.arg)] = "failed";
      })
      .addCase(prefetchHeroDetails.fulfilled, (state, action) => {
        // كل تفاصيل بتتخزن في مكانها؛ الـslice محفوظ في redux-persist فبتفضل
        // موجودة بعد إغلاق التطبيق.
        // التفاصيل بتتخزن في `details` بس. نسخها جوه `data` كان بيرجّع
        // القايمة تقيلة تاني (٤+ ميجا) ويملّي التخزين المحلي.
        action.payload.forEach((hero) => {
          state.details[String(hero.id)] = hero;
        });
      });
  },
});
export const { hydrateHeroDetails, seedHeroesFromCache } = heroesSlice.actions;
export default heroesSlice.reducer;

// src/screens/emblems/EmblemCalculatorScreen.tsx
//
// «حاسبة الأركانا» — صفحة أركانا كاملة: الشعار + قطع الأركانا، والمجاميع.
//
// كل رقم هنا من بيانات اللعبة: سمات الشعار من `emblems.attributes`، وكل قطعة
// أركانا من `talents.benefits` (النص بيتقرا رقم + اسم سمة، زي شاشة المعدات).
// الحد اللي فوقه فاقد هو «العدد المقترح» المسجّل في بيانات الأركانا نفسها
// (١٠ قطع للصفحة)، وبيتقال في الواجهة إنه من هناك — مش رقم من دماغي.
//
// صفحتين (أ و ب) بيتقارنوا جنب بعض، والفرق بيتحسب لكل سمة.

import React, { useEffect, useMemo, useState } from "react";
import { ScrollView, StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { useDispatch, useSelector } from "react-redux";
import { Ionicons } from "@expo/vector-icons";

import { AppDispatch, RootState } from "../../store/store";
import { Emblem, fetchEmblems } from "../../store/slices/emblemsSlice";
import { Talent, fetchTalents } from "../../store/slices/talentsSlice";
import { useTheme } from "../../context/ThemeContext";
import { ThemeColors } from "../../theme/theme";
import { APP_FONT, TYPE } from "../../theme/typography";
import { BORDER, RADIUS, SPACING } from "../../theme/layout";
import ScreenContainer from "../../components/shared/ScreenContainer";
import CustomHeader from "../../components/shared/CustomHeader";
import ImageWithFallback from "../../components/shared/ImageWithFallback";
import CustomPicker from "../../components/shared/CustomPicker";
import ArcanaPickerModal from "../../components/shared/ArcanaPickerModal";
import SectionHead from "../../components/shared/SectionHead";
import { displayAttributeName } from "../../lib/attributeNames";
import { supabase } from "../../lib/supabaseClient";
import { Hero, fetchHeroes } from "../../store/slices/heroesSlice";
import {
  applyArcanaToHero,
  HeroStatsResult,
  readHeroBaseStats,
} from "../../lib/heroBaseStats";
import { arabicDigits } from "../../lib/heroMatchups";
import { localizedText } from "../../components/heroes/heroData";

/** حد كل لون: «العدد المقترح» المسجّل في بيانات الأركانا = ١٠ لكل لون.
 *  الصفحة = ٣ ألوان × ١٠ = ٣٠ خانة، زي اللعبة. */
const PER_COLOR_CAP = 10;
const PAGE_CAP = PER_COLOR_CAP * 3;

const COLOR_LABEL: Record<string, string> = {
  red: "حمرا",
  blue: "زرقا",
  green: "خضرا",
};

type PageState = {
  emblemId: string | null;
  /** talentId → عدد القطع. */
  picks: Record<string, number>;
};

const EMPTY_PAGE: PageState = { emblemId: null, picks: {} };

interface StatTotal {
  value: number;
  pct: boolean;
}

/** «+2 هجوم بدني، +3.6 اختراق بدني» → [{name,value,pct}, ...] */
function parseBenefits(text: string): { name: string; value: number; pct: boolean }[] {
  if (!text) return [];
  return text
    .split(/[،,]/)
    .map((part) => part.trim())
    .map((part) => {
      const match = part.match(/^([+\-\u2212]?[\d.]+)\s*([%\u066A]?)\s*(.*)$/);
      if (!match) return null;
      const value = Number(match[1].replace("\u2212", "-"));
      if (!Number.isFinite(value)) return null;
      // بعض النصوص فيها علامة النسبة بالعربي (٪) قبل الاسم، وبنشيلها عشان
      // النسبة تتعرض من القيمة نفسها في عمود الرقم.
      const name = displayAttributeName((match[3] || "").replace(/^[%\u066A\s]+/, "").trim());
      if (!name) return null;
      return { name, value, pct: Boolean(match[2]) };
    })
    .filter((entry): entry is { name: string; value: number; pct: boolean } => Boolean(entry));
}

function parseAttributeValue(raw: string): { value: number; pct: boolean } | null {
  const match = String(raw ?? "").match(/^([+\-\u2212]?[\d.]+)\s*(%?)/);
  if (!match) return null;
  const value = Number(match[1].replace("\u2212", "-"));
  if (!Number.isFinite(value)) return null;
  return { value, pct: Boolean(match[2]) };
}

/** تجميع المجاميع زي لوحة المصدر: هجوم / فائدة / دفاع. */
const TOTAL_GROUPS: { key: string; label: string; match: RegExp }[] = [
  { key: "offense", label: "هجوم", match: /هجوم|اختراق|حرجة|سرعة هجوم|سرقة حياة/ },
  { key: "utility", label: "فائدة", match: /سرعة حركة|تهدئة|استعادة/ },
  { key: "defense", label: "دفاع", match: /دفاع|صحة قصوى|مقاومة/ },
];

const groupOf = (label: string) => TOTAL_GROUPS.find((g) => g.match.test(label))?.key ?? "other";

export default function EmblemCalculatorScreen() {
  const { theme } = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);
  const dispatch = useDispatch<AppDispatch>();

  const emblems = useSelector((state: RootState) => state.emblems.data);
  const emblemStatus = useSelector((state: RootState) => state.emblems.status);
  const talents = useSelector((state: RootState) => state.talents.data);
  const talentStatus = useSelector((state: RootState) => state.talents.status);

  // صفحة واحدة بس — تاب أ/ب اتشال بقرار طارق.
  const [page, setPage] = useState<PageState>(EMPTY_PAGE);
  // «تطبيق على بطل»: بطل + ستاته الأساسية من heroes.base_stats.
  const heroes = useSelector((state: RootState) => state.heroes.data);
  const heroStatus = useSelector((state: RootState) => state.heroes.status);
  const [heroId, setHeroId] = useState<string | null>(null);
  const [heroStats, setHeroStats] = useState<{ loading: boolean; result: HeroStatsResult | null }>({
    loading: false,
    result: null,
  });

  useEffect(() => {
    if (heroes.length === 0 && heroStatus === "idle") void dispatch(fetchHeroes(null));
  }, [dispatch, heroes.length, heroStatus]);

  useEffect(() => {
    if (!heroId) {
      setHeroStats({ loading: false, result: null });
      return;
    }
    let alive = true;
    setHeroStats({ loading: true, result: null });
    void (async () => {
      const { data, error } = await supabase
        .from("heroes")
        .select("id,base_stats")
        .eq("id", heroId)
        .maybeSingle();
      if (!alive) return;
      if (error) {
        setHeroStats({ loading: false, result: { state: "missing" } });
        return;
      }
      const raw = (data as { base_stats?: unknown } | null)?.base_stats ?? null;
      setHeroStats({ loading: false, result: readHeroBaseStats(raw) });
    })();
    return () => {
      alive = false;
    };
  }, [heroId]);

  useEffect(() => {
    if (emblems.length === 0 && emblemStatus === "idle") void dispatch(fetchEmblems(null));
    if (talents.length === 0 && talentStatus === "idle") void dispatch(fetchTalents(null));
  }, [dispatch, emblems.length, emblemStatus, talents.length, talentStatus]);

  const arcana = useMemo(
    () => talents.filter((talent) => Boolean(talent.arcana_color)),
    [talents],
  );
  const arcanaById = useMemo(
    () => new Map(arcana.map((talent) => [String(talent.id), talent] as const)),
    [arcana],
  );
  const emblemById = useMemo(
    () => new Map(emblems.map((emblem) => [String(emblem.id), emblem] as const)),
    [emblems],
  );


  const [pickerOpen, setPickerOpen] = useState(false);
  // وضع العرض المضغوط لقطع الأركانا (صور بس + العدد على الصورة).
  const [compact, setCompact] = useState(false);

  const usedPieces = useMemo(
    () => Object.values(page.picks).reduce((sum, count) => sum + count, 0),
    [page],
  );

  /** كام قطعة في كل لون — الحد ١٠ لكل لون على حدة. */
  const usedByColor = useMemo(() => {
    const totals: Record<string, number> = { red: 0, blue: 0, green: 0 };
    Object.entries(page.picks).forEach(([id, count]) => {
      const color = arcanaById.get(id)?.arcana_color ?? "";
      if (color in totals) totals[color] += count;
    });
    return totals;
  }, [page, arcanaById]);

  /** مجاميع صفحة: سمات الشعار + كل قطعة × عددها. */
  const totals = (state: PageState): Map<string, StatTotal> => {
    const map = new Map<string, StatTotal>();
    const add = (name: string, value: number, pct: boolean) => {
      const current = map.get(name) ?? { value: 0, pct };
      current.value += value;
      current.pct = current.pct || pct;
      map.set(name, current);
    };

    const emblem = state.emblemId ? emblemById.get(state.emblemId) : null;
    (emblem?.attributes ?? []).forEach((attribute) => {
      const parsed = parseAttributeValue(attribute.value);
      if (!parsed) return;
      add(displayAttributeName(attribute.name), parsed.value, parsed.pct);
    });

    Object.entries(state.picks).forEach(([id, count]) => {
      const talent = arcanaById.get(id);
      if (!talent || count <= 0) return;
      parseBenefits(localizedText(talent.benefits, "")).forEach((benefit) => {
        add(benefit.name, benefit.value * count, benefit.pct);
      });
    });

    return map;
  };

  const activeTotals = useMemo(() => totals(page), [page, emblemById, arcanaById]);
  const emblem = page.emblemId ? emblemById.get(page.emblemId) : null;

  const formatStat = (stat: StatTotal) =>
    `${stat.value > 0 ? "+" : ""}${arabicDigits(Math.round(stat.value * 10) / 10)}${stat.pct ? "%" : ""}`;

  const emblemItems = useMemo(
    () =>
      emblems
        .map((emblem) => ({
          label: localizedText(emblem.name, "شعار"),
          value: String(emblem.id),
        }))
        .sort((x, y) => x.label.localeCompare(y.label, "ar")),
    [emblems],
  );

  const arcanaItems = useMemo(
    () =>
      arcana
        .map((talent) => ({
          label: `${localizedText(talent.name, "أركانا")} · ${COLOR_LABEL[talent.arcana_color ?? ""] ?? ""}`,
          value: String(talent.id),
        }))
        .sort((x, y) => x.label.localeCompare(y.label, "ar")),
    [arcana],
  );

  const addPiece = (talentId: string | null) => {
    if (!talentId) return;
    const color = arcanaById.get(talentId)?.arcana_color ?? "";
    setPage((current) => {
      const usedInColor = Object.entries(current.picks).reduce((sum, [id, count]) => {
        return (arcanaById.get(id)?.arcana_color ?? "") === color ? sum + count : sum;
      }, 0);
      if (usedInColor >= PER_COLOR_CAP) return current;
      return {
        ...current,
        picks: { ...current.picks, [talentId]: (current.picks[talentId] ?? 0) + 1 },
      };
    });
  };

  const changePiece = (talentId: string, delta: number) => {
    setPage((current) => {
      const next = { ...current.picks };
      const value = (next[talentId] ?? 0) + delta;
      if (value <= 0) delete next[talentId];
      else next[talentId] = Math.min(PER_COLOR_CAP, value);
      return { ...current, picks: next };
    });
  };


  /** القطع المختارة في الصفحة الحالية، بترتيب اللون. */
  const pickedTalents = useMemo(
    () =>
      Object.keys(page.picks)
        .map((id) => arcanaById.get(id))
        .filter((talent): talent is Talent => Boolean(talent) && (page.picks[String(talent?.id)] ?? 0) > 0),
    [page.picks, arcanaById],
  );

  const stepper = (talent: Talent) => {
    const id = String(talent.id);
    const count = page.picks[id] ?? 0;
    // الحد لكل لون: لما اللون يوصل 10، زرار + بتاع كل أركانا في اللون ده يتقفل.
    const colorKey = (talent.arcana_color ?? "") as "red" | "blue" | "green" | "";
    const atCap = colorKey ? usedByColor[colorKey] >= PER_COLOR_CAP : false;
    return (
      <View key={id} style={styles.row}>
        <View style={styles.stepper}>
          <TouchableOpacity
            accessibilityRole="button"
            accessibilityLabel={`زيادة ${localizedText(talent.name, "")}`}
            accessibilityState={{ disabled: atCap }}
            disabled={atCap}
            style={[styles.stepButton, atCap && styles.stepButtonDisabled]}
            onPress={() => changePiece(id, 1)}
          >
            <Ionicons name="add" size={15} color={atCap ? theme.textMuted : theme.primary} />
          </TouchableOpacity>
          <Text style={styles.stepCount}>{arabicDigits(count)}</Text>
          <TouchableOpacity
            accessibilityRole="button"
            accessibilityLabel={`تقليل ${localizedText(talent.name, "")}`}
            style={styles.stepButton}
            onPress={() => changePiece(id, -1)}
          >
            <Ionicons name="remove" size={15} color={theme.textSecondary} />
          </TouchableOpacity>
        </View>
        <View style={styles.rowText}>
          <Text style={styles.rowName} numberOfLines={1}>
            {localizedText(talent.name, "أركانا")}
          </Text>
          <Text style={styles.rowMeta} numberOfLines={2}>
            {`${COLOR_LABEL[talent.arcana_color ?? ""] ?? ""} · ${localizedText(talent.benefits, "")}`}
          </Text>
        </View>
        {/* صورة الأركانا جنب اسمها — يشوف اختار إيه من غير ما يحفظ أسامي. */}
        <ImageWithFallback uri={talent.icon_url} style={styles.rowIcon} />
      </View>
    );
  };

  /** وضع مضغوط: صور بس وعدد كل واحدة على الصورة، من غير أي تفاصيل. */
  const compactTile = (talent: Talent) => {
    const id = String(talent.id);
    const count = page.picks[id] ?? 0;
    const colorKey = (talent.arcana_color ?? "") as "red" | "blue" | "green" | "";
    const atCap = colorKey ? usedByColor[colorKey] >= PER_COLOR_CAP : false;
    return (
      <View key={id} style={styles.compactCell}>
        <ImageWithFallback uri={talent.icon_url} style={styles.compactIcon} />
        <View style={styles.compactBadge}>
          <Text style={styles.compactBadgeText}>{arabicDigits(count)}</Text>
        </View>
        <View style={styles.compactStepper}>
          <TouchableOpacity
            accessibilityRole="button"
            accessibilityLabel={`زيادة ${localizedText(talent.name, "")}`}
            accessibilityState={{ disabled: atCap }}
            disabled={atCap}
            onPress={() => changePiece(id, 1)}
          >
            <Ionicons name="add" size={13} color={atCap ? theme.textMuted : theme.primary} />
          </TouchableOpacity>
          <TouchableOpacity
            accessibilityRole="button"
            accessibilityLabel={`تقليل ${localizedText(talent.name, "")}`}
            onPress={() => changePiece(id, -1)}
          >
            <Ionicons name="remove" size={13} color={theme.textSecondary} />
          </TouchableOpacity>
        </View>
      </View>
    );
  };

  const heroItems = useMemo(
    () =>
      heroes
        .map((hero: Hero) => ({
          value: String(hero.id),
          label: localizedText(hero.name, "") || String(hero.id),
        }))
        .filter((entry) => Boolean(entry.label)),
    [heroes],
  );

  const heroApplied = useMemo(
    () =>
      heroStats.result?.state === "ok"
        ? applyArcanaToHero(heroStats.result.stats, activeTotals)
        : null,
    [heroStats.result, activeTotals],
  );

  return (
    <ScreenContainer bare>
      <CustomHeader
        title="حاسبة الأركانا"
        canGoBack
        leftSlot={
          <View style={styles.headerBadge}>
            <Text style={styles.headerBadgeText}>
              {`${arabicDigits(usedPieces)} من ${arabicDigits(PAGE_CAP)}`}
            </Text>
          </View>
        }
      />
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        {/* البيكر بيقرا أول عنصر، فبيتفتح بس لما الداتا توصل. */}
        {emblemItems.length > 0 ? (
          <CustomPicker
            placeholder="اختار الشعار"
            modalTitle="اختار الشعار"
            items={emblemItems}
            selectedValue={page.emblemId}
            onValueChange={(value) => setPage((current) => ({ ...current, emblemId: value }))}
          />
        ) : (
          <Text style={styles.empty}>بنجيب الشعارات…</Text>
        )}

        {/* الموديل ظاهر على الشاشة: ٣ ألوان × ١٠ = ٣٠، وكل لون بيقول ناقص كام. */}
        <View style={styles.colorCapsRow}>
          {(
            [
              { key: "red" as const, label: "أحمر" },
              { key: "blue" as const, label: "أزرق" },
              { key: "green" as const, label: "أخضر" },
            ]
          ).map((entry) => {
            const used = usedByColor[entry.key];
            const left = PER_COLOR_CAP - used;
            return (
              <View key={entry.key} style={styles.colorCap}>
                <Text style={styles.colorCapTitle}>{entry.label}</Text>
                <Text style={styles.colorCapValue}>
                  {`${arabicDigits(used)} من ${arabicDigits(PER_COLOR_CAP)}`}
                </Text>
                <Text style={styles.colorCapLeft}>
                  {left > 0 ? `ناقص ${arabicDigits(left)}` : "كمّل"}
                </Text>
              </View>
            );
          })}
        </View>
        {(["red", "blue", "green"] as const).map((color) =>
          usedByColor[color] > PER_COLOR_CAP ? (
            <Text key={color} style={styles.wasted}>
              {`${arabicDigits(usedByColor[color] - PER_COLOR_CAP)} قطعة زيادة في ${
                color === "red" ? "الأحمر" : color === "blue" ? "الأزرق" : "الأخضر"
              } — الباقي فاقد.`}
            </Text>
          ) : null,
        )}

        <View style={styles.piecesHead}>
          <SectionHead title="قطع الأركانا" />
          <TouchableOpacity
            accessibilityRole="button"
            accessibilityLabel={compact ? "اعرض التفاصيل" : "اعرض مضغوط"}
            onPress={() => setCompact((current) => !current)}
            style={[styles.modeChip, compact && { backgroundColor: theme.selectedFill, borderColor: theme.primary }]}
          >
            <Ionicons
              name={compact ? "list-outline" : "grid-outline"}
              size={13}
              color={compact ? theme.onSelectedFill : theme.textSecondary}
            />
            <Text style={[styles.modeChipText, compact && { color: theme.onSelectedFill }]}>
              {compact ? "تفاصيل" : "مضغوط"}
            </Text>
          </TouchableOpacity>
        </View>
        {pickedTalents.length > 0 ? (
          compact ? (
            <View style={styles.compactWrap}>{pickedTalents.map(compactTile)}</View>
          ) : (
            (["red", "blue", "green"] as const).map((color) => {
              const group = pickedTalents.filter((talent) => talent.arcana_color === color);
              if (group.length === 0) return null;
              return (
                <View key={color} style={styles.colorGroup}>
                  <View style={styles.colorGroupHead}>
                    <Text style={styles.colorGroupCount}>
                      {`${arabicDigits(usedByColor[color])} من ${arabicDigits(PER_COLOR_CAP)}`}
                    </Text>
                    <Text style={styles.colorGroupTitle}>
                      {color === "red" ? "أحمر" : color === "blue" ? "أزرق" : "أخضر"}
                    </Text>
                  </View>
                  <View style={styles.card}>{group.map(stepper)}</View>
                </View>
              );
            })
          )
        ) : (
          <Text style={styles.empty}>مفيش قطع لسه — ضيف أركانا من تحت.</Text>
        )}

        <TouchableOpacity
          accessibilityRole="button"
          accessibilityLabel="أضف أركانا"
          style={styles.addButton}
          onPress={() => setPickerOpen(true)}
        >
          <Ionicons name="grid-outline" size={16} color={theme.onPrimaryFill} />
          <Text style={styles.addLabel}>أضف أركانا</Text>
        </TouchableOpacity>

        <SectionHead title="تأثير المجموع" />
        {activeTotals.size > 0 ? (
          <View style={styles.card}>
            {[...TOTAL_GROUPS, { key: "other", label: "سمات تانية", match: /$^/ }].map((group) => {
              const entries = [...activeTotals.entries()].filter(
                ([name]) => groupOf(name) === group.key,
              );
              if (entries.length === 0) return null;
              return (
                <View key={group.key} style={styles.totalGroup}>
                  <Text style={styles.totalGroupTitle}>{group.label}</Text>
                  {entries.map(([name, stat]) => (
                    <View key={name} style={styles.totalRow}>
                      <Text style={styles.totalName}>{name}</Text>
                      <Text style={styles.totalValue}>{formatStat(stat)}</Text>
                    </View>
                  ))}
                </View>
              );
            })}
            {emblem ? (
              <Text style={styles.sourceLine}>
                {`الشعار: ${localizedText(emblem.name, "")} · ${arabicDigits((emblem.attributes ?? []).length)} سمة من بياناته`}
              </Text>
            ) : null}
          </View>
        ) : (
          <Text style={styles.empty}>ضيف قطع أركانا عشان تطلع المجاميع.</Text>
        )}

        <SectionHead title="تطبيق على بطل" />
        {heroItems.length > 0 ? (
          <CustomPicker
            placeholder="اختار بطل"
            modalTitle="اختار بطل"
            items={heroItems}
            selectedValue={heroId}
            onValueChange={setHeroId}
          />
        ) : null}
        {!heroId ? (
          <Text style={styles.empty}>
            اختار بطل عشان نشوف ستاته الأساسية والمجاميع متضافة عليها.
          </Text>
        ) : heroStats.loading ? (
          <Text style={styles.empty}>بنجيب ستات البطل…</Text>
        ) : heroApplied ? (
          <>
            <View style={styles.card}>
              <View style={styles.heroHead}>
                <Text style={[styles.heroCol, { flex: 1.6, textAlign: "right" }]}>الستات</Text>
                <Text style={styles.heroCol}>الأساسي</Text>
                <Text style={styles.heroCol}>بالأركانا</Text>
              </View>
              {heroApplied.rows.map((row) => (
                <View key={row.key} style={styles.totalRow}>
                  <Text style={styles.totalName}>{row.label}</Text>
                  <View style={styles.heroValues}>
                    <Text style={styles.heroBase}>
                      {row.percent
                        ? `${arabicDigits(Math.round(row.base * 10) / 10)}٪`
                        : arabicDigits(Math.round(row.base * 10) / 10)}
                    </Text>
                    <Text
                      style={[
                        styles.heroTotal,
                        { color: row.arcanaDelta ? theme.success : theme.textPrimary },
                      ]}
                    >
                      {row.percent
                        ? `${arabicDigits(Math.round(row.total * 10) / 10)}٪`
                        : arabicDigits(Math.round(row.total * 10) / 10)}
                    </Text>
                    {row.arcanaDelta ? (
                      <Text style={styles.heroDelta}>
                        {`${row.arcanaDelta > 0 ? "+" : ""}${arabicDigits(Math.round(row.arcanaDelta * 10) / 10)}${row.percent || row.deltaOnly ? "٪" : ""}${row.deltaOnly ? " مجموع فقط" : ""}`}
                      </Text>
                    ) : null}
                  </View>
                </View>
              ))}
            </View>
            {heroApplied.leftovers.length > 0 ? (
              <Text style={styles.sourceLine}>
                {`سمات مش من ستات البطل الأساسية، بتتحسب في المجموع بس: ${heroApplied.leftovers
                  .map(
                    (entry) =>
                      `${entry.label} ${arabicDigits(Math.round(entry.value * 10) / 10)}${entry.pct ? "٪" : ""}`,
                  )
                  .join(" · ")}`}
              </Text>
            ) : null}
            <Text style={styles.sourceLine}>
              النسب المئوية زي سرعة الحركة بتتعرض كمجموع بس، لأن القيمة اللي بتتقاس عليها بتتغير بالليفل والمعدات.
            </Text>
          </>
        ) : (
          <Text style={styles.empty}>البطل ده مالوش ستات أساسية منشورة، فمفيش «قبل وبعد» نعرضه.</Text>
        )}

        <Text style={styles.honest}>
          {`الصفحة فيها 3 ألوان، وكل لون ${arabicDigits(PER_COLOR_CAP)} خانات، فالمجموع ${arabicDigits(PAGE_CAP)} خانة. والمجموع = سمة الشعار + مجموع قيم القطع اللي حطيتها.`}
        </Text>
      </ScrollView>

      <ArcanaPickerModal
        visible={pickerOpen}
        arcana={arcana}
        selectedIds={Object.keys(page.picks)}
        onClose={() => setPickerOpen(false)}
        onToggle={(id) => {
          if (page.picks[id]) changePiece(id, -1);
          else addPiece(id);
        }}
        onConfirm={() => setPickerOpen(false)}
      />
    </ScreenContainer>
  );
}

const createStyles = (theme: ThemeColors) =>
  StyleSheet.create({
    content: {
      paddingHorizontal: SPACING.md + 2,
      paddingTop: SPACING.xs,
      paddingBottom: SPACING.xxxl,
      gap: SPACING.sm,
    },
    headerBadge: {
      paddingHorizontal: SPACING.sm + 2,
      paddingVertical: 3,
      borderRadius: RADIUS.pill,
      borderWidth: BORDER.hairline,
      borderColor: theme.goldHairline,
      backgroundColor: theme.surface,
    },
    headerBadgeText: {
      fontFamily: APP_FONT.bold,
      fontSize: TYPE.caption + 1,
      color: theme.textSecondary,
      writingDirection: "rtl",
    },
    sideChip: {
      flex: 1,
      minHeight: 38,
      borderRadius: RADIUS.pill,
      borderWidth: BORDER.hairline,
      borderColor: theme.border,
      backgroundColor: theme.surface,
      alignItems: "center",
      justifyContent: "center",
    },
    sideChipText: { fontFamily: APP_FONT.bold, fontSize: TYPE.label, writingDirection: "rtl" },
    capBox: {
      minHeight: 38,
      paddingHorizontal: SPACING.sm + 2,
      borderRadius: RADIUS.pill,
      borderWidth: BORDER.hairline,
      borderColor: theme.goldHairline,
      backgroundColor: theme.goldWash,
      alignItems: "center",
      justifyContent: "center",
    },
    capText: {
      fontFamily: APP_FONT.bold,
      fontSize: TYPE.caption + 1,
      color: theme.textPrimary,
      writingDirection: "rtl",
    },
    addButton: {
      flexDirection: "row-reverse",
      alignItems: "center",
      justifyContent: "center",
      gap: 6,
      minHeight: 44,
      borderRadius: RADIUS.md,
      backgroundColor: theme.primaryFill,
      borderWidth: BORDER.hairline,
      borderColor: theme.primary,
    },
    addLabel: {
      fontFamily: APP_FONT.bold,
      fontSize: TYPE.body,
      color: theme.onPrimaryFill,
      writingDirection: "rtl",
    },
    colorCapsRow: { flexDirection: "row-reverse", gap: SPACING.sm },
    colorCap: {
      flex: 1,
      alignItems: "center",
      paddingVertical: SPACING.xs + 2,
      borderRadius: RADIUS.md,
      borderWidth: BORDER.hairline,
      borderColor: theme.goldHairline,
      backgroundColor: theme.card,
      gap: 1,
    },
    colorCapTitle: {
      fontFamily: APP_FONT.bold,
      fontSize: TYPE.caption + 1,
      color: theme.textSecondary,
      writingDirection: "rtl",
    },
    colorCapValue: {
      fontFamily: APP_FONT.bold,
      fontSize: TYPE.body,
      color: theme.textPrimary,
      writingDirection: "rtl",
    },
    colorCapLeft: {
      fontFamily: APP_FONT.regular,
      fontSize: TYPE.caption,
      color: theme.textMuted,
      writingDirection: "rtl",
    },
    colorCaps: {
      fontFamily: APP_FONT.regular,
      fontSize: TYPE.caption + 1,
      color: theme.textSecondary,
      textAlign: "right",
      writingDirection: "rtl",
      marginTop: 2,
    },
    wasted: {
      fontFamily: APP_FONT.bold,
      fontSize: TYPE.label,
      color: theme.error,
      textAlign: "right",
      writingDirection: "rtl",
    },
    card: {
      borderRadius: RADIUS.card,
      borderWidth: BORDER.hairline,
      borderColor: theme.goldHairline,
      backgroundColor: theme.card,
      overflow: "hidden",
    },
    row: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: SPACING.sm + 2,
      paddingHorizontal: SPACING.md,
      paddingVertical: SPACING.sm,
      minHeight: 56,
      borderBottomWidth: StyleSheet.hairlineWidth,
      borderBottomColor: theme.goldHairline,
    },
    rowText: { flex: 1, alignItems: "flex-end" },
    rowName: {
      fontFamily: APP_FONT.bold,
      fontSize: TYPE.body,
      color: theme.textPrimary,
      textAlign: "right",
      writingDirection: "rtl",
    },
    rowMeta: {
      fontFamily: APP_FONT.regular,
      fontSize: TYPE.caption + 1,
      color: theme.textSecondary,
      textAlign: "right",
      writingDirection: "rtl",
      marginTop: 2,
      lineHeight: 16,
    },
    rowIcon: {
      width: 34,
      height: 34,
      borderRadius: RADIUS.sm,
      borderWidth: BORDER.hairline,
      borderColor: theme.goldHairline,
      backgroundColor: theme.surface,
    },
    stepButtonDisabled: { opacity: 0.4 },
    piecesHead: { flexDirection: "row-reverse", alignItems: "center", justifyContent: "space-between" },
    modeChip: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: 4,
      paddingHorizontal: SPACING.sm + 2,
      minHeight: 30,
      borderRadius: RADIUS.pill,
      borderWidth: BORDER.hairline,
      borderColor: theme.border,
      backgroundColor: theme.surface,
    },
    modeChipText: { fontFamily: APP_FONT.medium, fontSize: 11, color: theme.textSecondary, writingDirection: "rtl" },
    colorGroup: { marginBottom: SPACING.sm },
    colorGroupHead: {
      flexDirection: "row-reverse",
      alignItems: "center",
      justifyContent: "space-between",
      paddingHorizontal: 2,
      marginBottom: 4,
    },
    colorGroupTitle: { fontFamily: APP_FONT.bold, fontSize: TYPE.label, color: theme.textPrimary, writingDirection: "rtl" },
    colorGroupCount: { fontFamily: APP_FONT.medium, fontSize: TYPE.caption, color: theme.textSecondary, writingDirection: "rtl" },
    compactWrap: { flexDirection: "row-reverse", flexWrap: "wrap", gap: SPACING.sm },
    compactCell: { alignItems: "center", width: 56 },
    compactIcon: {
      width: 48,
      height: 48,
      borderRadius: RADIUS.sm,
      borderWidth: BORDER.hairline,
      borderColor: theme.goldHairline,
      backgroundColor: theme.surface,
    },
    compactBadge: {
      position: "absolute",
      top: -4,
      left: -4,
      minWidth: 18,
      height: 18,
      paddingHorizontal: 3,
      borderRadius: 9,
      backgroundColor: theme.selectedFill,
      alignItems: "center",
      justifyContent: "center",
    },
    compactBadgeText: { fontFamily: APP_FONT.bold, fontSize: 10, color: theme.onSelectedFill },
    compactStepper: { flexDirection: "row-reverse", alignItems: "center", gap: 8, marginTop: 2 },
    stepper: { flexDirection: "row-reverse", alignItems: "center", gap: 4 },
    stepButton: {
      width: 36,
      height: 36,
      borderRadius: RADIUS.sm,
      alignItems: "center",
      justifyContent: "center",
      borderWidth: BORDER.hairline,
      borderColor: theme.goldHairline,
      backgroundColor: theme.surface,
    },
    stepCount: {
      minWidth: 22,
      textAlign: "center",
      fontFamily: APP_FONT.bold,
      fontSize: TYPE.body,
      color: theme.textPrimary,
    },
    totalGroup: { gap: 2 },
    totalGroupTitle: {
      fontFamily: APP_FONT.bold,
      fontSize: TYPE.caption + 1,
      color: theme.primary,
      textAlign: "right",
      writingDirection: "rtl",
      marginTop: SPACING.xs,
    },
    heroHead: {
      flexDirection: "row-reverse",
      alignItems: "center",
      paddingBottom: 4,
      borderBottomWidth: BORDER.hairline,
      borderBottomColor: theme.border,
    },
    heroCol: {
      flex: 1,
      fontFamily: APP_FONT.medium,
      fontSize: TYPE.caption,
      color: theme.textMuted,
      textAlign: "center",
      writingDirection: "rtl",
    },
    heroValues: { flex: 1.1, alignItems: "center", gap: 1 },
    heroBase: {
      fontFamily: APP_FONT.regular,
      fontSize: TYPE.caption,
      color: theme.textMuted,
      writingDirection: "ltr",
    },
    heroTotal: { fontFamily: APP_FONT.bold, fontSize: TYPE.label, writingDirection: "ltr" },
    heroDelta: {
      fontFamily: APP_FONT.regular,
      fontSize: TYPE.caption,
      color: theme.textMuted,
      writingDirection: "ltr",
    },
    totalRow: {
      flexDirection: "row-reverse",
      alignItems: "center",
      justifyContent: "space-between",
      paddingHorizontal: SPACING.md,
      paddingVertical: SPACING.sm - 1,
      borderBottomWidth: StyleSheet.hairlineWidth,
      borderBottomColor: theme.goldHairline,
    },
    totalName: {
      fontFamily: APP_FONT.regular,
      fontSize: TYPE.body,
      color: theme.textSecondary,
      writingDirection: "rtl",
      textAlign: "right",
      flex: 1,
    },
    totalValue: {
      fontFamily: APP_FONT.bold,
      fontSize: TYPE.body,
      color: theme.textPrimary,
      writingDirection: "ltr",
      textAlign: "left",
      // عرض ثابت + أرقام بعرض واحد = العمود متراصّ عموديًا.
      minWidth: 76,
      fontVariant: ["tabular-nums"],
    },
    sourceLine: {
      fontFamily: APP_FONT.regular,
      fontSize: TYPE.caption + 1,
      color: theme.textMuted,
      textAlign: "right",
      writingDirection: "rtl",
      padding: SPACING.sm,
    },
    compareRow: {
      paddingHorizontal: SPACING.md,
      paddingVertical: SPACING.sm - 1,
      borderBottomWidth: StyleSheet.hairlineWidth,
      borderBottomColor: theme.goldHairline,
      gap: 4,
    },
    compareName: {
      fontFamily: APP_FONT.bold,
      fontSize: TYPE.body,
      color: theme.textPrimary,
      textAlign: "right",
      writingDirection: "rtl",
    },
    compareValues: { flexDirection: "row-reverse", alignItems: "center", gap: SPACING.sm },
    compareValue: {
      fontFamily: APP_FONT.regular,
      fontSize: TYPE.label,
      color: theme.textSecondary,
      writingDirection: "rtl",
    },
    compareDelta: { fontFamily: APP_FONT.bold, fontSize: TYPE.label, writingDirection: "rtl" },
    empty: {
      fontFamily: APP_FONT.regular,
      fontSize: TYPE.label,
      color: theme.textSecondary,
      textAlign: "right",
      writingDirection: "rtl",
      lineHeight: 20,
      paddingHorizontal: SPACING.xs,
    },
    honest: {
      fontFamily: APP_FONT.regular,
      fontSize: TYPE.caption + 1,
      color: theme.textMuted,
      textAlign: "right",
      writingDirection: "rtl",
      lineHeight: 18,
    },
  });

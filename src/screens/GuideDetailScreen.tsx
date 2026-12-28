// src/screens/GuideDetailScreen.tsx
//
// الشاشة التفصيلية لدليل واحد. كل دليل ليه تخطيطه اللي يناسب محتواه بدل ما
// التلاتة يبقوا نفس قالب النصوص الطويل:
//
//  • الأهداف الكبيرة: كارت لكل بوس بصورة كبيرة، توقيت ظهوره رقم كبير، وعناصره (مكانه،
//    بيديك إيه، إمتى تحاربه…) صفوف بأيقونة صغيرة. قواعد الأهداف والميكانيكا
//    والأخطاء بتفضل كروت قابلة للفتح عشان الصفحة ماتبقاش طويلة.
//  • المبتدئين: تايم لاين عمودي للماتش من 0 لـ20 دقيقة، كل مرحلة نقطة على
//    الخط بعنوان ووقت، والتفاصيل تحتها. الاقتصاد والأدوار والقرارات بعد الخط.
//  • أبطال تبدأ بيهم: جريد كروت بصور الأبطال والمسار كشارة، والكارت بيفتح
//    صفحة البطل بتفاصيله.
//
// الألوان والراديوس والمسافات من توكنز الثيم، والمحتوى كله من ملف الـJSON.

import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  Image,
  LayoutChangeEvent,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { Ionicons } from "@expo/vector-icons";
import { useNavigation, useRoute } from "@react-navigation/native";
import { incrementView } from "../lib/viewCounters";
import { useDispatch, useSelector } from "react-redux";
import ScreenContainer from "../components/shared/ScreenContainer";
import CustomHeader from "../components/shared/CustomHeader";
import SectionChips from "../components/shared/SectionChips";
import { useTheme } from "../context/ThemeContext";
import { ThemeColors } from "../theme/theme";
import { APP_FONT, TYPE } from "../theme/typography";
import { BORDER, RADIUS, SPACING } from "../theme/layout";
import { AppNavigationProp } from "../navigation/types";
import { useGuideContent } from "../hooks/useGuideContent";
import { AppDispatch, RootState } from "../store/store";
import { fetchHeroes } from "../store/slices/heroesSlice";
import HeroName, { heroFromSlug } from "../components/heroes/HeroName";
import { localizedText } from "../components/heroes/heroData";
import {
  GuideDetail,
  GuideSection,
  artForGuide,
  bossArt,
  firstTime,
  guideById,
  heroArt,
  isolateGuideText,
  readMinutesLabel,
  sectionCountLabel,
} from "../lib/guideContent";
import { bossJumpTarget, shouldJumpToBoss } from "../lib/guideScroll";

const HERO_HEIGHT = 168;
const BOSS_BANNER = 104;

type IconName = React.ComponentProps<typeof Ionicons>["name"];

/** أيقونة صغيرة لكل نوع عنصر — من غير نقاط جافة. */
function iconForLabel(label: string): IconName | "dot" {
  if (/last hit/i.test(label)) return "cash-outline";
  if (/ليفل/.test(label)) return "trending-up-outline";
  if (/River|Sprite/i.test(label)) return "water-outline";
  if (/Warp/i.test(label)) return "navigate-outline";
  if (/حماية|البرج|الأبراج|الباليس/.test(label)) return "shield-outline";
  if (/البفات/.test(label)) return "leaf-outline";
  if (/اقتصاد|جولد|Gold|Firehawk/i.test(label)) return "cash-outline";
  if (/أدوار|المسار|الروتيت|التبديل/.test(label)) return "map-outline";
  if (/إعدادات|البينجات|الكاميرا|الميني ماب|الفريم|الإشعارات|التصويب/.test(label))
    return "settings-outline";
  if (/Micro|المايكرو/.test(label)) return "game-controller-outline";
  if (/Macro|الماكرو/.test(label)) return "map-outline";
  if (/علامات|ضعف/.test(label)) return "pulse-outline";
  if (/الرؤية/.test(label)) return "eye-outline";
  if (/الجانجلر/.test(label)) return "walk-outline";
  if (/الروتيشن|الروتيشن|التبديل/.test(label)) return "swap-horizontal-outline";
  if (/الأهداف|الهدف/.test(label)) return "flag-outline";
  if (/التوقيتات/.test(label)) return "time-outline";
  if (/الإنهاء|بعد البف/.test(label)) return "checkmark-done-outline";
  if (/إشارات/.test(label)) return "megaphone-outline";
  if (/فايت|تحارب|الألتيميت/.test(label)) return "flash-outline";
  if (/السبيل|الأركانا|الأيتم|بناء/.test(label)) return "construct-outline";
  if (/بطل واحد|فريقك|الزمايل/.test(label)) return "people-outline";
  if (/مكانه/.test(label)) return "location-outline";
  if (/بيديه|بف|جولد/.test(label)) return "gift-outline";
  if (/الأرقام/.test(label)) return "stats-chart-outline";
  if (/إمتى تحاربه|إمتى تدخل/.test(label)) return "flash-outline";
  if (/تسيبه|لو مش قادر/.test(label)) return "exit-outline";
  if (/فريقك|الزمايل/.test(label)) return "people-outline";
  if (/الفرق بينه|تغيّر/.test(label)) return "git-compare-outline";
  if (/تحذير|خد بالك|غلطة/.test(label)) return "warning-outline";
  if (/أخطاء/.test(label)) return "alert-circle-outline";
  if (/الشروط|بعد ما تاخده/.test(label)) return "checkmark-done-outline";
  if (/إيه هي|معناها/.test(label)) return "information-circle-outline";
  if (/دوره|دورك/.test(label)) return "shield-outline";
  if (/ليه سهل/.test(label)) return "sparkles-outline";
  if (/كومبو/.test(label)) return "link-outline";
  if (/بديل/.test(label)) return "swap-horizontal-outline";
  return "dot";
}

/**
 * في «نصايح المحترفين» بعض العناصر آخرة نصها نسبة للمصدر بعد شرطة (— من …).
 * بنفصلها عن النصيحة عشان تتعرض كسطر مصدر خفيف، مش جزء من الكلام.
 */
function splitSource(text: string): { body: string; source: string } {
  const cut = text.lastIndexOf(" — ");
  if (cut < 0) return { body: text, source: "" };
  const source = text.slice(cut + 3).trim();
  if (!source.startsWith("من ") || source.length < 12) return { body: text, source: "" };
  return { body: text.slice(0, cut).trim(), source };
}

/** سطر عنصر: أيقونة + ليبل غامق + النص تحته. */
function ItemRow({
  item,
  first,
  withSource,
}: {
  item: { label: string; text: string };
  first: boolean;
  withSource?: boolean;
}) {
  const { theme } = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);
  const parts = withSource ? splitSource(item.text) : { body: item.text, source: "" };
  return (
    <View style={[styles.itemRow, first ? styles.itemRowFirst : null]}>
      <View style={styles.itemIcon}>
        {iconForLabel(item.label) === "dot" ? (
          <View style={styles.itemDot} />
        ) : (
          <Ionicons name={iconForLabel(item.label) as IconName} size={13} color={theme.primary} />
        )}
      </View>
      <View style={styles.itemTextBlock}>
        {item.label ? <Text style={styles.itemLabel}>{isolateGuideText(item.label)}</Text> : null}
        {parts.body ? <Text style={styles.itemText}>{isolateGuideText(parts.body)}</Text> : null}
        {parts.source ? (
          <Text style={styles.itemSource}>{isolateGuideText(parts.source)}</Text>
        ) : null}
      </View>
    </View>
  );
}

/** كارت قسم عادي (أكورديون) — للقواعد والأخطاء والأقسام النصية. */
function SectionCard({
  section,
  expanded,
  onToggle,
  withSource,
}: {
  section: GuideSection;
  expanded: boolean;
  onToggle: () => void;
  withSource?: boolean;
}) {
  const { theme } = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);

  return (
    <View style={[styles.section, expanded && styles.sectionOpen]}>
      <Pressable
        onPress={onToggle}
        style={styles.sectionHead}
        accessibilityRole="button"
        accessibilityState={{ expanded }}
        accessibilityLabel={section.title}
      >
        <View style={styles.sectionTitleBlock}>
          {section.badge ? (
            <View style={styles.sectionBadge}>
              <Text style={styles.sectionBadgeText}>{isolateGuideText(section.badge)}</Text>
            </View>
          ) : null}
          <Text style={styles.sectionTitle}>{isolateGuideText(section.title)}</Text>
        </View>
        <Ionicons name={expanded ? "chevron-up" : "chevron-down"} size={15} color={theme.primary} />
      </Pressable>

      {!expanded && section.intro ? (
        <Text style={styles.sectionTeaser} numberOfLines={1}>
          {isolateGuideText(section.intro)}
        </Text>
      ) : null}

      {expanded ? (
        <View style={styles.sectionBody}>
          {section.intro ? (
            <Text style={styles.sectionIntro}>{isolateGuideText(section.intro)}</Text>
          ) : null}
          {section.items.map((item, index) => (
            <ItemRow
              key={`${section.id}-item-${index}`}
              item={item}
              first={index === 0 && !section.intro}
              withSource={withSource}
            />
          ))}
        </View>
      ) : null}
    </View>
  );
}

/**
 * شريط اختيار البوس: صورة صغيرة + توقيت ظهوره تحت الصورة، والمختار عليه تحديد
 * ذهبي واضح. الشريط ده بيلزق فوق الشاشة وانت بتنزل تقرا (sticky).
 */
function BossStrip({
  sections,
  selectedId,
  onSelect,
  onHeight,
}: {
  sections: GuideSection[];
  selectedId: string;
  onSelect: (id: string) => void;
  onHeight: (height: number) => void;
}) {
  const { theme } = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);

  return (
    <View style={styles.strip} onLayout={(event) => onHeight(event.nativeEvent.layout.height)}>
      <View style={styles.stripRow}>
        {sections.map((section) => {
          const art = bossArt(section.id);
          const spawn = firstTime(section.badge) ?? firstTime(section.title);
          const active = section.id === selectedId;
          return (
            <Pressable
              key={section.id}
              onPress={() => onSelect(section.id)}
              style={[styles.stripItem, active ? styles.stripItemActive : null]}
              accessibilityRole="button"
              accessibilityState={{ selected: active }}
              accessibilityLabel={section.title}
            >
              <View style={[styles.stripThumb, active ? styles.stripThumbActive : null]}>
                {art ? <Image source={art} style={styles.stripImage} resizeMode="cover" /> : null}
              </View>
              {spawn ? (
                <Text style={[styles.stripTime, active ? styles.stripTimeActive : null]}>
                  {spawn}
                </Text>
              ) : null}
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

/** كارت البوس المختار: بانر قصير بالصورة والاسم، شرارات التوقيت، وبعدها كل عناصره. */
function BossCard({ section }: { section: GuideSection }) {
  const { theme } = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);
  const art = bossArt(section.id);
  const spawn = firstTime(section.badge) ?? firstTime(section.title);
  const respawn = /ريسباون\s*(\d{1,2}:\d{2})/.exec(section.badge)?.[1] ?? null;
  const name = section.title.split("—")[0].trim();

  return (
    <View style={styles.bossCard}>
      <View style={styles.bossBanner}>
        {art ? <Image source={art} style={styles.bossImage} resizeMode="cover" /> : null}
        <LinearGradient
          pointerEvents="none"
          colors={["rgba(0,0,0,0)", "rgba(0,0,0,0.28)", "rgba(0,0,0,0.80)"]}
          locations={[0.35, 0.66, 1]}
          style={styles.bossScrim}
        />
        <Text style={styles.bossTitle}>{isolateGuideText(name)}</Text>
      </View>

      {spawn || respawn ? (
        <View style={styles.bossMeta}>
          {spawn ? (
            <View style={styles.bossChip}>
              <Ionicons name="hourglass-outline" size={11} color={theme.primary} />
              <Text style={styles.bossChipText}>{`يظهر \u2066${spawn}\u2069`}</Text>
            </View>
          ) : null}
          {respawn ? (
            <View style={styles.bossChip}>
              <Ionicons name="repeat-outline" size={11} color={theme.primary} />
              <Text style={styles.bossChipText}>{`ريسباون \u2066${respawn}\u2069`}</Text>
            </View>
          ) : null}
        </View>
      ) : null}

      <View style={styles.bossBody}>
        {section.intro ? (
          <Text style={styles.bossIntro}>{isolateGuideText(section.intro)}</Text>
        ) : null}
        {section.items.map((item, index) => (
          <ItemRow
            key={`${section.id}-boss-${index}`}
            item={item}
            first={index === 0 && !section.intro}
          />
        ))}
      </View>
    </View>
  );
}

/** نقطة على تايم لاين الماتش. */
function TimelineNode({
  section,
  index,
  last,
  onAnchor,
}: {
  section: GuideSection;
  index: number;
  last: boolean;
  onAnchor: (y: number) => void;
}) {
  const { theme } = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);
  const [title, ...rest] = section.title.split(":");
  const heading = rest.length > 0 ? rest.join(":").trim() : title.trim();
  const time = section.badge;

  return (
    <View style={styles.timelineRow} onLayout={(event) => onAnchor(event.nativeEvent.layout.y)}>
      <View style={styles.rail}>
        <View style={styles.railDot} />
        {!last ? <View style={styles.railLine} /> : null}
      </View>
      <View style={styles.timelineCard}>
        <View style={styles.timelineHead}>
          <View style={styles.stageMark}>
            <Text
              style={styles.stageMarkText}
            >{`\u2066${String(index + 1).padStart(2, "0")}\u2069`}</Text>
          </View>
          {time ? (
            <View style={styles.timePill}>
              <Text style={styles.timePillText}>{isolateGuideText(time)}</Text>
            </View>
          ) : null}
          <Text style={styles.timelineTitle}>{isolateGuideText(heading)}</Text>
        </View>
        <View style={styles.timelineBody}>
          {section.items.map((item, index) => (
            <ItemRow key={`${section.id}-tl-${index}`} item={item} first={index === 0} />
          ))}
        </View>
      </View>
    </View>
  );
}

/** كارت بطل في الجريد. */
function HeroCard({
  section,
  hero,
  onPress,
  onAnchor,
}: {
  section: GuideSection;
  hero: ReturnType<typeof heroFromSlug>;
  onPress: () => void;
  onAnchor: (y: number) => void;
}) {
  const { theme } = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);
  const art = heroArt(section.id);
  const [role, difficulty] = section.badge.split("·").map((part) => part.trim());

  return (
    <Pressable
      style={styles.heroCard}
      onPress={onPress}
      onLayout={(event) => onAnchor(event.nativeEvent.layout.y)}
      accessibilityRole="button"
      accessibilityLabel={section.title}
    >
      <View style={styles.heroBanner}>
        {art ? <Image source={art} style={styles.heroImage} resizeMode="cover" /> : null}
        <LinearGradient
          pointerEvents="none"
          colors={["transparent", "rgba(0,0,0,0.82)"]}
          locations={[0.35, 1]}
          style={styles.heroScrim}
        />
        {hero ? (
          <HeroName hero={hero} style={styles.heroName} enStyle={styles.heroNameEn} />
        ) : (
          <Text style={styles.heroName}>{section.title}</Text>
        )}
      </View>
      <View style={styles.heroFoot}>
        {role ? (
          <View style={styles.heroBadge}>
            <Text style={styles.heroBadgeText}>{isolateGuideText(role)}</Text>
          </View>
        ) : null}
        {difficulty ? (
          <View style={styles.heroLevel}>
            <Text style={styles.heroLevelText}>{isolateGuideText(difficulty)}</Text>
          </View>
        ) : null}
        <Ionicons name="chevron-back" size={12} color={theme.primary} style={styles.heroChevron} />
      </View>
    </Pressable>
  );
}

function GuideHeader({ guide }: { guide: GuideDetail }) {
  const { theme } = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);
  return (
    <View style={styles.headerCard}>
      <View style={styles.heroBand}>
        <Image source={artForGuide(guide.id)} style={styles.heroBandImage} resizeMode="cover" />
        <LinearGradient
          pointerEvents="none"
          colors={[theme.card + "00", theme.card]}
          locations={[0.45, 1]}
          style={styles.heroScrim}
        />
      </View>
      <View style={styles.headerText}>
        <Text style={styles.title}>{isolateGuideText(guide.title)}</Text>
        {guide.subtitle ? (
          <Text style={styles.subtitle}>{isolateGuideText(guide.subtitle)}</Text>
        ) : null}
        <View style={styles.chips}>
          {guide.readMinutes > 0 ? (
            <View style={styles.chip}>
              <Ionicons name="time-outline" size={12} color={theme.primary} />
              <Text style={styles.chipText}>{readMinutesLabel(guide.readMinutes)}</Text>
            </View>
          ) : null}
          <View style={styles.chip}>
            <Ionicons name="list-outline" size={12} color={theme.primary} />
            <Text style={styles.chipText}>{sectionCountLabel(guide.sections.length)}</Text>
          </View>
        </View>
      </View>
    </View>
  );
}

export default function GuideDetailScreen() {
  const { theme } = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);
  const { content } = useGuideContent();
  const route = useRoute();
  const navigation = useNavigation<AppNavigationProp>();
  const guideId = (route.params as { guideId?: string } | undefined)?.guideId ?? "";
  // عدّاد كل شاشة دليل على حدة — محلي، وبيتبعت مع الطلب اليومي.
  useEffect(() => {
    if (guideId) incrementView(`guide_${guideId}`);
  }, [guideId]);
  const guide = guideById(content, guideId);

  // أسماء أبطال الدليل بالعربي: الدليل مخزّن بالإنجليزي (title_ar = "Arthur")،
  // فالاسم العربي جاي من قايمة الأبطال نفسها بمطابقة المفتاح (arthur ← Arthur).
  const allHeroes = useSelector((state: RootState) => state.heroes.data);
  const dispatch = useDispatch<AppDispatch>();
  useEffect(() => {
    if (allHeroes.length === 0) void dispatch(fetchHeroes(null));
  }, [dispatch, allHeroes.length]);

  const [openId, setOpenId] = useState<string>("");
  const touchedOpen = useRef(false);
  // شريط الأقسام بيختفي وانت نازل ويرجع أول ما تطلع — مساحة قراية أكتر.
  const [chipsHidden, setChipsHidden] = useState(false);
  const chipsToggleAt = useRef(0);
  const lastScrollY = useRef(0);
  const [bossId, setBossId] = useState<string>("");
  // القسم اللي انت واقف فيه (بيتحدث وانت بتنزل) — بيحدد الـchip المحدد.
  const [activeId, setActiveId] = useState<string>("");

  // كل قسم بيسجل مكانه في المحتوى عشان الدوسة على الـchip تنزّل عليه على طول.
  const scrollRef = useRef<ScrollView | null>(null);
  const scrollY = useRef(0);
  const offsets = useRef<Record<string, number>>({});
  const barH = useRef(0);
  const stripH = useRef(0);
  // مكان كارت البوس في المحتوى. الكارت واحد لكل البوسز، فقياس واحد يكفي.
  const bossBodyY = useRef<number | null>(null);
  // الأقسام اللي جوه حاوية (التايم لاين والجريد) بتقيس مكانها جوّاها،
  // فبنحتفظ بمكان الحاوية ونضيفه — وبنعيد الحساب لو الحاوية اتقاست بعدهم.
  const timelineTop = useRef(0);
  const timelineY = useRef<Record<string, number>>({});
  const gridTop = useRef(0);
  const gridY = useRef<Record<string, number>>({});

  const stageIds = ["early", "early-b", "mid", "mid-b", "late", "endgame"];
  const firstPlainId = useMemo(() => {
    if (!guide) return "";
    if (guide.id === "beginner") {
      return (
        guide.sections.find((section) => section.id !== "prep" && !stageIds.includes(section.id))
          ?.id ?? ""
      );
    }
    if (guide.id === "starter-heroes" || guide.id === "bosses") return "";
    return guide.sections[0]?.id ?? "";
  }, [guide]);

  useEffect(() => {
    if (!touchedOpen.current && firstPlainId) setOpenId(firstPlainId);
  }, [firstPlainId]);

  if (!guide) {
    return (
      <ScreenContainer edges={["left", "right", "bottom"]}>
        <View style={styles.emptyWrap}>
          <Text style={styles.emptyText}>هذا الدليل غير موجود.</Text>
        </View>
      </ScreenContainer>
    );
  }

  const toggle = (id: string) => {
    touchedOpen.current = true;
    setOpenId((current) => (current === id ? "" : id));
  };

  const isBossGuide = guide.id === "bosses";
  const isTimelineGuide = guide.id === "beginner";
  const isHeroGuide = guide.id === "starter-heroes";

  const bossSections = guide.sections.filter((section) => bossArt(section.id) !== null);
  const sideSections = guide.sections.filter((section) => bossArt(section.id) === null);
  // الافتراضي أول بوس في الدليل (الأوفرلورد).
  const selectedBoss =
    bossSections.find((section) => section.id === bossId) ?? bossSections[0] ?? null;

  const timelineIds = stageIds;
  const timelineSections = guide.sections.filter((section) => timelineIds.includes(section.id));
  const timelineRest = guide.sections.filter((section) => !timelineIds.includes(section.id));
  const heroSections = guide.sections.filter((section) => heroArt(section.id) !== null);
  const heroIntro = guide.sections.filter((section) => heroArt(section.id) === null);

  // شريط الأقسام: في دليل الأهداف الكبيرة بيمسك الأقسام العامة بس (الأهداف الكبيرة ليهم صفهم
  // فوق)، وفي باقي الأدلة بيمسك كل قسم. اللابل من شارة القسم لو قصيرة،
  // وإلا من عنوانه — من غير أي نص جديد.
  const chipSections: GuideSection[] = isBossGuide ? sideSections : guide.sections;
  const chipItems = chipSections
    .map((section) => ({
      id: section.id,
      // الليبل القصير اللي بيفهم منه المستخدم القسم: الشارة لو مختصرة ومش شكل "دور · صعوبة"،
      // وإلا عنوان القسم نفسه (زي أسماء الأبطال).
      // أوقات المراحل («0:00–4:00») بتتعرض في RTL فبتتقلب لـ«4:00–0:00» لو
      // ماعزلناهاش — نفس عزل isolateGuideText اللي في بيل التوقيت جوه الكارت.
      label: isolateGuideText(
        section.badge && !section.badge.includes("·") && section.badge.length <= 14
          ? section.badge
          : localizedText(heroFromSlug(allHeroes, section.id)?.name, "") || section.title,
      ),
    }))
    // لو كارتين ليهم نفس الشارة (بعد تقسيم مرحلة)، الشيب بيظهر مرة واحدة
    // وبيوديك على أول كارت منهم.
    .filter((item, index, all) => all.findIndex((other) => other.label === item.label) === index);
  const chipIds = new Set(chipItems.map((item) => item.id));
  const activeChipId = activeId || chipItems[0]?.id || "";

  // الشريط اللي بيلزق فوق في الشاشة دي: صف الأهداف الكبيرة في دليل الأهداف الكبيرة، وشريط
  // الأقسام في باقي الأدلة (شريط واحد بس بيلزق عشان الشاشة ماتتزحمش).
  const pinnedHeight = () => (isBossGuide ? stripH.current : chipsHidden ? 0 : barH.current);

  const jumpTo = (id: string) => {
    const y = offsets.current[id];
    if (typeof y !== "number") return;
    scrollRef.current?.scrollTo({ y: Math.max(0, y - pinnedHeight() - 6), animated: true });
  };

  const selectSection = (id: string) => {
    setActiveId(id);
    jumpTo(id);
  };

  const onScroll = (event: { nativeEvent: { contentOffset: { y: number } } }) => {
    const y = event.nativeEvent.contentOffset.y;
    scrollY.current = y;
    if (!isBossGuide) {
      const dy = y - lastScrollY.current;
      // بعد أي تبديل للشريط بنطنّش اللي بعده: إخفاء الشريط بيقصّر المحتوى
      // فالـscroll بيتظبط ويرجع حدث بإشارة معاكسة، وكان الشريط يرجع لوحده في
      // آخر صفحة قصيرة. مفيش سماع غير لسكرول حقيقي بعد ما الحركة تهدى.
      const quiet = Date.now() - chipsToggleAt.current < 450;
      if (!quiet) {
        if (dy > 8 && y > 140 && !chipsHidden) {
          chipsToggleAt.current = Date.now();
          setChipsHidden(true);
        } else if (dy < -8 && chipsHidden) {
          chipsToggleAt.current = Date.now();
          setChipsHidden(false);
        }
      }
    }
    lastScrollY.current = y;
    const probe = y + pinnedHeight() + 28;
    let current = "";
    for (const section of guide.sections) {
      const top = offsets.current[section.id];
      if (typeof top !== "number") continue;
      if (top <= probe && chipIds.has(section.id)) current = section.id;
    }
    if (current && current !== activeId) setActiveId(current);
  };

  const selectBoss = (id: string) => {
    setBossId(id);
    // لو كان نازل تحت كارت البوس، بيرجع لكارت البوس تحت الشريط على طول.
    // الهدف من مكان الكارت نفسه (bossBodyY) مش من offsets[id]: القياس ده
    // بيتسجل للبوس المفتوح بس، فالبوس اللي لسه ماتفتحش كان النزول عليه
    // بيتخطّى بالكامل — الدوسة تبقى من غير أي أثر ظاهر وانت نازل في الصفحة،
    // وتبان شغالة بس بعد الخروج من الدليل والرجوع (وانت في أول الصفحة).
    setTimeout(() => {
      const target = bossJumpTarget(bossBodyY.current, stripH.current);
      if (target === null) return;
      if (shouldJumpToBoss(scrollY.current, target)) {
        scrollRef.current?.scrollTo({ y: target, animated: true });
      }
    }, 80);
  };

  const sectionAnchor = (id: string) => ({
    onLayout: (event: LayoutChangeEvent) => {
      offsets.current[id] = event.nativeEvent.layout.y;
    },
  });

  const sectionCard = (section: GuideSection) => (
    <View key={section.id} {...sectionAnchor(section.id)}>
      <SectionCard
        section={section}
        expanded={openId === section.id}
        onToggle={() => toggle(section.id)}
        withSource={guide.id === "pro-tips"}
      />
    </View>
  );

  // الروابط مابتظهرش للمستخدم: المرجع الكامل في بيانات الدليل (guide.sources)
  // بيفضل للتوثيق. اللي بيظهر اسم المصدر بس. والدليل اللي مابيسمّيش مصدره
  // مايجيلوش سطر خالص — «المصادر: مواقع موثوقة» سطر من غير اسم ومش بيفيد.
  const sourceNote = guide.sourceLabel ? (
    <Text key="sources" style={styles.sourceNote}>
      {`المصادر: ${guide.sourceLabel}`}
    </Text>
  ) : null;

  // شريط الأقسام بيتخفي ويظهر بـrender عادي، من غير أي Animated: على أندرويد
  // الـAnimated node اللي بيتحرك بـuseNativeDriver بيتقفل عليه native، وأي
  // أنيميشن JS بعد كده عليه بيرمي
  // «Attempting to run JS driven animation on animated node that has been moved
  // to "native" earlier» — وده اللي كان بيوقّع الشاشة في «الشاشة ما فتحتش».
  const chips = (
    <View key="chips" style={chipsHidden ? styles.chipsHidden : undefined}>
      <SectionChips
        items={chipItems}
        activeId={activeChipId}
        onSelect={selectSection}
        pinned={!isBossGuide}
        onHeight={(height) => {
          // وهو مخفي الحاوية بترجع ٠، وبنطنّش الصفر عشان ما نكتبش ارتفاع غلط
          // فوق الشريط اللي بيلزق.
          if (height > 0) barH.current = height;
        }}
      />
    </View>
  );

  const children: React.ReactNode[] = [<GuideHeader key="header" guide={guide} />];
  let stickyIndex = -1;

  if (isBossGuide) {
    const rulesSection = sideSections.find((section) => section.id === "rules") ?? null;
    const generalSections = sideSections.filter((section) => section.id !== "rules");

    children.push(chips);
    if (rulesSection) children.push(sectionCard(rulesSection));

    stickyIndex = children.length;
    children.push(
      <BossStrip
        key="boss-strip"
        sections={bossSections}
        selectedId={selectedBoss?.id ?? ""}
        onSelect={selectBoss}
        onHeight={(height) => {
          stripH.current = height;
        }}
      />,
    );

    children.push(
      <View
        key="boss-body"
        onLayout={(event) => {
          const y = event.nativeEvent.layout.y;
          bossBodyY.current = y;
          // بنسجل قياس البوس المفتوح كمان، عشان أي حساب تاني بيقرا offsets.
          if (selectedBoss) offsets.current[selectedBoss.id] = y;
        }}
      >
        {selectedBoss ? (
          <BossCard section={selectedBoss} />
        ) : (
          <Text style={styles.emptyText}>لا توجد أهداف كبيرة في هذا الدليل.</Text>
        )}
      </View>,
    );

    generalSections.forEach((section) => children.push(sectionCard(section)));
    children.push(sourceNote);
  } else if (isTimelineGuide) {
    stickyIndex = children.length;
    children.push(chips);

    const prepSections = timelineRest.filter((section) => section.id === "prep");
    prepSections.forEach((section) => children.push(sectionCard(section)));

    children.push(
      <View
        key="timeline"
        onLayout={(event) => {
          timelineTop.current = event.nativeEvent.layout.y;
          Object.entries(timelineY.current).forEach(([id, y]) => {
            offsets.current[id] = timelineTop.current + y;
          });
        }}
      >
        {timelineSections.map((section, index) => (
          <TimelineNode
            key={section.id}
            section={section}
            index={index}
            last={index === timelineSections.length - 1}
            onAnchor={(y) => {
              timelineY.current[section.id] = y;
              offsets.current[section.id] = timelineTop.current + y;
            }}
          />
        ))}
      </View>,
    );

    timelineRest
      .filter((section) => section.id !== "prep")
      .forEach((section) => children.push(sectionCard(section)));
    children.push(sourceNote);
  } else if (isHeroGuide) {
    stickyIndex = children.length;
    children.push(chips);

    heroIntro.forEach((section) => children.push(sectionCard(section)));

    children.push(
      <View
        key="hero-grid"
        style={styles.heroGrid}
        onLayout={(event) => {
          gridTop.current = event.nativeEvent.layout.y;
          Object.entries(gridY.current).forEach(([id, y]) => {
            offsets.current[id] = gridTop.current + y;
          });
        }}
      >
        {heroSections.map((section) => (
          <HeroCard
            key={section.id}
            section={section}
            hero={heroFromSlug(allHeroes, section.id)}
            onAnchor={(y) => {
              gridY.current[section.id] = y;
              offsets.current[section.id] = gridTop.current + y;
            }}
            onPress={() =>
              navigation.navigate("HeroGuide", { guideId: guide.id, heroId: section.id })
            }
          />
        ))}
      </View>,
    );
    children.push(sourceNote);
  } else {
    // أي دليل تاني (زي «نصايح المحترفين»): نفس الشكل العام — شريط أقسام
    // بيلزق، وبعده الأقسام ككروت قابلة للفتح، مهما كان عددها.
    stickyIndex = children.length;
    children.push(chips);
    guide.sections.forEach((section) => children.push(sectionCard(section)));
    children.push(sourceNote);
  }

  return (
    <ScreenContainer edges={["left", "right", "bottom"]}>
      <CustomHeader title="دليل اللاعب" canGoBack />
      <ScrollView
        ref={scrollRef}
        stickyHeaderIndices={stickyIndex >= 0 ? [stickyIndex] : undefined}
        onScroll={onScroll}
        scrollEventThrottle={16}
        contentContainerStyle={{
          paddingHorizontal: 15,
          paddingTop: SPACING.sm,
          paddingBottom: 40,
          gap: 15,
        }}
      >
        {children}
      </ScrollView>
    </ScreenContainer>
  );
}

const createStyles = (theme: ThemeColors) =>
  StyleSheet.create({
    chipsHidden: { height: 0, overflow: "hidden" },
    emptyWrap: { flex: 1, alignItems: "center", justifyContent: "center", padding: 24 },
    emptyText: {
      fontFamily: APP_FONT.regular,
      fontSize: TYPE.label,
      color: theme.textSecondary,
      writingDirection: "rtl",
      textAlign: "center",
    },
    stack: { gap: 10, marginTop: 12 },
    headerCard: {
      backgroundColor: theme.card,
      borderRadius: RADIUS.xl,
      borderWidth: BORDER.hairline,
      borderColor: theme.goldHairline,
      overflow: "hidden",
    },
    heroBand: { height: HERO_HEIGHT, backgroundColor: theme.backgroundSecondary },
    heroBandImage: { width: "100%", height: "100%" },
    heroScrim: { ...StyleSheet.absoluteFillObject },
    headerText: { paddingHorizontal: 13, paddingBottom: 13, marginTop: -10 },
    title: {
      fontFamily: APP_FONT.bold,
      fontSize: 21,
      lineHeight: 30,
      color: theme.textPrimary,
      writingDirection: "rtl",
      textAlign: "right",
    },
    subtitle: {
      fontFamily: APP_FONT.regular,
      fontSize: TYPE.label,
      lineHeight: 21,
      color: theme.textSecondary,
      writingDirection: "rtl",
      textAlign: "right",
      marginTop: 4,
    },
    chips: { flexDirection: "row-reverse", flexWrap: "wrap", gap: 6, marginTop: 10 },
    chip: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: 4,
      paddingHorizontal: 8,
      paddingVertical: 3,
      borderRadius: RADIUS.pill,
      borderWidth: BORDER.hairline,
      borderColor: theme.goldHairline,
      backgroundColor: theme.goldWash,
    },
    chipText: {
      fontFamily: APP_FONT.regular,
      fontSize: TYPE.caption,
      color: theme.primary,
      writingDirection: "rtl",
    },

    // ---- كارت قسم عادي ----
    section: {
      backgroundColor: theme.card,
      borderRadius: RADIUS.card,
      borderWidth: BORDER.hairline,
      borderColor: theme.goldHairline,
      overflow: "hidden",
    },
    sectionOpen: { borderColor: theme.goldBorder },
    sectionHead: {
      minHeight: 48,
      paddingHorizontal: 12,
      paddingVertical: 10,
      flexDirection: "row-reverse",
      alignItems: "center",
      justifyContent: "space-between",
      gap: 10,
    },
    sectionTitleBlock: { flex: 1, alignItems: "flex-end", gap: 5 },
    sectionBadge: {
      paddingHorizontal: 7,
      paddingVertical: 1,
      borderRadius: RADIUS.pill,
      borderWidth: BORDER.hairline,
      borderColor: theme.goldHairline,
      backgroundColor: theme.goldWash,
    },
    sectionBadgeText: {
      fontFamily: APP_FONT.regular,
      fontSize: 9.5,
      color: theme.primary,
      writingDirection: "rtl",
    },
    sectionTitle: {
      fontFamily: APP_FONT.semibold,
      fontSize: 14,
      lineHeight: 22,
      color: theme.textPrimary,
      writingDirection: "rtl",
      textAlign: "right",
    },
    sectionBody: {
      paddingHorizontal: 12,
      paddingBottom: 12,
      borderTopWidth: BORDER.hairline,
      borderTopColor: theme.separator,
      backgroundColor: theme.backgroundSecondary,
    },
    sectionTeaser: {
      fontFamily: APP_FONT.regular,
      fontSize: 11.5,
      lineHeight: 17,
      color: theme.textMuted,
      textAlign: "right",
      writingDirection: "rtl",
      paddingHorizontal: 12,
      paddingBottom: 10,
      marginTop: -2,
    },
    stageMark: {
      minWidth: 24,
      height: 22,
      paddingHorizontal: 5,
      borderRadius: 6,
      borderWidth: BORDER.hairline,
      borderColor: theme.goldBorder,
      backgroundColor: theme.goldWash,
      alignItems: "center",
      justifyContent: "center",
    },
    stageMarkText: {
      fontFamily: APP_FONT.bold,
      fontSize: 10.5,
      lineHeight: 14,
      color: theme.primary,
    },
    sectionIntro: {
      fontFamily: APP_FONT.regular,
      fontSize: 12.5,
      lineHeight: 21,
      color: theme.textSecondary,
      writingDirection: "rtl",
      textAlign: "right",
      paddingTop: 10,
    },

    // ---- سطر عنصر ----
    itemRow: {
      flexDirection: "row-reverse",
      alignItems: "flex-start",
      gap: 8,
      paddingTop: 10,
      marginTop: 10,
      borderTopWidth: BORDER.hairline,
      borderTopColor: theme.separator,
    },
    itemRowFirst: { borderTopWidth: 0, marginTop: 0 },
    itemIcon: {
      width: 22,
      height: 22,
      borderRadius: RADIUS.pill,
      borderWidth: BORDER.hairline,
      borderColor: theme.goldHairline,
      backgroundColor: theme.goldWash,
      alignItems: "center",
      justifyContent: "center",
      marginTop: 1,
    },
    /** نقطة ذهبية صغيرة للعناصر اللي ملهاش أيقونة — مش حلقة فاضية. */
    itemDot: { width: 5, height: 5, borderRadius: RADIUS.pill, backgroundColor: theme.primary },
    itemTextBlock: { flex: 1, alignItems: "flex-end" },
    itemLabel: {
      fontFamily: APP_FONT.bold,
      fontSize: 13.5,
      lineHeight: 21,
      color: theme.textPrimary,
      writingDirection: "rtl",
      textAlign: "right",
    },
    itemText: {
      fontFamily: APP_FONT.regular,
      fontSize: 13.5,
      lineHeight: 22,
      color: theme.textBody,
      writingDirection: "rtl",
      textAlign: "right",
      marginTop: 2,
    },
    itemSource: {
      fontFamily: APP_FONT.regular,
      fontSize: 10.5,
      lineHeight: 17,
      color: theme.textMuted,
      textAlign: "right",
      writingDirection: "rtl",
      marginTop: 3,
    },

    // ---- شريط اختيار البوس (بيلزق فوق) ----
    strip: {
      marginHorizontal: -15,
      paddingHorizontal: 15,
      paddingTop: 9,
      paddingBottom: 9,
      backgroundColor: theme.background,
      borderBottomWidth: BORDER.hairline,
      borderBottomColor: theme.separator,
    },
    stripRow: { flexDirection: "row-reverse", alignItems: "flex-start", gap: 6 },
    stripItem: {
      flex: 1,
      alignItems: "center",
      paddingVertical: 4,
      paddingHorizontal: 3,
      borderRadius: RADIUS.chip,
      borderWidth: BORDER.hairline,
      borderColor: "transparent",
    },
    stripItemActive: { backgroundColor: theme.goldWash, borderColor: theme.goldBorder },
    stripThumb: {
      width: "100%",
      height: 42,
      borderRadius: RADIUS.sm,
      borderWidth: BORDER.hairline,
      borderColor: theme.goldHairline,
      overflow: "hidden",
      backgroundColor: theme.backgroundSecondary,
    },
    stripThumbActive: { borderWidth: 2, borderColor: theme.primary },
    stripImage: { width: "100%", height: "100%" },
    stripTime: {
      marginTop: 4,
      fontFamily: APP_FONT.semibold,
      fontSize: 10.5,
      lineHeight: 15,
      color: theme.textSecondary,
      writingDirection: "ltr",
      textAlign: "center",
    },
    stripTimeActive: { color: theme.primary },

    // ---- كارت البوس المختار ----
    bossCard: {
      backgroundColor: theme.card,
      borderRadius: RADIUS.xl,
      borderWidth: BORDER.hairline,
      borderColor: theme.goldBorder,
      overflow: "hidden",
    },
    bossBanner: {
      height: BOSS_BANNER,
      backgroundColor: theme.backgroundSecondary,
      justifyContent: "flex-end",
    },
    bossImage: { ...StyleSheet.absoluteFillObject, width: "100%", height: "100%" },
    bossScrim: { ...StyleSheet.absoluteFillObject },
    bossTitle: {
      fontFamily: APP_FONT.bold,
      fontSize: 19,
      lineHeight: 27,
      color: theme.onImageBright,
      writingDirection: "rtl",
      textAlign: "right",
      paddingHorizontal: 12,
      paddingBottom: 6,
      textShadowColor: theme.textShadowInk,
      textShadowOffset: { width: 0, height: 1 },
      textShadowRadius: 8,
    },
    bossMeta: {
      flexDirection: "row-reverse",
      flexWrap: "wrap",
      gap: 6,
      paddingHorizontal: 12,
      paddingTop: 10,
    },
    bossChip: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: 4,
      paddingHorizontal: 8,
      paddingVertical: 3,
      borderRadius: RADIUS.pill,
      borderWidth: BORDER.hairline,
      borderColor: theme.goldHairline,
      backgroundColor: theme.goldWash,
    },
    bossChipText: {
      fontFamily: APP_FONT.regular,
      fontSize: TYPE.caption,
      color: theme.primary,
      writingDirection: "rtl",
    },
    bossIntro: {
      fontFamily: APP_FONT.regular,
      fontSize: 12.5,
      lineHeight: 21,
      color: theme.textSecondary,
      writingDirection: "rtl",
      textAlign: "right",
      paddingTop: 10,
    },
    bossBody: {
      paddingHorizontal: 12,
      paddingBottom: 12,
      paddingTop: 0,
      backgroundColor: theme.backgroundSecondary,
    },

    // ---- تايم لاين ----
    timeline: { gap: 0 },
    timelineRow: { flexDirection: "row-reverse", alignItems: "stretch" },
    rail: { width: 22, alignItems: "center" },
    railDot: {
      width: 11,
      height: 11,
      borderRadius: RADIUS.pill,
      backgroundColor: theme.primary,
      borderWidth: 2,
      borderColor: theme.goldWash,
      marginTop: 16,
    },
    railLine: {
      flex: 1,
      width: BORDER.hairline * 2,
      backgroundColor: theme.goldHairline,
      marginTop: 2,
    },
    timelineCard: {
      flex: 1,
      marginBottom: 10,
      backgroundColor: theme.card,
      borderRadius: RADIUS.card,
      borderWidth: BORDER.hairline,
      borderColor: theme.goldHairline,
      overflow: "hidden",
    },
    timelineHead: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: 8,
      paddingHorizontal: 12,
      paddingTop: 10,
      paddingBottom: 8,
      backgroundColor: theme.surfaceElevated,
    },
    timePill: {
      paddingHorizontal: 8,
      paddingVertical: 2,
      borderRadius: RADIUS.pill,
      borderWidth: BORDER.hairline,
      borderColor: theme.goldBorder,
      backgroundColor: theme.goldWash,
    },
    timePillText: {
      fontFamily: APP_FONT.semibold,
      fontSize: 10.5,
      color: theme.primary,
      writingDirection: "rtl",
    },
    timelineTitle: {
      flex: 1,
      fontFamily: APP_FONT.bold,
      fontSize: 14,
      lineHeight: 22,
      color: theme.textPrimary,
      writingDirection: "rtl",
      textAlign: "right",
    },
    timelineBody: {
      paddingHorizontal: 12,
      paddingBottom: 12,
      borderTopWidth: BORDER.hairline,
      borderTopColor: theme.separator,
      backgroundColor: theme.backgroundSecondary,
    },

    // ---- جريد الأبطال ----
    heroGrid: { flexDirection: "row-reverse", flexWrap: "wrap", marginHorizontal: -4 },
    heroCard: {
      width: "50%",
      padding: 4,
    },
    heroBanner: {
      height: 96,
      borderRadius: RADIUS.card,
      borderWidth: BORDER.hairline,
      borderColor: theme.goldHairline,
      overflow: "hidden",
      backgroundColor: theme.backgroundSecondary,
      justifyContent: "flex-end",
    },
    heroImage: { ...StyleSheet.absoluteFillObject, width: "100%", height: "100%" },
    heroNameEn: {
      fontFamily: APP_FONT.regular,
      fontSize: 8.5,
      color: theme.onImageBright,
      opacity: 0.72,
    },
    heroName: {
      fontFamily: APP_FONT.bold,
      fontSize: 13,
      color: theme.onImageBright,
      writingDirection: "rtl",
      textAlign: "right",
      paddingHorizontal: 9,
      paddingBottom: 6,
      textShadowColor: theme.textShadowInk,
      textShadowOffset: { width: 0, height: 1 },
      textShadowRadius: 6,
    },
    heroFoot: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: 4,
      paddingHorizontal: 4,
      paddingTop: 5,
    },
    heroBadge: {
      paddingHorizontal: 6,
      paddingVertical: 1,
      borderRadius: RADIUS.pill,
      borderWidth: BORDER.hairline,
      borderColor: theme.goldHairline,
      backgroundColor: theme.goldWash,
    },
    heroBadgeText: {
      fontFamily: APP_FONT.regular,
      fontSize: 9,
      color: theme.primary,
      writingDirection: "rtl",
    },
    heroLevel: {
      paddingHorizontal: 6,
      paddingVertical: 1,
      borderRadius: RADIUS.pill,
      backgroundColor: theme.surfaceElevated,
    },
    heroLevelText: {
      fontFamily: APP_FONT.regular,
      fontSize: 9,
      color: theme.textMuted,
      writingDirection: "ltr",
    },
    heroChevron: { marginRight: "auto" },

    sourceNote: {
      fontFamily: APP_FONT.regular,
      fontSize: 9.5,
      lineHeight: 15,
      color: theme.textMuted,
      textAlign: "center",
      writingDirection: "rtl",
      marginTop: 12,
    },
  });

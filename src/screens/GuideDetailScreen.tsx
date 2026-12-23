// src/screens/GuideDetailScreen.tsx
//
// الشاشة التفصيلية لدليل واحد. كل دليل ليه تخطيطه اللي يناسب محتواه بدل ما
// التلاتة يبقوا نفس قالب النصوص الطويل:
//
//  • البوسز: كارت لكل بوس بصورة كبيرة، توقيت ظهوره رقم كبير، وعناصره (مكانه،
//    بيديك إيه، إمتى تحاربه…) صفوف بأيقونة صغيرة. قواعد الأهداف والميكانيكا
//    والأخطاء بتفضل كروت قابلة للفتح عشان الصفحة ماتبقاش طويلة.
//  • المبتدئين: تايم لاين عمودي للماتش من 0 لـ20 دقيقة، كل مرحلة نقطة على
//    الخط بعنوان ووقت، والتفاصيل تحتها. الاقتصاد والأدوار والقرارات بعد الخط.
//  • أبطال تبدأ بيهم: جريد كروت بصور الأبطال والمسار كشارة، والكارت بيفتح
//    صفحة البطل بتفاصيله.
//
// الألوان والراديوس والمسافات من توكنز الثيم، والمحتوى كله من ملف الـJSON.

import React, { useMemo, useRef, useState } from "react";
import { Image, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { Ionicons } from "@expo/vector-icons";
import { useNavigation, useRoute } from "@react-navigation/native";
import ScreenContainer from "../components/shared/ScreenContainer";
import { useTheme } from "../context/ThemeContext";
import { ThemeColors } from "../theme/theme";
import { APP_FONT, TYPE } from "../theme/typography";
import { BORDER, RADIUS, SPACING } from "../theme/layout";
import { AppNavigationProp } from "../navigation/types";
import { useGuideContent } from "../hooks/useGuideContent";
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

const HERO_HEIGHT = 168;
const BOSS_BANNER = 104;

type IconName = React.ComponentProps<typeof Ionicons>["name"];

/** أيقونة صغيرة لكل نوع عنصر — من غير نقاط جافة. */
function iconForLabel(label: string): IconName {
  if (/last hit/i.test(label)) return "cash-outline";
  if (/ليفل/.test(label)) return "trending-up-outline";
  if (/River|Sprite/i.test(label)) return "water-outline";
  if (/Warp/i.test(label)) return "navigate-outline";
  if (/حماية|البرج|الأبراج|الباليس/.test(label)) return "shield-outline";
  if (/البفات/.test(label)) return "leaf-outline";
  if (/اقتصاد|جولد|Gold|Firehawk/i.test(label)) return "cash-outline";
  if (/أدوار|المسار|الروتيت|التبديل/.test(label)) return "map-outline";
  if (/إعدادات|البينجات|الكاميرا|الميني ماب|الفريم|الإشعارات|التصويب/.test(label)) return "settings-outline";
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
  return "ellipse-outline";
}

/** سطر عنصر: أيقونة + ليبل غامق + النص تحته. */
function ItemRow({ item, first }: { item: { label: string; text: string }; first: boolean }) {
  const { theme } = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);
  return (
    <View style={[styles.itemRow, first ? styles.itemRowFirst : null]}>
      <View style={styles.itemIcon}>
        <Ionicons name={iconForLabel(item.label)} size={13} color={theme.primary} />
      </View>
      <View style={styles.itemTextBlock}>
        {item.label ? (
          <Text style={styles.itemLabel}>{isolateGuideText(item.label)}</Text>
        ) : null}
        {item.text ? <Text style={styles.itemText}>{isolateGuideText(item.text)}</Text> : null}
      </View>
    </View>
  );
}

/** كارت قسم عادي (أكورديون) — للقواعد والأخطاء والأقسام النصية. */
function SectionCard({
  section,
  expanded,
  onToggle,
}: {
  section: GuideSection;
  expanded: boolean;
  onToggle: () => void;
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

      {expanded ? (
        <View style={styles.sectionBody}>
          {section.intro ? (
            <Text style={styles.sectionIntro}>{isolateGuideText(section.intro)}</Text>
          ) : null}
          {section.items.map((item, index) => (
            <ItemRow key={`${section.id}-item-${index}`} item={item} first={index === 0 && !section.intro} />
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
                <Text style={[styles.stripTime, active ? styles.stripTimeActive : null]}>{spawn}</Text>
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
function TimelineNode({ section, last }: { section: GuideSection; last: boolean }) {
  const { theme } = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);
  const [title, ...rest] = section.title.split(":");
  const heading = rest.length > 0 ? rest.join(":").trim() : title.trim();
  const time = section.badge;

  return (
    <View style={styles.timelineRow}>
      <View style={styles.rail}>
        <View style={styles.railDot} />
        {!last ? <View style={styles.railLine} /> : null}
      </View>
      <View style={styles.timelineCard}>
        <View style={styles.timelineHead}>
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
function HeroCard({ section, onPress }: { section: GuideSection; onPress: () => void }) {
  const { theme } = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);
  const art = heroArt(section.id);
  const [role, difficulty] = section.badge.split("·").map((part) => part.trim());

  return (
    <Pressable style={styles.heroCard} onPress={onPress} accessibilityRole="button" accessibilityLabel={section.title}>
      <View style={styles.heroBanner}>
        {art ? <Image source={art} style={styles.heroImage} resizeMode="cover" /> : null}
        <LinearGradient
          pointerEvents="none"
          colors={["transparent", "rgba(0,0,0,0.82)"]}
          locations={[0.35, 1]}
          style={styles.heroScrim}
        />
        <Text style={styles.heroName}>{section.title}</Text>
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
          colors={["transparent", theme.card]}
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
  const guide = guideById(content, guideId);

  const [openId, setOpenId] = useState<string>("");
  const [bossId, setBossId] = useState<string>("");
  // مقاسات الشريط والكارت للـsticky: عشان لما تبدّل بوس وانت نازل تحت،
  // الشاشة ترجع لكارت البوس الجديد من غير سكرول يدوي.
  const scrollRef = useRef<ScrollView | null>(null);
  const scrollY = useRef(0);
  const bodyY = useRef(0);
  const stripH = useRef(0);

  if (!guide) {
    return (
      <ScreenContainer edges={["left", "right", "bottom"]}>
        <View style={styles.emptyWrap}>
          <Text style={styles.emptyText}>الدليل ده مش موجود.</Text>
        </View>
      </ScreenContainer>
    );
  }

  const toggle = (id: string) => setOpenId((current) => (current === id ? "" : id));
  const sourceHosts = Array.from(
    new Set(
      guide.sources
        .map((url) => url.replace(/^https?:\/\//, "").split("/")[0])
        .filter((host) => host.length > 0),
    ),
  );

  const isBossGuide = guide.id === "bosses";
  const isTimelineGuide = guide.id === "beginner";
  const isHeroGuide = guide.id === "starter-heroes";

  const bossSections = guide.sections.filter((s) => bossArt(s.id) !== null);
  const sideSections = guide.sections.filter((s) => bossArt(s.id) === null);

  const timelineIds = ["early", "mid", "late", "endgame"];
  const timelineSections = guide.sections.filter((s) => timelineIds.includes(s.id));
  const otherSections = guide.sections.filter((s) => !timelineIds.includes(s.id));

  const heroSections = guide.sections.filter((s) => heroArt(s.id) !== null);
  const heroIntro = guide.sections.filter((s) => heroArt(s.id) === null);

  // ---- دليل البوسز: شريط اختيار ثابت فوق + كارت البوس المختار تحته ----
  const rulesSection = sideSections.find((section) => section.id === "rules") ?? null;
  // الافتراضي أول بوس في الدليل (الأوفرلورد).
  const selectedBoss = bossSections.find((section) => section.id === bossId) ?? bossSections[0] ?? null;

  const selectBoss = (id: string) => {
    setBossId(id);
    const target = Math.max(0, bodyY.current - stripH.current);
    if (scrollY.current > target + 1) scrollRef.current?.scrollTo({ y: target, animated: true });
  };

  if (isBossGuide) {
    const bossChildren: React.ReactNode[] = [<GuideHeader key="guide-header" guide={guide} />];

    if (rulesSection) {
      bossChildren.push(
        <SectionCard
          key={rulesSection.id}
          section={rulesSection}
          expanded={openId === rulesSection.id}
          onToggle={() => toggle(rulesSection.id)}
        />,
      );
    }

    bossChildren.push(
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
    const stripIndex = bossChildren.length - 1;

    bossChildren.push(
      <View
        key="boss-body"
        style={styles.stack}
        onLayout={(event) => {
          bodyY.current = event.nativeEvent.layout.y;
        }}
      >
        {selectedBoss ? (
          <BossCard section={selectedBoss} />
        ) : (
          <Text style={styles.emptyText}>مفيش بوسز في الدليل ده.</Text>
        )}
        {sideSections
          .filter((section) => section.id !== "rules")
          .map((section) => (
            <SectionCard
              key={section.id}
              section={section}
              expanded={openId === section.id}
              onToggle={() => toggle(section.id)}
            />
          ))}
      </View>,
    );

    bossChildren.push(
      <Text key="sources" style={styles.sourceNote}>
        {sourceHosts.length > 0
          ? `المحتوى مبني على مراجع ${sourceHosts.join(" و ")}`
          : "المحتوى مبني على مراجع اللعبة الرسمية"}
      </Text>,
    );

    return (
      <ScreenContainer edges={["left", "right", "bottom"]}>
        <ScrollView
          ref={scrollRef}
          stickyHeaderIndices={[stripIndex]}
          onScroll={(event) => {
            scrollY.current = event.nativeEvent.contentOffset.y;
          }}
          scrollEventThrottle={16}
          contentContainerStyle={{ paddingHorizontal: 15, paddingTop: SPACING.sm, paddingBottom: 40 }}
        >
          {bossChildren}
        </ScrollView>
      </ScreenContainer>
    );
  }

  return (
    <ScreenContainer edges={["left", "right", "bottom"]}>
      <ScrollView
        contentContainerStyle={{ paddingHorizontal: 15, paddingTop: SPACING.sm, paddingBottom: 40 }}
      >
        <GuideHeader guide={guide} />

        {isTimelineGuide ? (
          <View style={styles.stack}>
            {otherSections
              .filter((section) => section.id === "prep")
              .map((section) => (
                <SectionCard
                  key={section.id}
                  section={section}
                  expanded={openId === section.id}
                  onToggle={() => toggle(section.id)}
                />
              ))}
            <View style={styles.timeline}>
              {timelineSections.map((section, index) => (
                <TimelineNode
                  key={section.id}
                  section={section}
                  last={index === timelineSections.length - 1}
                />
              ))}
            </View>
            {otherSections
              .filter((section) => section.id !== "prep")
              .map((section) => (
                <SectionCard
                  key={section.id}
                  section={section}
                  expanded={openId === section.id}
                  onToggle={() => toggle(section.id)}
                />
              ))}
          </View>
        ) : null}

        {isHeroGuide ? (
          <View style={styles.stack}>
            {heroIntro.map((section) => (
              <SectionCard
                key={section.id}
                section={section}
                expanded={openId === section.id}
                onToggle={() => toggle(section.id)}
              />
            ))}
            <View style={styles.heroGrid}>
              {heroSections.map((section) => (
                <HeroCard
                  key={section.id}
                  section={section}
                  onPress={() =>
                    navigation.navigate("HeroGuide", { guideId: guide.id, heroId: section.id })
                  }
                />
              ))}
            </View>
          </View>
        ) : null}

        {!isBossGuide && !isTimelineGuide && !isHeroGuide ? (
          <View style={styles.stack}>
            {guide.sections.map((section) => (
              <SectionCard
                key={section.id}
                section={section}
                expanded={openId === section.id}
                onToggle={() => toggle(section.id)}
              />
            ))}
          </View>
        ) : null}

        <Text style={styles.sourceNote}>
          {sourceHosts.length > 0
            ? `المحتوى مبني على مراجع ${sourceHosts.join(" و ")}`
            : "المحتوى مبني على مراجع اللعبة الرسمية"}
        </Text>
      </ScrollView>
    </ScreenContainer>
  );
}

const createStyles = (theme: ThemeColors) =>
  StyleSheet.create({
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
    itemTextBlock: { flex: 1, alignItems: "flex-end" },
    itemLabel: {
      fontFamily: APP_FONT.bold,
      fontSize: 12.5,
      lineHeight: 20,
      color: theme.textPrimary,
      writingDirection: "rtl",
      textAlign: "right",
    },
    itemText: {
      fontFamily: APP_FONT.regular,
      fontSize: 12.5,
      lineHeight: 21,
      color: theme.textSecondary,
      writingDirection: "rtl",
      textAlign: "right",
      marginTop: 2,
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
    railLine: { flex: 1, width: BORDER.hairline * 2, backgroundColor: theme.goldHairline, marginTop: 2 },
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
    heroName: {
      fontFamily: APP_FONT.bold,
      fontSize: 13,
      color: theme.onImageBright,
      writingDirection: "ltr",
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

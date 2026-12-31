// src/screens/AboutScreen.tsx
//
// «عن التطبيق» كشرح للتطبيق للي بيستخدمه — مش دليل تشغيل. كارت تعريفي فوق،
// وبعده أقسام مطوية (CollapsibleSection) كل واحد سؤال بيفهمه المستخدم: إيه
// اللي بيتنزّل على جهازه، إيه اللي محتاج نت، وإزاي يبلّغ عن حاجة غلط.

import React, { useEffect, useMemo, useState } from "react";
import { ScrollView, StyleSheet, Text, TouchableOpacity, View } from "react-native";
import * as Updates from "expo-updates";
import { Ionicons } from "@expo/vector-icons";
import { useNavigation } from "@react-navigation/native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useTheme } from "../context/ThemeContext";
import { ThemeColors } from "../theme/theme";
import { APP_FONT, TYPE } from "../theme/typography";
import { BORDER, RADIUS, SPACING } from "../theme/layout";
import AppLogo from "../components/shared/AppLogo";
import CustomHeader from "../components/shared/CustomHeader";
import CollapsibleSection from "../components/shared/CollapsibleSection";
import Constants from "expo-constants";
import { APP_VERSION as nativeVersion } from "../lib/appVersion";
import { LAST_UPDATE_NAME } from "../lib/releaseNotes";
import { shareApp } from "../share/shareApp";
import {
  applyUpdateNow,
  getLastUpdateCheckAt,
  getOtaStatus,
  runUpdateCycle,
  subscribeOtaStatus,
  type OtaStatus,
} from "../lib/otaUpdate";

// الإصدار بيتقرا من app.json نفسه بدل ما يتكتب هنا — النسخة دي كانت بتفضل
// 1.0.1 بعد ما التطبيق بقى 1.0.2، وده بيخلي الشاشة تقول رقم غلط.
// الرقم من النسخة المثبتة نفسها (expo-application) ولو مش متاحة بنرجع لإعدادات
// البندل — عشان ما نعرضش رقم قديم زي 1.0.1 على نسخة 1.0.3.
const APP_VERSION = nativeVersion ?? Constants.expoConfig?.version ?? "—";

/**
 * أول ٨ حروف من update id بتاع expo-updates — دليل حقيقي على النسخة اللي
 * شغالة فعلًا. null معناها باندل مدمج في الـAPK (فتحة أولى أو نسخة dev).
 */
const UPDATE_ID = Updates.updateId ? Updates.updateId.slice(0, 8) : null;

/** وقت آخر فحص بشكل مقروء: «٢:٢٨ م» أو «لم يحدث بعد». */
function formatCheckTime(ms: number | null): string {
  if (!ms) return "لم يحدث بعد";
  const date = new Date(ms);
  const hours24 = date.getHours();
  const minutes = String(date.getMinutes()).padStart(2, "0");
  const suffix = hours24 < 12 ? "ص" : "م";
  const hours = hours24 % 12 === 0 ? 12 : hours24 % 12;
  return `${hours}:${minutes} ${suffix}`;
}

// الروابط القانونية كانت شاشات موجودة بس مفيش طريق ليها من هنا، فالصفحة دي
// بقت المدخل الطبيعي لها.
const LINKS: { key: string; label: string; icon: keyof typeof Ionicons.glyphMap; route: string }[] =
  [
    {
      key: "privacy",
      label: "سياسة الخصوصية",
      icon: "lock-closed-outline",
      route: "PrivacyPolicy",
    },
    {
      key: "terms",
      label: "شروط الاستخدام",
      icon: "document-text-outline",
      route: "TermsOfService",
    },
    { key: "contact", label: "تواصل معنا", icon: "chatbubbles-outline", route: "Contact" },
  ];

type Section = {
  key: string;
  title: string;
  icon: keyof typeof Ionicons.glyphMap;
  tint: (theme: ThemeColors) => string;
  lines: string[];
};

// كل قسم سؤال واحد بيفهمه المستخدم، وجوابه سطور قصيرة — مش فقرات.
const SECTIONS: Section[] = [
  {
    key: "offline",
    title: "ما الذي يُنزَّل على جهازك؟",
    icon: "cloud-download-outline",
    tint: (theme) => theme.primary,
    lines: [
      "الأبطال: الأسماء والأدوار والمسارات والتير.",
      "المعدات والتعويذات والأركانا والشعارات.",
      "أكواد الاسترداد، وكروت أقسام الرئيسية.",
      "يُنزَّل مرة واحدة، وإذا تغيّر على الخادم يُنزَّل الجديد ويُحذف القديم تلقائيًا.",
    ],
  },
  {
    key: "online",
    title: "ما الذي يحتاج إنترنت في كل مرة؟",
    icon: "wifi-outline",
    tint: (theme) => theme.info,
    lines: [
      "شات الفرق: الرسايل لحظية بطبعها.",
      "الردود والتعليقات على البوستات.",
      "الأزياء (الاسكنات) وصور الأبطال الكبيرة.",
      "لا تُخزَّن عن قصد: فلو خُزِّنت لاستهلكت مساحة الجهاز.",
    ],
  },
  {
    key: "heroes",
    title: "صفحة البطل",
    icon: "people-outline",
    tint: (theme) => theme.primary,
    lines: [
      "مهاراته وقصته وبيلداته وتيرّه.",
      "تُنزَّل التفاصيل بمجرد أن تفتح البطل، ثم تبقى على جهازك.",
    ],
  },
  {
    key: "compare",
    title: "مقارنة البيلد",
    icon: "git-compare-outline",
    tint: (theme) => theme.success,
    lines: [
      "اختار 6 معدات لكل بيلد، وشوف الفرق في الخصائص والتكلفة الكلية.",
      "الخانة الفارغة فيها «+» تفتح قائمة المعدات مباشرة.",
    ],
  },
  {
    key: "tier",
    title: "تير ليست",
    icon: "podium-outline",
    tint: (theme) => theme.goldBright,
    lines: ["ترتيب الأبطال في الموسم الحالي.", "يتحدث مع كل تعديل دون أن تفعل شيئًا."],
  },
  {
    key: "codes",
    title: "أكواد الاسترداد",
    icon: "gift-outline",
    tint: (theme) => theme.primary,
    lines: ["الأكواد التي ما زالت تعمل فقط.", "الكود الذي ينتهي يُحذف من القائمة تلقائيًا."],
  },
  {
    key: "account",
    title: "حسابك وبياناتك",
    icon: "person-circle-outline",
    tint: (theme) => theme.info,
    lines: [
      "الملف والفريق والمفضلة بتتحفظ على حسابك وبتتزامن.",
      "تقدر تطلب نسخة من بياناتك أو تحذف حسابك من «تواصل معنا».",
    ],
  },
  {
    key: "unofficial",
    title: "تطبيق غير رسمي",
    icon: "shield-checkmark-outline",
    tint: (theme) => theme.textMuted,
    lines: [
      // بيبدأ بعربي مش بـ«HOK Hub»: السطر اللي بيبدأ بحروف لاتينية بياخد
      // اتجاه LTR في الـbidi فيتقلب معناه. والأسماء اللاتينية معزولة بـU+2066/2069
      // (LTR isolate) عشان تفضل في مكانها جوه الجملة العربية.
      "التطبيق من صنع المعجبين، وغير تابع لـ \u2066Tencent\u2069 ولا \u2066TiMi\u2069 ولا \u2066Level Infinite\u2069.",
      "أسماء اللعبة وشعاراتها وعلاماتها التجارية ملك أصحابها.",
    ],
  },
];

export default function AboutScreen() {
  const { theme } = useTheme();
  // الزرار ده بيستخدم نفس دورة التحديث المشتركة (otaUpdate) اللي البيل العائم
  // بيستخدمها — مصدر حالة واحد. مهم: مفيش reload تلقائي هنا. قبل كده كان
  // بينزّل وبعدين يعيد التشغيل لوحده، فالمستخدم كان بيقع على شاشة بيضا وهو
  // واقف على شاشة الإعدادات. دلوقتي: بينزّل، وبعدين بيطلع «رستر الآن» وهو
  // اللي يدوس بنفسه (طلب طارق ٢٧ ديسمبر).
  const [otaStatus, setOtaStatus] = useState<OtaStatus>(getOtaStatus());
  // «التطبيق محدّث بالفعل» بيبان بس بعد فحص يدوي خلص ومالقاش حاجة.
  const [checkedNow, setCheckedNow] = useState(false);
  // وقت آخر فحص — بيتقري من نفس المفتاح اللي دورة التحديث بتكتبه.
  const [lastCheckAt, setLastCheckAt] = useState<number | null>(null);
  useEffect(() => {
    void getLastUpdateCheckAt().then(setLastCheckAt);
  }, []);
  useEffect(() => subscribeOtaStatus(setOtaStatus), []);
  useEffect(() => {
    if (otaStatus !== "idle") setCheckedNow(false);
  }, [otaStatus]);

  const checkForUpdate = async () => {
    // التحديث نزل خلاص: الدوسة بقت «رستر الآن» بدل ما تعيد الفحص.
    if (otaStatus === "ready") {
      await applyUpdateNow();
      return;
    }
    setCheckedNow(false);
    await runUpdateCycle(true);
    setCheckedNow(true);
    void getLastUpdateCheckAt().then(setLastCheckAt);
  };

  const updateLabel =
    otaStatus === "checking"
      ? "بيدوّر على تحديث…"
      : otaStatus === "downloading"
        ? "بيتم تنزيل التحديث…"
        : otaStatus === "ready"
          ? "رستر الآن"
          : otaStatus === "error"
            ? "تعذّر التحقق — حاول مرة أخرى"
            : checkedNow
              ? "التطبيق محدّث بالفعل"
              : "تحقق من التحديث";
  const updateBusy = otaStatus === "checking" || otaStatus === "downloading";
  const navigation = useNavigation<{
    navigate: (name: string, params?: object) => void;
    goBack: () => void;
  }>();
  const styles = useMemo(() => createStyles(theme), [theme]);
  const insets = useSafeAreaInsets();

  return (
    <View style={styles.root}>
      {/* نفس CustomHeader بتاع الشاشات الموحّدة — الأرقام بقت واحدة بالبناء
          مش بالتشابه: نفس الهيدر، نفس سهم الرجوع، نفس فراغ العنوان. */}
      <CustomHeader title="عن التطبيق" canGoBack />
      <ScrollView
        contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + SPACING.xxl }]}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.heroCard}>
          <AppLogo size={46} />
          <View style={styles.heroText}>
            <Text style={styles.heroTitle}>HOK Hub</Text>
            <Text style={styles.heroSub}>
              كل ما يخص هوك في مكان واحد: أبطال، ومعدات، وبنيات، وترتيب.
            </Text>
            <View style={styles.pillRow}>
              <View style={styles.versionPill}>
                <Text style={styles.versionText}>الإصدار {APP_VERSION}</Text>
              </View>
              <View style={styles.trialPill}>
                <Text style={styles.trialText}>نسخة التجربة — تحديث 2</Text>
              </View>
            </View>
            {/* آخر تحديث في سطر لوحده تحت البادجات: على أندرويد البادج التالت
                في صف بيلف كان بيطلع بره الكارت ومش بيتشاف. السطر ده ظاهر دايمًا
                وهو المطلوب: اسم وصفي بدل رقم. */}
            <Text style={styles.lastUpdate} numberOfLines={2}>
              آخر تحديث: {LAST_UPDATE_NAME}
            </Text>
          </View>
        </View>

        {/* سطر رفيع تحت الكارت: دليل النسخة الحقيقية (أول ٨ حروف من update id
            بتاع expo-updates) وآخر فحص، مع زرار التحقق. كان جوه الكارت فكان
            بيطوّلها ويبان تحتها فراغ كبير. */}
        <View style={styles.metaRow}>
          <Text style={styles.metaText} numberOfLines={1}>
            النسخة: {UPDATE_ID ?? "المدمجة"} · آخر فحص: {formatCheckTime(lastCheckAt)}
          </Text>
          <TouchableOpacity
            style={styles.updateButton}
            onPress={() => void checkForUpdate()}
            accessibilityRole="button"
            accessibilityLabel={updateLabel}
            disabled={updateBusy}
          >
            <Ionicons
              name={otaStatus === "ready" ? "refresh" : "refresh-outline"}
              size={13}
              color={theme.primary}
            />
            <Text style={styles.updateText}>{updateLabel}</Text>
          </TouchableOpacity>
        </View>

        {SECTIONS.map((section) => {
          const tint = section.tint(theme);
          return (
            <CollapsibleSection key={section.key} title={section.title}>
              <View style={styles.sectionBody}>
                {section.lines.map((line) => (
                  // RTL: النقطة على اليمين والنص جنبها.
                  <View key={line} style={styles.lineRow}>
                    <View style={[styles.dot, { backgroundColor: tint }]} />
                    <Text style={styles.lineText}>{line}</Text>
                  </View>
                ))}
              </View>
            </CollapsibleSection>
          );
        })}

        {/* آخر الشاشة: الدعوة الوحيدة المباشرة — أي حاجة غلط أو فكرة جديدة. */}
        <View style={styles.feedbackCard}>
          <View style={styles.feedbackHead}>
            <View style={styles.feedbackIcon}>
              <Ionicons name="shield-outline" size={17} color={theme.goldBright} />
            </View>
            <Text style={styles.feedbackTitle}>الحظر بين الأعضاء</Text>
          </View>
          <Text style={styles.feedbackBody}>
            يمكنك حظر أي عضو من ملفه. المحظور لن ترى منشوراته ولا رسائله في محادثة الفريق، ولن
            تستطيع الرد على منشوراته، ولن يتمكن من الانضمام إلى فريق أنت مديره، ولن يستطيع إرسال
            رسالة خاصة إليك.
          </Text>
          <Text style={styles.feedbackBody}>
            يمكنك إعادة أي شخص في أي وقت من «إعدادات الحساب» ← «المحظورون».
          </Text>
        </View>

        <View style={styles.feedbackCard}>
          <View style={styles.feedbackHead}>
            <View style={styles.feedbackIcon}>
              <Ionicons name="chatbubble-ellipses-outline" size={17} color={theme.goldBright} />
            </View>
            <Text style={styles.feedbackTitle}>هل هناك خطأ؟ أخبرنا</Text>
          </View>
          <Text style={styles.feedbackBody}>
            خطأ برمجي، أو كلمة خاطئة، أو ترجمة غير دقيقة، أو فكرة جديدة — أرسلها من «تواصل معنا».
          </Text>
          <Text style={styles.feedbackBody}>الأفكار التي تُنفَّذ نكتب اسم صاحبها في التطبيق.</Text>
          <TouchableOpacity
            style={styles.feedbackButton}
            onPress={() => navigation.navigate("Contact")}
            accessibilityRole="button"
            accessibilityLabel="تواصل معنا"
          >
            <Ionicons
              name="paper-plane-outline"
              size={15}
              color={theme.background}
              style={{ transform: [{ scaleX: -1 }] }}
            />
            <Text style={styles.feedbackButtonText}>تواصل معنا</Text>
          </TouchableOpacity>
        </View>

        <View style={styles.linksCard}>
          {LINKS.map((link, index) => (
            <TouchableOpacity
              key={link.key}
              onPress={() => navigation.navigate(link.route)}
              accessibilityRole="button"
              style={[styles.linkRow, index > 0 && styles.linkRowDivider]}
            >
              {/* RTL: الأيقونة على اليمين، النص جنبها، والسهم على أقصى الشمال. */}
              <Ionicons name={link.icon} size={16} color={theme.primary} />
              <Text style={styles.linkLabel}>{link.label}</Text>
              <Ionicons name="chevron-back" size={16} color={theme.textMuted} />
            </TouchableOpacity>
          ))}
          {/* شير التطبيق نفسه: المسار الوحيد اللي بيفتح share sheet حقيقي
              (لينك Play). باقي نقاط الشير توست «في التحديث القادم». */}
          <TouchableOpacity
            onPress={() => void shareApp()}
            accessibilityRole="button"
            accessibilityLabel="شارك التطبيق"
            style={[styles.linkRow, styles.linkRowDivider]}
          >
            <Ionicons name="share-social-outline" size={16} color={theme.primary} />
            <Text style={styles.linkLabel}>شارك التطبيق</Text>
            <Ionicons name="chevron-back" size={16} color={theme.textMuted} />
          </TouchableOpacity>
        </View>
      </ScrollView>
    </View>
  );
}

const createStyles = (theme: ThemeColors) =>
  StyleSheet.create({
    root: { flex: 1, backgroundColor: theme.background },
    content: { paddingHorizontal: SPACING.md, paddingTop: SPACING.sm, gap: SPACING.sm },
    heroCard: {
      flexDirection: "row-reverse",
      // flex-start: اللوجو يقف مع أول سطر بدل ما يتوسّط كارت طويلة.
      alignItems: "flex-start",
      gap: SPACING.sm,
      padding: SPACING.sm + 2,
      borderRadius: RADIUS.md,
      borderWidth: BORDER.hairline,
      borderColor: theme.goldBorder,
      backgroundColor: theme.card,
    },
    heroText: { flex: 1, gap: 3 },
    heroTitle: {
      fontFamily: APP_FONT.bold,
      fontSize: TYPE.section,
      color: theme.textPrimary,
      writingDirection: "rtl",
      textAlign: "right",
    },
    heroSub: {
      fontFamily: APP_FONT.regular,
      fontSize: TYPE.label,
      lineHeight: 20,
      color: theme.textSecondary,
      writingDirection: "rtl",
      textAlign: "right",
    },
    pillRow: { flexDirection: "row-reverse", flexWrap: "wrap", gap: 6, marginTop: 2 },
    versionPill: {
      paddingHorizontal: 8,
      paddingVertical: 2,
      borderRadius: RADIUS.pill,
      borderWidth: BORDER.hairline,
      borderColor: theme.goldHairline,
    },
    versionText: {
      fontFamily: APP_FONT.medium,
      fontSize: TYPE.caption,
      color: theme.textMuted,
    },
    lastUpdate: {
      fontFamily: APP_FONT.medium,
      fontSize: TYPE.caption,
      lineHeight: 18,
      color: theme.textSecondary,
      writingDirection: "rtl",
      textAlign: "right",
      marginTop: 2,
    },

    // سطور النسخة: أصغر شوية من «آخر تحديث» وبتبان تحتيه على طول.
    buildLine: {
      fontFamily: APP_FONT.regular,
      fontSize: TYPE.caption - 1,
      lineHeight: 16,
      color: theme.textMuted,
      writingDirection: "rtl",
      textAlign: "right",
      marginTop: 1,
    },
    trialPill: {
      paddingHorizontal: 8,
      paddingVertical: 2,
      borderRadius: RADIUS.pill,
      borderWidth: BORDER.hairline,
      borderColor: theme.goldRim,
      backgroundColor: theme.goldWash,
    },
    trialText: {
      fontFamily: APP_FONT.medium,
      fontSize: TYPE.caption,
      color: theme.goldBright,
      writingDirection: "rtl",
    },
    metaRow: {
      flexDirection: "row-reverse",
      alignItems: "center",
      justifyContent: "space-between",
      gap: SPACING.sm,
      paddingHorizontal: 4,
      marginTop: -2,
    },
    metaText: {
      flex: 1,
      fontFamily: APP_FONT.regular,
      fontSize: TYPE.caption - 1,
      color: theme.textMuted,
      writingDirection: "rtl",
      textAlign: "right",
    },
    updateButton: {
      alignSelf: "center",
      marginTop: 0,
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: 5,
      paddingHorizontal: 10,
      paddingVertical: 5,
      borderRadius: RADIUS.pill,
      borderWidth: BORDER.hairline,
      borderColor: theme.goldBorder,
      minHeight: 30,
    },
    updateText: {
      fontFamily: APP_FONT.medium,
      fontSize: TYPE.caption,
      color: theme.primary,
      writingDirection: "rtl",
    },
    sectionBody: { gap: 7 },
    lineRow: { flexDirection: "row-reverse", alignItems: "flex-start", gap: 8 },
    dot: { width: 5, height: 5, borderRadius: 3, marginTop: 7 },
    lineText: {
      flex: 1,
      fontFamily: APP_FONT.regular,
      fontSize: TYPE.label,
      lineHeight: 20,
      color: theme.textSecondary,
      writingDirection: "rtl",
      textAlign: "right",
    },
    feedbackCard: {
      gap: SPACING.sm,
      padding: SPACING.md,
      borderRadius: RADIUS.md,
      borderWidth: BORDER.hairline,
      borderColor: theme.goldBorder,
      backgroundColor: theme.card,
    },
    feedbackHead: { flexDirection: "row-reverse", alignItems: "center", gap: SPACING.sm },
    feedbackIcon: {
      width: 30,
      height: 30,
      borderRadius: 15,
      alignItems: "center",
      justifyContent: "center",
      borderWidth: BORDER.hairline,
      borderColor: theme.goldRim,
      backgroundColor: theme.goldWash,
    },
    feedbackTitle: {
      fontFamily: APP_FONT.bold,
      fontSize: TYPE.sub,
      color: theme.textPrimary,
      writingDirection: "rtl",
      textAlign: "right",
    },
    feedbackBody: {
      fontFamily: APP_FONT.regular,
      fontSize: TYPE.label,
      lineHeight: 20,
      color: theme.textSecondary,
      writingDirection: "rtl",
      textAlign: "right",
    },
    feedbackButton: {
      flexDirection: "row-reverse",
      alignItems: "center",
      justifyContent: "center",
      gap: 7,
      minHeight: 40,
      borderRadius: RADIUS.pill,
      backgroundColor: theme.primaryFill,
      paddingHorizontal: SPACING.lg,
    },
    feedbackButtonText: {
      fontFamily: APP_FONT.bold,
      fontSize: TYPE.label,
      color: theme.background,
      writingDirection: "rtl",
    },
    linksCard: {
      borderRadius: RADIUS.md,
      borderWidth: BORDER.hairline,
      borderColor: theme.goldBorder,
      backgroundColor: theme.card,
      overflow: "hidden",
    },
    linkRow: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: SPACING.sm,
      minHeight: 48,
      paddingHorizontal: SPACING.md,
    },
    linkRowDivider: {
      borderTopWidth: BORDER.hairline,
      borderTopColor: theme.goldHairline,
    },
    linkLabel: {
      flex: 1,
      fontFamily: APP_FONT.medium,
      fontSize: TYPE.label,
      color: theme.textPrimary,
      textAlign: "right",
      writingDirection: "rtl",
    },
  });

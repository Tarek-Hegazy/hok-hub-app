// src/share/SharePosterModal.tsx
//
// البوستر الجديد: سكرين شوتس حقيقية للشاشة (بمقاس الجهاز) متجمّعة في شبكة
// عمودين، بترويسة فيها اللوجو واسم البطل/المعدة، وتحت سطر التحميل.
//
// البوستر نفسه بيتصوّر (view-shot) عشان يطلع صورة واحدة المشاركة بتاعة
// النظام تبعتها. المعاينة اللي بتظهر للمستخدم هي نفس الصورة النهائية — مش
// معاينة تصميم مختلفة عن اللي هيتشارك.

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ActivityIndicator,
  Image,
  Platform,
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";

import AppLogo from "../components/shared/AppLogo";
import { useTheme } from "../context/ThemeContext";
import { ThemeColors } from "../theme/theme";
import { APP_FONT, TYPE } from "../theme/typography";
import { BORDER, RADIUS, SPACING } from "../theme/layout";
import { SharePosterData } from "./types";
import { captureView, shareImage } from "./capture";

/**
 * تخطيط البوستر: صفوف أفقية فيها ٤ سكرين شوتس، مش عمودين طويلين — البوستر
 * بيطلع عريض وقصير (صورة طويلة ٥٦٠×٥٨٠٠ مش عملية للمشاركة).
 * عرض كل اسكرين بيتحسب من ارتفاع الصف (عشان كل كارت يبقى مليان)، وعرض
 * البوستر = مجموع عروضهم + الفواصل + الهوامش.
 */
/** عرض الكارت الواحد في البوستر (dp) — كل الكروت بنفس المقاس. */
const PANEL_WIDTH = 259;
const POSTER_PAD = 16;
const GRID_GAP = 10;

/** بانل واحدة في البوستر: شريحة من الصورة بتبدأ عند offset وطولها height (dp). */
type PanelBand = { offset: number; height: number };

/**
 * تقسيم الصورة لبانلات:
 * - البانل بتنتهي عند حد قسم طبيعي (بداية كارت/سكشن) لو الكابتشر بعت الحدود،
 *   عشان مفيش عنصر يتقطع في نصه — ده اللي كان بيكسر دايرة «مناسبة لـ».
 * - طول البانل مايزيدش عن ~١.٣٥ شاشة، وأول بانل مابتقلّش عن شاشة تقريبًا.
 * - آخر بانل بتنتهي عند آخر بيكسل في الصورة بالظبط: لو الباقي صغير بنضمّه
 *   للبانل اللي قبله بدل ما نعمل شريط رفيع مقطوع في آخر البوستر.
 */
function bandsFor(total: number, viewport: number, breaks?: number[]): PanelBand[] {
  const safeTotal = Math.max(1, Math.round(total));
  const safeViewport = Math.max(200, Math.round(viewport));
  // البانلات كلها بنفس الطول تقريبًا (شاشة واحدة): الخلايا بتبقى متساوية فمفيش
  // فراغ تحت الكارت القصير. كل حد قطع بيتقرّب لأقرب بداية قسم، فمفيش عنصر
  // بيتقطع في نصه.
  // كل كارت ممكن يوصل لسكرين ونص، عشان الأقسام تكمّل والكارت يبان شاشة
  // كاملة مش شريحة.
  const count = Math.max(1, Math.ceil(safeTotal / (safeViewport * 1.7)));
  const ideal = safeTotal / count;
  const maxPanel = Math.round(ideal * 1.6);
  const cuts = (breaks ?? [])
    .filter((value) => value > 40 && value < safeTotal - 40)
    .sort((a, b) => a - b);
  const bands: PanelBand[] = [];
  let start = 0;
  for (let index = 1; index < count; index += 1) {
    const want = Math.round(index * ideal);
    // بنفضّل حد قطع قبل النقطة المطلوبة (مش بعدها): البانل تفضل مليانة
    // ومحتواها كامل، والزيادة تبقى فراغ بسيط مش نص شاشة.
    let best = -1;
    cuts.forEach((cut) => {
      if (cut <= start + 60 || cut > want) return;
      best = cut;
    });
    if (best < 0) {
      const next = cuts.find((cut) => cut > start + 60 && cut - start <= maxPanel * 1.25);
      best = next ?? want;
    }
    if (best <= start || best >= safeTotal - 20) continue;
    bands.push({ offset: start, height: best - start });
    start = best;
  }
  // آخر بانل بتكمّل لآخر الصورة، ولو الباقي ضئيل بيتضمّ للي قبلها.
  const tail = safeTotal - start;
  if (bands.length && tail < Math.round(safeViewport * 0.5)) {
    bands[bands.length - 1].height += tail;
  } else {
    bands.push({ offset: start, height: tail });
  }
  return bands;
}

/**
 * قص كارت من صورة الكابتشر الكبيرة (ويب بس).
 * السبب: البوستر كان بيحط الصورة الكبيرة كاملة في كل كارت، ولما الكارت يتكرر
 * ٣ مرات من نفس الكابتشر الصورة بتتضاعف جوه الـSVG وتصوير البوستر يعلّق.
 */
async function cropCard(
  uri: string,
  offset: number,
  height: number,
  total: number,
): Promise<string | null> {
  if (Platform.OS !== "web") return null;
  try {
    const image = new window.Image();
    image.src = uri;
    await image.decode();
    const sourceHeight = image.naturalHeight;
    const sourceWidth = image.naturalWidth;
    if (!sourceHeight || !sourceWidth || total <= 0) return null;
    const ratio = sourceHeight / total;
    const sy = Math.max(0, Math.round(offset * ratio));
    const sh = Math.max(1, Math.min(Math.round(height * ratio), sourceHeight - sy));
    const canvas = document.createElement("canvas");
    canvas.width = sourceWidth;
    canvas.height = sh;
    const context = canvas.getContext("2d");
    if (!context) return null;
    context.drawImage(image, 0, sy, sourceWidth, sh, 0, 0, sourceWidth, sh);
    return canvas.toDataURL("image/png");
  } catch {
    return null;
  }
}

type Props = {
  data: SharePosterData | null;
  onClose: () => void;
};

export default function SharePosterModal({ data, onClose }: Props) {
  const { theme, mode } = useTheme();
  const styles = useMemo(() => createStyles(theme, mode), [theme, mode]);
  const posterRef = useRef<View>(null);
  const [posterUri, setPosterUri] = useState<string | null>(null);
  const [posterSize, setPosterSize] = useState({ width: 0, height: 0 });
  const [error, setError] = useState<string | null>(null);
  // شريط تقدّم: البوستر بياخد وقته، والمستخدم لازم يشوف إنه بيتجهّز مش واقف.
  const [progress, setProgress] = useState(0);
  const [sharing, setSharing] = useState(false);
  // كروت مقصوصة (ويب): كل كارت صورة صغيرة لوحده بدل تكرار الكابتشر الكبير.
  const [cropped, setCropped] = useState<Record<string, string>>({});
  // خطة الكروت اللي البوستر رسمها فعلًا — القص بيقراها عشان يشتغل على نفس
  // الكروت سواء كانت محددة من الشاشة أو مقسومة تلقائي.
  const planRef = useRef<Array<{ captureIndex: number; offset: number; height: number }>>([]);

  const panels = useMemo(() => {
    if (!data) return [];
    const { captures } = data;
    const fallbackViewport = data.viewportHeight > 0 ? data.viewportHeight : 844;
    const contentWidth = data.viewportWidth > 0 ? data.viewportWidth : 390;
    const info = captures.map((capture) => {
      // ارتفاع المحتوى من الصورة نفسها (بكسل ÷ المقياس) — أدق من onLayout.
      const total =
        capture.width > 0
          ? (capture.height * contentWidth) / capture.width
          : capture.logicalHeight || fallbackViewport;
      const viewport =
        capture.viewportHeight && capture.viewportHeight > 0
          ? capture.viewportHeight
          : fallbackViewport;
      return { capture, total, viewport };
    });

    type Card = { captureIndex: number; offset: number; height: number };
    let cards: Card[] = [];
    if (data.cards && data.cards.length) {
      // الشاشة حدّدت الكروت بنفسها (البطل: ٥ أقسام محددة).
      cards = data.cards;
    } else {
      // تلقائي: كل بلوك (قسم صغير) بيبقى كارت لوحده. القطع عند حدود البلوكات
      // اللي الكابتشر قاسها، فمفيش صف بيتقطع في نصه، والبוסטر بيطلع عريض من
      // أعمدة كروت قصيرة بدل عمود واحد طويل.
      info.forEach((item, captureIndex) => {
        const skip = Math.min(
          Math.max(0, Math.round(item.capture.skipTop ?? 0)),
          Math.max(0, item.total - 1),
        );
        const total = item.total - skip;
        // حدود الأقسام الخارجية بس: الحدود الداخلية كانت بتقطع عنصر كبير
        // (دايرة «مناسبة لـ») في نصه، والعنوان بيفضل مع محتواه.
        const cuts = Array.from(
          new Set(
            (item.capture.breaks ?? [])
              .map((value) => Math.round(value) - skip)
              .filter((value) => value > 60 && value < total - 60),
          ),
        ).sort((a, b) => a - b);
        // نقط متباعدة: الحدود المتلاصقة بتعمل كروت شريط فاضية.
        const picked: number[] = [];
        cuts.forEach((value) => {
          const previous = picked.length ? picked[picked.length - 1] : 0;
          if (value - previous > 120) picked.push(value);
        });
        const points = [0, ...picked, total];
        const segments = points.slice(0, -1).map((top, index) => ({
          offset: top + skip,
          height: points[index + 1] - top,
        }));
        // صف واحد بس (شاشات المعدات/التعاويذ/الأدوات): بنلم البلوكات في ٢-٤
        // كروت متساوية تقريبًا، وكل كارت بيقف عند حد بلوك كامل.
        const totalHeight = segments.reduce((sum, segment) => sum + segment.height, 0);
        const headerGuess = 150;
        let groupCount = Math.min(3, Math.max(2, segments.length));
        let bestScore = Number.POSITIVE_INFINITY;
        for (let count = 2; count <= Math.min(4, segments.length); count += 1) {
          const width = count * PANEL_WIDTH + GRID_GAP * (count - 1) + POSTER_PAD * 2;
          const ratio = width / (totalHeight / count + headerGuess);
          const score = Math.abs(ratio - 1.33);
          if (score < bestScore) {
            bestScore = score;
            groupCount = count;
          }
        }
        const target = totalHeight / groupCount;
        const groups: Array<{ offset: number; height: number }> = [];
        let startIndex = 0;
        let accHeight = 0;
        let made = 0;
        for (let index = 0; index < segments.length; index += 1) {
          accHeight += segments[index].height;
          const remaining = segments.length - index - 1;
          const groupsLeft = groupCount - made - 1;
          if (remaining > 0 && groupsLeft >= 0 && accHeight >= target && remaining > groupsLeft) {
            groups.push({ offset: segments[startIndex].offset + skip, height: accHeight });
            startIndex = index + 1;
            accHeight = 0;
            made += 1;
          }
        }
        if (startIndex < segments.length) {
          groups.push({ offset: segments[startIndex].offset + skip, height: accHeight });
        }
        groups.forEach((group) => {
          cards.push({ captureIndex, ...group });
        });
      });
    }

    // إطار كل كارت بيقف عند آخر محتواه: مفيش صندوق فاضي تحت الكارت. الكروت
    // بتتحاذى من فوق، وطول الصف بيتبع أطول كارت، والتدرّج بيبان تحت الأقصر.
    // سقف الكارت سكرينين عشان القسم الطويل يتكمّل بدل ما يتقطع.
    const viewport = info.length ? info[0].viewport : fallbackViewport;
    const maxCard = Math.round(viewport * 2);
    planRef.current = cards.map((card) => ({
      ...card,
      height: Math.min(Math.round(card.height), maxCard),
    }));
    const imageScale = PANEL_WIDTH / contentWidth;
    return planRef.current.map((card, index) => {
      const item = info[card.captureIndex] ?? info[0];
      const key = `card-${index}`;
      const croppedUri = cropped[key];
      return {
        key,
        // لو الكارت اتقص (ويب) بنستخدم صورته الصغيرة: الكابتشر الكبير متكرر
        // في أكتر من كارت وكان بيعلّق تصوير البوستر.
        uri: croppedUri ?? item.capture.uri,
        logicalHeight: croppedUri ? card.height : item.total,
        offset: croppedUri ? 0 : card.offset,
        panelWidth: PANEL_WIDTH,
        cellHeight: card.height * imageScale,
        imageScale,
      };
    });
  }, [data, cropped]);

  useEffect(() => {
    if (!data || Platform.OS !== "web") return;
    const cards = planRef.current;
    if (!cards.length) return;
    let cancelled = false;
    const contentWidth = data.viewportWidth > 0 ? data.viewportWidth : 390;
    void (async () => {
      const entries: Record<string, string> = {};
      for (let index = 0; index < cards.length; index += 1) {
        const card = cards[index];
        const capture = data.captures[card.captureIndex];
        if (!capture) continue;
        const total =
          capture.width > 0
            ? (capture.height * contentWidth) / capture.width
            : capture.logicalHeight;
        const uri = await cropCard(capture.uri, card.offset, card.height, total);
        if (uri) entries[`card-${index}`] = uri;
      }
      if (!cancelled) setCropped(entries);
    })();
    return () => {
      cancelled = true;
    };
  }, [data]);

  /**
   * توزيع الكروت على ٤ أعمدة: الكارت الطويل (المواجهات) بياخد عمود لوحده
   * بطول صفّين، والباقي بيتوزّع على الأعمدة التانية بترتيب القراءة. ده اللي
   * بيخلّي البوستر عريض (لاندسكيب) من غير ما نقصّ أي قسم.
   */
  const columns = useMemo(() => {
    const heights = panels.map((panel) => panel.cellHeight);
    if (!heights.length) return [] as number[][];
    // شاشة من غير كروت محددة (معدات/تعاويذ/أدوات): صف واحد، كارت لكل عمود.
    if (!data?.cards || !data.cards.length) {
      return heights.map((_, index) => [index]);
    }
    if (heights.length <= 2) return [heights.map((_, index) => index)];
    // صفّين × ٤ أعمدة (خلية زيادة بتفضل فاضية): كل عمود بياخد كارتين على
    // الأكتر، والتوزيع بيروح للعمود الأقصر عشان الفاضي يبقى أقل ما يمكن.
    const count = Math.min(4, Math.ceil(heights.length / 2));
    const cols: number[][] = Array.from({ length: count }, () => []);
    const colHeight = new Array(count).fill(0);
    const order = heights.map((_, index) => index).sort((a, b) => heights[b] - heights[a]);
    order.forEach((cardIndex) => {
      let best = -1;
      for (let slot = 0; slot < count; slot += 1) {
        if (best < 0 || colHeight[slot] < colHeight[best]) best = slot;
      }
      if (best < 0) return;
      cols[best].push(cardIndex);
      colHeight[best] += heights[cardIndex] + GRID_GAP;
    });
    cols.forEach((col) => col.sort((a, b) => a - b));
    return cols;
  }, [panels, data]);

  const capturePoster = useCallback(async () => {
    if (!posterSize.width || !posterSize.height) return;
    try {
      // مهلة صارمة: لو تصوير البوستر علّق لأي سبب، المستخدم يشوف خطأ بدل ما
      // يفضل على «جاري تجهيز البوستر…» للأبد.
      const image = await Promise.race([
        captureView(posterRef, posterSize.width, posterSize.height, 1.5),
        new Promise<never>((_, reject) => {
          setTimeout(() => reject(new Error("poster-timeout")), 60000);
        }),
      ]);
      setPosterUri(image.uri);
    } catch {
      setError("تعذر تجهيز صورة البوستر. جرّب تاني.");
    }
  }, [posterSize.width, posterSize.height]);

  // لما البوستر يترسم بمقاسه الكامل، بنصوّره بعد ما المقاس يهدى.
  useEffect(() => {
    if (!data || posterUri || !posterSize.height) return;
    const timer = setTimeout(() => {
      void capturePoster();
    }, 600);
    return () => clearTimeout(timer);
  }, [data, posterUri, posterSize.height, capturePoster]);

  // تقدّم وهمي بيقرب من ٩٥٪ وبيقف: بيقول للمستخدم إن الشغل ماشي، وبيسيب
  // ١٠٠٪ للحظة ما الصورة تخلص فعلًا.
  useEffect(() => {
    if (!data || posterUri || error) {
      setProgress(0);
      return;
    }
    const timer = setInterval(() => {
      setProgress((value) => Math.min(95, value + 1.6));
    }, 400);
    return () => clearInterval(timer);
  }, [data, posterUri, error]);

  const handleShare = useCallback(async () => {
    if (!posterUri || sharing) return;
    setSharing(true);
    try {
      const done = await shareImage(posterUri, `${data?.title || "hok-hub"}-poster.png`);
      if (!done) setError("مفيش طريقة مشاركة متاحة على الجهاز ده.");
    } catch {
      setError("المشاركة ما تمتش. جرّب تاني.");
    } finally {
      setSharing(false);
    }
  }, [posterUri, sharing, data?.title]);

  const aspect = posterSize.width && posterSize.height ? posterSize.height / posterSize.width : 1.6;
  // عرض البوستر = مجموع عروض الكروت (كلها بنفس العرض) + الفواصل والهوامش.
  const posterWidth =
    columns.length * PANEL_WIDTH +
    POSTER_PAD * 2 +
    GRID_GAP * Math.max(0, columns.length - 1);
  // الهيدر والفوتر بيكبروا مع عرض البوستر عشان مايبقوش سطر صغير في ركنه.
  // بوستر بعمود واحد (زي شاشة المعدة) أضيق من إن الهيدر ياخد اسم العنصر
  // وبلوك التحميل جنب بعض: بنصغّر الهيدر عشان مايحصلش تراكب.
  const headScale = Math.min(2.4, Math.max(0.7, posterWidth / 1100));

  return (
    <Modal visible={Boolean(data)} animationType="slide" transparent onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <View style={styles.sheet}>
          <View style={styles.sheetHead}>
            <Text style={styles.sheetTitle}>البوستر</Text>
            <TouchableOpacity
              onPress={onClose}
              accessibilityRole="button"
              accessibilityLabel="إغلاق"
            >
              <Ionicons name="close" size={22} color={theme.textSecondary} />
            </TouchableOpacity>
          </View>

          {posterUri ? (
            <ScrollView style={styles.preview} contentContainerStyle={styles.previewContent}>
              <Image
                source={{ uri: posterUri }}
                style={{ width: "100%", aspectRatio: 1 / aspect }}
                resizeMode="contain"
              />
            </ScrollView>
          ) : (
            <View style={styles.loading}>
              {error ? (
                <Text style={styles.errorText}>{error}</Text>
              ) : (
                <>
                  <ActivityIndicator color={theme.primary} />
                  <Text style={styles.loadingText}>بنجهّز بوستر مخصص ليك، خد ثانية</Text>
                  <View style={styles.progressTrack}>
                    <View style={[styles.progressFill, { width: `${Math.round(progress)}%` }]} />
                  </View>
                  <Text style={styles.progressHint}>
                    {`${Math.round(progress)}٪ — ممكن ياخد لحد دقيقة`}
                  </Text>
                </>
              )}
            </View>
          )}

          <View style={styles.actions}>
            <TouchableOpacity
              style={[styles.primaryAction, (!posterUri || sharing) && styles.actionDisabled]}
              onPress={() => void handleShare()}
              disabled={!posterUri || sharing}
              accessibilityRole="button"
            >
              <Ionicons name="share-social-outline" size={17} color={theme.onPrimaryFill} />
              <Text style={styles.primaryActionText}>{sharing ? "جاري المشاركة…" : "مشاركة"}</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.secondaryAction}
              onPress={onClose}
              accessibilityRole="button"
            >
              <Text style={styles.secondaryActionText}>إغلاق</Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>

      {/* البوستر الحقيقي: بره الشاشة، بيتصوّر بعد ما يترسم. */}
      {data ? (
        <View style={styles.hiddenHost} pointerEvents="none">
          <View
            ref={posterRef}
            collapsable={false}
            onLayout={(event) => {
              const { width, height } = event.nativeEvent.layout;
              setPosterSize((prev) =>
                prev.width === width && prev.height === height ? prev : { width, height },
              );
            }}
            style={[styles.poster, { width: posterWidth }]}
          >
            {/* خلفية البوستر تدرّج ذهبي→أسود: الخلفية السودا الفلات كانت بتقرأ
                كأن البوستر فاضي (طلب طارق ٢٦ ديسمبر). */}
            <LinearGradient
              colors={["rgba(231,194,122,0.30)", "rgba(231,194,122,0.07)", theme.background]}
              locations={[0, 0.38, 1]}
              start={{ x: 0.5, y: 0 }}
              end={{ x: 0.5, y: 1 }}
              style={StyleSheet.absoluteFill}
              pointerEvents="none"
            />
            <View style={styles.posterHead}>
              <View style={styles.posterHeadTop}>
                {/* يمين: صورة العنصر نفسه (أيقونة المعدة/صورة البطل) + اسمه.
                    شمال: بلوك التحميل، في الفراغ اللي كان فاضي في الهيدر. */}
                <View style={styles.headItem}>
                  {data.imageUri ? (
                    <Image
                      source={{ uri: data.imageUri }}
                      style={[styles.headImage, { width: 64 * headScale, height: 64 * headScale }]}
                      resizeMode="contain"
                    />
                  ) : (
                    <AppLogo size={Math.round(40 * headScale)} />
                  )}
                  <View style={styles.posterHeadText}>
                    <Text
                      style={[styles.posterTitle, { fontSize: TYPE.title * headScale }]}
                      numberOfLines={2}
                    >
                      {data.title}
                    </Text>
                  </View>
                </View>
                <View style={styles.headCta}>
                  <View style={styles.ctaRow}>
                    <AppLogo size={Math.round(24 * headScale)} />
                    <Text style={[styles.ctaBrand, { fontSize: 20 * headScale }]}>HOK Hub</Text>
                  </View>
                  <Text style={[styles.ctaLine, { fontSize: TYPE.caption * headScale }]}>
                    دليلك لاحتراف أونر أوف كينجز
                  </Text>
                  <View style={styles.ctaPill}>
                    {/* سهم مرسوم بـView مش أيقونة خط: تصوير البوستر (html-to-image)
                        بيعمل embed لملف خط الأيقونات وده اللي كان بيعلّق الكابتشر. */}
                    <View style={styles.ctaTriangle} />
                    <Text style={[styles.ctaPillText, { fontSize: TYPE.caption * headScale }]}>
                      حمّل دلوقتي من جوجل بلاي
                    </Text>
                  </View>
                </View>
              </View>
              {data.subtitle ? (
                <Text style={[styles.posterSubtitle, { fontSize: TYPE.label * headScale }]}>
                  {data.subtitle}
                </Text>
              ) : null}
              <Text style={[styles.posterIntro, { fontSize: TYPE.caption * headScale }]}>
                أبطال · معدات · تعاويذ · أرواح · أدلة وبوسز — كل حاجة عن هوك في مكان واحد
              </Text>
            </View>

            {/* سطر الدعوة للتحميل — بديل السطر القديم اللي كان تحت البوستر. */}
            <Text style={[styles.posterCtaLine, { fontSize: TYPE.caption * headScale }]}>
              فيه تفاصيل كتير عن الهيرو مش باينة هنا، حمّل التطبيق عشان تتصفح كل المعلومات
            </Text>

            <View style={styles.grid}>
              {columns.map((column, columnIndex) => (
                <View key={`col-${columnIndex}`} style={styles.gridColumn}>
                  {column.map((cardIndex) => {
                    const panel = panels[cardIndex];
                    if (!panel) return null;
                    const scale = panel.imageScale;
                    return (
                      <View
                        key={panel.key}
                        style={[styles.panel, { width: panel.panelWidth, height: panel.cellHeight }]}
                      >
                        {/* إطار الكارت = طول محتواه بالظبط: مفيش صندوق فاضي تحته. */}
                        <View style={{ height: panel.cellHeight, overflow: "hidden" }}>
                          <Image
                            source={{ uri: panel.uri }}
                            style={{
                              width: panel.panelWidth,
                              height: panel.logicalHeight * scale,
                              marginTop: -panel.offset * scale,
                            }}
                            resizeMode="stretch"
                          />
                        </View>
                      </View>
                    );
                  })}
                </View>
              ))}
            </View>

          </View>
        </View>
      ) : null}
    </Modal>
  );
}

const createStyles = (theme: ThemeColors, _mode: "light" | "dark") =>
  StyleSheet.create({
    backdrop: {
      flex: 1,
      backgroundColor: "rgba(0,0,0,0.72)",
      justifyContent: "flex-end",
    },
    sheet: {
      maxHeight: "92%",
      backgroundColor: theme.background,
      borderTopLeftRadius: RADIUS.xl,
      borderTopRightRadius: RADIUS.xl,
      borderWidth: BORDER.hairline,
      borderColor: theme.goldHairline,
      paddingTop: SPACING.md,
    },
    sheetHead: {
      flexDirection: "row-reverse",
      alignItems: "center",
      justifyContent: "space-between",
      paddingHorizontal: SPACING.lg,
      paddingBottom: SPACING.sm,
    },
    sheetTitle: {
      fontFamily: APP_FONT.bold,
      fontSize: TYPE.section,
      color: theme.textPrimary,
      writingDirection: "rtl",
    },
    preview: { maxHeight: 520 },
    previewContent: { paddingHorizontal: SPACING.md, paddingBottom: SPACING.sm },
    loading: {
      minHeight: 220,
      alignItems: "center",
      justifyContent: "center",
      gap: SPACING.sm,
    },
    loadingText: {
      fontFamily: APP_FONT.regular,
      fontSize: TYPE.body,
      color: theme.textSecondary,
      writingDirection: "rtl",
    },
    errorText: {
      fontFamily: APP_FONT.regular,
      fontSize: TYPE.body,
      color: theme.error,
      textAlign: "center",
      paddingHorizontal: SPACING.lg,
      writingDirection: "rtl",
    },
    actions: {
      flexDirection: "row-reverse",
      gap: SPACING.sm,
      paddingHorizontal: SPACING.lg,
      paddingTop: SPACING.sm,
      paddingBottom: SPACING.xl,
      borderTopWidth: BORDER.hairline,
      borderTopColor: theme.goldHairline,
    },
    primaryAction: {
      flex: 1,
      minHeight: 46,
      borderRadius: RADIUS.pill,
      backgroundColor: theme.primaryFill,
      flexDirection: "row-reverse",
      alignItems: "center",
      justifyContent: "center",
      gap: SPACING.xs,
    },
    actionDisabled: { opacity: 0.5 },
    primaryActionText: {
      fontFamily: APP_FONT.bold,
      fontSize: TYPE.body,
      color: theme.onPrimaryFill,
      writingDirection: "rtl",
    },
    secondaryAction: {
      minWidth: 96,
      minHeight: 46,
      borderRadius: RADIUS.pill,
      borderWidth: BORDER.hairline,
      borderColor: theme.goldHairline,
      alignItems: "center",
      justifyContent: "center",
    },
    secondaryActionText: {
      fontFamily: APP_FONT.medium,
      fontSize: TYPE.body,
      color: theme.textPrimary,
      writingDirection: "rtl",
    },
    hiddenHost: { position: "absolute", left: -4000, top: 0 },
    poster: {
      padding: POSTER_PAD,
      backgroundColor: theme.background,
      gap: SPACING.sm,
    },
    posterHead: {
      gap: 4,
      paddingBottom: SPACING.sm,
      marginBottom: SPACING.xs,
      borderBottomWidth: BORDER.hairline,
      borderBottomColor: theme.goldHairline,
    },
    progressTrack: {
      width: "78%",
      height: 8,
      borderRadius: 4,
      backgroundColor: theme.surface,
      overflow: "hidden",
      marginTop: 10,
    },
    progressFill: {
      height: 8,
      borderRadius: 4,
      backgroundColor: theme.primaryFill,
    },
    progressHint: {
      marginTop: 6,
      fontFamily: APP_FONT.regular,
      fontSize: TYPE.caption,
      color: theme.textSecondary,
      writingDirection: "rtl",
    },
    posterCtaLine: {
      fontFamily: APP_FONT.bold,
      color: theme.goldBright,
      textAlign: "right",
      writingDirection: "rtl",
      marginBottom: 2,
    },
    posterIntro: {
      fontFamily: APP_FONT.regular,
      fontSize: TYPE.caption,
      color: theme.textSecondary,
      textAlign: "right",
      writingDirection: "rtl",
    },
    headImage: {
      borderRadius: RADIUS.md,
      backgroundColor: theme.surface,
      borderWidth: BORDER.hairline,
      borderColor: theme.goldHairline,
    },
    posterHeadTop: {
      flexDirection: "row-reverse",
      alignItems: "center",
      justifyContent: "space-between",
      flexWrap: "wrap",
      gap: SPACING.sm,
    },
    headItem: { flexDirection: "row-reverse", alignItems: "center", gap: SPACING.sm, flexShrink: 1 },
    headCta: { alignItems: "flex-start", gap: 2, flexShrink: 0 },
    posterHeadText: { alignItems: "flex-end" },
    posterBrand: {
      fontFamily: APP_FONT.bold,
      fontSize: TYPE.label,
      color: theme.primary,
      writingDirection: "ltr",
    },
    posterTitle: {
      fontFamily: APP_FONT.bold,
      fontSize: TYPE.title,
      color: theme.textPrimary,
      textAlign: "right",
      writingDirection: "rtl",
    },
    posterSubtitle: {
      fontFamily: APP_FONT.regular,
      fontSize: TYPE.label,
      color: theme.textSecondary,
      textAlign: "right",
      writingDirection: "rtl",
    },
    grid: {
      flexDirection: "row-reverse",
      alignItems: "flex-start",
      gap: GRID_GAP,
    },
    gridColumn: {
      gap: GRID_GAP,
    },
    panel: {
      borderRadius: RADIUS.md,
      overflow: "hidden",
      borderWidth: BORDER.hairline,
      borderColor: theme.goldHairline,
      backgroundColor: theme.background,
    },
    posterFoot: {
      marginTop: SPACING.xs,
      paddingTop: SPACING.sm,
      borderTopWidth: BORDER.hairline,
      borderTopColor: theme.goldHairline,
      alignItems: "flex-end",
      gap: 2,
    },
    posterTagline: {
      fontFamily: APP_FONT.medium,
      fontSize: TYPE.label,
      color: theme.textPrimary,
      textAlign: "right",
      writingDirection: "rtl",
    },
    ctaRow: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: SPACING.xs,
    },
    ctaBrand: {
      fontFamily: APP_FONT.bold,
      color: theme.goldBright,
      writingDirection: "ltr",
    },
    ctaLine: {
      fontFamily: APP_FONT.bold,
      color: theme.textPrimary,
      textAlign: "right",
      writingDirection: "rtl",
    },
    ctaPill: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: SPACING.xs,
      marginTop: 2,
      paddingHorizontal: SPACING.sm,
      paddingVertical: 3,
      borderRadius: RADIUS.pill,
      backgroundColor: theme.primaryFill,
    },
    ctaTriangle: {
      width: 0,
      height: 0,
      borderTopWidth: 6,
      borderBottomWidth: 6,
      borderLeftWidth: 10,
      borderTopColor: "transparent",
      borderBottomColor: "transparent",
      borderLeftColor: theme.onPrimaryFill,
    },
    ctaPillText: {
      fontFamily: APP_FONT.bold,
      color: theme.onPrimaryFill,
      writingDirection: "rtl",
    },
  });

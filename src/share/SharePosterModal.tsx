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
      // تلقائي: كروت بارتفاع شاشة تقريبًا، بحد أقصى ٣ كروت للشاشة.
      info.forEach((item, captureIndex) => {
        const skip = Math.min(
          Math.max(0, Math.round(item.capture.skipTop ?? 0)),
          Math.max(0, item.total - 1),
        );
        bandsFor(item.total - skip, item.viewport, item.capture.breaks).forEach((band) => {
          cards.push({ captureIndex, offset: band.offset + skip, height: band.height });
        });
      });
      cards = cards.slice(0, 3);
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
   * توزيع الكروت على أعمدة (masonry): الصف الواحد بكروت مختلفة الأطوال كان
   * بيسيب أكتر من نص البوستر فاضي (رفض طارق). بنجرّب ٢..٤ أعمدة وبنختار
   * التوزيع اللي بيسيب أقل مساحة فاضية، بشرط إن كارت البطل يبقى أول كارت في
   * أول عمود (أقصى اليمين) عشان ترتيب القراءة يفضل زي ما هو.
   */
  const columns = useMemo(() => {
    const heights = panels.map((panel) => panel.cellHeight);
    if (!heights.length) return [] as number[][];
    const total = heights.reduce((sum, height) => sum + height, 0);
    let best: { cols: number[][]; empty: number; count: number } | null = null;
    const maxCols = Math.min(4, heights.length);
    for (let count = 2; count <= maxCols; count += 1) {
      const assign: number[] = new Array(heights.length).fill(0);
      const walk = (index: number) => {
        if (index === heights.length) {
          if (!assign.includes(0)) return;
          const cols: number[][] = Array.from({ length: count }, () => []);
          assign.forEach((col, cardIndex) => cols[col].push(cardIndex));
          if (cols.some((col) => col.length === 0)) return;
          if (!cols[0].includes(0)) return;
          const colHeights = cols.map(
            (col) => col.reduce((sum, i) => sum + heights[i], 0) + GRID_GAP * (col.length - 1),
          );
          const tallest = Math.max(...colHeights);
          const empty = count * tallest - total;
          if (!best || empty < best.empty || (empty === best.empty && count < best.count)) {
            best = { cols, empty, count };
          }
          return;
        }
        for (let col = 0; col < count; col += 1) {
          assign[index] = col;
          walk(index + 1);
        }
      };
      walk(0);
    }
    const found = best as { cols: number[][] } | null;
    return found ? found.cols : [heights.map((_, index) => index)];
  }, [panels]);

  const capturePoster = useCallback(async () => {
    if (!posterSize.width || !posterSize.height) return;
    try {
      // مهلة صارمة: لو تصوير البوستر علّق لأي سبب، المستخدم يشوف خطأ بدل ما
      // يفضل على «جاري تجهيز البوستر…» للأبد.
      const image = await Promise.race([
        captureView(posterRef, posterSize.width, posterSize.height, 1.5),
        new Promise<never>((_, reject) => {
          setTimeout(() => reject(new Error("poster-timeout")), 20000);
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
  const headScale = Math.min(2.4, Math.max(1, posterWidth / 1100));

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
                  <Text style={styles.loadingText}>جاري تجهيز البوستر…</Text>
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
                {/* صورة العنصر نفسه (أيقونة المعدة/صورة البطل) مش لوجو التطبيق:
                    اللاعب بيعرف الشكل مش الاسم، واللوجو مكانه بلوك التحميل. */}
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
                  <Text style={[styles.posterBrand, { fontSize: TYPE.label * headScale }]}>
                    HOK Hub
                  </Text>
                  <Text
                    style={[styles.posterTitle, { fontSize: TYPE.title * headScale }]}
                    numberOfLines={2}
                  >
                    {data.title}
                  </Text>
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

            {/* بلوك التحميل: هو اللي بيفتح باب التطبيق، فلازم يبقى كبير وواضح
                مش سطر رفيع في آخر الصورة (تصميم طارق). */}
            <View style={styles.posterFoot}>
              <Text style={[styles.posterTagline, { fontSize: TYPE.label * headScale }]}>
                الباقي كله في تطبيق HOK Hub
              </Text>
              <View style={styles.ctaRow}>
                <AppLogo size={Math.round(46 * headScale)} />
                <Text style={[styles.ctaBrand, { fontSize: 30 * headScale }]}>HOK Hub</Text>
              </View>
              <Text style={[styles.ctaLine, { fontSize: TYPE.section * headScale }]}>
                دليلك لاحتراف أونر أوف كينجز
              </Text>
              <View style={styles.ctaPill}>
                {/* سهم مرسوم بـView مش أيقونة خط: تصوير البوستر (html-to-image)
                    بيعمل embed لملف خط الأيقونات وده اللي كان بيعلّق الكابتشر. */}
                <View style={styles.ctaTriangle} />
                <Text style={[styles.ctaPillText, { fontSize: TYPE.label * headScale }]}>
                  حمّل دلوقتي من جوجل بلاي
                </Text>
              </View>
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
    posterHeadTop: { flexDirection: "row-reverse", alignItems: "center", gap: SPACING.sm },
    posterHeadText: { flex: 1, alignItems: "flex-end" },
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
      gap: SPACING.sm,
      marginTop: SPACING.xs,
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
      marginTop: SPACING.xs,
      paddingHorizontal: SPACING.md,
      paddingVertical: SPACING.xs,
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

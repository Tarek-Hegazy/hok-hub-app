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
const COLS = 5;
/** أقصى عدد سكرين شوتس في البوستر: صف واحد أفقي (لاندسكيب). */
const MAX_PANELS = 5;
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
  const count = Math.max(1, Math.round(safeTotal / safeViewport));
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

  const panels = useMemo(() => {
    if (!data) return [];
    const { captures } = data;
    const fallbackViewport = data.viewportHeight > 0 ? data.viewportHeight : 844;
    const rows: Array<{
      key: string;
      uri: string;
      logicalHeight: number;
      offset: number;
      sliceHeight: number;
      viewport: number;
      panelWidth: number;
      imageScale: number;
    }> = [];
    // بانلات كل كابتشر لوحدها، بعد ما نشيل الجزء المكرر من أولها (skipTop).
    const perCapture = captures.map((capture) => {
      // ارتفاع المحتوى من الصورة نفسها (بكسل ÷ المقياس) — أدق من onLayout /
      // onContentSizeChange، اللي ممكن يقول رقم أكبر من اللي اتصوّر فعلاً
      // فالبوستر بيطلع فيه بانلات فاضية في الآخر.
      const total =
        capture.width > 0
          ? (capture.height * (data.viewportWidth > 0 ? data.viewportWidth : 390)) / capture.width
          : capture.logicalHeight || fallbackViewport;
      // ارتفاع الشاشة الظاهر: الكابتشر بيقيسه بنفسه (منطقة السكرول على الويب)،
      // ولولا كده البانلات كانت بتطلع أطول من الشاشة الحقيقية وآخر بانل شريط رفيع.
      const viewport =
        capture.viewportHeight && capture.viewportHeight > 0
          ? capture.viewportHeight
          : fallbackViewport;
      const skip = Math.min(Math.max(0, Math.round(capture.skipTop ?? 0)), Math.max(0, total - 1));
      const bands = bandsFor(total - skip, viewport, capture.breaks).map((band) => ({
        offset: band.offset + skip,
        height: band.height,
      }));
      return { capture, total, bands };
    });

    // اختيار الخانات: الأفضل بانلات مليانة (محتوى حقيقي)، ومن غير تكرار
    // نفس الشاشة. البانل اللي آخرها فاضي بتتقصّر على آخر محتوى فيها.
    type Row = {
      captureIndex: number;
      uri: string;
      total: number;
      offset: number;
      height: number;
      ratio: number;
    };
    const full: Row[] = [];
    const partial: Row[] = [];
    perCapture.forEach(({ capture, total, bands }, captureIndex) => {
      const bottom = capture.contentBottom ?? total;
      bands.forEach((band) => {
        const filled = Math.min(band.height, Math.max(0, bottom - band.offset));
        const ratio = band.height > 0 ? filled / band.height : 0;
        const row: Row = {
          captureIndex,
          uri: capture.uri,
          total,
          offset: band.offset,
          height: band.height,
          ratio,
        };
        if (ratio >= 0.65) full.push(row);
        else partial.push(row);
      });
    });
    const chosen = full.slice(0, MAX_PANELS);
    if (chosen.length < MAX_PANELS) {
      [...partial]
        .sort((a, b) => b.ratio - a.ratio)
        .forEach((row) => {
          if (chosen.length < MAX_PANELS) chosen.push(row);
        });
    }
    chosen.sort((a, b) => a.captureIndex - b.captureIndex || a.offset - b.offset);
    const viewportWidth = data.viewportWidth > 0 ? data.viewportWidth : 390;
    chosen.forEach((row, index) => {
      const bottom = perCapture[row.captureIndex].capture.contentBottom ?? row.total;
      // البانل الجزئية بتتقصّر على آخر محتوى فيها: مفيش شريط فاضي تحت الكارت.
      const height =
        row.ratio < 1 ? Math.max(120, Math.min(row.height, bottom - row.offset)) : row.height;
      rows.push({
        key: `${row.captureIndex}-${index}`,
        uri: row.uri,
        logicalHeight: row.total,
        offset: row.offset,
        sliceHeight: height,
        viewport: perCapture[row.captureIndex].capture.viewportWidth || viewportWidth,
        panelWidth: 0,
        imageScale: 1,
      });
    });
    // كل بانل بتتكبّر عشان تملأ ارتفاع الصف: العرض بيبقى مختلف من بانل للتانية
    // (صف بعرض متفاوت) بس كل الكروت مليانة لآخرها من غير فراغ تحتيها.
    const rowHeight = rows.reduce((max, row) => Math.max(max, row.sliceHeight), 0);
    return rows.map((row) => {
      const imageScale = row.sliceHeight > 0 ? rowHeight / row.sliceHeight : 1;
      return {
        ...row,
        panelWidth: Math.max(80, Math.round(row.viewport * imageScale)),
        imageScale,
      };
    });
  }, [data]);

  const capturePoster = useCallback(async () => {
    if (!posterSize.width || !posterSize.height) return;
    try {
      const image = await captureView(posterRef, posterSize.width, posterSize.height, 1.5);
      setPosterUri(image.uri);
    } catch {
      setError("تعذر تجهيز صورة البوستر. جرّب تاني.");
    }
  }, [posterSize.width, posterSize.height]);

  // لما البوستر يترسم بمقاسه الكامل، بنصوّره — بعد ما المقاس يهدى.
  // مفيش «صوّرنا خلاص» هنا بقصد: ارتفاع البوستر بيتغيّر أكتر من مرة (الصور
  // بتحمّل والبانلات بتترتب) وكل تغيير بيلغي المؤقت اللي قبله. الحارس القديم
  // كان بيخلّي أول تغيير يلغي المؤقت ويمنع الجدولة التانية، فالبوستر يفضل
  // «جاري تجهيز البوستر…» للأبد (حصل في قايمة المعدات).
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
  // البوستر بقى عريض (البانلات بتتكبّر لارتفاع الصف)، فالهيدر والفوتر بيكبروا
  // معاه بنفس النسبة عشان مايبقوش سطر صغير في ركن صورة عريضة.
  const headScale = Math.min(2.4, Math.max(1, posterWidth / 1100));
  // عدد الأعمدة = أقل من ٤ لو الصور أقل (معدة ليها بانلين بس مش معنى كده بوستر
  // بعرض ٤ أعمدة نصّه فاضي): البوستر بيبقى بعرض المحتوى اللي فيه فعلًا.
  // الأعمدة = ٤، إلا لو كده بيسيب آخر صف فيه سكرين واحد وباقي العرض فاضي:
  // بنقلّل لـ٣ لو ٣ بيقسّم الصور على صفوف كاملة (٩ صور: ٣+٣+٣ أحسن من ٤+٤+١).
  const rowCount = Math.max(1, Math.ceil(panels.length / COLS));
  const cols = Math.max(1, Math.min(COLS, Math.ceil(panels.length / rowCount)));
  // عرض البوستر = مجموع عروض البانلات (كل واحدة بعرضها) + الفواصل والهوامش.
  const posterWidth =
    panels.reduce((sum, panel) => sum + panel.panelWidth, 0) +
    POSTER_PAD * 2 +
    GRID_GAP * Math.max(0, panels.length - 1);
  // ارتفاع كل صف = أطول بانل فيه، وكل بانل بتتمدد لارتفاع صفها: الخلية بتتملى
  // بكارت كامل بدل ما تفضل مساحة فاضية تحت أقصر بانل.
  const rowHeights = useMemo(() => {
    const heights: number[] = [];
    for (let start = 0; start < panels.length; start += cols) {
      const slice = panels.slice(start, start + cols);
      heights.push(Math.max(...slice.map((panel) => panel.sliceHeight)));
    }
    return heights;
  }, [panels, cols]);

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
                <AppLogo size={Math.round(40 * headScale)} />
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
              {panels.map((panel, panelIndex) => {
                const scale = panel.imageScale;
                const cellHeight = rowHeights[Math.floor(panelIndex / cols)] ?? panel.sliceHeight;
                return (
                  <View
                    key={panel.key}
                    style={[
                      styles.panel,
                      {
                        width: panel.panelWidth,
                        // كل البانلات بنفس ارتفاع الصف (العرض هو اللي بيتغيّر).
                        height: cellHeight,
                      },
                    ]}
                  >
                    {/* القص على ارتفاع البانل نفسه: الخلية ممكن تكون أطول (عشان
                        الصف يبقى مليان) والباقي بيتساب خلفية، مش محتوى البانل
                        اللي بعدها. */}
                    <View style={{ height: cellHeight, overflow: "hidden" }}>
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

            <View style={styles.posterFoot}>
              <Text style={[styles.posterTagline, { fontSize: TYPE.label * headScale }]}>
                {data.tagline}
              </Text>
              <Text style={[styles.posterStore, { fontSize: TYPE.caption * headScale }]}>
                حمّل التطبيق: HOK Hub على Google Play
              </Text>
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
      flexWrap: "wrap",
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
    posterStore: {
      fontFamily: APP_FONT.regular,
      fontSize: TYPE.caption,
      color: theme.textMuted,
      textAlign: "right",
      writingDirection: "rtl",
    },
  });

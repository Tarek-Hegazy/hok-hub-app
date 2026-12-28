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
import { PosterSection, SharePosterData } from "./types";
import { captureView, shareImage } from "./capture";

/**
 * تخطيط البوستر: صفوف أفقية فيها ٤ سكرين شوتس، مش عمودين طويلين — البوستر
 * بيطلع عريض وقصير (صورة طويلة ٥٦٠×٥٨٠٠ مش عملية للمشاركة).
 * عرض كل اسكرين بيتحسب من ارتفاع الصف (عشان كل كارت يبقى مليان)، وعرض
 * البوستر = مجموع عروضهم + الفواصل + الهوامش.
 */
/** عرض الكارت الواحد في البوستر (dp) — كل الكروت بنفس المقاس. */
const PANEL_WIDTH = 259;
const POSTER_PAD = 26;
const GRID_GAP = 10;

/**
 * قص كارت من صورة الكابتشر الكبيرة (ويب بس).
 * السبب: البوستر كان بيحط الصورة الكبيرة كاملة في كل كارت، ولما الكارت يتكرر
 * ٣ مرات من نفس الكابتشر الصورة بتتضاعف جوه الـSVG وتصوير البوستر يعلّق.
 */
async function cropCard(
  uri: string,
  offset: number,
  height: number,
  pixelsPerDp: number,
): Promise<string | null> {
  if (Platform.OS !== "web") return null;
  try {
    const image = new window.Image();
    image.src = uri;
    await image.decode();
    const sourceHeight = image.naturalHeight;
    const sourceWidth = image.naturalWidth;
    if (!sourceHeight || !sourceWidth || pixelsPerDp <= 0) return null;
    const ratio = pixelsPerDp;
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

/**
 * تقسيم أقسام الشاشة على الكروت: كل كارت بيبدأ وينتهي عند حد قسم، والتوزيع
 * بيقلّل مجموع الفرق عن الطول المتوسط (بدل التجميع الجشع اللي كان بيسيب
 * كارت طويل وكارت شريط). بترجّع عدد الأقسام في كل كارت.
 */
function partitionSections(heights: number[], groupCount: number, minHeight: number): number[] {
  const count = heights.length;
  if (!count) return [];
  const groups = Math.max(1, Math.min(groupCount, count));
  const prefix = [0];
  heights.forEach((height, index) => prefix.push(prefix[index] + height));
  const target = prefix[count] / groups;
  const cost = (from: number, to: number) => {
    const height = prefix[to] - prefix[from];
    const short = height < minHeight ? (minHeight - height) * 4 : 0;
    return Math.abs(height - target) + short;
  };
  const INF = Number.POSITIVE_INFINITY;
  const dp: number[][] = Array.from({ length: groups + 1 }, () => new Array(count + 1).fill(INF));
  const cut: number[][] = Array.from({ length: groups + 1 }, () => new Array(count + 1).fill(-1));
  dp[0][0] = 0;
  for (let group = 1; group <= groups; group += 1) {
    for (let index = group; index <= count; index += 1) {
      for (let previous = group - 1; previous < index; previous += 1) {
        if (dp[group - 1][previous] === INF) continue;
        const value = dp[group - 1][previous] + cost(previous, index);
        if (value < dp[group][index]) {
          dp[group][index] = value;
          cut[group][index] = previous;
        }
      }
    }
  }
  const sizes: number[] = [];
  let index = count;
  for (let group = groups; group >= 1; group -= 1) {
    const previous = cut[group][index];
    if (previous < 0) return [count];
    sizes.unshift(index - previous);
    index = previous;
  }
  return sizes;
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
      // بكسل لكل dp من العرض (مش الطول): عرض الكابشر (بكسل) على عرض المحتوى
      // (dp). الطول مش مقياس صالح لأن ارتفاع النود المنطقي بيساوي ارتفاع
      // المحتوى المرسوم + بادنج، فكان بيطلّع قص مزحوط لكارت في نص الشاشة.
      const pixelsPerDp =
        capture.width > 0 && contentWidth > 0 ? capture.width / contentWidth : 0;
      const logicalWidth = contentWidth;
      // ارتفاع المحتوى من الصورة نفسها (بكسل ÷ المقياس) — أدق من onLayout.
      const total =
        pixelsPerDp > 0
          ? capture.logicalHeight
          : capture.width > 0
            ? (capture.height * contentWidth) / capture.width
            : capture.logicalHeight || fallbackViewport;
      const viewport =
        capture.viewportHeight && capture.viewportHeight > 0
          ? capture.viewportHeight
          : fallbackViewport;
      return { capture, total, viewport, pixelsPerDp, logicalWidth };
    });

    type Card = { captureIndex: number; offset: number; height: number; fillHeight?: number };
    let cards: Card[] = [];
    if (data.cards && data.cards.length) {
      // الشاشة حدّدت الكروت بنفسها (البطل: ٥ أقسام محددة).
      cards = data.cards;
    } else if (data?.blockRects && data.blockRects.length) {
      // الشاشة قاست البلوكات بنفسها: كل كارت = بلوك كامل، مفيش أي قص.
      const wanted =
        data.cardTarget && data.cardTarget > 0 ? Math.round(data.cardTarget) : data.blockRects.length;
      const blocks: Array<{ offset: number; height: number }> = data.blockRects
        .filter((block) => block.height >= 140)
        .slice(0, wanted)
        .map((block) => ({
          offset: Math.max(0, Math.round(block.offset)),
          height: Math.round(block.height),
        }));
      // لو الشاشة عرفت أقل من عدد الكروت المطلوب، بنقسّم أكبر بلوك من الداخل
      // عند حدود عناصر حقيقية (مش في نص عنصر) لحد ما نوصل للعدد.
      const captureInfo = info[0];
      const innerCandidates = captureInfo
        ? Array.from(
            new Set([
              ...(captureInfo.capture.breaks ?? []),
              ...(captureInfo.capture.innerBreaks ?? []),
            ]),
          )
            .map((value) => Math.round(value) - (captureInfo.capture.skipTop ?? 0))
            .filter((value) => value > 0)
            .sort((a, b) => a - b)
        : [];
      if (blocks.length === 1 && wanted > 1) {
        // بلوك واحد كبير: بنقسّمه لأجزاء متساوية والقطع عند أقرب حد عنصر
        // حقيقي، فالأجزاء تطلع بنفس الطول تقريبًا ومفيش عنصر بيتقطع.
        const block = blocks[0];
        // آخر حد عنصر حقيقي: تحته فراغ (البادنج بتاع الكارت) — مش محتوى،
        // فبنقص البلوك عنده عشان مايطلعش كارت فاضي في البوستر.
        const lastInner = innerCandidates.length
          ? innerCandidates[innerCandidates.length - 1]
          : 0;
        const contentEnd =
          lastInner > block.offset + 200
            ? Math.min(block.offset + block.height, lastInner + 60)
            : block.offset + block.height;
        const usable = contentEnd - block.offset;
        const targets: number[] = [];
        for (let index = 1; index < wanted; index += 1) {
          targets.push(block.offset + (usable * index) / wanted);
        }
        const cuts: number[] = [];
        targets.forEach((target) => {
          let cut = -1;
          let bestDiff = Number.POSITIVE_INFINITY;
          innerCandidates.forEach((value) => {
            if (value <= block.offset + 100 || value >= contentEnd - 100) return;
            if (cuts.includes(value)) return;
            const diff = Math.abs(value - target);
            if (diff < bestDiff) {
              bestDiff = diff;
              cut = value;
            }
          });
          if (cut >= 0) cuts.push(cut);
        });
        cuts.sort((a, b) => a - b);
        const edges = [block.offset, ...cuts, contentEnd];
        blocks.length = 0;
        edges.slice(0, -1).forEach((top, index) => {
          const height = edges[index + 1] - top;
          if (height >= 140) blocks.push({ offset: top, height });
        });
      }
      blocks.forEach((block) => cards.push({ captureIndex: 0, ...block }));
      const tallest = cards.reduce((max, card) => Math.max(max, card.height), 0);
      if (tallest > 0) {
        cards = cards.map((card) => ({ ...card, fillHeight: tallest }));
      }
    } else if (data?.blockCards) {
      // وضع البلوكات الكاملة (طلب طارق ٢٨ ديسمبر): كل كارت = بلوك كامل من
      // أوله لآخره، مفيش قص جوه أي عنصر. لو الشاشة مالهاش أقسام خارجية،
      // بنقسّم العناصر نفسها لمجموعات متساوية والقطع بيقع بين عنصرين.
      info.forEach((item, captureIndex) => {
        const skip = Math.min(
          Math.max(0, Math.round(item.capture.skipTop ?? 0)),
          Math.max(0, item.total - 1),
        );
        const contentBottom = item.capture.contentBottom ?? 0;
        const total =
          contentBottom > 0
            ? Math.max(120, Math.round(Math.min(item.total, contentBottom - skip + 4)))
            : Math.max(120, Math.round(item.total - skip));
        const wanted =
          data?.cardTarget && data.cardTarget > 0 ? Math.round(data.cardTarget) : 3;
        const normalize = (values: number[] | undefined) =>
          Array.from(
            new Set(
              (values ?? [])
                .map((value) => Math.round(value) - skip)
                .filter((value) => value > 60 && value < total - 60),
            ),
          ).sort((a, b) => a - b);
        const outer = normalize(item.capture.breaks);
        let cuts: number[];
        if (outer.length >= wanted - 1) {
          cuts = outer.slice(0, wanted - 1);
        } else {
          // مفيش أقسام واضحة: بنقسم عند حدود العناصر نفسها (أقرب حد للهدف).
          const items = normalize(item.capture.innerBreaks);
          const points = [0, ...items, total];
          cuts = [];
          for (let index = 1; index < wanted; index += 1) {
            const target = (total * index) / wanted;
            let best = -1;
            let bestDiff = Number.POSITIVE_INFINITY;
            points.forEach((value) => {
              if (value <= 60 || value >= total - 60 || cuts.includes(value)) return;
              const diff = Math.abs(value - target);
              if (diff < bestDiff) {
                bestDiff = diff;
                best = value;
              }
            });
            if (best >= 0) cuts.push(best);
          }
          cuts.sort((a, b) => a - b);
        }
        const edges = [0, ...cuts, total];
        const blockCap = Math.round(item.viewport * 2);
        edges.slice(0, -1).forEach((top, index) => {
          const next = edges[index + 1];
          const height = next - top;
          // بلوك أطول من سكرينين بنسيبه بدل ما نقصّه.
          if (height < 140 || height > blockCap) return;
          cards.push({ captureIndex, offset: top + skip, height });
        });
      });
      // توحيد الطول: كل الكروت تاخد أطول بلوك، والصورة تتمدد شوية (مسموح).
      const tallest = cards.reduce((max, card) => Math.max(max, card.height), 0);
      if (tallest > 0) {
        cards = cards.map((card) => ({ ...card, fillHeight: tallest }));
      }
    } else {
      // تلقائي: كل بلوك (قسم صغير) بيبقى كارت لوحده. القطع عند حدود البلوكات
      // اللي الكابتشر قاسها، فمفيش صف بيتقطع في نصه، والبוסטر بيطلع عريض من
      // أعمدة كروت قصيرة بدل عمود واحد طويل.
      info.forEach((item, captureIndex) => {
        const skip = Math.min(
          Math.max(0, Math.round(item.capture.skipTop ?? 0)),
          Math.max(0, item.total - 1),
        );
        // آخر بيكسل فيه محتوى: الفراغ اللي تحت آخر عنصر مايدخلش في البوستر
        // (كان بيطلع صندوق مبروز فاضي في آخر كارت).
        const contentBottom = item.capture.contentBottom ?? 0;
        const usable =
          contentBottom > 0
            ? Math.min(item.total, contentBottom - skip + 4)
            : item.total - skip;
        const total = Math.max(120, Math.round(usable));
        // حدود الأقسام الخارجية لو موجودة؛ ولو الشاشة مالهاش أقسام خارجية
        // (قوايم زي التيير ليست والأركانا) بنستخدم حدود البلوكات الأدق.
        // كل حدود البلوكات (أقسام + بلوكات داخلية) مرشحة للقطع، عشان أقرب
        // حد للهدف يبقى قريب جدًا والكروت تطلع متساوية من غير قص جوه عنصر.
        const cutSource = Array.from(
          new Set([...(item.capture.breaks ?? []), ...(item.capture.innerBreaks ?? [])]),
        );
        const cuts = Array.from(
          new Set(
            cutSource
              .map((value) => Math.round(value) - skip)
              .filter((value) => value > 60 && value < total - 60),
          ),
        ).sort((a, b) => a - b);
        // حدود متلاصقة (فرق أقل من ٤٠dp) مش نقط قطع مفيدة — بتعمل كروت شريط.
        const picked: number[] = [];
        cuts.forEach((value) => {
          const previous = picked.length ? picked[picked.length - 1] : 0;
          if (value - previous > 40) picked.push(value);
        });
        // لو مفيش أي حد بلوك (شاشة قايمة مفيهاش عناوين كفاية) بنقسم بالتساوي.
        if (!picked.length) {
          const wantedBands = data?.cardTarget && data.cardTarget > 0 ? Math.round(data.cardTarget) : 0;
          const bandCount = Math.min(
            4,
            Math.max(wantedBands || 2, Math.round(total / (item.viewport * 0.4))),
          );
          for (let index = 1; index < bandCount; index += 1) {
            picked.push(Math.round((total * index) / bandCount));
          }
        }
        const points = [0, ...picked, total];
        const segments = points.slice(0, -1).map((top, index) => ({
          offset: top + skip,
          height: points[index + 1] - top,
        }));
        // عدد الكروت: لو الشاشة طالبة رقم معيّن (التيير ليست: ٢) بنلتزم بيه،
        // غير كده بنختار اللي بيقرّب نسبة البوستر من اللاندسكيب.
        const headerGuess = 150;
        let groupCount = Math.min(3, Math.max(2, segments.length));
        const wanted = data?.cardTarget && data.cardTarget > 0 ? Math.round(data.cardTarget) : 0;
        if (wanted > 0) {
          groupCount = Math.min(wanted, segments.length);
        } else {
          let bestScore = Number.POSITIVE_INFINITY;
          for (let count = 2; count <= Math.min(4, segments.length); count += 1) {
            const width = count * PANEL_WIDTH + GRID_GAP * (count - 1) + POSTER_PAD * 2;
            const ratio = width / (total / count + headerGuess);
            const score = Math.abs(ratio - 1.33);
            if (score < bestScore) {
              bestScore = score;
              groupCount = count;
            }
          }
        }
        const sizes = partitionSections(
          segments.map((segment) => segment.height),
          groupCount,
          Math.max(160, item.viewport * 0.3),
        );
        let cursor = 0;
        sizes.forEach((size) => {
          const slice = segments.slice(cursor, cursor + size);
          if (!slice.length) return;
          cards.push({
            captureIndex,
            offset: slice[0].offset,
            height: slice.reduce((sum, segment) => sum + segment.height, 0),
          });
          cursor += size;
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
    return planRef.current.map((card, index) => {
      const item = info[card.captureIndex] ?? info[0];
      const imageScale = PANEL_WIDTH / (item.logicalWidth > 0 ? item.logicalWidth : contentWidth);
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
        // في وضع البلوكات الكاملة الطول الموحّد بيجي من fillHeight، والصورة
        // بتتمدد على طول الخلية (مفيش قص، وفرق التمدد بسيط).
        cellHeight: (card.fillHeight ?? card.height) * imageScale,
        fill: card.fillHeight ? card.fillHeight * imageScale : 0,
        imageScale,
        pixelsPerDp: item.pixelsPerDp > 0 ? item.pixelsPerDp : 0,
      };
    });
  }, [data, cropped]);

  useEffect(() => {
    if (!data || Platform.OS !== "web") return;
    if (data.sections && data.sections.length) return;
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
        const pixelsPerDp =
          capture.width > 0 && contentWidth > 0 ? capture.width / contentWidth : 0;
        const uri = await cropCard(capture.uri, card.offset, card.height, pixelsPerDp);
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
    // صف واحد (معدات/تعاويذ/أدوات) أو شاشة من غير كروت محددة: كارت لكل عمود.
    if (data?.layout === "row" || !data?.cards || !data.cards.length) {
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

  // أطول عمود في الشبكة: بيحدد الفراغ اللي فاضل تحت كروت العمود الأول
  // (بوستر البطل: تحت كارت المهارات) — بيتحط فيه شريط فيديوهات الشرح.
  const gridHeight = useMemo(
    () =>
      columns.reduce((max, column) => {
        const height =
          column.reduce((sum, index) => sum + (panels[index]?.cellHeight ?? 0), 0) +
          GRID_GAP * Math.max(0, column.length - 1);
        return Math.max(max, height);
      }, 0),
    [columns, panels],
  );

  // وضع الداتا: البوستر مرسوم من أقسام، مش سكرين شوت — مفيش تصوير ولا قص.
  const sectionsMode = Boolean(data?.sections && data.sections.length);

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
    if (data.sections && data.sections.length) {
      void capturePoster();
      return;
    }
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
  // عدد الأعمدة: كروت السكرين شوت، أو أقسام البوستر المرسوم من الداتا.
  const columnCount = sectionsMode
    ? (data?.sections?.length ?? 0)
    : columns.length;
  const posterWidth =
    columnCount * PANEL_WIDTH + POSTER_PAD * 2 + GRID_GAP * Math.max(0, columnCount - 1);
  // الهيدر والفوتر بيكبروا مع عرض البوستر عشان مايبقوش سطر صغير في ركنه.
  // بوستر بعمود واحد (زي شاشة المعدة) أضيق من إن الهيدر ياخد اسم العنصر
  // وبلوك التحميل جنب بعض: بنصغّر الهيدر عشان مايحصلش تراكب.
  // الهيدر بيكبر مع عرض البوستر، فالشكل يبقى واحد في كل البوسترات (بطل /
  // معدات / تيير ليست). طارق طلب الهيدر يبقى الضعف وواضح (٢٧ ديسمبر).
  const headScale = data?.headerScale
    ? data.headerScale
    : Math.min(2.6, Math.max(1.2, posterWidth / 400));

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
                      // cover: صورة البطل الطولية كانت بتطلع بشرايط سودة جوه الإطار
                      // المربع. القص من فوق وتحت مش من الجنب، والوش في النص العلوي.
                      resizeMode="cover"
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
                  <View
                    style={[
                      styles.ctaPill,
                      {
                        paddingHorizontal: Math.round(9 * headScale),
                        paddingVertical: Math.round(5 * headScale),
                      },
                    ]}
                  >
                    {/* سهم مرسوم بـView مش أيقونة خط: تصوير البوستر (html-to-image)
                        بيعمل embed لملف خط الأيقونات وده اللي كان بيعلّق الكابتشر. */}
                    <View style={styles.ctaTriangle} />
                    <Text
                      style={[
                        styles.ctaPillText,
                        {
                          fontSize: TYPE.caption * headScale,
                          // lineHeight ثابت: من غيره الكابتشر بيرسم النص بخط
                          // أطول من الصندوق فحروفه كانت بتتقص من فوق.
                          lineHeight: Math.round(TYPE.caption * headScale * 1.5),
                        },
                      ]}
                    >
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
              {data.intro === "" ? null : (
                <Text style={[styles.posterIntro, { fontSize: TYPE.caption * headScale }]}>
                  {data.intro ??
                    "أبطال · معدات · تعاويذ · أرواح · أدلة وبوسز — كل حاجة عن هوك في مكان واحد"}
                </Text>
              )}
            </View>

            {/* سطر الدعوة للتحميل — بديل السطر القديم اللي كان تحت البوستر. */}
            {data.hideCta ? null : (
              <Text style={[styles.posterCtaLine, { fontSize: TYPE.caption * headScale }]}>
                فيه تفاصيل كتيرة عن اللعبة مش باينة هنا، حمّل التطبيق عشان تتصفح كل المعلومات
              </Text>
            )}

            {sectionsMode ? (
              <View style={[styles.grid, { alignItems: "stretch" }]}>
                {data.sections?.map((section: PosterSection, sectionIndex: number) => (
                  <View
                    key={`sec-${sectionIndex}`}
                    style={[styles.sectionCard, { width: PANEL_WIDTH, flexGrow: 1 }]}
                  >
                    <View style={styles.sectionHead}>
                      <Text style={styles.sectionTitle}>{section.title}</Text>
                      {section.meta ? (
                        <Text style={styles.sectionMeta}>{section.meta}</Text>
                      ) : null}
                    </View>
                    <View style={styles.sectionRows}>
                      {section.rows.map((row, rowIndex) => (
                      <View key={`row-${rowIndex}`} style={styles.sectionRow}>
                        <View style={styles.sectionRowTop}>
                          <Text style={styles.sectionRowLabel} numberOfLines={2}>
                            {row.label}
                          </Text>
                          {row.value ? (
                            <Text
                              style={[
                                styles.sectionRowValue,
                                row.tone === "up"
                                  ? { color: theme.successBright }
                                  : row.tone === "down"
                                    ? { color: theme.dangerDeep }
                                    : row.tone === "new"
                                      ? { color: theme.primary }
                                      : null,
                              ]}
                            >
                              {row.value}
                            </Text>
                          ) : null}
                        </View>
                        {row.note ? (
                          <Text style={styles.sectionRowNote} numberOfLines={2}>
                            {row.note}
                          </Text>
                        ) : null}
                        </View>
                      ))}
                    </View>
                  </View>
                ))}
              </View>
            ) : (
            <View style={styles.grid}>
              {columns.map((column, columnIndex) => {
                const columnHeight =
                  column.reduce((sum, index) => sum + (panels[index]?.cellHeight ?? 0), 0) +
                  GRID_GAP * Math.max(0, column.length - 1);
                // الفرق ناقص الفاصل: الكارت الجديد بيضيف gap فلو ماشلناهوش
                // البوستر بيطول ١٠dp.
                const leftover = Math.round(gridHeight - columnHeight - GRID_GAP);
                return (
                <View key={`col-${columnIndex}`} style={styles.gridColumn}>
                  {column.map((cardIndex) => {
                    const panel = panels[cardIndex];
                    if (!panel) return null;
                    const scale = panel.imageScale;
                    return (
                      <View
                        key={panel.key}
                        style={[
                          styles.panel,
                          { width: panel.panelWidth, height: panel.cellHeight },
                        ]}
                      >
                        {/* إطار الكارت = طول محتواه بالظبط: مفيش صندوق فاضي تحته. */}
                        <View style={{ height: panel.cellHeight, overflow: "hidden" }}>
                          <Image
                            source={{ uri: panel.uri }}
                            style={{
                              width: panel.panelWidth,
                              height: panel.fill > 0 ? panel.fill : panel.logicalHeight * scale,
                              marginTop: panel.fill > 0 ? 0 : -panel.offset * scale,
                            }}
                            resizeMode="stretch"
                          />
                        </View>
                      </View>
                    );
                  })}
                  {/* فيديوهات الشرح: بتملا الفراغ اللي تحت كروت العمود الأول
                      (بوستر البطل) — بنفس ارتفاع الفراغ بالظبط، فمفيش قص ولا
                      زيادة في طول البوستر (طلب طارق ٢٧ ديسمبر). */}
                  {columnIndex === 0 && data.videos && leftover > 90 ? (
                    <View
                      style={[
                        styles.panel,
                        styles.videoCard,
                        { width: PANEL_WIDTH, height: leftover },
                      ]}
                    >
                      <View style={styles.videoCardHead}>
                        <View style={styles.videoPlayCircle}>
                          <View style={styles.videoPlayTriangle} />
                        </View>
                        <Text style={styles.videoCardTitle}>فيديوهات الشرح</Text>
                      </View>
                      {data.videos.length ? (
                        <View style={styles.videoRows}>
                          {data.videos.slice(0, 3).map((video, index) => (
                            <View key={`video-${index}`} style={styles.videoRow}>
                              <View style={styles.videoRowThumb}>
                                {video.thumbnail ? (
                                  <Image
                                    source={{ uri: video.thumbnail }}
                                    style={styles.videoThumbImage}
                                    resizeMode="cover"
                                  />
                                ) : null}
                                <View style={styles.videoPlay}>
                                  <View style={styles.videoPlayTriangle} />
                                </View>
                              </View>
                              <Text style={styles.videoRowTitle} numberOfLines={2}>
                                {video.title}
                              </Text>
                            </View>
                          ))}
                        </View>
                      ) : (
                        <View style={styles.videoEmpty}>
                          <View style={styles.videoPlayCircle}>
                            <View style={styles.videoPlayTriangle} />
                          </View>
                          <Text style={styles.videoEmptyText}>فيديوهات الشرح جوه التطبيق</Text>
                        </View>
                      )}
                    </View>
                  ) : null}
                </View>
                );
              })}
            </View>
            )}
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
    headItem: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: SPACING.sm,
      flexShrink: 1,
    },
    headCta: { alignItems: "flex-start", gap: 2, flexShrink: 0 },
    videoCard: {
      padding: SPACING.sm,
      gap: 6,
      backgroundColor: theme.surface,
    },
    videoCardHead: { flexDirection: "row-reverse", alignItems: "center", gap: 6 },
    videoCardTitle: {
      fontFamily: APP_FONT.bold,
      fontSize: TYPE.caption,
      color: theme.goldBright,
      writingDirection: "rtl",
    },
    videoPlayCircle: {
      width: 18,
      height: 18,
      borderRadius: 9,
      borderWidth: 1,
      borderColor: theme.goldBright,
      alignItems: "center",
      justifyContent: "center",
    },
    videoRows: { flex: 1, gap: 6 },
    videoRow: { flex: 1, flexDirection: "row-reverse", alignItems: "center", gap: 6 },
    videoRowThumb: {
      height: "100%",
      aspectRatio: 16 / 9,
      maxWidth: "52%",
      borderRadius: 4,
      overflow: "hidden",
      backgroundColor: theme.background,
      borderWidth: BORDER.hairline,
      borderColor: theme.goldHairline,
    },
    videoThumbImage: { width: "100%", height: "100%" },
    videoPlay: {
      ...StyleSheet.absoluteFillObject,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: "rgba(0,0,0,0.32)",
    },
    videoPlayTriangle: {
      width: 0,
      height: 0,
      borderTopWidth: 7,
      borderBottomWidth: 7,
      borderLeftWidth: 11,
      borderTopColor: "transparent",
      borderBottomColor: "transparent",
      borderLeftColor: "#FFFFFF",
    },
    videoRowTitle: {
      flex: 1,
      fontFamily: APP_FONT.medium,
      fontSize: TYPE.caption,
      color: theme.textPrimary,
      textAlign: "right",
      writingDirection: "rtl",
    },
    videoEmpty: { flex: 1, alignItems: "center", justifyContent: "center", gap: 6 },
    videoEmptyText: {
      fontFamily: APP_FONT.medium,
      fontSize: TYPE.caption,
      color: theme.textSecondary,
      textAlign: "center",
      writingDirection: "rtl",
    },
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
    sectionCard: {
      backgroundColor: theme.surface,
      borderRadius: RADIUS.lg,
      borderWidth: BORDER.hairline,
      borderColor: theme.goldHairline,
      paddingHorizontal: 10,
      paddingVertical: 8,
      gap: 6,
    },
    sectionRows: {
      flexGrow: 1,
      justifyContent: "space-between",
      gap: 6,
    },
    sectionHead: {
      alignItems: "flex-end",
      gap: 2,
      paddingBottom: 6,
      borderBottomWidth: BORDER.hairline,
      borderBottomColor: theme.goldHairline,
    },
    sectionTitle: {
      fontFamily: APP_FONT.bold,
      fontSize: 13,
      color: theme.text,
      textAlign: "right",
      writingDirection: "rtl",
    },
    sectionMeta: {
      fontFamily: APP_FONT.regular,
      fontSize: 9.5,
      color: theme.textSecondary,
      textAlign: "right",
      writingDirection: "rtl",
    },
    sectionRow: {
      borderBottomWidth: BORDER.hairline,
      borderBottomColor: theme.goldHairline,
      paddingBottom: 5,
      gap: 2,
    },
    sectionRowTop: {
      flexDirection: "row-reverse",
      alignItems: "center",
      justifyContent: "space-between",
      gap: 6,
    },
    sectionRowLabel: {
      flexShrink: 1,
      fontFamily: APP_FONT.semibold,
      fontSize: 10.5,
      color: theme.text,
      textAlign: "right",
      writingDirection: "rtl",
    },
    sectionRowValue: {
      fontFamily: APP_FONT.bold,
      fontSize: 10.5,
      color: theme.primary,
      textAlign: "left",
    },
    sectionRowNote: {
      fontFamily: APP_FONT.regular,
      fontSize: 9,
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

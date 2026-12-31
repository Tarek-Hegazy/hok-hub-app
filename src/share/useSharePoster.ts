// src/share/useSharePoster.ts
//
// هوك واحد بيجهّز البوستر لأي شاشة: بيفتح الأكورديونات، بيستنى الليّاوت،
// بيصوّر محتوى الشاشة، ويرجّع بيانات البوستر للـSharePosterModal.
// الشاشة عليها بس: contentRef + onContentLayout + الزرار.

import { useCallback, useRef, useState } from "react";
import { LayoutChangeEvent, useWindowDimensions, View } from "react-native";

import { captureView } from "./capture";
import { SHARE_POSTER_ENABLED, showShareComingSoon } from "./shareComingSoon";
import { setShareExpanded, wait } from "./shareMode";
import type { PosterSection, SharePosterData } from "./types";

type Options = {
  /** عنوان البوستر (اسم البطل/المعدة/الأداة). */
  title: string;
  /** سطر صغير تحت العنوان. */
  subtitle?: string;
  /** سطر الدعوة آخر البوستر. */
  tagline?: string;
  /** رسالة الخطأ لو الكابتشر فشل. */
  errorText?: string;
  /** عدد كروت البوستر المطلوب (التيير ليست: ٢). */
  cardTarget?: number;
  /** مقياس هيدر البوستر لو الشاشة عايزاه أصغر/أكبر من القاعدة. */
  headerScale?: number;
  /** سطر تعريفي قصير تحت العنوان بدل السطر الطويل الافتراضي. */
  intro?: string;
  /** يشيل سطر الدعوة الطويل اللي فوق الكروت. */
  hideCta?: boolean;
  /** كروت = بلوكات كاملة من غير أي قص. */
  blockCards?: boolean;
  /** الشاشة بتقيس البلوكات بنفسها وترجّعها وقت الكابتشر. */
  getBlockRects?: () => Array<{ offset: number; height: number }>;
  /** بوستر مرسوم من الداتا بدل سكرين شوت (مفيش كابتشر ولا قص). */
  sections?: PosterSection[];
};

export function useSharePoster({
  title,
  subtitle,
  tagline,
  errorText,
  cardTarget,
  headerScale,
  intro,
  hideCta,
  blockCards,
  getBlockRects,
  sections,
}: Options) {
  const windowSize = useWindowDimensions();
  const contentRef = useRef<View>(null);
  const sizeRef = useRef({ width: 0, height: 0 });
  const [posterData, setPosterData] = useState<SharePosterData | null>(null);
  const [preparing, setPreparing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const onContentLayout = useCallback((event: LayoutChangeEvent) => {
    const { width, height } = event.nativeEvent.layout;
    sizeRef.current = { width, height };
  }, []);

  const capture = useCallback(async () => {
    // الشير متوقف مؤقتًا (طلب طارق ٣١ ديسمبر): توست بدل الكابتشر. قبل كده أي
    // زرار شير كان بيسيب الشاشة على أوفرلاي التجهيز وبعدها شاشة بيضا فاضية.
    if (!SHARE_POSTER_ENABLED) {
      showShareComingSoon();
      return;
    }
    if (preparing) return;
    setPreparing(true);
    setError(null);
    try {
      // كل الأكورديونات تفتح قبل الكابتشر، وبعدين نقفلها.
      setShareExpanded(true);
      await wait(450);
      const size = sizeRef.current;
      if (sections && sections.length) {
        // بوستر من الداتا: مفيش سكرين شوت خالص.
        setPosterData({
          title,
          subtitle: subtitle ?? "",
          tagline: tagline ?? `جرّب ${title} من تطبيق هوك هاب`,
          captures: [],
          viewportHeight: windowSize.height,
          viewportWidth: size.width || windowSize.width,
          sections,
          ...(headerScale ? { headerScale } : {}),
          ...(intro !== undefined ? { intro } : {}),
          ...(hideCta ? { hideCta } : {}),
        });
        return;
      }
      const image = await captureView(contentRef, size.width, size.height, 2);
      const blockRects = getBlockRects ? getBlockRects() : [];
      setPosterData({
        title,
        subtitle: subtitle ?? "",
        tagline: tagline ?? `جرّب ${title} من تطبيق هوك هاب`,
        captures: [
          {
            ...image,
            label: title,
            logicalHeight:
              size.height || image.height / (image.width / (size.width || windowSize.width)),
          },
        ],
        viewportHeight: windowSize.height,
        viewportWidth: size.width || windowSize.width,
        ...(cardTarget ? { cardTarget } : {}),
        ...(headerScale ? { headerScale } : {}),
        ...(intro !== undefined ? { intro } : {}),
        ...(hideCta ? { hideCta } : {}),
        ...(blockCards ? { blockCards } : {}),
        ...(blockRects.length ? { blockRects } : {}),
      });
    } catch {
      setError(errorText ?? "تعذر تجهيز البوستر. جرّب تاني.");
    } finally {
      setShareExpanded(false);
      setPreparing(false);
    }
  }, [
    preparing,
    title,
    subtitle,
    tagline,
    errorText,
    cardTarget,
    headerScale,
    intro,
    hideCta,
    blockCards,
    getBlockRects,
    sections,
    windowSize.height,
    windowSize.width,
  ]);

  const closePoster = useCallback(() => setPosterData(null), []);

  return { contentRef, onContentLayout, capture, preparing, posterData, closePoster, error };
}

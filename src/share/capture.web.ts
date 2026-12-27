// src/share/capture.web.ts
//
// كابتشر الشاشة على الويب (نسخة المعاينة): html-to-image بيحوّل الـDOM node
// لصورة. الصور البعيدة بتيجي من camp.honorofkings.com وده **مش** بيبعت
// Access-Control-Allow-Origin، فأي canvas بيرسمها بيطلع فاضي (نفس السبب اللي
// خلّى المشروع يعمل service worker للصور). عشان كده بنمرّر صور اللعبة على
// rewrite نفس-الأصل في vercel.json (`/media/*` → الهوست الأصلي) وقت الكابتشر
// بس، وبعدها بنرجّع الـsrc الأصلي — الشاشة نفسها مش بتتغير.

import { toPng } from "html-to-image";

import { CapturedImage, captureScaleFor } from "./types";

export { captureScaleFor };

/** هوستات محتاجة المرور على الـproxy عشان تدخل الصورة. */
const PROXIED_HOSTS: Record<string, string> = {
  "camp.honorofkings.com": "/media",
  // صور اللعبة بقت بتتحوّل من worker على Cloudflare (صورة البطل الكبيرة وحجارة
  // الأركانا) — من غير بروكسي بترجع سودة/فاضية في الكابتشر لأن الـworker مش
  // بيبعت Access-Control-Allow-Origin.
  "hokhub-images.tarek95506.workers.dev": "/media-hok",
  // ثامبنيلات فيديوهات الشرح في هيدر بوستر البطل.
  "img.youtube.com": "/media-yt",
  "static.wikia.nocookie.net": "/media-wikia",
  "zilliongamer.com": "/media-zg",
};

type AnyRef = { current: unknown };

function domNode(ref: AnyRef): HTMLElement | null {
  const current = ref?.current as
    (HTMLElement & { getScrollableNode?: () => HTMLElement }) | null | undefined;
  if (!current) return null;
  if (typeof HTMLElement !== "undefined" && current instanceof HTMLElement) return current;
  if (typeof current.getScrollableNode === "function") {
    return current.getScrollableNode() ?? null;
  }
  return null;
}

function proxiedUrl(raw: string): string {
  try {
    const url = new URL(raw, window.location.href);
    const base = PROXIED_HOSTS[url.hostname];
    if (!base) return raw;
    return `${base}${url.pathname}${url.search}`;
  } catch {
    return raw;
  }
}

/** أقرب أصل بيسكرول حوالين الـnode — ده اللي بيحدد ارتفاع الشاشة الظاهر. */
function scrollParent(node: HTMLElement): HTMLElement | null {
  let current = node.parentElement;
  while (current) {
    const style = window.getComputedStyle(current);
    if (/(auto|scroll)/.test(style.overflowY) && current.clientHeight > 120) return current;
    current = current.parentElement;
  }
  return null;
}

/**
 * مواضع الحدود الطبيعية جوه الصورة: بداية كل بلوك كبير (قسم/كارت/صف).
 * البوستر بيقصّ البانلات على الحدود دي، فمفيش عنصر بيتقطع في نصه.
 */
let innerCuts: number[] = [];

function measureBreaks(root: HTMLElement, total: number): number[] {
  innerCuts = [];
  if (!total) return [];
  const rootTop = root.getBoundingClientRect().top;
  const nodes = root.querySelectorAll<HTMLElement>("*");
  const limit = Math.min(nodes.length, 12000);
  const blocks: HTMLElement[] = [];
  const tops = new Map<HTMLElement, number>();
  for (let index = 0; index < limit; index += 1) {
    const node = nodes[index];
    const rect = node.getBoundingClientRect();
    // بلوكات كبيرة بس: الأفاتار والشيبس الصغيرة مش نقط قطع كويسة.
    if (rect.height < 64 || rect.width < 140) continue;
    const top = Math.round(rect.top - rootTop);
    if (top <= 24 || top >= total - 24) continue;
    blocks.push(node);
    tops.set(node, top);
  }
  // نقط القطع = بداية الأقسام الخارجية بس. القطع جوه كارت (زي بلوك الدايرة
  // جوه كارت «مناسبة لـ») بيسيب عنوان الكارت في آخر بانل والمحتوى في اللي بعدها.
  const known = new Set(blocks);
  const outer: number[] = [];
  blocks.forEach((node) => {
    let parent = node.parentElement;
    while (parent && parent !== root) {
      if (known.has(parent)) return;
      parent = parent.parentElement;
    }
    const top = tops.get(node);
    if (typeof top === "number") outer.push(top);
  });
  const cuts = outer.length >= 2 ? outer : blocks.map((node) => tops.get(node) ?? 0);
  const sorted = Array.from(new Set(cuts)).sort((a, b) => a - b);
  // حدود أدق (بلوكات جوه القسم) — البوستر بيقصّر بيها الكروت الطويلة من غير
  // ما يقطع صف في نصه.
  innerCuts = Array.from(new Set(blocks.map((node) => tops.get(node) ?? 0)))
    .filter((value) => value > 24 && value < total - 24)
    .sort((a, b) => a - b);
  return sorted;
}

/**
 * آخر بيكسل مرسوم جوه الـnode. العناصر اللي بتطلع بره صندوقها (overflow:
 * visible) مش داخلة في offsetHeight، ولو قصّينا عند الصندوق بنقطعها.
 */
function paintedBottom(root: HTMLElement): number {
  const rootRect = root.getBoundingClientRect();
  // بنقيس آخر عنصر مرسوم جوه الصندوق، مش الصندوق نفسه: الـpadding اللي تحت
  // آخر عنصر كان بيتحسب «محتوى» فيدخل في البوستر كصندوق فاضي في آخر كارت.
  let bottom = 0;
  const nodes = root.querySelectorAll<HTMLElement>("*");
  const limit = Math.min(nodes.length, 12000);
  // الحاويات اللي بطول الشاشة تقريبًا (السكرول وكارت المحتوى اللي جواه) مش
  // محتوى: آخرها هو آخر الصندوق نفسه، والـpadding بتاعها مش جزء من الصورة.
  const containerLimit = rootRect.height * 0.85;
  for (let index = 0; index < limit; index += 1) {
    const rect = nodes[index].getBoundingClientRect();
    if (rect.height <= 0) continue;
    if (rect.height >= containerLimit) continue;
    const relative = rect.bottom - rootRect.top;
    if (relative > bottom) bottom = relative;
  }
  return bottom;
}

/**
 * وقت التصوير بس: بنخفي شريط السكرول والزرار العايم. الاتنين كانوا بيطلعوا
 * جوه كارت البوستر (شريط رفيع على جنب الكارت وزرار دايري فوق المحتوى).
 */
async function withCleanOverlays<T>(root: HTMLElement, run: () => Promise<T>): Promise<T> {
  const style = document.createElement("style");
  style.setAttribute("data-share-capture", "1");
  style.textContent =
    "*{scrollbar-width:none!important;}*::-webkit-scrollbar{width:0!important;height:0!important;display:none!important;}";
  document.head.appendChild(style);
  const overlays = Array.from(
    root.querySelectorAll<HTMLElement>("#share-fab, [data-share-hide]"),
  );
  const saved = overlays.map((element) => element.style.visibility);
  overlays.forEach((element) => {
    element.style.visibility = "hidden";
  });
  // شريط السكرول: html-to-image بياخد نسخة من الـDOM وبيرسمها، والشريط بيتصور
  // جوه الكارت (شريط رفيع على جنب). إخفاؤه بالـCSS مش مضمون إنه يوصل للنسخة،
  // فبنحوّل كل حاوية سكرول لصندوق بطول محتواه (overflow: hidden) وقت التصوير
  // بس: مفيش سكرول = مفيش شريط، والمحتوى كله بيفضل ظاهر.
  const scrollers: Array<{ element: HTMLElement; cssText: string }> = [];
  const candidates = [root, ...Array.from(root.querySelectorAll<HTMLElement>("*"))];
  candidates.forEach((element) => {
    const computed = window.getComputedStyle(element);
    if (!/(auto|scroll)/.test(computed.overflowY)) return;
    if (element.scrollHeight <= element.clientHeight + 4) return;
    scrollers.push({ element, cssText: element.style.cssText });
    element.style.setProperty("scrollbar-width", "none");
    element.style.setProperty("-ms-overflow-style", "none");
    element.style.setProperty("overflow", "hidden");
    element.style.setProperty("height", `${element.scrollHeight}px`);
  });
  try {
    return await run();
  } finally {
    style.remove();
    overlays.forEach((element, index) => {
      element.style.visibility = saved[index];
    });
    scrollers.forEach(({ element, cssText }) => {
      element.style.cssText = cssText;
    });
  }
}

async function withProxiedImages<T>(root: HTMLElement, run: () => Promise<T>): Promise<T> {
  const images = Array.from(root.querySelectorAll("img"));
  const saved = images.map((img) => img.getAttribute("src"));
  const swapped: Array<{ img: HTMLImageElement; src: string }> = [];
  // صور كتير في التطبيق بتترسم كـbackground-image على div (مش <img>) — زي صورة
  // البطل الكبيرة في هيدر البوستر، وكانت بتطلع مربع أسود لأن الـworker مش بيبعت
  // CORS. بنمرّرها على نفس البروكسي قبل التصوير.
  const backgrounds: Array<{ element: HTMLElement; value: string }> = [];
  Array.from(root.querySelectorAll<HTMLElement>("*")).forEach((element) => {
    const computed = window.getComputedStyle(element).backgroundImage;
    if (!computed || computed.indexOf("url(") < 0) return;
    const match = computed.match(/url\(["']?(.*?)["']?\)/);
    if (!match) return;
    const next = proxiedUrl(match[1]);
    if (next === match[1]) return;
    backgrounds.push({ element, value: element.style.backgroundImage });
    element.style.backgroundImage = `url("${next}")`;
  });

  await Promise.all(
    images.map(async (img, index) => {
      const original = saved[index];
      if (!original) return;
      const next = proxiedUrl(original);
      if (next === original) return;
      img.setAttribute("src", next);
      swapped.push({ img, src: original });
      try {
        await img.decode();
      } catch {
        // الصورة ممكن تكون لسه بتحمّل — بنكمل عادي.
      }
    }),
  );

  try {
    return await run();
  } finally {
    swapped.forEach(({ img, src }) => img.setAttribute("src", src));
    backgrounds.forEach(({ element, value }) => {
      element.style.backgroundImage = value;
    });
  }
}

export async function captureView(
  ref: AnyRef,
  width: number,
  height: number,
  preferred = 2,
): Promise<CapturedImage> {
  const node = domNode(ref);
  if (!node) {
    console.error("[share] capture: no node");
    throw new Error("capture-no-node");
  }
  // لو الشاشة مبعتتش مقاس (onLayout ماجاش)، بنقيس الـnode نفسه بدل ما نفشل.
  const measuredWidth = width || node.offsetWidth || node.clientWidth || 0;
  const layoutHeight = Math.max(height || 0, node.offsetHeight || 0, node.scrollHeight || 0);
  // ارتفاع الكابتشر = آخر بيكسل مرسوم، لكن بحد أقصى ٦٤px زيادة على صندوق
  // الليّاوت: الزيادة دي بتغطي عنصر طالع بره صندوقه (زي دايرة «مناسبة لـ»)،
  // وأي رقم أكبر من كده معناه قياس غلط وبيعمل فراغ في آخر الصورة.
  const drawn = paintedBottom(node);
  // لو المحتوى جوه ScrollView أطول من الصندوق (شاشة ملفوفة في View بارتفاع
  // الشاشة)، لازم نسيب الكابتشر يطول لآخر المحتوى بدل ما نقطعه عند الصندوق.
  let scrollContentHeight = 0;
  const scrollNodes = node.querySelectorAll<HTMLElement>("*");
  for (let index = 0; index < scrollNodes.length; index += 1) {
    const candidate = scrollNodes[index];
    if (candidate.scrollHeight > candidate.clientHeight + 32) {
      scrollContentHeight = Math.max(scrollContentHeight, candidate.scrollHeight);
    }
  }
  const contentCap = Math.max(layoutHeight + 64, scrollContentHeight + 8);
  const measuredHeight = Math.max(layoutHeight, Math.min(drawn + 16, contentCap));
  if (!measuredWidth || !measuredHeight) {
    console.error("[share] capture: no size", { width, height, measuredWidth, measuredHeight });
    throw new Error("capture-no-size");
  }
  const scale = captureScaleFor(measuredWidth, measuredHeight, preferred);
  // صورة بديلة لأي صورة بترفض تتحوّل data URL: من غيرها صورة واحدة فاشلة
  // بتوقّع البوستر كله (حصل في شاشة المعدة).
  const placeholder =
    "data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7";
  let dataUrl: string;
  try {
    dataUrl = await withProxiedImages(node, () =>
      withCleanOverlays(node, () =>
        toPng(node, {
          width: measuredWidth,
          height: measuredHeight,
          pixelRatio: scale,
          cacheBust: false,
          skipFonts: false,
          imagePlaceholder: placeholder,
        }),
      ),
    );
  } catch (error) {
    console.error("[share] capture failed", error);
    throw error;
  }
  // ارتفاع الشاشة الظاهر فعلًا + حدود الأقسام: البوستر بيستخدمهم عشان كل
  // بانل يبقى سكرين شوت حقيقية تنتهي عند حد قسم، مش قصّة في نص عنصر.
  const scroller = scrollParent(node);
  const viewportHeight = scroller ? Math.round(scroller.clientHeight) : 0;
  return {
    uri: dataUrl,
    width: Math.round(measuredWidth * scale),
    height: Math.round(measuredHeight * scale),
    viewportHeight: viewportHeight > 0 ? viewportHeight : undefined,
    breaks: measureBreaks(node, measuredHeight),
    innerBreaks: innerCuts,
    // آخر بيكسل فيه محتوى: البوستر بيستخدمه عشان مايعرضش جزء فاضي من الصفحة.
    contentBottom: Math.round(Math.min(measuredHeight, drawn)),
  };
}

/** على الويب مفيش شيت مشاركة للصور، فبننزّل البوستر. */
export async function shareImage(uri: string, fileName = "hok-hub-poster.png"): Promise<boolean> {
  const link = document.createElement("a");
  link.href = uri;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  link.remove();
  return true;
}

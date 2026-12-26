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

async function withProxiedImages<T>(root: HTMLElement, run: () => Promise<T>): Promise<T> {
  const images = Array.from(root.querySelectorAll("img"));
  const saved = images.map((img) => img.getAttribute("src"));
  const swapped: Array<{ img: HTMLImageElement; src: string }> = [];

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
  // الارتفاع = آخر حاجة **مرسومة** جوّه الـnode مش صندوق الليّاوت بس، عشان أي
  // عنصر طالع بره صندوقه (زي دايرة «مناسبة لـ») مايتقصّش في آخر بانل.
  let paintedBottom = 0;
  try {
    const base = node.getBoundingClientRect().top;
    const nodes = node.querySelectorAll("*");
    for (let index = 0; index < nodes.length; index += 1) {
      const rect = nodes[index].getBoundingClientRect();
      if (rect.height > 0) paintedBottom = Math.max(paintedBottom, rect.bottom - base);
    }
  } catch {
    paintedBottom = 0;
  }
  const measuredHeight = Math.max(
    height || 0,
    node.offsetHeight || 0,
    node.scrollHeight || 0,
    paintedBottom,
  );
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
      toPng(node, {
        width: measuredWidth,
        height: measuredHeight,
        pixelRatio: scale,
        cacheBust: false,
        skipFonts: false,
        imagePlaceholder: placeholder,
      }),
    );
  } catch (error) {
    console.error("[share] capture failed", error);
    throw error;
  }
  return {
    uri: dataUrl,
    width: Math.round(measuredWidth * scale),
    height: Math.round(measuredHeight * scale),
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

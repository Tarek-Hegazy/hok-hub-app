// src/config/captcha.ts
//
// مفتاح Cloudflare Turnstile العام (site key). مفتاح عام مفيش فيه سر، وعادي
// يتكوميت. لو حبيت تغيّره من غير كود، حط EXPO_PUBLIC_TURNSTILE_SITE_KEY في
// بيئة البناء وهو اللي هيكسب. المفتاح السري بيتحط في سوبابيز بس.
export const TURNSTILE_SITE_KEY = String(
  process.env.EXPO_PUBLIC_TURNSTILE_SITE_KEY ?? "0x4AAAAAAG03S7RTAW-eOkZC",
).trim();

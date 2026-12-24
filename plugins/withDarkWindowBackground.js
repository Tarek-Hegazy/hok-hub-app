// plugins/withDarkWindowBackground.js
//
// الوميض عند فتح التطبيق: أندرويد بيرسم خلفية النافذة (windowBackground) قبل
// ما شاشة البداية تظهر، وأندرويد ١٢+ بيرسم شاشة بداية من النظام
// (windowSplashScreenBackground). لو اللونين ثابتين، الجهاز بيلوّن مرتين:
// لون من النظام ثم لون التطبيق.
//
// كانوا #111111 ثابتين — فكانت شاشة البداية سودة على جهاز لايت كمان.
// دلوقتي بيتحايلوا على نفس اللون اللي إضافة expo-splash-screen بتكتبه:
//   values/colors.xml        splashscreen_background = #F6F0E4  (لايت)
//   values-night/colors.xml  splashscreen_background = #111111  (دارك)
// فاللون بيتبع ثيم الجهاز زي شاشة البداية بالظبط، ومن غير ما اللون يتكرر
// في مكانين ويتفرّقوا بعد أول تعديل.
//
// ده تغيير native — بيتنفّذ وقت الـprebuild/البناء، مش OTA.

const { withAndroidStyles } = require("@expo/config-plugins");

const SPLASH_COLOR = "@color/splashscreen_background";

const setItem = (style, name, value) => {
  if (!Array.isArray(style.item)) style.item = [];
  const existing = style.item.find((item) => item.$?.name === name);
  if (existing) existing._ = value;
  else style.item.push({ $: { name }, _: value });
};

module.exports = function withDarkWindowBackground(config) {
  return withAndroidStyles(config, (cfg) => {
    const styles = cfg.modResults.resources.style ?? [];
    const appTheme = styles.find((style) => style.$?.name === "AppTheme");
    if (!appTheme) return cfg;
    setItem(appTheme, "android:windowBackground", SPLASH_COLOR);
    // أندرويد ١٢+ (API 31): شاشة البداية اللي بيرسمها النظام.
    setItem(appTheme, "android:windowSplashScreenBackground", SPLASH_COLOR);
    return cfg;
  });
};

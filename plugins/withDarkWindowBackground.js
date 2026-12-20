// plugins/withDarkWindowBackground.js
//
// الوميض الأبيض عند فتح التطبيق (خصوصًا بعد إعادة التشغيل): أندرويد بيرسم
// خلفية النافذة (windowBackground) قبل ما شاشة البداية تظهر، ولونها الافتراضي
// أبيض — فبتلمع لمحة بيضا في الدارك. نفس الكلام على أندرويد ١٢+ اللي بيرسم
// شاشة بداية من النظام بلون windowSplashScreenBackground.
//
// الإصلاح: الاتنين بلون خلفية التطبيق (#111111) في ثيم AppTheme. ده تغيير
// native، فبيتنفّذ وقت الـprebuild/البناء — مش OTA.

const { withAndroidStyles } = require("@expo/config-plugins");

const DARK = "#FF111111";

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
    setItem(appTheme, "android:windowBackground", DARK);
    // أندرويد ١٢+ (API 31): شاشة البداية اللي بيرسمها النظام.
    setItem(appTheme, "android:windowSplashScreenBackground", DARK);
    return cfg;
  });
};

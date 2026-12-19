// plugins/withNavigationBarTheme.js
//
// أندرويد بيحط طبقة تباين بيضا فوق شريط النافيجيشن لما تكون edge-to-edge
// (android:enforceNavigationBarContrast="true" في القالب). النتيجة شريط أبيض
// ثابت في اللايت والدارك مع بعض. بنقفل الطبقة دي عشان الشريط يبقى شفاف وياخد
// لون خلفية التطبيق اللي بيتغيّر مع الثيم من ThemeContext.

const { withAndroidStyles } = require("@expo/config-plugins");

module.exports = function withNavigationBarTheme(config) {
  return withAndroidStyles(config, (cfg) => {
    const styles = cfg.modResults.resources.style ?? [];
    const appTheme = styles.find((style) => style.$?.name === "AppTheme");
    if (appTheme && Array.isArray(appTheme.item)) {
      appTheme.item = appTheme.item.map((item) =>
        item.$?.name === "android:enforceNavigationBarContrast" ? { ...item, _: "false" } : item,
      );
    }
    return cfg;
  });
};

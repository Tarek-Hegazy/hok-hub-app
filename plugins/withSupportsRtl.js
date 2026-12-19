// plugins/withSupportsRtl.js
//
// بيثبّت `android:supportsRtl` في AndroidManifest.xml على القيمة اللي بنطلبها.
// ليه محتاجينه: expo-localization's `supportsRTL` بيكتب ميتاداتا للـmodule بس،
// ومش بيلمس الـmanifest — والـmanifest هو اللي بيخلي أندرويد يقلب اتجاه الواجهة
// كلها. التطبيق بيرسم العربي بنفسه (row-reverse + writingDirection)، فالقلب
// الأصلي بيعكس كل حاجة مرتين. بنقفلها هنا عشان الموبايل يرسم زي الويب بالظبط.

const { withAndroidManifest } = require("@expo/config-plugins");

module.exports = function withSupportsRtl(config, { supportsRtl = false } = {}) {
  return withAndroidManifest(config, (cfg) => {
    const application = cfg.modResults.manifest.application;
    const app = Array.isArray(application) ? application[0] : application;
    if (app) {
      app.$ = app.$ || {};
      app.$["android:supportsRtl"] = String(supportsRtl);
    }
    return cfg;
  });
};

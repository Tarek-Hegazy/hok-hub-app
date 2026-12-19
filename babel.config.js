// babel.config.js

module.exports = function (api) {
  // في الاختبارات (jest) منستخدمش preset-env: بيكسر تحويل كلاسات react-native
  // اللي babel-jest بيعتمد عليه. التحويل ده للبيلد بس.
  const isTest = process.env.NODE_ENV === "test" || process.env.BABEL_ENV === "test";
  // التحويل لـES5 للموبايل بس (hermesc في البيلد بيرفض #field). الويب
  // والاختبارات بيفضلوا على babel-preset-expo زي الأصل.
  const platform = api.caller((caller) => (caller && caller.platform) || "");
  const needsEs5 = !isTest && (platform === "android" || platform === "ios");
  api.cache.using(() => `${isTest}:${platform}`);
  return {
    // preset-env الأول في المصفوفة = بيشتغل الآخر (babel بيطبّق الـpresets
    // بالعكس)، يعني بعد ما babel-preset-expo يشيل TypeScript/Flow. بننزل
    // بالكود لـES5 لأن hermesc في بيئة البيلد بيرفض #field وstatic blocks.
    presets: [
      ...(needsEs5 ? [["@babel/preset-env", { targets: { ie: "11" }, modules: false }]] : []),
      "babel-preset-expo",
    ],
    plugins: [
      // الإضافة الموجودة بالفعل
      "react-native-worklets/plugin",


      // --- الإضافة الجديدة الخاصة بملف .env ---
      [
        "module:react-native-dotenv",
        {
          moduleName: "@env",
          path: ".env",
          // يسمح بغياب متغيرات .env في بناء الويب (Vercel) من غير ما البناء يقع
          allowUndefined: true,
        },
      ],
    ],
  };
};

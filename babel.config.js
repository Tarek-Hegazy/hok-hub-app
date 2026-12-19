// babel.config.js

module.exports = function (api) {
  api.cache(true);
  return {
    presets: ["babel-preset-expo"],
    plugins: [
      // الإضافة الموجودة بالفعل
      "react-native-worklets/plugin",

      // hermesc بيرفض خصائص الكلاس الخاصة (#field)، وبعض ملفات react-native
      // نفسها بتستخدمها. بنحوّلها لـJS عادي قبل التجميع.
      "@babel/plugin-transform-class-properties",
      "@babel/plugin-transform-private-methods",
      "@babel/plugin-transform-private-property-in-object",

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

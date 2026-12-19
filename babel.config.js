// babel.config.js

module.exports = function (api) {
  api.cache(true);
  return {
    presets: ["babel-preset-expo"],
    plugins: [
      // الإضافة الموجودة بالفعل
      "react-native-worklets/plugin",

      // hermesc بيرفض خصائص الكلاس الخاصة (#field) وبتوصل من react-native نفسها.
      // بنحوّل الخاص بس — من غير class-properties عشان ميدخلش static blocks
      // هيرميس مش بيفهمها.
      ["@babel/plugin-transform-class-properties", { "loose": true }],
      ["@babel/plugin-transform-private-methods", { "loose": true }],
      ["@babel/plugin-transform-private-property-in-object", { "loose": true }],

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

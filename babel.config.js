// babel.config.js

module.exports = function (api) {
  api.cache(true);
  return {
    presets: ["babel-preset-expo"],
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

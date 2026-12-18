// jest.config.js
// إعداد الاختبارات: بيستخدم jest-expo (البرست الرسمي لـExpo) وبيحوّل TS
// بـbabel-preset-expo الموجود في babel.config.js، فمفيش transformer تاني.
module.exports = {
  preset: "jest-expo",
  testMatch: ["**/__tests__/**/*.test.js"],
  clearMocks: true,
};

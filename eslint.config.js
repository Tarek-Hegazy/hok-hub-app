// eslint.config.js
// إعداد ESLint (flat config) للمشروع: TypeScript + React Hooks + Prettier.
// القواعد المختارة كلها قواعد بتكشف مشاكل حقيقية أو تمنع رجوع الكود الميت،
// ومفيش قواعد تنسيق هنا لأن التنسيق مسؤولية Prettier (eslint-config-prettier
// بيقفل أي تعارض في الآخر).
const js = require("@eslint/js");
const tseslint = require("typescript-eslint");
const reactHooks = require("eslint-plugin-react-hooks");
const prettier = require("eslint-config-prettier");

const nodeGlobals = {
  require: "readonly",
  module: "writable",
  exports: "writable",
  process: "readonly",
  __dirname: "readonly",
  __filename: "readonly",
  console: "readonly",
  Buffer: "readonly",
  setTimeout: "readonly",
  clearTimeout: "readonly",
  setInterval: "readonly",
  clearInterval: "readonly",
  fetch: "readonly",
  URL: "readonly",
  URLSearchParams: "readonly",
  TextEncoder: "readonly",
  TextDecoder: "readonly",
  AbortController: "readonly",
  global: "readonly",
};

module.exports = tseslint.config(
  {
    ignores: [
      "node_modules/**",
      "dist/**",
      "web-build/**",
      ".expo/**",
      "android/**",
      "ios/**",
      "public/**",
      "supabase/functions/**",
      "coverage/**",
    ],
  },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  {
    files: ["**/*.{js,jsx,ts,tsx,mjs}"],
    languageOptions: {
      globals: nodeGlobals,
      parserOptions: { ecmaFeatures: { jsx: true } },
    },
    plugins: { "react-hooks": reactHooks },
    rules: {
      ...reactHooks.configs.recommended.rules,
      // `any` مسموح في الحالات اللي مفيش نوع حقيقي ليها (بريدج RN/web)، بس
      // بتحذير عشان أي إضافة جديدة تبقى مقصودة.
      "@typescript-eslint/no-explicit-any": "warn",
      "@typescript-eslint/no-unused-vars": [
        "error",
        { argsIgnorePattern: "^_", varsIgnorePattern: "^_", caughtErrorsIgnorePattern: "^_" },
      ],
      // الكاتش الفاضي مقصود في أكتر من مكان (محاولات best-effort).
      "no-empty": ["error", { allowEmptyCatch: true }],
      // بنستعمل require في إعدادات CommonJS (babel/jest/eslint).
      "@typescript-eslint/no-require-imports": "off",
    },
  },
  {
    // ملفات الاختبار بتشغّل تحت jest: الدوال دي بتتحقن عالميًا.
    files: ["__tests__/**/*.{js,jsx,ts,tsx}", "**/*.test.{js,jsx,ts,tsx}"],
    languageOptions: {
      globals: {
        ...nodeGlobals,
        describe: "readonly",
        it: "readonly",
        test: "readonly",
        expect: "readonly",
        jest: "readonly",
        beforeEach: "readonly",
        afterEach: "readonly",
        beforeAll: "readonly",
        afterAll: "readonly",
      },
    },
  },
  {
    files: ["**/*.{js,mjs}"],
    rules: {
      // ملفات الإعدادات بتستخدم require وmodule.exports.
      "@typescript-eslint/no-unused-vars": "off",
    },
  },
  prettier,
);

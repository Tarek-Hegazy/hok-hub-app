# HOK Hub — هوك هب

تطبيق مرافق للاعبين Honor of Kings: الأبطال والمهارات، المعدات والوصفات، التعويذات
والأركانا، التيير ليست، أكواد الاسترداد، مقارنة البيلد، الفرق والشات، والأحداث
وعروض الحسابات. نفس الكود بيبني تطبيق أندرويد/آيفون (Expo) ونسخة ويب للمعاينة.

## الستاك

| الطبقة         | التقنية                                                           |
| -------------- | ----------------------------------------------------------------- |
| الواجهة        | Expo SDK 54 · React Native 0.81 · React 19                        |
| اللغة          | TypeScript (strict)                                               |
| الحالة         | Redux Toolkit + redux-persist                                     |
| التنقل         | React Navigation 7 (native-stack + bottom-tabs)                   |
| الباك إند      | Supabase: Auth، Postgres + RLS، Storage، Realtime، Edge Functions |
| التخزين المحلي | AsyncStorage + IndexedDB (كاش أوفلاين)                            |
| الاختبارات     | Jest + jest-expo                                                  |
| الجودة         | ESLint (flat config) + Prettier + `tsc --noEmit`                  |

## تشغيل المشروع

```bash
npm ci                 # تثبيت الاعتماديات
cp .env.example .env   # وحط قيم Supabase (شوف «متغيرات البيئة»)
npm start              # Expo dev server
npm run web            # نسخة الويب محليًا
npm run android        # أندرويد (يحتاج محاكي أو جهاز)
npm run ios            # iOS (ماك بس)
```

## الأوامر

| الأمر                            | بيعمل إيه                                               |
| -------------------------------- | ------------------------------------------------------- |
| `npm start`                      | Expo dev server                                         |
| `npm run web`                    | تشغيل نسخة الويب                                        |
| `npm run typecheck`              | `tsc --noEmit --noUnusedLocals` — نفس اللي الـCI بيشغّله |
| `npm run lint`                   | ESLint على الريبو كله (لازم يطلع 0 أخطاء)               |
| `npm run lint:fix`               | ESLint مع الإصلاح التلقائي                              |
| `npm run format`                 | Prettier يكتب التنسيق                                   |
| `npm run format:check`           | يتأكد إن التنسيق مطابق                                  |
| `npm test`                       | Jest (كل الاختبارات في `__tests__/`)                    |
| `npx expo export --platform web` | بناء نسخة الويب في `dist/` (نفس خطوة النشر)             |

## متغيرات البيئة

| المتغير                                                      | فين              | إيه                                |
| ------------------------------------------------------------ | ---------------- | ---------------------------------- |
| `SUPABASE_URL` / `SUPABASE_ANON_KEY`                         | `.env` للموبايل  | مشروع Supabase                     |
| `EXPO_PUBLIC_SUPABASE_URL` / `EXPO_PUBLIC_SUPABASE_ANON_KEY` | إعدادات Vercel   | نفس المشروع لنسخة الويب            |
| `EXPO_PUBLIC_TURNSTILE_SITE_KEY`                             | Vercel (اختياري) | مفتاح Cloudflare Turnstile للتسجيل |

قاعدة أمان: مفيش أي مفتاح سري (service role، توكنات، كلمات سر) في كود العميل أو
في إعدادات بناء الويب — رابط الويب عام. `anon key` بس هو المسموح، والحماية
الحقيقية على RLS والدوال في السيرفر.

## الاختبارات

```bash
npm test
```

الاختبارات بتغطي منطق الكاش الأوفلاين (نطاق الحساب)، التنسيق الرقمي، والوقت
النسبي. أي منطق جديد في `src/lib` أو `src/store` ياخد اختبار معاه.

## الفروع والنشر

- فرع واحد بس: `main`. التطوير والنشر منه، والـ APK بيتبني منه.
- Vercel مربوط بالريبو، والـ Production Branch على `main`، فأي دفعة على `main`
  بتنشر على `https://hok-hub-app.vercel.app` بعد ما البيلد يخلص.
- فرع `claude/web-preview` اتشال نهائياً (بناءً على طلب طارق). مفيش فروع معاينة.
- خطوة بناء الويب معرّفة في `vercel.json` (`node scripts/decode-logo.js` ثم
  `npx expo export --platform web` والخرج من `dist/`).
- تفاصيل المعاينة والقيود: [`docs/WEB_PREVIEW.md`](docs/WEB_PREVIEW.md).
- الـCI في `.github/workflows/ci.yml` بيشغّل: lint → format:check → typecheck →
  بناء الويب → الاختبارات.

## تنظيم الكود

```
src/
  components/   مكوّنات مشتركة ومجموعات حسب الشاشة (heroes, equipments, home…)
  screens/      الشاشات (auth, account, admin, heroes, equipments…)
  navigation/   StackNavigator + CustomTabBar + أنواع المسارات
  store/        Redux Toolkit slices (heroes, equipment, teams, profile…)
  services/     طبقة الوصول للبيانات (Supabase + normalizers)
  lib/          كاش أوفلاين، تخزين، أدوات، بريدج الشبكة
  theme/        الألوان والخطوط و`RADIUS`/`BORDER`/`SPACING`
  constants/    ثوابت المحتوى (الأدوار، الرتب، الخلفيات)
supabase/       migrations + schema + Edge Functions
__tests__/      اختبارات Jest
```

## قواعد التطوير

- كل الألوان والمسافات من `src/theme`، مفيش ألوان ثابتة في الشاشات.
- RTL أصلي: التخطيط بيتعامل مع `row-reverse` و`writingDirection`، والاختبار
  على الويب والموبايل.
- الكاش الأوفلاين مربوط بالحساب (`accountCacheScope`) وبيتمسح مع تسجيل الخروج.
- الأزياء (skins) أونلاين بس — مفيش تنزيل ولا كاش.
- مفيش `any` جديد إلا للضرورة مع تعليق يبرر السبب؛ استخدم `unknown` + تضييق.

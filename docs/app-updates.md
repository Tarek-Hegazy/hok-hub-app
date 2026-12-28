# إشعار تحديث (App updates)

السياسة: إشعار لكل تحديث فيه حاجة جديدة اللاعب يحس بيها، والإصلاحات الصغيرة
بتتجمع في إشعار واحد كل فترة — مش إشعار مع كل أوتا.

## القطع

| القطعة                | المكان                                         | بيعمل إيه                                                                                    |
| --------------------- | ---------------------------------------------- | -------------------------------------------------------------------------------------------- |
| `public.app_updates`  | `supabase/migrations/20261263_app_updates.sql` | سجل التحديثات: إصدار + عنوان عربي + نقاط عربية + وقت النشر + وقت الإرسال                     |
| `app-update-push`     | `supabase/functions/app-update-push/index.ts`  | بياخد إصدار/عنوان/نقاط، يسجّل الصف، ويبعت push لكل الأجهزة المسجلة (باحترام تفضيلات المستخدم) |
| `announce-update.mjs` | `scripts/announce-update.mjs`                  | أمر واحد بيعمل الاتنين                                                                       |

الإرسال بيمشي على نفس `device_tokens` و`notification_prefs` وExpo Push اللي
`send-push` بيستخدمهم، ومفتاح الإرسال (service role) بيفضل على السيرفر —
مفيش أي سر في الريبو.

## مرة واحدة بس (الإعداد)

```bash
# 1) الجدول
psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f supabase/migrations/20261263_app_updates.sql
# أو: الصق محتوى الملف في Supabase → SQL Editor

# 2) الفانكشن
supabase functions deploy app-update-push

# 3) المفاتيح (محليًا فقط، مش في الريبو)
echo 'SUPABASE_URL=https://<project>.supabase.co' >> .env.local
echo 'SUPABASE_SERVICE_ROLE_KEY=<service_role key>' >> .env.local
```

`.env.local` متجاهل في git — تأكد قبل ما تحط المفتاح.

## بعد كل أوتا (خطوة واحدة)

```bash
node scripts/announce-update.mjs \
  --version 1.4.0 \
  --title "دليل اللاعب وصل" \
  --point "3 أدلة كاملة: الأهداف الكبيرة والمبتدئين وأبطال تبدأ بيهم" \
  --point "خطة الماتش من 0 لـ20 دقيقة على تايم لاين"
```

- الإشعار بيفتح شاشة التحديثات (`deeplink: "Updates"`).
- نفس الإصدار مش بيتبعت مرتين: السكربت بيقول `already_sent`. للإعادة: `--resend`.
- النقطتين الأولى والثانية بس هما اللي بيروحوا في نص الإشعار؛ كل النقاط بتتحفظ في الصف وتتعرض في التطبيق.

## ملاحظات

- نوع الإشعار المسجل `events` (شاشة التحديثات)، فمين قافل تفضيل «الأحداث» مش
  هيوصله — ده مقصود: الإشعار مش إداري إجباري.
- كل إرسال بيتسجل صف في `push_broadcasts` (نفس سجل `send-push`) للرجوع ليه.

## متركن لبيلد APK الجاي (مش في الأوتا)
- `react-native-get-random-values`: بوليفيل نيتيف مش موجود في الـAPK الحالي (versionCode 7). اتشال من App.tsx ومكانه مولّد UUID بـJS في `src/lib/storage.ts`. لما نبني APK جديد (versionCode 8) نرجّعه ونشيل المولّد اليدوي.

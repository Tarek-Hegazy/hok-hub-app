# تصدير الباك إند — HOK Hub (Supabase)

تصدير كامل لبنية قاعدة البيانات (DDL) + داتا الإعداد، جاهز لإعادة بناء الباك إند على أي داتابيز PostgreSQL/Supabase.

**المصدر:** مشروع سوبابيز `tyfarmbivssjluzjaubn`، متصدّر من الكتالوج الحقيقي (`pg_catalog` / `information_schema`) في 2026-12-18.

---

## ترتيب التنفيذ

| #   | الملف                       | بيعمل إيه                                                                                | المتطلبات                       |
| --- | --------------------------- | ---------------------------------------------------------------------------------------- | ------------------------------- |
| 1   | `0001_extensions_enums.sql` | الإكستنشنز + `app_role` و`user_gender`                                                   | داتابيز فاضية                   |
| 2   | `0002_tables.sql`           | 55 جدول (أعمدة + defaults + not null)، بعدها 153 قيد (pk/unique/check/fk)، بعدها الـview | بعد 0001                        |
| 3   | `0003_indexes.sql`          | 28 فهرس مستقل (الـ71 الباقيين تابعين لقيود وعملهم اتضمن في 0002)                         | بعد 0002                        |
| 4   | `0004_functions.sql`        | 60 دالة بجسمها الكامل (security definer / search_path زي ما هي)                          | بعد 0002                        |
| 5   | `0005_rls_policies.sql`     | تفعيل RLS على 64 جدول + 107 سياسة (public + storage)                                     | بعد 0002 ووجود `storage` schema |
| 6   | `0006_grants.sql`           | 905 منح لـanon/authenticated/service_role + PUBLIC (جداول/دوال/sequences)                | بعد 0002 و0004                  |
| 7   | `0007_storage.sql`          | 6 buckets بإعداداتها (public/private، حد الحجم، mime)                                    | بعد وجود `storage` schema       |
| 8   | `0008_triggers.sql`         | 17 trigger                                                                               | بعد 0004                        |
| 9   | `0009_seed_config.sql`      | داتا الإعداد والمحتوى (26 جدول)                                                          | بعد 0002                        |
| 10  | `0010_cron_jobs.sql`        | 7 وظايف pg_cron                                                                          | بعد 0004 و 0009                 |

**الترتيب مهم:** 0001 → 0002 → 0003 → 0004 → 0005 → 0006 → 0007 → 0008 → 0009 → 0010.

**إثبات المسح:** جدول النقل المؤقت `_schema_export` اتمسح بعد التصدير (`table_exists = 0`)، والداتا رجعت زي ما كانت: 55 جدول، 107 سياسة، 6 buckets.

### طريقة التنفيذ

```bash
psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f 0001_extensions_enums.sql
psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f 0002_tables.sql
# ... وهكذا بالترتيب
```

### على سوبابيز تحديدًا

- بعض الإكستنشنز (`pg_cron`, `pg_net`, `supabase_vault`, `pg_stat_statements`) متاحة جاهزة أو محتاجة تفعيل من الداشبورد (Database → Extensions). لو `create extension` فشل، فعّلها من الداشبورد وكمّل.
- `storage` schema بيتعمل تلقائيًا مع مشروع سوبابيز. **لو الداتابيز مش سوبابيز**، ملفات الـstorage (0005 لبوليسي `storage.objects` و0007) مش هتشتغل من غير إعداد Storage API.
- `auth.uid()` و`auth.jwt()` موجودين جاهزين على سوبابيز. على PostgreSQL عادي محتاجين تعملهم shim في schema اسمه `auth`.
- الأدوار `anon`, `authenticated`, `service_role` لازم تكون موجودة قبل 0006.

---

## اللي **مش** موجود في التصدير (خطوات يدوية)

1. **داتا المستخدمين** — مقصودة: مفيش أي صف من `profiles`, `team_messages`, `app_errors`, `user_feedback`, `hero_votes`, `section_views`, `daily_rewards_log`, `user_favorites`, `user_owned_*`, `account_offers`, `charge_offers`, `community_events`, `teams`, `team_members`, `chat_reports`, `account_deletions`, `app_visitors` … إلخ.
2. **ملفات الـstorage نفسها** — الـbuckets وإعداداتها وسياساتها موجودة، لكن الصور/الملفات محتاجة نسخ احتياطي من Storage API أو `supabase storage cp`.
3. **`auth.users` وإعدادات المصادقة** — مش في SQL: مزودي الدخول (Google/GitHub/…)، تأكيد الإيميل، redirect URLs، قوالب الإيميل. تتعاد من الداشبورد.
4. **Edge Functions** — `delete-account` (v2) وكودها ومتغيراتها مش جزء من الداتابيز؛ لازم تتنشر من الريبو.
5. **الأسرار والمفاتيح** — `anon key`, `service_role key`, JWT secret, Turnstile secret (عند كلاودفلير), متغيرات Vercel. **مفيش أي سر في أي ملف من دول.**
6. **إعدادات المشروع** — Region, pooler, backups, network restrictions.
7. **Realtime** — لو جداول معينة مضافة لـpublication، تتعاد من الداشبورد.
8. **pg_cron jobs** — 7 وظايف شغالة على المشروع الأصلي، جبتها كلها في **`0010_cron_jobs.sql`** (ملف زيادة عن القائمة اللي طلبتها، لأنه من غيره التنضيف التلقائي و`live_poll` هيقفوا).
9. **Vault secrets** — `supabase_vault` مش محتوى أسراره.

---

## ملاحظات على المحتوى

- **القيود في 0002 مضافة بـ`alter table` بعد كل الجداول** (مش جوه `create table`) عشان ترتيب الـFKs مايبقاش مشكلة.
- **الفهارس في 0003 مش مؤهلة بالـschema** — نفّذها و`search_path` على `public`.
- **0009 مش داتا إعداد صافية 100%**: فيه كمان محتوى اللعبة اللي التطبيق بيعرضه (`heroes` 120، `equipment` 75، `talents` 56، `spells`، `emblems`، `hok_ranks` 10، `ui_strings`، `home_sections`، `carousel_items`، `redeem_codes`). الطريقة `insert ... select * from json_populate_recordset(...)` — يعني الصفوف بتتبني من JSON، وأي عمود جديد في المستقبل لازم يتحط في نفس الترتيب.
- **`_schema_export`** جدول مؤقت استُخدم لنقل النص وقت التصدير — **اتمسح** ومش موجود في أي ملف.
- التصدير **DDL فقط + seed**؛ مفيش أي بيانات حساسة.

---

## جرد التحقق (الملفات مقابل الداتا)

| العنصر                        | في الداتا                       | في الملفات          |
| ----------------------------- | ------------------------------- | ------------------- |
| جداول `public`                | 55                              | 55 (`create table`) |
| قيود (pk/unique/check/fk)     | 153                             | 153                 |
| views                         | 1                               | 1                   |
| دوال `public`                 | 60                              | 60                  |
| سياسات RLS (public + storage) | 107                             | 107                 |
| فهارس                         | 99 (28 مستقلة + 71 تابعة لقيود) | 28 + القيود في 0002 |
| triggers                      | 17                              | 17                  |
| buckets                       | 6                               | 6                   |
| جداول seed                    | 26                              | 26                  |

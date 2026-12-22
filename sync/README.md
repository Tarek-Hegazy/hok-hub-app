# HokHub Sync

سحب بيانات الأبطال والموسم من **HOK Camp الرسمي** إلى Supabase، ومنها للتطبيق.

## اللي بيحصل

```
Camp API (api-camp.honorofkings.com، region 608، لغة ar)
   → sync/sync_hok_to_supabase.py
   → Supabase: heroes + hok_feed
   → التطبيق (يقرا من heroes/hok_feed زي ما هو)
```

- `sync_hok_to_supabase.py` — الأبطال (اسم/لقب/دور/مسار/مهارات/صور/سكنات/تاريخ تعديلات) + الموسم + فيد الرئيسية، كله عربي زي ما Camp بيرجّعه.
- `sync_skins.py` — سكنات من فاندوم + أسماء عربية رسمية من world.honorofkings.com.
- `sync_codes.py` — أكواد الاسترداد من Pocket Gamer.
- `--check` — كشف فقط: بيطبع عدد الأبطال والموسم من غير أي كتابة.
- `mock_supabase.py` — سيرفر وهمي لاختبار السحب محليًا من غير ما نلمس الإنتاج.

## التشغيل التلقائي

`.github/workflows/sync.yml`:

- **أسبوعيًا**: كل اثنين 04:00 UTC (06:00 القاهرة).
- **فورًا**: زرار «سحب إجباري الآن» في لوحة الأدمن → `admin_request_sync()` → GitHub `workflow_dispatch`.

ليه أسبوعي؟ Camp بيضيف بطل جديد مرة كل موسم/باتش (كل 2–3 أسابيع)، والسحب بيكلّم تفاصيل ~120 بطل، فالأسبوعي بيمسك كل إصدار في أقل من 7 أيام من غير ما نضرب المصدر كل يوم. الحاجة العاجلة ليها الزرار.

## الأسرار المطلوبة

| الاسم | المكان | الغرض |
| --- | --- | --- |
| `SUPABASE_URL` | GitHub Secrets | عنوان المشروع |
| `SUPABASE_SERVICE_ROLE_KEY` | GitHub Secrets | الكتابة في heroes/hok_feed/sync_runs |
| `github_sync_token` | Supabase Vault | زرار «سحب إجباري الآن» (fine-grained PAT، صلاحية Actions: read/write) |

إضافة توكن الزرار مرة واحدة:

```sql
select vault.create_secret('<TOKEN>', 'github_sync_token', 'GitHub Actions token for hero sync');
```

## السجل

كل سحب (تلقائي أو إجباري) بيسجّل صف في `sync_runs`: عدد الأبطال في المصدر، اللي اتضاف بأسمائهم، الموسم، والأخطاء. شاشة «بيانات اللعبة» في لوحة الأدمن بتقرا منه.

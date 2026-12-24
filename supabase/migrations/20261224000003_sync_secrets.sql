-- 20261224000003_sync_secrets.sql
--
-- أسرار السحب اللي بيلزمها تكون بعيدة عن التطبيق والريبو: مفاتيح API لمزوّدي
-- الترجمة (Gemini / Google Translate).
--
-- ليه هنا مش GitHub Actions secrets؟ التوكن اللي مع السحب مالوش صلاحية كتابة
-- أسرار الريبو. فالمفتاح بيتحفظ في الجدول ده، والسحب بيقراه بمفتاح الخدمة اللي
-- معاه أصلًا. RLS مفعّل من غير أي policy، ومعناها: anon و authenticated
-- مابيشوفوش حاجة، والخدمة رول بس اللي بتقرا (وبتتخطى RLS).
--
-- ممنوع أي مفتاح في الكود أو في التطبيق أو في ملفات الريبو.

create table if not exists public.sync_secrets (
  name text primary key,
  value text not null,
  note text,
  updated_at timestamptz not null default now()
);

comment on table public.sync_secrets is 'أسرار السحب (مفاتيح API) — RLS مفعّل بدون أي policy، فالخدمة رول بس اللي بتقرا';

alter table public.sync_secrets enable row level security;

revoke all on public.sync_secrets from public, anon, authenticated;

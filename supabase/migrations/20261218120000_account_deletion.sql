-- supabase/migrations/20261218120000_account_deletion.sql
--
-- ١) جدول سجل حذف الحساب: صف مجهول لكل عملية حذف ناجحة.
--    Google Play بيطلب إنك تقدر تثبت إن طلب الحذف اتنفّذ. الإيميل مش مخزّن،
--    بس بصمة SHA-256 بتاعته (لو احتجنا نتأكد إن إيميل معين اتحذف من غير ما
--    نحتفظ بالإيميل نفسه).
-- ٢) صلاحية الكتابة: الفنكشن بياخد service_role فمش محتاج سياسة، بس بنقفل
--    الجدول تمامًا على anon/authenticated.
-- ٣) دالة مساعدة بتشيل صور المستخدم من الـstorage (اختيارية، الفنكشن بيعملها بنفسه).

create table if not exists public.account_deletions (
  id uuid primary key default gen_random_uuid(),
  email_hash text,
  source text not null default 'in_app',
  deleted_at timestamptz not null default now()
);

comment on table public.account_deletions is
  'سجل مجهول لعمليات حذف الحساب (بصمة الإيميل فقط) لإثبات التنفيذ لمتاجر التطبيقات.';

alter table public.account_deletions enable row level security;

-- مفيش أي سياسة: anon و authenticated مالهمش وصول خالص. service_role بيتخطى RLS.
revoke all on public.account_deletions from anon, authenticated;

create index if not exists account_deletions_deleted_at_idx
  on public.account_deletions (deleted_at desc);

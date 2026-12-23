-- سجل تحديثات التطبيق + إشعار «فيه حاجة جديدة».
--
-- الفكرة: كل أوتا فيه حاجة جديدة اللاعب يحس بيها بيتسجل هنا صف واحد، والفانكشن
-- `app-update-push` بتبعت منه إشعار لكل الأجهزة. الإصلاحات الصغيرة بتتجمع في
-- صف واحد كل فترة بدل إشعار مع كل أوتا.
--
-- القراءة عامة (التطبيق بيعرض آخر تحديث للكل)، والكتابة بالسرفس رول بس.

create table if not exists public.app_updates (
  id uuid primary key default gen_random_uuid(),
  -- رقم الإصدار كما هو في app.json / OTA (مثال: 1.4.0 أو 1.4.0-ota3).
  version text not null unique,
  -- عنوان الإشعار وعنوان البانر في التطبيق.
  title_ar text not null,
  -- نقاط عربية قصيرة (سطر لكل نقطة) — أول نقطتين هما اللي بيروحوا في الإشعار.
  points_ar text[] not null default '{}',
  -- الوجهة اللي الإشعار بيفتحها. الافتراضي شاشة التحديثات.
  deeplink text not null default 'Updates',
  published_at timestamptz not null default now(),
  -- آخر مرة اتبعت فيها إشعار لهذا الصف (مش بيتبعت مرتين).
  push_sent_at timestamptz,
  push_sent_count integer not null default 0,
  created_by uuid
);

create index if not exists app_updates_published_at_idx
  on public.app_updates (published_at desc);

alter table public.app_updates enable row level security;

-- الكل يقرا (التطبيق بيقرا آخر تحديث من غير تسجيل دخول).
drop policy if exists app_updates_public_read on public.app_updates;
create policy app_updates_public_read on public.app_updates
  for select using (true);

-- مفيش سياسة كتابة: الإدخال بيتم بالسرفس رول من الفانكشن أو من سكربت النشر.
grant select on public.app_updates to anon, authenticated;
grant all on public.app_updates to service_role;

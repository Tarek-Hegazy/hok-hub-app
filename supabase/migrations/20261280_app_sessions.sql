-- 20261280_app_sessions.sql — تليمترية خفيفة للجلسة.
--
-- ليه: عايزين نعرف استهلاك «أول فتحة» (مستخدم جديد) مقابل «الفتحة العادية»،
-- عشان نحسب كام مستخدم جديد وكام فتحة نقدر نستحمل على السيرفر.
--
-- صف واحد لكل جلسة، بيتكتب في نهاية الجلسة (خروج/خلفية) من عدّادات
-- trackedFetch — يعني مفيش أي طلب زيادة على الفتحة نفسها.
-- مفيش أي بيانات شخصية: لا user_id ولا IP ولا جهاز.

create table if not exists public.app_sessions (
  id bigint generated always as identity primary key,
  created_at timestamptz not null default now(),
  -- أول فتحة على الجهاز ده ولا فتحة عادية؟
  is_first_run boolean not null default false,
  requests_count integer not null default 0,
  bytes_in bigint not null default 0,
  bytes_out bigint not null default 0,
  -- جزء الـbytes_in اللي راح لصور
  images_bytes bigint not null default 0,
  duration_ms integer not null default 0,
  app_version text,
  platform text
);

comment on table public.app_sessions is
  'تليمترية جلسة: عدّادات طلبات/بايتات من trackedFetch. بلا بيانات شخصية.';

create index if not exists app_sessions_created_at_idx
  on public.app_sessions (created_at desc);

create index if not exists app_sessions_first_run_idx
  on public.app_sessions (is_first_run, created_at desc);

alter table public.app_sessions enable row level security;

-- إدخال: مفتوح للزائر وللمسجل. مفيش عمود بيربط الصف بمستخدم، فالإدخال مالوش
-- أثر على خصوصية حد.
drop policy if exists app_sessions_insert_anon on public.app_sessions;
create policy app_sessions_insert_anon on public.app_sessions
  as permissive for insert to anon with check (true);

drop policy if exists app_sessions_insert_authenticated on public.app_sessions;
create policy app_sessions_insert_authenticated on public.app_sessions
  as permissive for insert to authenticated with check (true);

-- قراءة: الأدمن بس.
drop policy if exists app_sessions_select_admin on public.app_sessions;
create policy app_sessions_select_admin on public.app_sessions
  as permissive for select to authenticated
  using ((is_app_admin() OR is_community_admin()));

-- مفيش تحديث ولا حذف لأي حد من التطبيق (الأدمن بيحذف من لوحة Supabase).
revoke update, delete on public.app_sessions from anon, authenticated;
grant insert on public.app_sessions to anon, authenticated;
grant select on public.app_sessions to authenticated;

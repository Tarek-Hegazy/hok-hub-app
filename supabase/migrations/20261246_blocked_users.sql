-- حظر المستخدمين: جدول الحظر + السياسات
-- طارق 21 ديسمبر: المستخدم يقدر يحظر عضو تاني، والحظر يبقى ليه أثر حقيقي
-- (ميشوفش بوستاته ولا رسايله، ميقدرش ينضم لفريقه، ميقدرش يبعتله خاص أو يعمله mention)،
-- وليسته في الإعدادات يرجع منها أي حد. والأدمن شايف كل الحظر ويقدر يشيله.

create table if not exists public.blocked_users (
  blocker_id uuid not null references public.profiles(id) on delete cascade,
  blocked_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (blocker_id, blocked_id),
  constraint blocked_users_no_self check (blocker_id <> blocked_id)
);

alter table public.blocked_users enable row level security;

drop policy if exists blocked_users_select_own on public.blocked_users;
create policy blocked_users_select_own on public.blocked_users
  for select to authenticated
  using (blocker_id = auth.uid() or public.is_community_admin());

drop policy if exists blocked_users_insert_own on public.blocked_users;
create policy blocked_users_insert_own on public.blocked_users
  for insert to authenticated
  with check (blocker_id = auth.uid());

drop policy if exists blocked_users_delete_own on public.blocked_users;
create policy blocked_users_delete_own on public.blocked_users
  for delete to authenticated
  using (blocker_id = auth.uid() or public.is_community_admin());

grant select, insert, delete on public.blocked_users to authenticated;

-- هل المستخدم الحالي حظر المستخدم ده؟ (بتتستخدم في الفلترة على السيرفر)
create or replace function public.is_blocked_by(p_user uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $fn$
  select exists (
    select 1 from public.blocked_users b
    where b.blocker_id = p_user and b.blocked_id = auth.uid()
  );
$fn$;

grant execute on function public.is_blocked_by(uuid) to authenticated;

-- قايمة المحظورين للمستخدم الحالي (مع الأسماء)
create or replace function public.my_blocked_users()
returns table (blocked_id uuid, username text, avatar_url text, account_type text, created_at timestamptz)
language sql
stable
security definer
set search_path = public
as $fn$
  select b.blocked_id, p.username, p.avatar_url, p.account_type::text, b.created_at
  from public.blocked_users b
  join public.profiles p on p.id = b.blocked_id
  where b.blocker_id = auth.uid()
  order by b.created_at desc;
$fn$;

grant execute on function public.my_blocked_users() to authenticated;

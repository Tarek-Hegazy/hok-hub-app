-- قواعد الحظر: مين ينفع يتحظر + إعداد الأدمن + فلتر إشعارات المحظور.
-- قرار طارق 21 ديسمبر: ممنوع حظر ADMIN وMODERATOR، والأنواع القابلة للحظر
-- بتتظبط من اللوحة وبتتحفظ في الداتابيز.

create table if not exists public.blockable_account_types (
  account_type text primary key,
  allowed boolean not null default true,
  updated_at timestamptz not null default now()
);

-- كل أنواع الحساب الموجودة في الـenum، والافتراضي مسموح ما عدا ADMIN وMODERATOR
insert into public.blockable_account_types (account_type, allowed)
select t::text, (t::text not in ('ADMIN', 'MODERATOR'))
from unnest(enum_range(null::public.app_role)) as t
on conflict (account_type) do nothing;

alter table public.blockable_account_types enable row level security;

drop policy if exists blockable_types_read on public.blockable_account_types;
create policy blockable_types_read on public.blockable_account_types
  for select to authenticated using (true);

drop policy if exists blockable_types_write on public.blockable_account_types;
create policy blockable_types_write on public.blockable_account_types
  for all to authenticated
  using (public.is_admin())
  with check (public.is_admin());

-- هل النوع ده ينفع يتحظر؟ (الأنواع اللي مش في الجدول بتتحظر بالافتراضي)
create or replace function public.blockable_type_allowed(p_type text)
returns boolean
language sql
stable
security definer
set search_path = public
as $fn$
  select coalesce(
    (select b.allowed from public.blockable_account_types b where b.account_type = p_type),
    true
  );
$fn$;

grant execute on function public.blockable_type_allowed(text) to authenticated;

-- هل ينفع أحظر الحساب ده؟ (نوعه مسموح + مش أنا)
create or replace function public.can_block_profile(p_target uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $fn$
  select coalesce((
    select public.blockable_type_allowed(p.account_type::text)
    from public.profiles p
    where p.id = p_target
      and p.id <> coalesce(auth.uid(), '00000000-0000-0000-0000-000000000000'::uuid)
  ), false);
$fn$;

grant execute on function public.can_block_profile(uuid) to authenticated;

-- القيد على السيرفر: أي محاولة حظر لنوع مش مسموح تترفض
create or replace function public.blocked_users_type_guard()
returns trigger
language plpgsql
security definer
set search_path = public
as $fn$
declare
  v_type text;
begin
  select p.account_type::text into v_type from public.profiles p where p.id = new.blocked_id;
  if v_type is null then
    raise exception 'PROFILE_NOT_FOUND' using errcode = 'P0001';
  end if;
  if not public.blockable_type_allowed(v_type) then
    raise exception 'BLOCK_NOT_ALLOWED' using errcode = 'P0001';
  end if;
  return new;
end;
$fn$;

drop trigger if exists trg_blocked_users_type_guard on public.blocked_users;
create trigger trg_blocked_users_type_guard
  before insert or update of blocked_id on public.blocked_users
  for each row execute function public.blocked_users_type_guard();

-- إعدادات اللوحة: قراءة القايمة وتعديل نوع
create or replace function public.admin_blockable_types()
returns setof public.blockable_account_types
language sql
stable
security definer
set search_path = public
as $fn$
  select * from public.blockable_account_types b
  where public.has_permission('users.manage') or public.is_admin()
  order by b.allowed desc, b.account_type;
$fn$;

grant execute on function public.admin_blockable_types() to authenticated;

create or replace function public.admin_set_blockable_type(p_type text, p_allowed boolean)
returns boolean
language plpgsql
security definer
set search_path = public
as $fn$
begin
  if not (public.has_permission('users.manage') or public.is_admin()) then
    raise exception 'PERMISSION_DENIED' using errcode = '42501';
  end if;

  insert into public.blockable_account_types (account_type, allowed, updated_at)
  values (p_type, p_allowed, now())
  on conflict (account_type) do update set allowed = excluded.allowed, updated_at = now();

  perform public.log_admin_activity(
    'block.types', 'blockable_account_types', p_type,
    jsonb_build_object('allowed', p_allowed)
  );
  return true;
end;
$fn$;

grant execute on function public.admin_set_blockable_type(text, boolean) to authenticated;

-- الإشعارات: مستلمو إشعار رسالة فريق، من غير اللي حاظرين اللي كتبها
create or replace function public.team_push_recipients(p_team_id uuid, p_sender uuid)
returns table (user_id uuid)
language sql
stable
security definer
set search_path = public
as $fn$
  select m.user_id
  from public.team_members m
  where m.team_id = p_team_id
    and m.user_id <> p_sender
    and not exists (
      select 1 from public.blocked_users b
      where b.blocker_id = m.user_id and b.blocked_id = p_sender
    );
$fn$;

grant execute on function public.team_push_recipients(uuid, uuid) to authenticated;

-- إشعارات الأحداث: مستلمو إشعار الحدث، من غير اللي حاظرين اللي كتبه
create or replace function public.event_push_recipients(p_author uuid)
returns table (user_id uuid)
language sql
stable
security definer
set search_path = public
as $fn$
  select p.id as user_id
  from public.profiles p
  where p.id <> p_author
    and p.expo_push_token is not null
    and not exists (
      select 1 from public.blocked_users b
      where b.blocker_id = p.id and b.blocked_id = p_author
    );
$fn$;

grant execute on function public.event_push_recipients(uuid) to authenticated;

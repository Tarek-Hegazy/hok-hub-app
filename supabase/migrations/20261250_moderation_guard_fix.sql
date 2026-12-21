-- إصلاح عاجل: دالة الفلتر المشتركة كانت بتقرأ عمود code_or_text على جدول team_messages
-- فكانت بترمي خطأ في كل رسالة شات (الشات كان واقف). الحل: دالتين منفصلتين.
-- + إصلاح log_admin_activity (عمود display_name مش موجود).

create or replace function public.moderation_guard_message()
returns trigger
language plpgsql
security definer
set search_path = public
as $fn$
declare
  v_hit text;
begin
  if new.message is null or new.message = '' then
    return new;
  end if;
  v_hit := public.moderation_check(new.message);
  if v_hit is not null then
    raise exception 'BLOCKED_WORD' using errcode = 'P0001', hint = v_hit;
  end if;
  return new;
end;
$fn$;

create or replace function public.moderation_guard_entry()
returns trigger
language plpgsql
security definer
set search_path = public
as $fn$
declare
  v_hit text;
begin
  if new.code_or_text is null or new.code_or_text = '' then
    return new;
  end if;
  v_hit := public.moderation_check(new.code_or_text);
  if v_hit is not null then
    raise exception 'BLOCKED_WORD' using errcode = 'P0001', hint = v_hit;
  end if;
  return new;
end;
$fn$;

drop trigger if exists team_messages_moderation_guard on public.team_messages;
create trigger team_messages_moderation_guard
  before insert or update of message on public.team_messages
  for each row execute function public.moderation_guard_message();

drop trigger if exists community_entries_moderation_guard on public.community_event_entries;
create trigger community_entries_moderation_guard
  before insert or update of code_or_text on public.community_event_entries
  for each row execute function public.moderation_guard_entry();

drop function if exists public.moderation_guard_text();

-- سجل النشاط: من غير display_name (مش موجود في السكيما)
create or replace function public.log_admin_activity(
  p_action text,
  p_target_type text default null,
  p_target_id text default null,
  p_details jsonb default '{}'::jsonb
)
returns bigint
language plpgsql
security definer
set search_path = public
as $fn$
declare
  v_id bigint;
  v_name text;
begin
  select coalesce(nullif(p.username, ''), 'حساب') into v_name
  from public.profiles p where p.id = auth.uid();

  insert into public.admin_activity_log (actor_id, actor_name, action, target_type, target_id, details)
  values (auth.uid(), coalesce(v_name, 'حساب'), p_action, p_target_type, p_target_id, coalesce(p_details, '{}'::jsonb))
  returning id into v_id;

  return v_id;
end;
$fn$;

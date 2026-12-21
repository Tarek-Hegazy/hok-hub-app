-- آثار الحظر على السيرفر: منع الانضمام لفريق اللي حظره + منع الـmention
-- طارق 21 ديسمبر: الحظر لازم يبقى ليه أثر حقيقي مش زر في الفراغ.

-- هل فيه حظر بين الاتنين في أي اتجاه؟
create or replace function public.blocked_between(a uuid, b uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $fn$
  select exists (
    select 1 from public.blocked_users x
    where (x.blocker_id = a and x.blocked_id = b)
       or (x.blocker_id = b and x.blocked_id = a)
  );
$fn$;

grant execute on function public.blocked_between(uuid, uuid) to authenticated;

-- ١) منع الانضمام لفريق مديره حظره (أو هو حظره)
create or replace function public.team_join_block_guard()
returns trigger
language plpgsql
security definer
set search_path = public
as $fn$
declare
  v_leader uuid;
begin
  select leader_id into v_leader from public.teams where id = new.team_id;
  if v_leader is not null and public.blocked_between(v_leader, new.user_id) then
    raise exception 'BLOCKED_TEAM' using errcode = '42501';
  end if;
  return new;
end;
$fn$;

drop trigger if exists trg_team_join_block_guard on public.team_join_requests;
create trigger trg_team_join_block_guard
  before insert on public.team_join_requests
  for each row execute function public.team_join_block_guard();

-- ٢) منع الـmention: المحظور مايقدرش يذكر اللي حظره في رسالة
create or replace function public.team_message_block_guard()
returns trigger
language plpgsql
security definer
set search_path = public
as $fn$
begin
  if exists (
    select 1
    from public.profiles p
    join public.blocked_users b on b.blocker_id = p.id
    where b.blocked_id = new.sender_id
      and p.username is not null
      and new.message ilike '%@' || p.username || '%'
  ) then
    raise exception 'MENTION_BLOCKED' using errcode = '42501';
  end if;
  return new;
end;
$fn$;

drop trigger if exists trg_team_message_block_guard on public.team_messages;
create trigger trg_team_message_block_guard
  before insert on public.team_messages
  for each row execute function public.team_message_block_guard();

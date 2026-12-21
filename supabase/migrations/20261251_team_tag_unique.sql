-- تاج الفريق غير مكرر: قيد unique على مستوى الداتابيز + دالة فحص للتطبيق.
-- المقارنة من غير مسافات وبغض النظر عن حالة الحروف.

create unique index if not exists teams_tag_unique_idx
  on public.teams (lower(regexp_replace(tag, '\s', '', 'g')))
  where tag is not null and regexp_replace(tag, '\s', '', 'g') <> '';

-- هل التاج متاح؟ (بيتجاهل فريق المستخدم نفسه وقت التعديل)
create or replace function public.team_tag_available(p_tag text, p_team_id uuid default null)
returns boolean
language sql
stable
security definer
set search_path = public
as $fn$
  select not exists (
    select 1 from public.teams t
    where t.tag is not null
      and lower(regexp_replace(t.tag, '\s', '', 'g')) = lower(regexp_replace(coalesce(p_tag, ''), '\s', '', 'g'))
      and (p_team_id is null or t.id <> p_team_id)
  );
$fn$;

grant execute on function public.team_tag_available(text, uuid) to authenticated;

-- رسالة عربية واضحة لو حد حاول يحفظ تاج مأخوذ
create or replace function public.team_tag_guard()
returns trigger
language plpgsql
security definer
set search_path = public
as $fn$
begin
  if new.tag is null or regexp_replace(new.tag, '\s', '', 'g') = '' then
    return new;
  end if;

  if exists (
    select 1 from public.teams t
    where t.id <> new.id
      and t.tag is not null
      and lower(regexp_replace(t.tag, '\s', '', 'g')) = lower(regexp_replace(new.tag, '\s', '', 'g'))
  ) then
    raise exception 'TAG_TAKEN' using errcode = 'P0001';
  end if;

  return new;
end;
$fn$;

drop trigger if exists trg_team_tag_guard on public.teams;
create trigger trg_team_tag_guard
  before insert or update of tag on public.teams
  for each row execute function public.team_tag_guard();

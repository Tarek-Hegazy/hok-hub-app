begin;

-- Static background keys (background-1 through background-6) are not UUIDs
-- from the paid profile_backgrounds catalog. Store them as text on profiles.
drop view if exists public.community_author_profiles;

do $$
declare
  v_column smallint;
  v_constraint record;
  v_type text;
begin
  select a.attnum, t.typname
    into v_column, v_type
  from pg_attribute a
  join pg_type t on t.oid = a.atttypid
  where a.attrelid = 'public.profiles'::regclass
    and a.attname = 'active_background_id'
    and not a.attisdropped;

  if v_column is null then
    alter table public.profiles add column active_background_id text;
  else
    for v_constraint in
      select c.conname
      from pg_constraint c
      where c.conrelid = 'public.profiles'::regclass
        and c.contype = 'f'
        and v_column = any(c.conkey)
    loop
      execute format('alter table public.profiles drop constraint %I', v_constraint.conname);
    end loop;

    if v_type not in ('text', 'varchar', 'bpchar') then
      alter table public.profiles
        alter column active_background_id type text
        using active_background_id::text;
    end if;
  end if;
end;
$$;

grant update (active_background_id) on public.profiles to authenticated;

drop policy if exists profiles_update_own_customizations on public.profiles;
create policy profiles_update_own_customizations on public.profiles
for update to authenticated
using (auth.uid() = id)
with check (auth.uid() = id);

create or replace view public.community_author_profiles
with (security_invoker = false, security_barrier = true)
as
select
  p.id,
  p.username,
  p.avatar_url,
  p.background_url,
  p.active_color_id,
  p.active_font_id,
  p.active_border_id,
  p.is_premium,
  p.account_type,
  p.xp,
  p.level,
  p.short_id,
  case when p.tags is null then null else jsonb_build_object(
    'main_hero_id', p.tags -> 'main_hero_id',
    'roles', coalesce(p.tags -> 'roles', '[]'::jsonb)
  ) end as tags,
  p.highest_rank_id,
  p.active_background_id
from public.profiles p;

revoke all on public.community_author_profiles from public, anon, authenticated;
grant select on public.community_author_profiles to anon, authenticated;

commit;

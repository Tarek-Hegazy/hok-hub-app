begin;

-- Team country + tag, and player country.
--
-- The app writes teams.country / teams.tag with a direct UPDATE after
-- create_team / update_team finish, because those RPCs keep their existing
-- signatures. That needs a column grant limited to those two columns plus an
-- UPDATE policy for the team leader. Profiles already allow a user to update
-- their own row (profiles_update_own_customizations); only the column grant is
-- missing there.

do $$
begin
  if not exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'teams' and column_name = 'country'
  ) then
    alter table public.teams add column country text;
  end if;

  if not exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'teams' and column_name = 'tag'
  ) then
    alter table public.teams add column tag text;
  end if;

  if not exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'profiles' and column_name = 'country'
  ) then
    alter table public.profiles add column country text;
  end if;
end;
$$;

-- The tag is 2 to 4 characters; keep it honest at the database level too.
do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conrelid = 'public.teams'::regclass and conname = 'teams_tag_length'
  ) then
    alter table public.teams
      add constraint teams_tag_length check (tag is null or char_length(tag) between 2 and 4) not valid;
  end if;
end;
$$;

grant update (country, tag) on public.teams to authenticated;
grant update (country) on public.profiles to authenticated;

drop policy if exists teams_leader_updates_country_tag on public.teams;
create policy teams_leader_updates_country_tag on public.teams
for update to authenticated
using (auth.uid() = leader_id)
with check (auth.uid() = leader_id);

-- Country on the public author view so the profile bottom sheet can show it.
-- Appended at the end, which is what create or replace view allows.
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
  p.active_background_id,
  p.country
from public.profiles p;

revoke all on public.community_author_profiles from public, anon, authenticated;
grant select on public.community_author_profiles to anon, authenticated;

commit;

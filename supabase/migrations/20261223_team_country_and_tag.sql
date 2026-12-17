begin;

-- Team country + tag.
--
-- The country belongs to the team, not the player: it is chosen at team
-- creation with the name, logo, description and the tag. There is no
-- profiles.country — the earlier draft of this file added one, so it is
-- dropped here if a database already has it.
--
-- The app writes teams.country / teams.tag with a direct UPDATE after
-- create_team / update_team finish, because those RPCs keep their existing
-- signatures. That needs a column grant limited to those two columns plus an
-- UPDATE policy for the team leader.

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

-- No player country anywhere.
alter table public.profiles drop column if exists country;

grant update (country, tag) on public.teams to authenticated;

drop policy if exists teams_leader_updates_country_tag on public.teams;
create policy teams_leader_updates_country_tag on public.teams
for update to authenticated
using (auth.uid() = leader_id)
with check (auth.uid() = leader_id);

-- The public author view keeps its original columns: no country on it.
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

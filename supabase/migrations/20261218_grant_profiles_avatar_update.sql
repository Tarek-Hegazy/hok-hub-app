-- Allow a signed-in user to change only their own avatar URL.
grant update (avatar_url) on public.profiles to authenticated;

drop policy if exists profiles_update_own_avatar on public.profiles;
create policy profiles_update_own_avatar on public.profiles
for update to authenticated
using (auth.uid() = id)
with check (auth.uid() = id);

-- Append the active background ID to the safe public author view so clients can
-- resolve the same profile_backgrounds image used by UserProfileHeader.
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

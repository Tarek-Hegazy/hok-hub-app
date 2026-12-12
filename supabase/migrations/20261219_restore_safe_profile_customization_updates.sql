-- Restore only user-editable profile fields. Privileged, moderation, premium,
-- and progression fields remain protected by the existing column grants.
revoke update on public.profiles from authenticated;

do $$
declare
  v_column text;
begin
  foreach v_column in array array[
    'points', 'xp', 'level', 'account_type', 'is_verified', 'is_banned',
    'banned_until', 'muted_until', 'is_premium'
  ] loop
    if exists (
      select 1 from information_schema.columns
      where table_schema = 'public' and table_name = 'profiles' and column_name = v_column
    ) then
      execute format('revoke update (%I) on public.profiles from authenticated', v_column);
    end if;
  end loop;
end;
$$;

grant update (
  username,
  age,
  gender,
  tags,
  active_background_id,
  active_border_id,
  active_color_id,
  active_font_id,
  avatar_url,
  background_url,
  highest_rank_id
) on public.profiles to authenticated;

drop policy if exists profiles_update_own_customizations on public.profiles;
create policy profiles_update_own_customizations on public.profiles
for update to authenticated
using (auth.uid() = id)
with check (auth.uid() = id);

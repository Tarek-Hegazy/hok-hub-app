-- Move community privileges to the existing app_role account_type column.
-- Enum labels vary between deployments, so only assign labels that exist.
do $$
declare
  v_role_column_exists boolean;
  v_target text;
  v_mapping record;
begin
  select exists (
    select 1 from pg_attribute
    where attrelid = 'public.profiles'::regclass and attname = 'role'
      and attnum > 0 and not attisdropped
  ) into v_role_column_exists;

  if v_role_column_exists and exists (
    select 1 from pg_type t
    join pg_namespace n on n.oid = t.typnamespace
    where n.nspname = 'public' and t.typname = 'app_role' and t.typtype = 'e'
  ) then
    for v_mapping in select * from (values
      ('admin', 'ADMIN'),
      ('moderator', 'MODERATOR'),
      ('streamer', 'STREAMER')
    ) as mappings(old_role, preferred_type)
    loop
      v_target := v_mapping.preferred_type;
      if v_mapping.old_role = 'streamer' and not exists (
        select 1 from pg_enum e
        join pg_type t on t.oid = e.enumtypid
        join pg_namespace n on n.oid = t.typnamespace
        where n.nspname = 'public' and t.typname = 'app_role' and e.enumlabel = v_target
      ) and exists (
        select 1 from pg_enum e
        join pg_type t on t.oid = e.enumtypid
        join pg_namespace n on n.oid = t.typnamespace
        where n.nspname = 'public' and t.typname = 'app_role' and e.enumlabel = 'CONTENT_CREATOR'
      ) then
        v_target := 'CONTENT_CREATOR';
      end if;

      if exists (
        select 1 from pg_enum e
        join pg_type t on t.oid = e.enumtypid
        join pg_namespace n on n.oid = t.typnamespace
        where n.nspname = 'public' and t.typname = 'app_role' and e.enumlabel = v_target
      ) then
        execute format(
          'update public.profiles set account_type = %L::public.app_role where lower(role::text) = %L and (account_type is null or account_type::text = %L)',
          v_target, v_mapping.old_role, 'USER'
        );
      end if;
    end loop;
  end if;
end;
$$;

alter table public.profiles drop constraint if exists profiles_community_role_check;
alter table public.profiles drop column if exists role;

-- Revoke broad profile writes and explicitly protect privileged/accounting fields.
revoke insert, update on public.profiles from public, anon, authenticated;
revoke insert (account_type, points, xp, level, is_verified),
       update (account_type, points, xp, level, is_verified)
  on public.profiles from public, anon, authenticated;

create or replace function public.prevent_profile_account_type_self_update()
returns trigger
language plpgsql
set search_path = pg_catalog, public
as $$
begin
  if auth.uid() is not null and new.account_type is distinct from old.account_type then
    raise exception 'account_type cannot be changed by an authenticated profile update'
      using errcode = '42501';
  end if;
  return new;
end;
$$;
revoke all on function public.prevent_profile_account_type_self_update() from public, anon, authenticated;
drop trigger if exists profiles_prevent_account_type_self_update on public.profiles;
create trigger profiles_prevent_account_type_self_update
before update of account_type on public.profiles
for each row execute function public.prevent_profile_account_type_self_update();

create or replace function public.can_manage_community_events()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid() and account_type::text in ('ADMIN', 'MODERATOR')
  );
$$;
revoke all on function public.can_manage_community_events() from public, anon;
grant execute on function public.can_manage_community_events() to authenticated;

create or replace function public.is_community_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid() and account_type::text = 'ADMIN'
  );
$$;
revoke all on function public.is_community_admin() from public, anon;
grant execute on function public.is_community_admin() to authenticated, service_role;

-- Rebuild the limited public identity view without private balances or role.
drop view if exists public.community_author_profiles;
create view public.community_author_profiles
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
  p.highest_rank_id
from public.profiles p;
revoke all on public.community_author_profiles from public, anon, authenticated;
grant select on public.community_author_profiles to anon, authenticated;

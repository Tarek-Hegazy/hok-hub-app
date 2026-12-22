-- 20261262_remove_marketplace_economy_and_ban_guard.sql
-- Part 1: the removed in-app marketplace economy (account offers / charge offers / payment options)
--         leaves the database completely. Verified before dropping: account_offers=0, charge_offers=0,
--         offer_review_seen=0 rows, payment_options=4 reference rows, no views and no inbound FKs.
-- Part 2: admin-ban protection as a database constraint instead of a function check.

-- ---------- Part 1: drop the economy functions ----------
drop function if exists public.offer_review_pending_count() cascade;
drop function if exists public.offer_review_mark_seen() cascade;
drop function if exists public.increment_account_offer_views(uuid) cascade;
drop function if exists public.notify_account_offer() cascade;
drop function if exists public.account_offers_review_guard() cascade;
drop function if exists public.account_offers_before_update() cascade;

-- ---------- Part 1b: drop the economy tables (all empty except payment_options) ----------
-- Rollback reference for payment_options (4 rows, icons omitted):
--   780ddb57-35bf-4a32-8276-08e0e79b9e86 | فودافون كاش | https://media.alsabahalyoum.com/img/25/08/12/108230-150125.jpeg
--   88af0064-88f6-4e97-934f-4523240c3e92 | انستا باي   | base64 data URI
--   3c16c916-e2a3-4e6f-bbe0-c4be75bf9c5e | فاليو      | (icon)
--   6e511c07-c691-4017-aacd-4c8e0c2ec555 | فوري       | (icon)
drop table if exists public.offer_review_seen cascade;
drop table if exists public.charge_offers cascade;
drop table if exists public.account_offers cascade;
drop table if exists public.payment_options cascade;

-- ---------- Part 2: admin-ban protection ----------
-- helper so a policy can read the committed is_banned value without recursing into RLS
create or replace function public.my_is_banned() returns boolean
language sql security definer set search_path = public stable as $$
  select coalesce((select p.is_banned from public.profiles p where p.id = auth.uid()), false)
$$;
revoke all on function public.my_is_banned() from public;
grant execute on function public.my_is_banned() to authenticated;

create or replace function public.profiles_ban_guard() returns trigger
language plpgsql set search_path = public as $$
begin
  if new.is_banned is not distinct from old.is_banned then
    return new;
  end if;

  -- hard constraint: an ADMIN account can never be banned, by any role
  if new.is_banned and (old.account_type = 'ADMIN' or new.account_type = 'ADMIN') then
    raise exception 'ADMIN_ACCOUNT_CANNOT_BE_BANNED' using errcode = '42501';
  end if;

  -- only admin-capable callers (or the backend / SECURITY DEFINER admin RPC) may change is_banned
  if current_user in ('postgres', 'service_role', 'supabase_admin') then
    return new;
  end if;
  if public.is_admin() then
    return new;
  end if;

  raise exception 'IS_BANNED_WRITE_FORBIDDEN' using errcode = '42501';
end;
$$;

drop trigger if exists profiles_ban_guard on public.profiles;
create trigger profiles_ban_guard
  before update on public.profiles
  for each row execute function public.profiles_ban_guard();

-- RLS: an authenticated client can never change is_banned through a direct table write
drop policy if exists profiles_is_banned_readonly on public.profiles;
create policy profiles_is_banned_readonly on public.profiles
  as restrictive for update to authenticated
  using (true)
  with check (is_banned is not distinct from public.my_is_banned());

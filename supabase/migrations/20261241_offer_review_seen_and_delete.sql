-- 20261241_offer_review_seen_and_delete.sql
--
-- ١) المراجع يقدر يمسح عرض منشور (بيتشال من عند صاحبه خالص).
-- ٢) عدّاد «طلبات جديدة» لكل مستخدم لوحده: جدول offer_review_seen.last_seen_at،
--    والعدّاد بيعتمد على اللي اتضاف بعد آخر مرة فتح الشاشة.

drop policy if exists account_offers_review_delete on public.account_offers;
create policy account_offers_review_delete on public.account_offers
  as permissive for delete to authenticated
  using (public.effective_permission('shop.accounts.review'));

create table if not exists public.offer_review_seen (
  profile_id uuid primary key references public.profiles(id) on delete cascade,
  last_seen_at timestamp with time zone not null default now()
);
alter table public.offer_review_seen enable row level security;
drop policy if exists offer_review_seen_own on public.offer_review_seen;
create policy offer_review_seen_own on public.offer_review_seen
  as permissive for all to authenticated
  using (profile_id = auth.uid()) with check (profile_id = auth.uid());
grant select, insert, update on public.offer_review_seen to authenticated;

create or replace function public.offer_review_pending_count()
returns integer language sql stable security definer set search_path = public as $fn$
  select case
    when not public.effective_permission('shop.accounts.review') then 0
    else (
      select count(*)::int
      from public.account_offers o
      where o.review_status = 'pending'
        and o.created_at > coalesce(
          (select s.last_seen_at from public.offer_review_seen s where s.profile_id = auth.uid()),
          'epoch'::timestamp with time zone
        )
    )
  end;
$fn$;
revoke execute on function public.offer_review_pending_count() from public, anon;
grant execute on function public.offer_review_pending_count() to authenticated;

create or replace function public.offer_review_mark_seen()
returns void language plpgsql security definer set search_path = public as $fn$
begin
  if auth.uid() is null then return; end if;
  if not public.effective_permission('shop.accounts.review') then return; end if;
  insert into public.offer_review_seen(profile_id, last_seen_at)
  values (auth.uid(), now())
  on conflict (profile_id) do update set last_seen_at = now();
end $fn$;
revoke execute on function public.offer_review_mark_seen() from public, anon;
grant execute on function public.offer_review_mark_seen() to authenticated;

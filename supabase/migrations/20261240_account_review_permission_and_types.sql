-- 20261240_account_review_permission_and_types.sql
--
-- ١) صلاحية shop.accounts.review: مراجعة عروض الحسابات (اعتماد/رفض) من غير
--    ما نوزّع shop.accounts.manage.
-- ٢) account_offers.review_status: pending / approved / rejected، عشان «مرفوض»
--    يبان مختلف عن «مستني» بدل ما نمسح عرض حد.
-- ٣) account_type_styles.label_en + دالة إنشاء نوع حساب جديد من الشاشة.
-- ٤) admin_set_account_type ياخد أي نوع موجود في الجدول بدل قايمة ثابتة.

-- ١) المفتاح في الكتالوج
insert into public.permissions_catalog (key,label_ar,description_ar,category,sort_order)
values ('shop.accounts.review','مراجعة عروض الحسابات',
        'اعتماد أو رفض عروض بيع الحسابات اللي المستخدمين بينزلوها','shop',
        (select coalesce(max(sort_order),0)+1 from public.permissions_catalog))
on conflict (key) do update
  set label_ar = excluded.label_ar,
      description_ar = excluded.description_ar,
      category = excluded.category;

-- ٢) حالة المراجعة
alter table public.account_offers add column if not exists review_status text not null default 'pending';
update public.account_offers set review_status = 'approved' where is_active and review_status = 'pending';
alter table public.account_offers drop constraint if exists account_offers_review_status_check;
alter table public.account_offers add constraint account_offers_review_status_check
  check (review_status in ('pending','approved','rejected'));
grant select (review_status), update (review_status) on public.account_offers to authenticated;

-- ٣) سياسات المراجع: يشوف الكل ويغيّر حالة المراجعة بس
drop policy if exists account_offers_review_read on public.account_offers;
create policy account_offers_review_read on public.account_offers
  as permissive for select to authenticated
  using (public.effective_permission('shop.accounts.review'));

drop policy if exists account_offers_review_update on public.account_offers;
create policy account_offers_review_update on public.account_offers
  as permissive for update to authenticated
  using (public.effective_permission('shop.accounts.review'))
  with check (public.effective_permission('shop.accounts.review'));

create or replace function public.account_offers_review_guard()
returns trigger language plpgsql security definer set search_path = public as $fn$
begin
  if public.effective_permission('shop.accounts.manage') then
    return new;
  end if;
  if public.effective_permission('shop.accounts.review')
     and (to_jsonb(new) - 'is_active' - 'review_status' - 'updated_at')
         <> (to_jsonb(old) - 'is_active' - 'review_status' - 'updated_at') then
    raise exception 'reviewer can only change review state' using errcode = '42501';
  end if;
  return new;
end $fn$;
revoke all on function public.account_offers_review_guard() from public, anon, authenticated;
drop trigger if exists trg_account_offers_review_guard on public.account_offers;
create trigger trg_account_offers_review_guard
  before update on public.account_offers
  for each row execute function public.account_offers_review_guard();

-- ٤) أسماء أنواع الحسابات بالإنجليزي + إنشاء نوع جديد من الشاشة
alter table public.account_type_styles add column if not exists label_en text;
grant select (label_en) on public.account_type_styles to anon, authenticated;
grant insert (label_en), update (label_en) on public.account_type_styles to authenticated;

update public.account_type_styles set label_en = case upper(account_type)
  when 'USER' then 'Player / Member'
  when 'ADMIN' then 'Admin'
  when 'MODERATOR' then 'Moderator'
  when 'STREAMER' then 'Streamer'
  when 'CONTENT_CREATOR' then 'Content Creator'
  when 'SHOP_OWNER' then 'Shop Owner'
  when 'STORE_OWNER' then 'Shop Owner'
  else initcap(replace(account_type,'_',' ')) end
where label_en is null or btrim(label_en) = '';

create or replace function public.admin_create_account_type(p_key text, p_label_ar text, p_label_en text)
returns text language plpgsql security definer set search_path = public as $fn$
declare v_key text; v_sort integer;
begin
  if not public.effective_permission('permissions.manage') then
    raise exception 'permission denied' using errcode = '42501';
  end if;
  v_key := upper(btrim(coalesce(p_key,'')));
  if v_key !~ '^[A-Z][A-Z0-9_]{1,29}$' then
    raise exception 'invalid account type key' using errcode = '22023';
  end if;
  if coalesce(btrim(p_label_ar),'') = '' or coalesce(btrim(p_label_en),'') = '' then
    raise exception 'arabic and english labels are required' using errcode = '22023';
  end if;
  if exists (select 1 from public.account_type_styles where upper(account_type) = v_key) then
    raise exception 'account type already exists' using errcode = '23505';
  end if;
  execute format('alter type public.app_role add value if not exists %L', v_key);
  select coalesce(max(sort_order),0)+1 into v_sort from public.account_type_styles;
  insert into public.account_type_styles
    (account_type,label_ar,label_en,name_color_dark,name_color_light,sort_order)
  values (v_key,btrim(p_label_ar),btrim(p_label_en),'#FFFFFF','#111111',v_sort);
  return v_key;
end $fn$;
revoke execute on function public.admin_create_account_type(text,text,text) from public, anon;
grant execute on function public.admin_create_account_type(text,text,text) to authenticated;

-- ٥) admin_set_account_type: أي نوع موجود في الجدول
create or replace function public.admin_set_account_type(p_user_id uuid, p_type text)
returns void language plpgsql security definer set search_path = public as $fn$
declare v_type text;
begin
  if not public.is_app_admin() then raise exception 'admin only'; end if;
  v_type := upper(btrim(coalesce(p_type,'')));
  if not exists (select 1 from public.account_type_styles where upper(account_type) = v_type) then
    raise exception 'bad type';
  end if;
  if p_user_id = auth.uid() and v_type <> 'ADMIN' then raise exception 'cannot demote yourself'; end if;
  if v_type <> 'ADMIN'
     and (select count(*) from public.profiles where account_type = 'ADMIN') <= 1
     and exists (select 1 from public.profiles where id = p_user_id and account_type = 'ADMIN') then
    raise exception 'cannot demote last admin';
  end if;
  update public.profiles set account_type = v_type::public.app_role where id = p_user_id;
  if not found then raise exception 'user not found'; end if;
end $fn$;
revoke execute on function public.admin_set_account_type(uuid,text) from public, anon;
grant execute on function public.admin_set_account_type(uuid,text) to authenticated;

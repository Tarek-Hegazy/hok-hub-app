-- فرض الصلاحيات على السيرفر (مش إخفاء واجهة بس):
-- ١) دوال الأدمن بقت بتسأل effective_permission('<key>') بدل «نوع الحساب = ADMIN».
-- ٢) سياسات RLS للجداول اللي شاشات الأدمن بتكتب فيها مباشرة.
-- ٣) admin_set_account_type فضل «أدمن بس» عن قصد: تغيير نوع الحساب مش قابل للتوزيع.
-- ٤) hero_content_edit_allowed بقى على ui.edit_heroes (بعد حسم المفتاح المكرر).

do $$
declare
  m record;
  def text;
  newdef text;
begin
  for m in
    select * from (values
      ('admin_stats','stats.view'),
      ('admin_country_stats','stats.view'),
      ('admin_list_users','users.view'),
      ('search_user_by_short_id','users.view'),
      ('admin_set_banned','users.moderate'),
      ('admin_mute_user','users.moderate'),
      ('admin_mute_user_days','users.moderate'),
      ('admin_list_feedback','messages.manage'),
      ('admin_mark_feedback_read','messages.manage'),
      ('admin_delete_feedback','messages.manage'),
      ('admin_list_reports','reports.manage'),
      ('admin_mark_report_read','reports.manage'),
      ('admin_list_app_errors','app_errors.view'),
      ('admin_delete_app_errors','app_errors.view')
    ) as t(fn, perm)
  loop
    select pg_get_functiondef(p.oid) into def
    from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public' and p.proname = m.fn
    limit 1;
    if def is null then continue; end if;
    newdef := replace(def, 'not public.is_app_admin()', format('not public.effective_permission(%L)', m.perm));
    newdef := replace(newdef, 'not (public.is_app_admin() or public.is_community_admin())',
                      format('not (public.effective_permission(%L) or public.is_community_admin())', m.perm));
    if newdef <> def then execute newdef; end if;
  end loop;
end $$;

create or replace function public.hero_content_edit_allowed()
 returns boolean language sql stable security definer set search_path to 'public'
as $function$
  select public.effective_permission('ui.edit_heroes');
$function$;

-- سياسات الكتابة بالصلاحية (permissive: بتتضاف لسياسات المالك الحالية).
drop policy if exists heroes_write_perm on public.heroes;
create policy heroes_write_perm on public.heroes as permissive for all to authenticated
  using (public.effective_permission('ui.edit_heroes')) with check (public.effective_permission('ui.edit_heroes'));

drop policy if exists equipment_write_perm on public.equipment;
create policy equipment_write_perm on public.equipment as permissive for all to authenticated
  using (public.effective_permission('items.edit')) with check (public.effective_permission('items.edit'));

drop policy if exists emblems_write_perm on public.emblems;
create policy emblems_write_perm on public.emblems as permissive for all to authenticated
  using (public.effective_permission('emblems.edit')) with check (public.effective_permission('emblems.edit'));

drop policy if exists spells_write_perm on public.spells;
create policy spells_write_perm on public.spells as permissive for all to authenticated
  using (public.effective_permission('spells.edit')) with check (public.effective_permission('spells.edit'));

drop policy if exists hero_overrides_write_perm on public.hero_content_overrides;
create policy hero_overrides_write_perm on public.hero_content_overrides as permissive for all to authenticated
  using (public.effective_permission('ui.edit_heroes')) with check (public.effective_permission('ui.edit_heroes'));

drop policy if exists community_events_write_perm on public.community_events;
create policy community_events_write_perm on public.community_events as permissive for all to authenticated
  using (public.effective_permission('events.manage')) with check (public.effective_permission('events.manage'));

drop policy if exists redeem_codes_write_perm on public.redeem_codes;
create policy redeem_codes_write_perm on public.redeem_codes as permissive for all to authenticated
  using (public.effective_permission('codes.manage')) with check (public.effective_permission('codes.manage'));

drop policy if exists teams_write_perm on public.teams;
create policy teams_write_perm on public.teams as permissive for all to authenticated
  using (public.effective_permission('teams.manage')) with check (public.effective_permission('teams.manage'));

drop policy if exists team_members_write_perm on public.team_members;
create policy team_members_write_perm on public.team_members as permissive for all to authenticated
  using (public.effective_permission('teams.manage')) with check (public.effective_permission('teams.manage'));

drop policy if exists account_offers_write_perm on public.account_offers;
create policy account_offers_write_perm on public.account_offers as permissive for all to authenticated
  using (public.effective_permission('shop.accounts.manage')) with check (public.effective_permission('shop.accounts.manage'));

drop policy if exists charge_offers_write_perm on public.charge_offers;
create policy charge_offers_write_perm on public.charge_offers as permissive for all to authenticated
  using (public.effective_permission('shop.offers.manage')) with check (public.effective_permission('shop.offers.manage'));

drop policy if exists live_tournament_write_perm on public.live_tournament;
create policy live_tournament_write_perm on public.live_tournament as permissive for all to authenticated
  using (public.effective_permission('tournaments.manage')) with check (public.effective_permission('tournaments.manage'));

drop policy if exists payment_options_write_perm on public.payment_options;
create policy payment_options_write_perm on public.payment_options as permissive for all to authenticated
  using (public.effective_permission('shop.payment_options.manage')) with check (public.effective_permission('shop.payment_options.manage'));

-- 0004_functions.sql — كل دوال public كما هي من pg_get_functiondef.
-- تشمل security definer و search_path و كل الجسم بالحرف.

CREATE OR REPLACE FUNCTION public.account_offers_before_update()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
begin
  new.updated_at := now();
  -- views_count only changes through the increment RPC,
  -- which sets a transaction-local flag before updating.
  if coalesce(current_setting('app.views_rpc', true), '') <> '1' then
    new.views_count := old.views_count;
  end if;
  new.owner_id := old.owner_id;
  new.created_at := old.created_at;
  return new;
end;
$function$
;

CREATE OR REPLACE FUNCTION public.admin_country_stats()
 RETURNS TABLE(country text, users bigint)
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$ begin if not public.is_app_admin() then raise exception 'admin only'; end if; return query select p.country, count(*) from public.profiles p group by p.country order by count(*) desc; end $function$
;

CREATE OR REPLACE FUNCTION public.admin_delete_app_errors(p_ids uuid[])
 RETURNS text[]
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_paths text[];
begin
  if not (public.is_app_admin() or public.is_community_admin()) then
    raise exception 'admin only' using errcode = '42501';
  end if;
  if p_ids is null or cardinality(p_ids) = 0 then
    return '{}'::text[];
  end if;
  select coalesce(array_agg(e.screenshot_path order by e.screenshot_path)
                    filter (where e.screenshot_path is not null and e.screenshot_path <> ''),
                  '{}'::text[])
    into v_paths
    from public.app_errors e
   where e.id = any(p_ids);
  delete from public.app_errors where id = any(p_ids);
  return v_paths;
end;
$function$
;

CREATE OR REPLACE FUNCTION public.admin_delete_feedback(p_ids uuid[])
 RETURNS text[]
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_paths text[];
begin
  if not (public.is_app_admin() or public.is_community_admin()) then
    raise exception 'admin only' using errcode = '42501';
  end if;
  if p_ids is null or cardinality(p_ids) = 0 then
    return '{}'::text[];
  end if;
  select coalesce(array_agg(f.image_path order by f.image_path)
                    filter (where f.image_path is not null and f.image_path <> ''),
                  '{}'::text[])
    into v_paths
    from public.user_feedback f
   where f.id = any(p_ids);
  delete from public.user_feedback where id = any(p_ids);
  return v_paths;
end;
$function$
;

CREATE OR REPLACE FUNCTION public.admin_list_app_errors(p_limit integer DEFAULT 100)
 RETURNS TABLE(id uuid, user_id uuid, username text, error_type text, error_message text, error_stack text, component_stack text, screen text, app_version text, platform text, device_info text, connection_state text, screenshot_path text, client_key text, fingerprint text, source text, day date, created_at timestamp with time zone)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
begin
  if not (public.is_app_admin() or public.is_community_admin()) then
    raise exception 'admin only' using errcode = '42501';
  end if;
  return query
    select e.id, e.user_id, p.username, e.error_type, e.error_message,
           e.error_stack, e.component_stack, e.screen, e.app_version,
           e.platform, e.device_info, e.connection_state, e.screenshot_path,
           e.client_key, e.fingerprint, e.source, e.day, e.created_at
    from public.app_errors e
    left join public.profiles p on p.id = e.user_id
    order by e.created_at desc
    limit greatest(1, least(coalesce(p_limit, 100), 500));
end;
$function$
;

CREATE OR REPLACE FUNCTION public.admin_list_feedback(p_limit integer DEFAULT 50)
 RETURNS TABLE(id uuid, category text, message text, contact_email text, username text, is_read boolean, created_at timestamp with time zone, image_path text, app_version text, platform text, device_info text, connection_state text, error_type text, error_message text)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
begin
  if not public.is_app_admin() then
    raise exception 'admin only';
  end if;
  return query
    select f.id, f.category, f.message, f.contact_email,
           p.username, f.is_read, f.created_at,
           f.image_path, f.app_version, f.platform, f.device_info,
           f.connection_state, f.error_type, f.error_message
    from public.user_feedback f
    left join public.profiles p on p.id = f.user_id
    order by f.is_read asc, f.created_at desc
    limit greatest(1, least(coalesce(p_limit, 50), 200));
end;
$function$
;

CREATE OR REPLACE FUNCTION public.admin_list_reports(p_limit integer DEFAULT 50)
 RETURNS TABLE(id uuid, reporter_username text, reported_username text, reported_short_id text, reported_user_id uuid, message_text text, reason text, is_read boolean, created_at timestamp with time zone)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
begin
  if not public.is_app_admin() then raise exception 'admin only'; end if;
  return query
    select r.id, rp.username, dp.username, dp.short_id, r.reported_user_id,
           r.message_text, r.reason, r.is_read, r.created_at
    from public.chat_reports r
    left join public.profiles rp on rp.id = r.reporter_id
    left join public.profiles dp on dp.id = r.reported_user_id
    order by r.is_read asc, r.created_at desc
    limit greatest(1, least(coalesce(p_limit,50),200));
end; $function$
;

CREATE OR REPLACE FUNCTION public.admin_list_users(p_search text DEFAULT ''::text, p_limit integer DEFAULT 100, p_offset integer DEFAULT 0)
 RETURNS TABLE(id uuid, username text, email text, account_type text, is_admin boolean, is_banned boolean, created_at timestamp with time zone, last_seen_at timestamp with time zone, short_id text)
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$ begin if not public.is_app_admin() then raise exception 'admin only'; end if; return query select p.id, p.username, u.email::text, p.account_type::text, (p.account_type::text='ADMIN'), p.is_banned, u.created_at, p.last_seen_at, p.short_id::text from public.profiles p left join auth.users u on u.id=p.id where coalesce(p_search,'')='' or p.username ilike '%'||p_search||'%' or u.email ilike '%'||p_search||'%' or p.short_id::text=p_search order by u.created_at desc limit least(greatest(p_limit,1),500) offset greatest(p_offset,0); end $function$
;

CREATE OR REPLACE FUNCTION public.admin_mark_feedback_read(p_id uuid)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
begin
  if not public.is_app_admin() then
    raise exception 'admin only';
  end if;
  update public.user_feedback set is_read = true where id = p_id;
end;
$function$
;

CREATE OR REPLACE FUNCTION public.admin_mark_report_read(p_id uuid)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
begin
  if not public.is_app_admin() then raise exception 'admin only'; end if;
  update public.chat_reports set is_read = true where id = p_id;
end; $function$
;

CREATE OR REPLACE FUNCTION public.admin_mute_user(p_user_id uuid, p_hours integer)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
begin
  if not public.is_app_admin() then raise exception 'admin only'; end if;
  update public.profiles
  set muted_until = case when coalesce(p_hours,0) > 0
                         then now() + make_interval(hours => p_hours) else null end
  where id = p_user_id;
end; $function$
;

CREATE OR REPLACE FUNCTION public.admin_mute_user_days(p_user_id uuid, p_days integer)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$ begin if not public.is_app_admin() then raise exception 'admin only'; end if; update public.profiles set muted_until = case when p_days<=0 then null else now() + (p_days || ' days')::interval end where id=p_user_id; end $function$
;

CREATE OR REPLACE FUNCTION public.admin_set_account_type(p_user_id uuid, p_type text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$ begin if not public.is_app_admin() then raise exception 'admin only'; end if; if p_type not in ('USER','ADMIN','MODERATOR','SHOP_OWNER','STREAMER','CONTENT_CREATOR') then raise exception 'bad type'; end if; if p_user_id=auth.uid() and p_type<>'ADMIN' then raise exception 'cannot demote yourself'; end if; if p_type<>'ADMIN' and (select count(*) from public.profiles where account_type='ADMIN')<=1 and exists(select 1 from public.profiles where id=p_user_id and account_type='ADMIN') then raise exception 'cannot demote last admin'; end if; update public.profiles set account_type=p_type::public.app_role where id=p_user_id; if not found then raise exception 'user not found'; end if; end $function$
;

CREATE OR REPLACE FUNCTION public.admin_set_banned(p_user_id uuid, p_banned boolean)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
begin
  if not public.is_app_admin() then
    raise exception 'admin only';
  end if;
  if p_user_id = auth.uid() then
    raise exception 'cannot ban yourself';
  end if;
  if exists (
    select 1 from public.profiles
    where id = p_user_id and account_type = 'ADMIN'
  ) then
    raise exception 'cannot ban an admin';
  end if;
  update public.profiles set is_banned = p_banned where id = p_user_id;
end;
$function$
;

CREATE OR REPLACE FUNCTION public.admin_stats()
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$ declare result jsonb; begin if not public.is_app_admin() then raise exception 'admin only'; end if; select jsonb_build_object('registered',(select count(*) from public.profiles),'visitors_total',(select count(*) from public.app_visitors),'active_now',(select count(*) from public.app_visitors where last_seen_at > now() - interval '5 minutes'),'active_users_now',(select count(*) from public.profiles where last_seen_at > now() - interval '5 minutes'),'banned',(select count(*) from public.profiles where is_banned),'new_today',(select count(*) from auth.users where created_at >= date_trunc('day', now())),'shop_owners',(select count(*) from public.profiles where account_type='SHOP_OWNER')) into result; return result; end; $function$
;

CREATE OR REPLACE FUNCTION public.can_manage_community_events()
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  select exists (
    select 1 from public.profiles
    where id = auth.uid() and account_type::text in ('ADMIN', 'MODERATOR')
  );
$function$
;

CREATE OR REPLACE FUNCTION public.cancel_join_request(p_request_id uuid)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
begin
  delete from public.team_join_requests
  where id = p_request_id and user_id = auth.uid() and status in ('pending','rejected');
  if not found then raise exception 'REQUEST_NOT_FOUND'; end if;
end; $function$
;

CREATE OR REPLACE FUNCTION public.cast_hero_vote(p_hero_id text, p_confirm_switch boolean DEFAULT false)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_user_id uuid := auth.uid();
  v_hero jsonb;
  v_role jsonb;
  v_role_key text;
  v_previous public.hero_votes%rowtype;
  v_remaining_seconds integer;
begin
  if v_user_id is null then
    return jsonb_build_object('ok', false, 'code', 'AUTH_REQUIRED', 'role_key', null, 'hero_id', null, 'message', 'يجب تسجيل الدخول للتصويت.');
  end if;

  select to_jsonb(h) into v_hero
  from public.heroes h
  where h.id::text = p_hero_id;
  if v_hero is null then
    return jsonb_build_object('ok', false, 'code', 'HERO_NOT_FOUND', 'role_key', null, 'hero_id', p_hero_id, 'message', 'البطل غير موجود.');
  end if;

  v_role := v_hero -> 'role';
  if jsonb_typeof(v_role) = 'array' then
    v_role := v_role -> 0;
  elsif jsonb_typeof(v_role) = 'object' and jsonb_typeof(v_role -> 'all') = 'array' then
    v_role := v_role -> 'all' -> 0;
  end if;

  v_role_key := lower(coalesce(v_role ->> 'en', v_role ->> 'ar', v_role #>> '{}', ''));
  v_role_key := case v_role_key
    when 'tank' then 'tank'
    when 'defender' then 'tank'
    when 'مدافع' then 'tank'
    when 'مدرع' then 'tank'
    when 'mage' then 'mage'
    when 'ساحر' then 'mage'
    when 'fighter' then 'fighter'
    when 'مقاتل' then 'fighter'
    when 'marksman' then 'marksman'
    when 'رامي' then 'marksman'
    when 'قناص' then 'marksman'
    when 'support' then 'support'
    when 'داعم' then 'support'
    when 'assassin' then 'assassin'
    when 'قاتل' then 'assassin'
    else null
  end;
  if v_role_key is null then
    return jsonb_build_object('ok', false, 'code', 'ROLE_NOT_SUPPORTED', 'role_key', null, 'hero_id', p_hero_id, 'message', 'تعذر تحديد فئة التصويت لهذا البطل.');
  end if;

  -- Serialize first votes and switches for the same user/role before checking cooldown.
  perform pg_advisory_xact_lock(hashtextextended(v_user_id::text || ':' || v_role_key, 0));
  select * into v_previous
  from public.hero_votes
  where user_id = v_user_id and role_key = v_role_key
  for update;

  if found and v_previous.hero_id = p_hero_id then
    return jsonb_build_object('ok', true, 'code', 'ALREADY_VOTED', 'role_key', v_role_key, 'hero_id', p_hero_id, 'message', 'صوتك مسجل لهذا البطل بالفعل.');
  end if;
  if found and not coalesce(p_confirm_switch, false) then
    return jsonb_build_object('ok', false, 'code', 'CONFIRM_SWITCH_REQUIRED', 'role_key', v_role_key, 'hero_id', p_hero_id, 'message', 'لديك تصويت سابق في هذه الفئة.');
  end if;
  if found and v_previous.updated_at > now() - interval '24 hours' then
    v_remaining_seconds := greatest(0, ceil(extract(epoch from (v_previous.updated_at + interval '24 hours' - now())))::integer);
    return jsonb_build_object(
      'ok', false,
      'code', 'COOLDOWN_24H',
      'role_key', v_role_key,
      'hero_id', p_hero_id,
      'message', format('يمكنك تغيير تصويتك بعد %s ساعة و%s دقيقة.', v_remaining_seconds / 3600, ceil((v_remaining_seconds % 3600) / 60.0)::integer)
    );
  end if;

  insert into public.hero_votes (user_id, role_key, hero_id, created_at, updated_at)
  values (v_user_id, v_role_key, p_hero_id, now(), now())
  on conflict (user_id, role_key) do update
    set hero_id = excluded.hero_id, updated_at = excluded.updated_at;

  return jsonb_build_object('ok', true, 'code', 'VOTE_CAST', 'role_key', v_role_key, 'hero_id', p_hero_id, 'message', 'تم تسجيل تصويتك.');
end;
$function$
;

CREATE OR REPLACE FUNCTION public.change_username(p_new_username text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$ declare v_last timestamptz; v_name text; begin if auth.uid() is null then raise exception 'AUTH_REQUIRED'; end if; v_name:=trim(p_new_username); if v_name !~ '^[a-zA-Z0-9_ ء-ي٠-٩]{3,14}$' then raise exception 'USERNAME_INVALID: 3-14 chars, Arabic/English/numbers/underscore/space'; end if; select username_changed_at into v_last from public.profiles where id=auth.uid(); if v_last is not null and v_last > now() - interval '14 days' then raise exception 'USERNAME_COOLDOWN'; end if; if exists(select 1 from public.profiles where lower(username)=lower(v_name) and id<>auth.uid()) then raise exception 'USERNAME_TAKEN'; end if; update public.profiles set username=v_name, username_changed_at=now() where id=auth.uid(); if not found then raise exception 'PROFILE_NOT_FOUND'; end if; end $function$
;

CREATE OR REPLACE FUNCTION public.create_team(p_name text, p_description text, p_image_url text, p_required_rank_id text, p_needed_roles text[], p_join_question text DEFAULT NULL::text)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare v_team uuid;
begin
  if auth.uid() is null then raise exception 'AUTH_REQUIRED'; end if;
  if exists (select 1 from public.team_members where user_id = auth.uid()) then
    raise exception 'ALREADY_IN_TEAM';
  end if;
  if exists (select 1 from public.teams where lower(trim(name)) = lower(trim(p_name))) then
    raise exception 'TEAM_NAME_TAKEN';
  end if;
  insert into public.teams(leader_id, name, description, image_url, required_rank_id, needed_roles, join_question)
  values (auth.uid(), trim(p_name), nullif(trim(p_description),''), p_image_url,
          p_required_rank_id, coalesce(p_needed_roles,'{}'), nullif(trim(p_join_question),''))
  returning id into v_team;
  insert into public.team_members(team_id, user_id, role) values (v_team, auth.uid(), 'leader');
  delete from public.team_join_requests where user_id = auth.uid();
  return v_team;
end; $function$
;

CREATE OR REPLACE FUNCTION public.deactivate_expired_backgrounds()
 RETURNS void
 LANGUAGE plpgsql
AS $function$
BEGIN
  UPDATE public.profile_backgrounds
  SET is_active = false
  WHERE available_until IS NOT NULL AND available_until < now();
END;
$function$
;

CREATE OR REPLACE FUNCTION public.deactivate_expired_borders()
 RETURNS void
 LANGUAGE plpgsql
AS $function$
BEGIN
  UPDATE public.profile_avatar_borders
  SET is_active = false
  WHERE available_until IS NOT NULL AND available_until < now();
END;
$function$
;

CREATE OR REPLACE FUNCTION public.deactivate_expired_colors()
 RETURNS void
 LANGUAGE plpgsql
AS $function$
BEGIN
  UPDATE public.profile_name_colors
  SET is_active = false
  WHERE available_until IS NOT NULL AND available_until < now();
END;
$function$
;

CREATE OR REPLACE FUNCTION public.deactivate_expired_fonts()
 RETURNS void
 LANGUAGE plpgsql
AS $function$
BEGIN
  UPDATE public.profile_name_fonts
  SET is_active = false
  WHERE available_until IS NOT NULL AND available_until < now();
END;
$function$
;

CREATE OR REPLACE FUNCTION public.deactivate_expired_promotions()
 RETURNS void
 LANGUAGE plpgsql
AS $function$
BEGIN
  UPDATE public.app_promotions
  SET is_active = false
  WHERE ends_at IS NOT NULL AND ends_at < now();
END;
$function$
;

CREATE OR REPLACE FUNCTION public.effective_permission(p_key text)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  select coalesce(
    (select g.enabled from public.profile_permission_grants g where g.profile_id = auth.uid() and g.permission_key = p_key),
    public.has_permission(p_key),
    false
  );
$function$
;

CREATE OR REPLACE FUNCTION public.generate_short_id()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
DECLARE
  new_short_id TEXT;
  done BOOLEAN;
BEGIN
  done := FALSE;
  WHILE NOT done LOOP
    -- ✨ هذا هو السطر الجديد الذي يولد 6 أرقام عشوائية (بين 100000 و 999999)
    new_short_id := (floor(random() * 900000 + 100000))::text;

    -- التحقق من أن الرقم غير مستخدم (كما كان)
    done := NOT EXISTS(SELECT 1 FROM public.profiles WHERE short_id = new_short_id);
  END LOOP;
  NEW.short_id = new_short_id;
  RETURN NEW;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.get_all_video_views()
 RETURNS SETOF video_view_count
 LANGUAGE plpgsql
AS $function$
BEGIN
  RETURN QUERY
  SELECT v.video_id, v.view_count
  FROM public.video_views v;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.get_hero_voting_leaderboard(p_top_n integer)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_limit integer := greatest(1, least(coalesce(p_top_n, 10), 100));
  v_overall_top jsonb;
  v_by_role jsonb;
begin
  select jsonb_build_object(
    'hero_id', totals.hero_id,
    'total_votes', totals.vote_count,
    'hero_name', coalesce((to_jsonb(h) -> 'name' ->> 'ar'), (to_jsonb(h) -> 'name' ->> 'en'), 'بطل'),
    'image_url', to_jsonb(h) ->> 'image_url',
    'full_image_url', to_jsonb(h) ->> 'full_image_url'
  ) into v_overall_top
  from (
    select hero_id, count(*)::integer as vote_count
    from public.hero_votes
    group by hero_id
    order by count(*) desc, hero_id asc
    limit v_limit
  ) totals
  join public.heroes h on h.id::text = totals.hero_id
  order by totals.vote_count desc, totals.hero_id asc
  limit 1;

  select jsonb_object_agg(roles.role_key, coalesce(role_rows.rows, '[]'::jsonb)) into v_by_role
  from (values ('tank'), ('mage'), ('fighter'), ('marksman'), ('support'), ('assassin')) as roles(role_key)
  left join lateral (
    select jsonb_agg(
      jsonb_build_object(
        'role_key', roles.role_key,
        'hero_id', ranked.hero_id,
        'votes_count', ranked.vote_count,
        'hero_name', coalesce((to_jsonb(h) -> 'name' ->> 'ar'), (to_jsonb(h) -> 'name' ->> 'en'), 'بطل'),
        'image_url', to_jsonb(h) ->> 'image_url',
        'full_image_url', to_jsonb(h) ->> 'full_image_url'
      ) order by ranked.vote_count desc, ranked.hero_id asc
    ) as rows
    from (
      select hero_id, count(*)::integer as vote_count
      from public.hero_votes
      where role_key = roles.role_key
      group by hero_id
      order by count(*) desc, hero_id asc
      limit v_limit
    ) ranked
    join public.heroes h on h.id::text = ranked.hero_id
  ) role_rows on true;

  return jsonb_build_object('overall_top', v_overall_top, 'by_role', coalesce(v_by_role, '{}'::jsonb));
end;
$function$
;

CREATE OR REPLACE FUNCTION public.get_user_role()
 RETURNS text
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  user_role TEXT;
BEGIN
  -- 1. القراءة من العمود الصحيح 'account_type'
  -- 2. تحويل النوع 'app_role' إلى 'text' للمقارنة
  SELECT account_type::text
  INTO user_role
  FROM public.profiles
  WHERE id = auth.uid();
  
  RETURN user_role;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.get_xp_for_level(level integer)
 RETURNS integer
 LANGUAGE plpgsql
AS $function$
BEGIN
  RETURN floor(1000 * pow(1.1, level - 1));
END;
$function$
;

CREATE OR REPLACE FUNCTION public.handle_deleted_owned_background()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
BEGIN
  -- تحقق إذا كانت الخلفية المحذوفة هي الخلفية النشطة للمستخدم
  UPDATE public.profiles
  SET active_background_id = NULL
  WHERE id = OLD.user_id AND active_background_id = OLD.background_id;
  RETURN OLD;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.handle_level_up()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
DECLARE
  required_xp INT;
  current_level INT;
  current_xp INT;
  reward_points INT;
BEGIN
  -- جلب البيانات الجديدة اللي لسه داخلة
  current_level := NEW.level;
  current_xp := NEW.xp;

  -- حساب الـ XP المطلوب للمستوى الحالي
  required_xp := get_xp_for_level(current_level);

  -- ✨ loop سحري بيشتغل طالما الـ XP أكبر من المطلوب
  WHILE current_xp >= required_xp LOOP
    -- 1. ترقية المستوى
    current_level := current_level + 1;
    -- 2. تصفير الـ XP (خصم نقاط الترقية)
    current_xp := current_xp - required_xp;

    -- 3. التحقق من وجود مكافأة
    SELECT points_reward INTO reward_points
    FROM public.level_rewards
    WHERE level = current_level;

    IF reward_points IS NOT NULL THEN
      NEW.points := NEW.points + reward_points;
    END IF;

    -- 4. حساب الـ XP المطلوب للمستوى "الجديد" عشان الـ loop يكمل
    required_xp := get_xp_for_level(current_level);
  END LOOP;

  -- 5. تحديث بيانات المستخدم بالقيم النهائية
  NEW.level := current_level;
  NEW.xp := current_xp;

  RETURN NEW;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.handle_updated_at()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
BEGIN
  -- 'NEW' هنا بتشير للصف (Row) اللي بيتم تعديله
  NEW.updated_at = now();
  RETURN NEW;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.has_permission(p_key text)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public'
AS $function$
  select case
    when auth.uid() is null then false
    when public.is_app_admin() then true
    else exists (
      select 1
      from public.account_type_permissions p
      join public.profiles pr on pr.id = auth.uid()
      where p.permission_key = p_key
        and p.enabled
        and p.account_type = pr.account_type::text
    )
  end;
$function$
;

CREATE OR REPLACE FUNCTION public.hero_content_edit_allowed()
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  select public.effective_permission('heroes.edit');
$function$
;

CREATE OR REPLACE FUNCTION public.increment_account_offer_views(offer_id uuid)
 RETURNS bigint
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  new_count bigint;
begin
  perform set_config('app.views_rpc', '1', true);
  update public.account_offers
     set views_count = views_count + 1
   where id = offer_id and is_active
  returning views_count into new_count;
  return coalesce(new_count, 0);
end;
$function$
;

CREATE OR REPLACE FUNCTION public.increment_section_view(p_section_key text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
  if p_section_key is null or not (p_section_key in ('redeem_codes','tier_list')
          or exists (select 1 from public.sections s where s.key = p_section_key)) then
    return;
  end if;

  INSERT INTO public.section_views (section_key)
  VALUES (p_section_key)
  ON CONFLICT (section_key)
  DO UPDATE SET view_count = section_views.view_count + 1;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.increment_view_count(p_video_id text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
begin
  if p_video_id is null or p_video_id !~ '^[A-Za-z0-9_-]{11}$' then
    return;
  end if;

  insert into public.video_views (video_id)
  values (p_video_id)
  on conflict (video_id)
  do update set view_count = video_views.view_count + 1;
end;
$function$
;

CREATE OR REPLACE FUNCTION public.is_app_admin()
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  select coalesce(
    (select p.account_type = 'ADMIN' from public.profiles p where p.id = auth.uid()),
    false
  );
$function$
;

CREATE OR REPLACE FUNCTION public.is_community_admin()
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  select exists (
    select 1 from public.profiles
    where id = auth.uid() and account_type::text = 'ADMIN'
  );
$function$
;

CREATE OR REPLACE FUNCTION public.kick_team_member(p_user_id uuid)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
begin
  delete from public.team_members m
  using public.teams t
  where m.team_id = t.id and t.leader_id = auth.uid()
    and m.user_id = p_user_id and m.role = 'member';
  if not found then raise exception 'CANNOT_KICK'; end if;
end; $function$
;

CREATE OR REPLACE FUNCTION public.leave_team()
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare v_team uuid; v_role text;
begin
  select team_id, role into v_team, v_role from public.team_members where user_id = auth.uid();
  if v_team is null then raise exception 'NOT_IN_TEAM'; end if;
  if v_role = 'leader' then
    delete from public.teams where id = v_team;
  else
    delete from public.team_members where user_id = auth.uid();
  end if;
end; $function$
;

CREATE OR REPLACE FUNCTION public.live_poll_collect()
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'net'
AS $function$
declare
  v_req bigint;
  v_status int;
  v_body text;
  v_live boolean;
  v_vid text;
  v_title text;
  v_m text[];
begin
  select request_id into v_req from public.live_poll_state where id = 1;
  if v_req is null then return; end if;

  select status_code, content into v_status, v_body
  from net._http_response where id = v_req;

  if v_status is distinct from 200
     or v_body is null
     or length(v_body) < 5000
     or position('UCCnw4azkSll4DeyUmUet-1A' in v_body) = 0 then
    update public.live_tournament set last_checked_at = now() where id = 1;
    return;
  end if;

  v_live := position('"isLive":true' in v_body) > 0;

  if v_live then
    v_m := regexp_match(v_body, '"videoId":"([A-Za-z0-9_-]{11})"');
    v_vid := v_m[1];

    v_m := regexp_match(v_body, '"playerOverlayVideoDetailsRenderer":\{"title":\{"simpleText":"((?:[^"\\]|\\.)*)"');
    if v_m is null then
      v_m := regexp_match(v_body, '"videoDetails":\{"videoId":"[A-Za-z0-9_-]{11}","title":"((?:[^"\\]|\\.)*)"');
    end if;
    if v_m is not null then
      v_title := replace(replace(replace(v_m[1], '\"', '"'), '\/', '/'), '\\', '\');
    end if;

    if v_vid is null then
      update public.live_tournament set last_checked_at = now() where id = 1;
      return;
    end if;
  end if;

  update public.live_tournament
  set is_live = v_live,
      video_id = case when v_live then v_vid else null end,
      title = case when v_live then v_title else null end,
      started_at = case when v_live then coalesce(started_at, now()) else null end,
      last_checked_at = now(),
      updated_at = now()
  where id = 1;
end;
$function$
;

CREATE OR REPLACE FUNCTION public.live_poll_fire(p_url text DEFAULT 'https://www.youtube.com/@HoKArabia/live'::text)
 RETURNS bigint
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'net'
AS $function$
declare
  v_req bigint;
begin
  select net.http_get(
    url := p_url,
    headers := jsonb_build_object(
      'User-Agent','Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36',
      'Accept-Language','ar,en;q=0.9'
    ),
    timeout_milliseconds := 20000
  ) into v_req;

  insert into public.live_poll_state (id, request_id, fired_at)
  values (1, v_req, now())
  on conflict (id) do update set request_id = excluded.request_id, fired_at = excluded.fired_at;

  return v_req;
end;
$function$
;

CREATE OR REPLACE FUNCTION public.normalize_hero_vote_role()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
begin
  new.role_key := case lower(trim(new.role_key))
    when 'مدافع' then 'tank'
    when 'مدرع' then 'tank'
    when 'مدرّع' then 'tank'
    when 'defender' then 'tank'
    when 'ساحر' then 'mage'
    when 'مقاتل' then 'fighter'
    when 'قناص' then 'marksman'
    when 'رامي' then 'marksman'
    when 'داعم' then 'support'
    when 'دعم' then 'support'
    when 'قاتل' then 'assassin'
    else lower(trim(new.role_key))
  end;
  return new;
end;
$function$
;

CREATE OR REPLACE FUNCTION public.prevent_profile_account_type_self_update()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'pg_catalog', 'public'
AS $function$
begin
  if auth.uid() is not null
     and new.account_type is distinct from old.account_type
     and not public.is_app_admin() then
    raise exception 'account_type cannot be changed by an authenticated profile update'
      using errcode = '42501';
  end if;
  return new;
end;
$function$
;

CREATE OR REPLACE FUNCTION public.purge_app_errors_older_than(p_days integer DEFAULT 90)
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_count integer;
begin
  if p_days is null or p_days < 1 then
    raise exception 'p_days must be >= 1';
  end if;
  delete from public.app_errors
   where created_at < now() - make_interval(days => p_days);
  get diagnostics v_count = row_count;
  return v_count;
end;
$function$
;

CREATE OR REPLACE FUNCTION public.record_community_event_view(p_event_id uuid, p_viewer_key text)
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare
  v_views_count integer;
  v_inserted integer;
begin
  if p_viewer_key is null or length(btrim(p_viewer_key)) = 0 or length(p_viewer_key) > 200 then
    raise exception 'A valid viewer key is required' using errcode = '22023';
  end if;

  if not exists (select 1 from public.community_events where id = p_event_id and is_active = true) then
    raise exception 'Active event not found' using errcode = 'P0002';
  end if;

  insert into public.community_event_views (event_id, viewer_key)
  values (p_event_id, btrim(p_viewer_key))
  on conflict (event_id, viewer_key) do nothing;

  get diagnostics v_inserted = row_count;

  if v_inserted > 0 then
    update public.community_events
       set views_count = views_count + 1
     where id = p_event_id and is_active = true
    returning views_count into v_views_count;
  else
    select views_count into v_views_count
      from public.community_events
     where id = p_event_id;
  end if;

  return coalesce(v_views_count, 0);
end;
$function$
;

CREATE OR REPLACE FUNCTION public.report_chat_message(p_message_id uuid, p_reason text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare m public.team_messages%rowtype;
begin
  select * into m from public.team_messages where id = p_message_id;
  if not found then raise exception 'MESSAGE_NOT_FOUND'; end if;
  if not exists (select 1 from public.team_members
                 where team_id = m.team_id and user_id = auth.uid()) then
    raise exception 'NOT_MEMBER';
  end if;
  insert into public.chat_reports(reporter_id, reported_user_id, team_id, message_id, message_text, reason)
  values (auth.uid(), m.sender_id, m.team_id, m.id, m.message, nullif(trim(p_reason),''));
end; $function$
;

CREATE OR REPLACE FUNCTION public.request_join_team(p_team_id uuid, p_message text DEFAULT NULL::text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
begin
  if auth.uid() is null then raise exception 'AUTH_REQUIRED'; end if;
  if exists (select 1 from public.team_members where user_id = auth.uid()) then
    raise exception 'ALREADY_IN_TEAM';
  end if;
  if (select count(*) from public.team_members where team_id = p_team_id) >= 10 then
    raise exception 'TEAM_FULL';
  end if;
  if (select count(*) from public.team_join_requests
      where user_id = auth.uid() and status = 'pending') >= 5
     and not exists (select 1 from public.team_join_requests
                     where user_id = auth.uid() and team_id = p_team_id and status = 'pending') then
    raise exception 'REQUEST_LIMIT';
  end if;
  insert into public.team_join_requests(team_id, user_id, message)
  values (p_team_id, auth.uid(), nullif(trim(p_message),''))
  on conflict (team_id, user_id) do update
    set status = 'pending', message = excluded.message, created_at = now();
end; $function$
;

CREATE OR REPLACE FUNCTION public.respond_join_request(p_request_id uuid, p_approve boolean)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare r public.team_join_requests%rowtype;
begin
  select * into r from public.team_join_requests where id = p_request_id for update;
  if not found then raise exception 'REQUEST_NOT_FOUND'; end if;
  if not exists (select 1 from public.teams where id = r.team_id and leader_id = auth.uid()) then
    raise exception 'NOT_LEADER';
  end if;
  if p_approve then
    if exists (select 1 from public.team_members where user_id = r.user_id) then
      raise exception 'ALREADY_IN_TEAM';
    end if;
    if (select count(*) from public.team_members where team_id = r.team_id) >= 10 then
      raise exception 'TEAM_FULL';
    end if;
    insert into public.team_members(team_id, user_id) values (r.team_id, r.user_id);
    delete from public.team_join_requests where user_id = r.user_id;
  else
    update public.team_join_requests set status = 'rejected' where id = r.id;
  end if;
end; $function$
;

CREATE OR REPLACE FUNCTION public.search_user_by_short_id(p_short_id text)
 RETURNS TABLE(id uuid, username text, avatar_url text)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
  if not public.is_app_admin() then raise exception 'admin only'; end if;

  RETURN QUERY
  SELECT p.id, p.username, p.avatar_url
  FROM public.profiles p
  WHERE p.short_id = p_short_id
  LIMIT 1;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.send_team_message(p_team_id uuid, p_message text)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare v_id uuid;
begin
  if not exists (select 1 from public.team_members
                 where team_id = p_team_id and user_id = auth.uid()) then
    raise exception 'NOT_MEMBER';
  end if;
  if exists (select 1 from public.profiles
             where id = auth.uid() and muted_until > now()) then
    raise exception 'MUTED';
  end if;
  insert into public.team_messages(team_id, sender_id, message)
  values (p_team_id, auth.uid(), trim(p_message)) returning id into v_id;
  return v_id;
end; $function$
;

CREATE OR REPLACE FUNCTION public.set_community_updated_at()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'public'
AS $function$ begin new.updated_at = now(); return new; end; $function$
;

CREATE OR REPLACE FUNCTION public.set_initial_username(p_username text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_name text;
  v_current text;
  v_changed_at timestamptz;
begin
  if auth.uid() is null then
    raise exception 'AUTH_REQUIRED';
  end if;

  v_name := trim(p_username);

  if v_name !~ '^[a-zA-Z0-9_ ء-ي٠-٩]{3,14}$' then
    raise exception 'USERNAME_INVALID: 3-14 chars, Arabic/English/numbers/underscore/space';
  end if;

  select username, username_changed_at into v_current, v_changed_at
  from public.profiles
  where id = auth.uid();

  if not found then
    raise exception 'PROFILE_NOT_FOUND';
  end if;

  if v_current is not null and lower(v_current) = lower(v_name) then
    return;
  end if;

  if v_changed_at is not null then
    raise exception 'USERNAME_LOCKED: initial username already set, use change_username';
  end if;

  if exists (select 1 from public.profiles where lower(username) = lower(v_name) and id <> auth.uid()) then
    raise exception 'USERNAME_TAKEN';
  end if;

  update public.profiles
  set username = v_name, username_changed_at = now()
  where id = auth.uid();
end
$function$
;

CREATE OR REPLACE FUNCTION public.set_updated_at()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
begin
  new.updated_at = now();
  return new;
end;
$function$
;

CREATE OR REPLACE FUNCTION public.setup_new_user_defaults()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  default_bg_id UUID;
  default_color_id UUID;
  default_font_id UUID;
BEGIN
  -- جلب IDs العناصر الافتراضية
  SELECT id INTO default_bg_id FROM public.profile_backgrounds WHERE name = 'الخلفية الأساسية';
  SELECT id INTO default_color_id FROM public.profile_name_colors WHERE name = 'اللون الأساسي';
  SELECT id INTO default_font_id FROM public.profile_name_fonts WHERE name = 'الخط الأساسي';

  -- تحديث البروفايل الجديد بهذه القيم
  -- لاحظ أننا لا نضع إطارًا افتراضيًا (active_border_id يبقى NULL)
  UPDATE public.profiles
  SET 
    active_background_id = default_bg_id,
    active_color_id = default_color_id,
    active_font_id = default_font_id
  WHERE id = NEW.id;

  RETURN NEW;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.touch_presence(p_device_id text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
begin
  if p_device_id is not null and length(p_device_id) between 8 and 128 then
    insert into public.app_visitors (device_id)
    values (p_device_id)
    on conflict (device_id) do update set last_seen_at = now();
  end if;
  if auth.uid() is not null then
    update public.profiles set last_seen_at = now() where id = auth.uid();
  end if;
end;
$function$
;

CREATE OR REPLACE FUNCTION public.update_team(p_team_id uuid, p_name text, p_description text, p_image_url text, p_required_rank_id text, p_needed_roles text[], p_join_question text DEFAULT NULL::text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
begin
  if exists (select 1 from public.teams
             where lower(trim(name)) = lower(trim(p_name)) and id <> p_team_id) then
    raise exception 'TEAM_NAME_TAKEN';
  end if;
  update public.teams set name = trim(p_name),
    description = nullif(trim(p_description),''),
    image_url = p_image_url, required_rank_id = p_required_rank_id,
    needed_roles = coalesce(p_needed_roles,'{}'),
    join_question = nullif(trim(p_join_question),'')
  where id = p_team_id and leader_id = auth.uid();
  if not found then raise exception 'NOT_LEADER'; end if;
end; $function$
;

-- إلغاء تشغيل السحب بقى حقيقي:
-- 1) رقم التشغيل والحالة بيتقروا من GitHub نفسه (مش من صف sync_runs اللي
--    السكربت مش بيكتب فيه runId — ١ من ٩٥ صف بس كان فيه runId).
-- 2) رد GitHub على طلب الإلغاء بيتقرا فعليًا (net.http_post بيرجع request_id
--    على طول؛ قبل كده كنا بنرجّع نجاح وهمي مهما كان الرد).
-- 3) الحالة النهائية بتتأكد من GitHub (cancelled) قبل ما نقول «اتلغى».

create or replace function public.gh_call(p_method text, p_url text, p_token text)
returns jsonb language plpgsql security definer set search_path to 'public','net'
as $fn$
declare
  v_id bigint;
  v_status int;
  v_body text;
  v_err text;
  v_found boolean := false;
  i int;
begin
  if upper(p_method) = 'GET' then
    select net.http_get(
      url := p_url,
      headers := jsonb_build_object(
        'Accept','application/vnd.github+json',
        'Authorization','Bearer '||p_token,
        'User-Agent','hokhub-admin'),
      timeout_milliseconds := 6000
    ) into v_id;
  else
    select net.http_post(
      url := p_url,
      headers := jsonb_build_object(
        'Accept','application/vnd.github+json',
        'Authorization','Bearer '||p_token,
        'Content-Type','application/json',
        'User-Agent','hokhub-admin'),
      body := '{}'::jsonb,
      timeout_milliseconds := 6000
    ) into v_id;
  end if;

  for i in 1..14 loop
    select r.status_code, r.content, r.error_msg
      into v_status, v_body, v_err
      from net._http_response r
     where r.id = v_id;
    v_found := found;
    exit when v_found;
    perform pg_sleep(0.12);
  end loop;

  return jsonb_build_object(
    'status', coalesce(v_status, 0),
    'body', v_body,
    'error', v_err,
    'timed_out', not v_found
  );
end;
$fn$;

revoke all on function public.gh_call(text, text, text) from public, anon, authenticated;

create or replace function public.gh_sync_token()
returns text language sql security definer set search_path to 'public','vault'
as $fn$
  select decrypted_secret from vault.decrypted_secrets where name = 'github_sync_token' limit 1
$fn$;

revoke all on function public.gh_sync_token() from public, anon, authenticated;

-- آخر تشغيل لوركفلو السحب، بحالته الحقيقية من GitHub.
create or replace function public.admin_sync_run_status()
returns jsonb language plpgsql security definer set search_path to 'public','net','vault'
as $fn$
declare
  v_token text;
  v_res jsonb;
  v_run jsonb;
  v_code int;
begin
  if not public.is_app_admin() then raise exception 'admin only'; end if;
  v_token := public.gh_sync_token();
  if v_token is null or length(v_token) = 0 then
    return jsonb_build_object('ok', false, 'error', 'missing_token');
  end if;

  v_res := public.gh_call(
    'GET',
    'https://api.github.com/repos/Tarek-Hegazy/hokhub-sync/actions/runs?per_page=1',
    v_token);
  v_code := coalesce((v_res->>'status')::int, 0);
  if v_code <> 200 then
    return jsonb_build_object(
      'ok', false,
      'error', 'github_'||v_code,
      'message', left(coalesce(nullif(v_res->>'body',''), v_res->>'error', ''), 300));
  end if;

  v_run := (v_res->>'body')::jsonb->'workflow_runs'->0;
  if v_run is null then
    return jsonb_build_object('ok', true, 'runId', null, 'status', 'none');
  end if;
  return jsonb_build_object(
    'ok', true,
    'runId', v_run->>'id',
    'status', coalesce(v_run->>'status',''),
    'conclusion', coalesce(v_run->>'conclusion',''),
    'name', coalesce(v_run->>'name',''),
    'startedAt', v_run->>'run_started_at',
    'updatedAt', v_run->>'updated_at',
    'htmlUrl', v_run->>'html_url'
  );
end;
$fn$;

-- حالة تشغيل واحد برقمه (بنستخدمها للتأكيد بعد الإلغاء، قراءة واحدة من غير لوب).
create or replace function public.gh_run_by_id(p_run_id text, p_token text)
returns jsonb language plpgsql security definer set search_path to 'public','net'
as $fn$
declare
  v_res jsonb;
  v_code int;
begin
  v_res := public.gh_call(
    'GET',
    'https://api.github.com/repos/Tarek-Hegazy/hokhub-sync/actions/runs/'||p_run_id,
    p_token);
  v_code := coalesce((v_res->>'status')::int, 0);
  if v_code <> 200 then
    return jsonb_build_object('ok', false, 'error', 'github_'||v_code);
  end if;
  return jsonb_build_object(
    'ok', true,
    'status', coalesce((v_res->>'body')::jsonb->>'status',''),
    'conclusion', coalesce((v_res->>'body')::jsonb->>'conclusion','')
  );
end;
$fn$;

revoke all on function public.gh_run_by_id(text, text) from public, anon, authenticated;

create or replace function public.admin_cancel_sync()
returns jsonb language plpgsql security definer set search_path to 'public','net','vault'
as $fn$
declare
  v_token text;
  v_status jsonb;
  v_run_id text;
  v_res jsonb;
  v_code int;
  v_after jsonb;
  v_confirmed boolean := false;
  i int;
begin
  if not public.is_app_admin() then raise exception 'admin only'; end if;
  v_token := public.gh_sync_token();
  if v_token is null or length(v_token) = 0 then
    return jsonb_build_object('ok', false, 'error', 'missing_token');
  end if;

  -- رقم التشغيل من GitHub نفسه.
  v_status := public.admin_sync_run_status();
  if not coalesce((v_status->>'ok')::boolean, false) then
    return v_status;
  end if;
  v_run_id := v_status->>'runId';
  if v_run_id is null then
    return jsonb_build_object('ok', false, 'error', 'no_running_run');
  end if;
  if coalesce(v_status->>'status','') not in ('queued','in_progress','waiting','requested','pending') then
    return jsonb_build_object(
      'ok', false,
      'error', 'not_running',
      'status', v_status->>'status',
      'conclusion', v_status->>'conclusion',
      'runId', v_run_id,
      'htmlUrl', v_status->>'htmlUrl');
  end if;

  v_res := public.gh_call(
    'POST',
    'https://api.github.com/repos/Tarek-Hegazy/hokhub-sync/actions/runs/'||v_run_id||'/cancel',
    v_token);
  v_code := coalesce((v_res->>'status')::int, 0);
  if v_code not in (202, 204) then
    return jsonb_build_object(
      'ok', false,
      'error', 'github_'||v_code,
      'message', left(coalesce(nullif(v_res->>'body',''), v_res->>'error', ''), 300),
      'runId', v_run_id,
      'status', v_status->>'status');
  end if;

  -- تأكيد الحالة من GitHub (٦ قراءات بس عشان نفضل جوه مهلة الـstatement).
  for i in 1..6 loop
    v_after := public.gh_run_by_id(v_run_id, v_token);
    if coalesce(v_after->>'conclusion','') = 'cancelled'
       or coalesce(v_after->>'status','') = 'completed' then
      v_confirmed := coalesce(v_after->>'conclusion','') = 'cancelled';
      exit;
    end if;
    perform pg_sleep(0.35);
  end loop;

  update public.sync_runs
     set details = coalesce(details, '{}'::jsonb)
                   || jsonb_build_object('cancelRequested', true, 'runId', v_run_id)
   where finished_at is null;

  return jsonb_build_object(
    'ok', true,
    'runId', v_run_id,
    'status', coalesce(nullif(v_after->>'status',''), v_status->>'status'),
    'conclusion', coalesce(v_after->>'conclusion',''),
    'confirmed', v_confirmed,
    'htmlUrl', v_status->>'htmlUrl');
end;
$fn$;

revoke all on function public.admin_cancel_sync() from public, anon;
grant execute on function public.admin_cancel_sync() to authenticated;
revoke all on function public.admin_sync_run_status() from public, anon;
grant execute on function public.admin_sync_run_status() to authenticated;

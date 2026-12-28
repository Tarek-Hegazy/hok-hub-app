-- إصلاح توقيت: استعلام pg_net مش فوري — الـworker بياخد ~٤ ثواني لحد ما يكتب
-- الرد في net._http_response. أي انتظار جوه دالة SQL بيخلص قبل ما الرد يوصل
-- (اتقاس: الطلب اتنفذ بنجاح بعد ٤.٥ ثانية من الاستدعاء). فالشغل بقى خطوتين:
--   1) الدالة بتحط الطلب على الطابور وترجّع request_id (pending=true).
--   2) نداء تاني بنفس request_id بيقرا الرد الحقيقي من GitHub.
-- التطبيق هو اللي بيعدّل (عنده polling أصلاً)، ومفيش pg_sleep ولا timeout.

drop function if exists public.admin_cancel_sync();
drop function if exists public.admin_sync_run_status();
drop function if exists public.gh_run_by_id(text, text);

create or replace function public.admin_sync_run_status(p_request_id bigint default null)
returns jsonb language plpgsql security definer set search_path to 'public','net','vault'
as $fn$
declare
  v_token text;
  v_id bigint;
  v_code int;
  v_content text;
  v_err text;
  v_run jsonb;
begin
  if not public.is_app_admin() then raise exception 'admin only'; end if;
  v_token := public.gh_sync_token();
  if v_token is null or length(v_token) = 0 then
    return jsonb_build_object('ok', false, 'error', 'missing_token');
  end if;

  if p_request_id is null then
    select net.http_get(
      url := 'https://api.github.com/repos/Tarek-Hegazy/hokhub-sync/actions/runs?per_page=1',
      headers := jsonb_build_object(
        'Accept','application/vnd.github+json',
        'Authorization','Bearer '||v_token,
        'User-Agent','hokhub-admin'),
      timeout_milliseconds := 6000
    ) into v_id;
    return jsonb_build_object('ok', true, 'pending', true, 'requestId', v_id);
  end if;

  select r.status_code, r.content, r.error_msg
    into v_code, v_content, v_err
    from net._http_response r
   where r.id = p_request_id;
  if not found then
    return jsonb_build_object('ok', true, 'pending', true, 'requestId', p_request_id);
  end if;
  if v_code <> 200 then
    return jsonb_build_object(
      'ok', false, 'pending', false, 'error', 'github_'||v_code,
      'message', left(coalesce(nullif(v_content,''), v_err, ''), 300));
  end if;

  v_run := v_content::jsonb->'workflow_runs'->0;
  if v_run is null then
    return jsonb_build_object('ok', true, 'pending', false, 'runId', null, 'status', 'none');
  end if;
  return jsonb_build_object(
    'ok', true,
    'pending', false,
    'runId', v_run->>'id',
    'status', coalesce(v_run->>'status',''),
    'conclusion', coalesce(v_run->>'conclusion',''),
    'name', coalesce(v_run->>'name',''),
    'startedAt', v_run->>'run_started_at',
    'updatedAt', v_run->>'updated_at',
    'htmlUrl', v_run->>'html_url');
end;
$fn$;

create or replace function public.admin_cancel_sync(p_run_id text, p_request_id bigint default null)
returns jsonb language plpgsql security definer set search_path to 'public','net','vault'
as $fn$
declare
  v_token text;
  v_id bigint;
  v_code int;
  v_content text;
  v_err text;
begin
  if not public.is_app_admin() then raise exception 'admin only'; end if;
  v_token := public.gh_sync_token();
  if v_token is null or length(v_token) = 0 then
    return jsonb_build_object('ok', false, 'error', 'missing_token');
  end if;
  if p_run_id is null or length(p_run_id) = 0 then
    return jsonb_build_object('ok', false, 'error', 'no_run_id');
  end if;

  if p_request_id is null then
    select net.http_post(
      url := 'https://api.github.com/repos/Tarek-Hegazy/hokhub-sync/actions/runs/'||p_run_id||'/cancel',
      headers := jsonb_build_object(
        'Accept','application/vnd.github+json',
        'Authorization','Bearer '||v_token,
        'Content-Type','application/json',
        'User-Agent','hokhub-admin'),
      body := '{}'::jsonb,
      timeout_milliseconds := 6000
    ) into v_id;
    return jsonb_build_object('ok', true, 'pending', true, 'requestId', v_id, 'runId', p_run_id);
  end if;

  select r.status_code, r.content, r.error_msg
    into v_code, v_content, v_err
    from net._http_response r
   where r.id = p_request_id;
  if not found then
    return jsonb_build_object('ok', true, 'pending', true, 'requestId', p_request_id, 'runId', p_run_id);
  end if;

  if v_code in (202, 204) then
    update public.sync_runs
       set details = coalesce(details, '{}'::jsonb)
                     || jsonb_build_object('cancelRequested', true, 'runId', p_run_id)
     where finished_at is null;
    return jsonb_build_object(
      'ok', true, 'pending', false, 'accepted', true,
      'httpStatus', v_code, 'runId', p_run_id);
  end if;

  return jsonb_build_object(
    'ok', false, 'pending', false, 'accepted', false,
    'httpStatus', v_code,
    'error', 'github_'||v_code,
    'message', left(coalesce(nullif(v_content,''), v_err, ''), 300),
    'runId', p_run_id);
end;
$fn$;

revoke all on function public.admin_sync_run_status(bigint) from public, anon;
grant execute on function public.admin_sync_run_status(bigint) to authenticated;
revoke all on function public.admin_cancel_sync(text, bigint) from public, anon;
grant execute on function public.admin_cancel_sync(text, bigint) to authenticated;

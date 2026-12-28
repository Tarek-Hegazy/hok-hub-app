-- admin_request_sync + admin_cancel_sync بيوجّهوا لريبو السحب الجديد
-- (Tarek-Hegazy/hokhub-sync) بدل ريبو التطبيق. الريبو الجديد public وكل
-- السحب بيتشغّل منه، فالأزرار في الأدمن لازم تضرب عليه.
create or replace function public.admin_request_sync(p_mode text default 'apply')
returns jsonb language plpgsql security definer set search_path to 'public','net','vault'
as $function$
declare
  v_token text;
  v_request_id bigint;
  v_mode text := case when p_mode in ('check','translate') then p_mode else 'apply' end;
begin
  if not public.is_app_admin() then raise exception 'admin only'; end if;
  select decrypted_secret into v_token from vault.decrypted_secrets where name='github_sync_token' limit 1;
  if v_token is null or length(v_token)=0 then
    return jsonb_build_object('ok', false, 'error', 'missing_token');
  end if;
  select net.http_post(
    url := 'https://api.github.com/repos/Tarek-Hegazy/hokhub-sync/actions/workflows/sync.yml/dispatches',
    headers := jsonb_build_object('Accept','application/vnd.github+json','Authorization','Bearer '||v_token,'Content-Type','application/json','User-Agent','hokhub-admin'),
    body := jsonb_build_object('ref','main','inputs',jsonb_build_object('mode', v_mode, 'reason','force-now')),
    timeout_milliseconds := 15000
  ) into v_request_id;
  return jsonb_build_object('ok', true, 'request_id', v_request_id, 'mode', v_mode);
end;
$function$;

create or replace function public.admin_cancel_sync()
returns jsonb language plpgsql security definer set search_path to 'public','net','vault'
as $function$
declare
  v_token text;
  v_run_id text;
  v_request_id bigint;
begin
  if not public.is_app_admin() then raise exception 'admin only'; end if;
  select decrypted_secret into v_token from vault.decrypted_secrets where name='github_sync_token' limit 1;
  if v_token is null or length(v_token)=0 then
    return jsonb_build_object('ok', false, 'error', 'missing_token');
  end if;
  select details->>'runId' into v_run_id
  from public.sync_runs
  where finished_at is null and coalesce(details->>'runId','') <> ''
  order by started_at desc limit 1;
  if v_run_id is null then
    return jsonb_build_object('ok', false, 'error', 'no_running_run');
  end if;
  select net.http_post(
    url := 'https://api.github.com/repos/Tarek-Hegazy/hokhub-sync/actions/runs/'||v_run_id||'/cancel',
    headers := jsonb_build_object('Accept','application/vnd.github+json','Authorization','Bearer '||v_token,'Content-Type','application/json','User-Agent','hokhub-admin'),
    body := '{}'::jsonb,
    timeout_milliseconds := 15000
  ) into v_request_id;
  update public.sync_runs
     set details = coalesce(details,'{}'::jsonb) || jsonb_build_object('cancelRequested', true)
   where finished_at is null and details->>'runId' = v_run_id;
  return jsonb_build_object('ok', true, 'runId', v_run_id, 'request_id', v_request_id);
end;
$function$;

revoke all on function public.admin_request_sync(text) from public, anon;
grant execute on function public.admin_request_sync(text) to authenticated;
revoke all on function public.admin_cancel_sync() from public, anon;
grant execute on function public.admin_cancel_sync() to authenticated;

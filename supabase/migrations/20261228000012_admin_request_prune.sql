-- «مرشحين للمسح»: المسح بيتبعت بس للصفوف اللي الأدمن وافق عليها، عن طريق
-- workflow prune.yml في hokhub-sync (مفيش كرون، ومفيش حذف من السحب العادي).
-- زي باقي استعلامات pg_net: طلب + قراءة في نداءين (الرد مش فوري).

create or replace function public.admin_request_prune(p_ids text[], p_reason text default 'approved')
returns jsonb language plpgsql security definer set search_path to 'public','net','vault'
as $fn$
declare
  v_token text;
  v_ids text;
  v_id bigint;
  v_count int;
begin
  if not public.is_app_admin() then raise exception 'admin only'; end if;
  if p_ids is null or array_length(p_ids, 1) is null then
    return jsonb_build_object('ok', false, 'error', 'no_ids');
  end if;
  v_count := array_length(p_ids, 1);
  if v_count > 200 then
    return jsonb_build_object('ok', false, 'error', 'too_many', 'count', v_count);
  end if;
  v_token := public.gh_sync_token();
  if v_token is null or length(v_token) = 0 then
    return jsonb_build_object('ok', false, 'error', 'missing_token');
  end if;

  v_ids := array_to_string(p_ids, ',');
  select net.http_post(
    url := 'https://api.github.com/repos/Tarek-Hegazy/hokhub-sync/actions/workflows/prune.yml/dispatches',
    headers := jsonb_build_object(
      'Accept','application/vnd.github+json',
      'Authorization','Bearer '||v_token,
      'Content-Type','application/json',
      'User-Agent','hokhub-admin'),
    body := jsonb_build_object(
      'ref','main',
      'inputs', jsonb_build_object('ids', v_ids, 'reason', coalesce(nullif(p_reason,''),'approved'))),
    timeout_milliseconds := 6000
  ) into v_id;

  return jsonb_build_object('ok', true, 'pending', true, 'requestId', v_id, 'count', v_count);
end;
$fn$;

create or replace function public.admin_prune_result(p_request_id bigint)
returns jsonb language plpgsql security definer set search_path to 'public','net'
as $fn$
declare
  v_code int;
  v_content text;
  v_err text;
begin
  if not public.is_app_admin() then raise exception 'admin only'; end if;
  select r.status_code, r.content, r.error_msg
    into v_code, v_content, v_err
    from net._http_response r
   where r.id = p_request_id;
  if not found then
    return jsonb_build_object('ok', true, 'pending', true, 'requestId', p_request_id);
  end if;
  if v_code in (204, 200) then
    return jsonb_build_object('ok', true, 'pending', false, 'accepted', true, 'httpStatus', v_code);
  end if;
  return jsonb_build_object(
    'ok', false, 'pending', false, 'accepted', false,
    'httpStatus', v_code,
    'message', left(coalesce(nullif(v_content,''), v_err, ''), 300));
end;
$fn$;

revoke all on function public.admin_request_prune(text[], text) from public, anon;
grant execute on function public.admin_request_prune(text[], text) to authenticated;
revoke all on function public.admin_prune_result(bigint) from public, anon;
grant execute on function public.admin_prune_result(bigint) to authenticated;

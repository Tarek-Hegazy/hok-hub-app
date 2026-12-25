-- 20261266_translation_status_and_retranslate.sql
--
-- الترجمة مابقتش صامتة:
--   1. translation_status() — حالة الترجمة اللي شاشة الأدمن بتقراها: آخر
--      تشغيل، عدد نصوص فشلت، وعدد الصفوف اللي لسه من غير اسم عربي.
--   2. admin_request_sync() بقت بتقبل 'translate' وتوصّله للـworkflow، فالزرار
--      بيشغّل مسار الترجمة لوحده من غير سحب من المصادر.
--
-- البيانات نفسها مش بتتأثر: الصفوف بتتحفظ وتظهر بالإنجليزي، والترجمة بتتأجل.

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
    url := 'https://api.github.com/repos/Tarek-Hegazy/hok-hub-app/actions/workflows/sync.yml/dispatches',
    headers := jsonb_build_object('Accept','application/vnd.github+json','Authorization','Bearer '||v_token,'Content-Type','application/json','User-Agent','hokhub-admin'),
    body := jsonb_build_object('ref','main','inputs',jsonb_build_object('mode', v_mode, 'reason','force-now')),
    timeout_milliseconds := 15000
  ) into v_request_id;
  return jsonb_build_object('ok', true, 'request_id', v_request_id, 'mode', v_mode);
end;
$function$;

create or replace function public.translation_status()
returns jsonb language plpgsql security definer set search_path to 'public'
as $function$
declare v_last record; v_missing jsonb; v_failures int := 0;
begin
  if not public.is_app_admin() then raise exception 'admin only'; end if;
  select id, started_at, details into v_last from sync_runs order by started_at desc limit 1;
  select jsonb_build_object(
    'items', (select count(*) from equipment where coalesce(name->>'ar','')=''),
    'arcana', (select count(*) from talents where coalesce(name->>'ar','')=''),
    'spells', (select count(*) from spells where coalesce(name->>'ar','')='')
  ) into v_missing;
  if v_last.details ? 'translationFailures' then
    v_failures := coalesce((v_last.details->>'translationFailures')::int, 0);
  end if;
  return jsonb_build_object(
    'lastRunAt', v_last.started_at,
    'lastRunId', v_last.id,
    'translationFailures', v_failures,
    'translation', coalesce(v_last.details->'translation', '{}'::jsonb),
    'translateOnly', coalesce(v_last.details->'translateOnly', '{}'::jsonb),
    'missingNames', v_missing,
    'needsAttention', v_failures > 0 or (v_missing->>'items')::int + (v_missing->>'arcana')::int + (v_missing->>'spells')::int > 0
  );
end;
$function$;

grant execute on function public.translation_status() to authenticated;

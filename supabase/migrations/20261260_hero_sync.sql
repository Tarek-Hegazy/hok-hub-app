-- 20261260_hero_sync.sql
--
-- سجل سحب بيانات الأبطال من HOK Camp + دالة «سحب إجباري الآن» للأدمن.
--
-- السحب نفسه بيشتغل في GitHub Actions (.github/workflows/sync.yml):
--   Camp API → sync/sync_hok_to_supabase.py → Supabase (heroes + hok_feed) → التطبيق.
--   أسبوعيًا تلقائيًا، أو فورًا لما الأدمن يدوس الزرار في «بيانات اللعبة».
--
-- الزرار بينده public.admin_request_sync() اللي بيطلب من GitHub تشغيل نفس
-- الـworkflow. التوكن بيتقرأ من Supabase Vault باسم github_sync_token
-- (fine-grained PAT على الريبو بصلاحية Actions: read/write). لو التوكن مش
-- موجود، الدالة بترجّع {ok:false, error:'missing_token'} والتطبيق بيقول كده.

create table if not exists public.sync_runs (
  id bigserial primary key,
  started_at timestamp with time zone not null default now(),
  finished_at timestamp with time zone,
  mode text not null default 'schedule',
  source text not null default 'camp',
  actor text,
  found integer not null default 0,
  added integer not null default 0,
  pending integer not null default 0,
  errors integer not null default 0,
  ok boolean not null default true,
  details jsonb
);

create index if not exists sync_runs_started_at_idx on public.sync_runs (started_at desc);

alter table public.sync_runs enable row level security;

drop policy if exists "Admins read sync runs" on public.sync_runs;
create policy "Admins read sync runs" on public.sync_runs
  as permissive for select to authenticated
  using (public.is_app_admin());

grant select on public.sync_runs to authenticated;
grant all on public.sync_runs to service_role;
grant usage, select on sequence public.sync_runs_id_seq to service_role;

create or replace function public.admin_request_sync(p_mode text default 'apply')
returns jsonb
language plpgsql
security definer
set search_path to public, net, vault
as $function$
declare
  v_token text;
  v_request_id bigint;
  v_mode text := case when p_mode = 'check' then 'check' else 'apply' end;
begin
  if not public.is_app_admin() then
    raise exception 'admin only';
  end if;

  select decrypted_secret into v_token
  from vault.decrypted_secrets
  where name = 'github_sync_token'
  limit 1;

  if v_token is null or length(v_token) = 0 then
    return jsonb_build_object('ok', false, 'error', 'missing_token');
  end if;

  select net.http_post(
    url := 'https://api.github.com/repos/Tarek-Hegazy/hok-hub-app/actions/workflows/sync.yml/dispatches',
    headers := jsonb_build_object(
      'Accept', 'application/vnd.github+json',
      'Authorization', 'Bearer ' || v_token,
      'Content-Type', 'application/json',
      'User-Agent', 'hokhub-admin'
    ),
    body := jsonb_build_object(
      'ref', 'main',
      'inputs', jsonb_build_object('mode', v_mode, 'reason', 'force-now')
    ),
    timeout_milliseconds := 15000
  ) into v_request_id;

  return jsonb_build_object('ok', true, 'request_id', v_request_id);
end;
$function$;

revoke all on function public.admin_request_sync() from public, anon;
grant execute on function public.admin_request_sync(text) to authenticated;

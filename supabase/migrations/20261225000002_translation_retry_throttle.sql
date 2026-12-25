-- 20261225000002_translation_retry_throttle.sql
--
-- خانق لمحاولات الترجمة + تهدئة المحاولات بعد الساعة:
--
--   1. الوظيفة كانت بتعرف إن فيه محاولة حصلت من `sync_runs`، والصف بيتكتب في
--      آخر التشغيل — فأول دقيقتين من كل تشغيل كانت بتتقرا «مفيش محاولة» ويتنده
--      تاني. جدول `translation_retry_state` بيسجل لحظة الإرسال نفسها.
--   2. الإيقاع: جوه ساعة السماح محاولة كل 10 دقايق (6 محاولات)، وبعد الساعة
--      محاولة كل ساعة لحد 24 ساعة (24 محاولة). كده المحاولات بتكمل من غير ما
--      تاكل دقايق Actions كلها على نص واحد عيّط.

create table if not exists public.translation_retry_state (
  id boolean primary key default true,
  last_dispatch_at timestamptz,
  last_result jsonb,
  constraint translation_retry_state_single_row check (id)
);

alter table public.translation_retry_state enable row level security;
revoke all on public.translation_retry_state from anon, authenticated;

insert into public.translation_retry_state (id) values (true) on conflict (id) do nothing;

create or replace function public.translation_retry_dispatch()
returns jsonb
language plpgsql
security definer
set search_path to 'public', 'net', 'vault'
as $$
declare
  v_pending integer := 0;
  v_last timestamptz;
  v_dispatched timestamptz;
  v_newest timestamptz;
  v_token text;
  v_request_id bigint;
  v_result jsonb;
begin
  select
    (select count(*) from public.hero_combos
      where untranslated_since is not null
        and untranslated_since > now() - interval '24 hours')
  + (select count(*) from public.hero_builds
      where untranslated_since is not null
        and untranslated_since > now() - interval '24 hours')
  + (select count(*) from public.equipment where coalesce(name->>'ar','') = '')
  + (select count(*) from public.talents where coalesce(name->>'ar','') = '')
  + (select count(*) from public.spells where coalesce(name->>'ar','') = '')
  into v_pending;

  if v_pending = 0 then
    return jsonb_build_object('ok', true, 'skipped', 'nothing_pending');
  end if;

  select max(untranslated_since) into v_newest
    from (
      select untranslated_since from public.hero_combos
       where untranslated_since is not null
         and untranslated_since > now() - interval '24 hours'
      union all
      select untranslated_since from public.hero_builds
       where untranslated_since is not null
         and untranslated_since > now() - interval '24 hours'
    ) pending_rows;

  select last_dispatch_at into v_dispatched from public.translation_retry_state where id;
  -- جوه الساعة: محاولة كل 10 دقايق. بعد الساعة: محاولة كل ساعة لحد 24 ساعة.
  -- المعيار هو أحدث صف مستني: طالما فيه صف لسه جوه ساعته، الإيقاع السريع شغال.
  if v_dispatched is not null and (
       ((v_newest is null or v_newest >= now() - interval '60 minutes')
          and v_dispatched > now() - interval '9 minutes')
    or (v_newest is not null and v_newest < now() - interval '60 minutes'
          and v_dispatched > now() - interval '55 minutes')
  ) then
    return jsonb_build_object('ok', true, 'skipped', 'recent_dispatch', 'last', v_dispatched, 'pending', v_pending);
  end if;

  select max(started_at) into v_last
    from public.sync_runs
   where details ? 'translateOnly';
  if v_last is not null and v_last > now() - interval '9 minutes' then
    return jsonb_build_object('ok', true, 'skipped', 'recent_attempt', 'last', v_last, 'pending', v_pending);
  end if;

  select decrypted_secret into v_token
    from vault.decrypted_secrets
   where name = 'github_sync_token'
   limit 1;
  if v_token is null or length(v_token) = 0 then
    return jsonb_build_object('ok', false, 'error', 'missing_token', 'pending', v_pending);
  end if;

  select net.http_post(
    url := 'https://api.github.com/repos/Tarek-Hegazy/hok-hub-app/actions/workflows/sync.yml/dispatches',
    headers := jsonb_build_object(
      'Accept', 'application/vnd.github+json',
      'Authorization', 'Bearer ' || v_token,
      'Content-Type', 'application/json',
      'User-Agent', 'hokhub-translate-retry'
    ),
    body := jsonb_build_object(
      'ref', 'main',
      'inputs', jsonb_build_object('mode', 'translate', 'reason', 'translation-retry')
    ),
    timeout_milliseconds := 15000
  ) into v_request_id;

  v_result := jsonb_build_object('ok', true, 'request_id', v_request_id, 'pending', v_pending);
  update public.translation_retry_state
     set last_dispatch_at = now(), last_result = v_result
   where id;
  return v_result;
end;
$$;

revoke all on function public.translation_retry_dispatch() from public;

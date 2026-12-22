-- 20261260_hero_sync.sql
--
-- سحب بيانات الأبطال تلقائيًا من مصدر عام (hokstats.gg) عبر دالة sync-heroes،
-- من غير أي تجاوز لحماية تقنية. المصدر الرسمي (Camp API) محمي بتوكن
-- camp-security ومش بنستخدمه في المسار التلقائي.
--
-- اللي بيعمله الملف:
--   1) عمودين على heroes: مين المصدر، وهل محتاج ترجمة.
--   2) جدول sync_runs: سجل كل عملية سحب (اتشال إيه، اتضاف إيه، الأخطاء).
--   3) جدول hero_sync_config: توكن الكرون (مقفول على service_role).
--   4) وظيفة pg_cron يومية 04:00 UTC بتنادي الدالة بالتوكن.

-- 1) أعمدة المصدر والترجمة على heroes
alter table public.heroes add column if not exists sync_source text;
alter table public.heroes add column if not exists needs_translation boolean not null default false;

-- 2) سجل عمليات السحب
create table if not exists public.sync_runs (
  id bigserial primary key,
  started_at timestamp with time zone not null default now(),
  finished_at timestamp with time zone,
  mode text not null default 'apply',
  source text not null default 'hokstats.gg',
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

-- 3) توكن الكرون: جدول مقفول، مفيش أي قراءة لـanon أو authenticated.
create table if not exists public.hero_sync_config (
  id boolean primary key default true check (id),
  token text not null,
  created_at timestamp with time zone not null default now()
);

alter table public.hero_sync_config enable row level security;
revoke all on public.hero_sync_config from anon, authenticated;
grant all on public.hero_sync_config to service_role;

insert into public.hero_sync_config (id, token)
values (true, encode(gen_random_bytes(24), 'hex'))
on conflict (id) do nothing;

-- 4) التشغيل اليومي 04:00 UTC (07:00 القاهرة).
do $$
begin
  perform cron.unschedule('hero_sync_daily');
exception when others then null;
end $$;

select cron.schedule(
  'hero_sync_daily',
  '0 4 * * *',
  $job$
  select net.http_post(
    url := 'https://tyfarmbivssjluzjaubn.supabase.co/functions/v1/sync-heroes',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'x-sync-token', (select token from public.hero_sync_config where id limit 1)
    ),
    body := '{}'::jsonb,
    timeout_milliseconds := 120000
  );
  $job$
);

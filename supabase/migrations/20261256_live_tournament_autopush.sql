-- 20261256_live_tournament_autopush.sql
--
-- البث المباشر: تشغيل الجدولة + إشعار تلقائي لكل المستخدمين.
--
-- اللي موجود أصلًا: جدول live_tournament (صف واحد id=1)، ودالتين
-- live_poll_fire() بتعمل طلب لصفحة قناة اللعبة على يوتيوب، وlive_poll_collect()
-- بتقرأ الرد وتحدّث الصف (is_live / video_id / title / started_at).
-- اللي كان ناقص: مفيش وظايف pg_cron بتنده الدالتين على المشروع ده، ومفيش إشعار.
--
-- المطلوب بعد تشغيل الملف:
--   1) نشر الدالة:  supabase functions deploy live-tournament-push
--   2) سر في Vault اسمه live_push_secret (أي نص) يتطابق مع env الدالة LIVE_PUSH_SECRET.
--      لو السر مش متظبط، الدالة بتبعت من غير تحقق (زي daily-push قبل كده).

-- 1) عمود بيقول آخر بث اتبعت عنه إشعار، عشان مايتكررش كل ٥ دقايق.
alter table public.live_tournament
  add column if not exists notified_video_id text;

-- 2) جدولة قراءة يوتيوب كل ١٠ دقايق (الطلب في الدقيقة 0، القراءة بعده بدقيقة).
select cron.unschedule('live_poll_fire')
where exists (select 1 from cron.job where jobname = 'live_poll_fire');

select cron.schedule(
  'live_poll_fire',
  '*/10 * * * *',
  'select public.live_poll_fire()'
);

select cron.unschedule('live_poll_collect')
where exists (select 1 from cron.job where jobname = 'live_poll_collect');

select cron.schedule(
  'live_poll_collect',
  '1-59/10 * * * *',
  'select public.live_poll_collect()'
);

-- 3) إشعار البث: كل ٥ دقايق، والدالة نفسها بتتأكد إن مفيش تكرار.
select cron.unschedule('live-push')
where exists (select 1 from cron.job where jobname = 'live-push');

select cron.schedule(
  'live-push',
  '*/5 * * * *',
  $$
  select net.http_post(
    url := 'https://tyfarmbivssjluzjaubn.supabase.co/functions/v1/live-tournament-push',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'Authorization', 'Bearer ' || (select decrypted_secret from vault.decrypted_secrets where name = 'service_role_key' limit 1),
      'x-cron-secret', coalesce((select decrypted_secret from vault.decrypted_secrets where name = 'live_push_secret' limit 1), '')
    ),
    body := '{}'::jsonb,
    timeout_milliseconds := 10000
  );
  $$
);

-- 4) للتشخيص بعد التشغيل: الوظايف + آخر فحص للبث.
select jobid, jobname, schedule, active from cron.job order by jobid;
select id, is_live, video_id, title, started_at, last_checked_at, notified_video_id
from public.live_tournament;

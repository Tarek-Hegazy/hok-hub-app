-- تشخيص + إصلاح جدولة الإشعار اليومي (pg_cron + pg_net)
-- المشكلة المرصودة: مفيش صف لليوم في daily_push_state (آخر صف 20 ديسمبر)،
-- يعني الدالة مااتنادتش النهاردة أصلًا. الدالة نفسها موجودة ومنشورة (بترد 403
-- من غير x-cron-secret).

-- 1) عرض الوظايف الحالية (للتشخيص فقط)
do $$
declare
  r record;
begin
  for r in select jobid, schedule, command, active from cron.job loop
    raise notice 'JOB % | % | active=% | %', r.jobid, r.schedule, r.active, left(r.command, 120);
  end loop;
end;
$$;

-- 2) لو مفيش وظيفة للـdaily-push، ننشئها كل 10 دقايق
select cron.unschedule('daily-push')
where exists (select 1 from cron.job where jobname = 'daily-push');

select cron.schedule(
  'daily-push',
  '*/10 * * * *',
  $$
  select net.http_post(
    url := 'https://tyfarmbivssjluzjaubn.supabase.co/functions/v1/daily-push',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'Authorization', 'Bearer ' || (select decrypted_secret from vault.decrypted_secrets where name = 'service_role_key' limit 1),
      'x-cron-secret', coalesce((select decrypted_secret from vault.decrypted_secrets where name = 'daily_push_secret' limit 1), '')
    ),
    body := '{}'::jsonb,
    timeout_milliseconds := 10000
  );
  $$
);

-- 3) بعد دقيقة، راجع إن النداء وصل: لو الدالة اشتغلت هتلاقي صف النهاردة في الجدول
--    أو error في الاستجابة.
select id, day, push_type, scheduled_at, sent_at, sent_count, failed_count
from public.daily_push_state
order by day desc
limit 3;

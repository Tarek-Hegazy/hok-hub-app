-- 0010_cron_jobs.sql — وظايف pg_cron اللي شغالة على المشروع (7 وظايف).
-- لازم إكستنشن pg_cron يكون مفعّل، والتنفيذ بيتم بدور يملك صلاحية على الدوال دي.
-- ملحوظة: المشروع الأصلي شغال على pg_cron 1.6.4.

select cron.schedule('deactivate_expired_backgrounds', '0 * * * *',  'SELECT public.deactivate_expired_backgrounds()');
select cron.schedule('deactivate_expired_colors',      '0 * * * *',  'SELECT public.deactivate_expired_colors()');
select cron.schedule('deactivate_expired_fonts',       '0 * * * *',  'SELECT public.deactivate_expired_fonts()');
select cron.schedule('deactivate_expired_borders',     '0 * * * *',  'SELECT public.deactivate_expired_borders()');
select cron.schedule('deactivate_expired_promotions',  '0 * * * *',  'SELECT public.deactivate_expired_promotions()');
select cron.schedule('live_poll_fire',                 '*/10 * * * *',    'select public.live_poll_fire()');
select cron.schedule('live_poll_collect',              '1-59/10 * * * *', 'select public.live_poll_collect()');

-- للتحقق:
--   select jobid, schedule, command, active from cron.job;

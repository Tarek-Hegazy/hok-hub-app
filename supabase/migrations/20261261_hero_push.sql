-- 20261261_hero_push.sql
--
-- إشعار «بطل جديد» لكل الأجهزة أول ما صف بطل جديد يدخل جدول heroes — سواء
-- السحب الأسبوعي من Camp ضافه، أو طارق ضافه بإيده من السوبابيز.
--
-- التريجر AFTER INSERT على heroes بينادي دالة event-push الموجودة (kind=heroes)
-- بنفس طريقة إشعارات الكوميونيتي. جدول hero_push_log بيضمن إشعار واحد لكل بطل
-- حتى لو الصف اتضاف/اتعاد استيراده أكتر من مرة.

create table if not exists public.hero_push_log (
  hero_id text primary key,
  notified_at timestamp with time zone not null default now()
);

alter table public.hero_push_log enable row level security;
revoke all on public.hero_push_log from anon, authenticated;
grant all on public.hero_push_log to service_role;

create or replace function public.notify_new_hero()
returns trigger
language plpgsql
security definer
set search_path to 'public', 'net'
as $fn$
declare
  v_name text;
  v_subtitle text;
  v_role text;
  v_lane text;
  v_inserted text;
  v_recent integer;
begin
  v_name := nullif(btrim(coalesce(new.name ->> 'ar', new.name ->> 'en', '')), '');
  if v_name is null then
    return new;
  end if;

  -- إشعار واحد لكل بطل في عمره كله.
  insert into public.hero_push_log (hero_id)
  values (new.id::text)
  on conflict (hero_id) do nothing
  returning hero_id into v_inserted;
  if v_inserted is null then
    return new;
  end if;

  -- حماية من عاصفة إشعارات: استيراد/إعادة استيراد كتير في دقيقة واحدة
  -- بيسجّل الصفوف بس من غير ما يبعت عشرات الإشعارات.
  select count(*) into v_recent
  from public.hero_push_log
  where notified_at > now() - interval '60 seconds';
  if v_recent > 3 then
    return new;
  end if;

  v_role := nullif(btrim(coalesce(new.role ->> 'ar', '')), '');
  v_lane := nullif(btrim(coalesce(new.lane ->> 'ar', '')), '');
  v_subtitle := nullif(btrim(coalesce(new.hero_title ->> 'ar', '')), '');

  perform net.http_post(
    url := 'https://tyfarmbivssjluzjaubn.supabase.co/functions/v1/event-push',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'Authorization', 'Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InR5ZmFybWJpdnNzamx1emphdWJuIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NTg0MDUyNDgsImV4cCI6MjA3Mzk4MTI0OH0.VtpJ8rwmCWJ_fUtf4z6TITRlGurPVexDJLA6Y7439CQ',
      'x-cron-secret', 'RLvwx9hxUxFIiMMTPs0ums8We9ncuFJG'
    ),
    body := jsonb_build_object(
      'kind', 'heroes',
      'title', 'بطل جديد: ' || v_name,
      'body', coalesce(nullif(concat_ws(' · ', v_subtitle, v_role, v_lane), ''), 'بطل جديد في التطبيق'),
      'deeplink', 'HeroDetail?heroId=' || new.id::text,
      'imageUrl', coalesce(new.image_url, '')
    )
  );

  return new;
end
$fn$;

revoke all on function public.notify_new_hero() from public, anon, authenticated;

drop trigger if exists trg_notify_new_hero on public.heroes;
create trigger trg_notify_new_hero
after insert on public.heroes
for each row execute function public.notify_new_hero();

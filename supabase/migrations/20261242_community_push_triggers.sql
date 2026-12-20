-- 20261242_community_push_triggers.sql
--
-- إشعارات الكوميونيتي: بوست جديد لكل الأجهزة، ورد جديد لصاحب البوست وكل اللي
-- ردوا قبله (ما عدا اللي كتب الرد). التريجر بينادي event-push بـ recipients،
-- والدالة بتفلتر على السيرفر حسب تفضيلات كل مستخدم (نوع events).

create or replace function public.notify_new_community_event()
returns trigger language plpgsql security definer set search_path to 'public', 'net' as $fn$
begin
  if coalesce(new.is_active, true) = false or coalesce(new.is_hidden, false) then
    return new;
  end if;
  perform net.http_post(
    url := 'https://tyfarmbivssjluzjaubn.supabase.co/functions/v1/event-push',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'Authorization', 'Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InR5ZmFybWJpdnNzamx1emphdWJuIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NTg0MDUyNDgsImV4cCI6MjA3Mzk4MTI0OH0.VtpJ8rwmCWJ_fUtf4z6TITRlGurPVexDJLA6Y7439CQ',
      'x-cron-secret', 'RLvwx9hxUxFIiMMTPs0ums8We9ncuFJG'
    ),
    body := jsonb_build_object(
      'kind', 'events',
      'title', 'بوست جديد في الكوميونيتي 📣',
      'body', left(coalesce(nullif(btrim(coalesce(new.title, '')), ''), 'بوست جديد'), 120),
      'deeplink', 'Community',
      'imageUrl', coalesce(new.image_url, '')
    )
  );
  return new;
end $fn$;
revoke all on function public.notify_new_community_event() from public, anon, authenticated;

create or replace function public.notify_community_event_reply()
returns trigger language plpgsql security definer set search_path to 'public', 'net' as $fn$
declare
  v_owner uuid;
  v_title text;
  v_recipients jsonb;
  v_text text;
begin
  select e.created_by, e.title into v_owner, v_title
  from public.community_events e where e.id = new.event_id;

  select jsonb_agg(distinct s.uid) into v_recipients
  from (
    select v_owner as uid
    union
    select en.user_id from public.community_event_entries en where en.event_id = new.event_id
  ) s
  where s.uid is not null and s.uid <> new.user_id;

  if v_recipients is null or jsonb_array_length(v_recipients) = 0 then
    return new;
  end if;

  v_text := left(
    coalesce(nullif(btrim(coalesce(new.code_or_text, '')), ''), nullif(btrim(coalesce(new.note, '')), ''), 'حد رد على البوست'),
    120
  );

  perform net.http_post(
    url := 'https://tyfarmbivssjluzjaubn.supabase.co/functions/v1/event-push',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'Authorization', 'Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InR5ZmFybWJpdnNzamx1emphdWJuIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NTg0MDUyNDgsImV4cCI6MjA3Mzk4MTI0OH0.VtpJ8rwmCWJ_fUtf4z6TITRlGurPVexDJLA6Y7439CQ',
      'x-cron-secret', 'RLvwx9hxUxFIiMMTPs0ums8We9ncuFJG'
    ),
    body := jsonb_build_object(
      'kind', 'events',
      'title', 'رد جديد على بوستك 💬',
      'body', v_text,
      'deeplink', 'Community',
      'recipients', v_recipients
    )
  );
  return new;
end $fn$;
revoke all on function public.notify_community_event_reply() from public, anon, authenticated;

drop trigger if exists trg_notify_new_community_event on public.community_events;
create trigger trg_notify_new_community_event
  after insert on public.community_events
  for each row execute function public.notify_new_community_event();

drop trigger if exists trg_notify_community_event_reply on public.community_event_entries;
create trigger trg_notify_community_event_reply
  after insert on public.community_event_entries
  for each row execute function public.notify_community_event_reply();

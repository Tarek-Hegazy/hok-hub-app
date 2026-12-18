-- 20261218220000_harden_view_counters.sql
--
-- ✅ **متنفذ فعليًا على الداتا الحية** بتاريخ 18 ديسمبر 2026 — ده نص النسخة اللي
-- اتنفذت (مش النسخة اللي كنت جهزتها في الريبو قبل كده).
-- الاختبارات بعد التنفيذ: معرّف فيديو صحيح زوّد العدّاد ١، معرّف غلط اترفض،
-- ونفس الزائر على نفس الحدث اتحسب مرة واحدة.
--
-- فرقين عن النسخة اللي كنت جهزتها، وكلاهما مقصود في النسخة المتنفذة:
--   • video_views: الإدخال بيحط video_id بس ويعتمد على default للعمود view_count
--     (أنا كنت بكتب view_count صريح).
--   • community_event_views: التفرّد جاي من الـPK الموجود (event_id, viewer_key)
--     بدل unique index جديد، فمفيش داعي لتنضيف صفوف مكررة قبل التنفيذ.
--
-- Hardening for the two anon-callable SECURITY DEFINER counters.
-- NOTE: written from the described intent + the verified table shapes
-- (community_event_views has PK (event_id, viewer_key); video_views has PK (video_id)).

-- 1) increment_view_count: reject anything that is not a YouTube video id.
create or replace function public.increment_view_count(p_video_id text)
returns void
language plpgsql
security definer
set search_path to 'public'
as $function$
begin
  if p_video_id is null or p_video_id !~ '^[A-Za-z0-9_-]{11}$' then
    return;
  end if;

  insert into public.video_views (video_id)
  values (p_video_id)
  on conflict (video_id)
  do update set view_count = video_views.view_count + 1;
end;
$function$;

revoke all on function public.increment_view_count(text) from public;
grant execute on function public.increment_view_count(text) to anon, authenticated, service_role;

-- 2) record_community_event_view: one count per (event, viewer_key).
create or replace function public.record_community_event_view(p_event_id uuid, p_viewer_key text)
returns integer
language plpgsql
security definer
set search_path to 'public', 'pg_temp'
as $function$
declare
  v_views_count integer;
  v_inserted integer;
begin
  if p_viewer_key is null or length(btrim(p_viewer_key)) = 0 or length(p_viewer_key) > 200 then
    raise exception 'A valid viewer key is required' using errcode = '22023';
  end if;

  if not exists (select 1 from public.community_events where id = p_event_id and is_active = true) then
    raise exception 'Active event not found' using errcode = 'P0002';
  end if;

  insert into public.community_event_views (event_id, viewer_key)
  values (p_event_id, btrim(p_viewer_key))
  on conflict (event_id, viewer_key) do nothing;

  get diagnostics v_inserted = row_count;

  if v_inserted > 0 then
    update public.community_events
       set views_count = views_count + 1
     where id = p_event_id and is_active = true
    returning views_count into v_views_count;
  else
    select views_count into v_views_count
      from public.community_events
     where id = p_event_id;
  end if;

  return coalesce(v_views_count, 0);
end;
$function$;

revoke all on function public.record_community_event_view(uuid, text) from public;
grant execute on function public.record_community_event_view(uuid, text) to anon, authenticated, service_role;

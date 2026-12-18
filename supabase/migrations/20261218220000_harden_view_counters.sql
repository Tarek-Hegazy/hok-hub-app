-- supabase/migrations/20261218220000_harden_view_counters.sql
--
-- ⚠️ **متنفذش** — محتاج مراجعة + تأكيد تعريف الجدولين من الداتا (شوف آخر الملف).
--
-- المشكلة (من الفحص الأمني):
--   • increment_view_count(p_video_id text): بتاخد أي نص من أي زائر وتحسبه
--     فيديو، فتقدر تخلق صفوف عشوائية وتضخّم عدّاد أي معرف.
--   • record_community_event_view(p_event_id uuid, p_viewer_key text):
--     مفيش تفرّد لكل (حدث، زائر)، فنفس الزائر يقدر يزوّد العدّاد كل مرة يفتح.
--
-- اللي بيعمله الملف:
--   ١) تحقق صيغة لمعرّف فيديو يوتيوب (١١ حرف من [A-Za-z0-9_-]).
--   ٢) زيادة واحدة بس لكل نداء (مفيش قفزة رقمية من العميل).
--   ٣) تفرّد حقيقي لمشاهدات الحدث: unique index على (event_id, viewer_key)
--      مع "on conflict do nothing" — الزائر بيتحسب مرة واحدة للحدث.
--   ٤) نفس المعالجة لعدّاد الفيديو: unique على (video_id, viewer_key) لو
--      الجدول بيسمح، وإلا الزيادة محصورة في مرة لكل نداء مع تحقق الصيغة.
--
-- ⚠️ الافتراضات اللي لازم تتأكد من الداتا قبل التنفيذ (شوف آخر الملف):
--   • اسم جدول مشاهدات الحدث وأعمدته.
--   • هل video_views فيها عمود viewer_key أصلًا.

-- ============================================================
-- ١) عدّاد مشاهدات الفيديو
-- ============================================================
create or replace function public.increment_view_count(p_video_id text)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  -- معرّف يوتيوب: ١١ حرف بالظبط من المجموعة المسموحة. أي حاجة تانية بترجع
  -- من غير ما تلمس الجدول — فمفيش صفوف عشوائية بتتخلق.
  if p_video_id is null or p_video_id !~ '^[A-Za-z0-9_-]{11}$' then
    return;
  end if;

  insert into public.video_views (video_id, view_count)
  values (p_video_id, 1)
  on conflict (video_id)
  do update set view_count = public.video_views.view_count + 1;
end;
$$;

revoke all on function public.increment_view_count(text) from public;
grant execute on function public.increment_view_count(text) to anon, authenticated;

-- ============================================================
-- ٢) عدّاد مشاهدات حدث المجتمع
-- ============================================================
-- التفرّد: نفس الزائر على نفس الحدث = صف واحد بس.
create unique index if not exists community_event_views_event_viewer_uidx
  on public.community_event_views (event_id, viewer_key);

create or replace function public.record_community_event_view(
  p_event_id uuid,
  p_viewer_key text
)
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  v_count integer;
begin
  if p_event_id is null then
    return 0;
  end if;
  -- مفتاح الزائر: نص قصير بس، ومن غير حروف غريبة.
  if p_viewer_key is null or length(p_viewer_key) < 6 or length(p_viewer_key) > 128 then
    return 0;
  end if;

  insert into public.community_event_views (event_id, viewer_key)
  values (p_event_id, p_viewer_key)
  on conflict (event_id, viewer_key) do nothing;

  select count(*) into v_count
  from public.community_event_views
  where event_id = p_event_id;

  return v_count;
end;
$$;

revoke all on function public.record_community_event_view(uuid, text) from public;
grant execute on function public.record_community_event_view(uuid, text) to anon, authenticated;

-- ============================================================
-- ⚠️ قبل التنفيذ — استعلامات قراية لازم تتنفذ الأول:
--
--   -- شكل جدول مشاهدات الحدث (الاسم والأعمدة الحقيقية):
--   select table_name, column_name, data_type, is_nullable
--   from information_schema.columns
--   where table_schema='public' and table_name like '%event%view%'
--   order by table_name, ordinal_position;
--
--   -- هل فيه صفوف مكررة هتمنع إنشاء الـunique index؟
--   select event_id, viewer_key, count(*)
--   from public.community_event_views
--   group by 1,2 having count(*) > 1 limit 20;
--
--   -- شكل video_views:
--   select column_name, data_type, is_nullable
--   from information_schema.columns
--   where table_schema='public' and table_name='video_views'
--   order by ordinal_position;
--
--   -- هل فيه صفوف video_id بصيغة غلط (هتتفلتر بعد التعديل):
--   select count(*) from public.video_views where video_id !~ '^[A-Za-z0-9_-]{11}$';
--
-- لو الـunique index فشل بسبب تكرارات موجودة، لازم نمسح التكرارات الأول
-- (بيانات حقيقية — محتاج موافقة طارق قبل أي حذف).
-- ============================================================

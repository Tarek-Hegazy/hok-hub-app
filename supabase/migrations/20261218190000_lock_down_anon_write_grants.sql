-- supabase/migrations/20261218190000_lock_down_anon_write_grants.sql
--
-- ✅ **اتطبق على الداتابيز الحية بتاريخ 18 ديسمبر 2026 بعد موافقة طارق.**
--
-- النتيجة النهائية على الداتابيز: دور anon بقى عنده
--   • SELECT على ٤٩ جدول (القراية العامة زي ما هي)
--   • INSERT على جدول واحد بس: user_feedback
-- وكل منح الكتابة (insert/update/delete/truncate/references/trigger) اتسحبت من
-- anon على الجداول اللي مفيهاش سياسة كتابة لـanon.
--
-- الاختبارات اللي عدّت بعد التنفيذ: قراية heroes/home_sections/carousel_items
-- كـanon رجّعت 200 · `increment_section_view` رجّعت 204 · محاولة كتابة على
-- heroes كـanon رجّعت 401.
--
-- ⚠️ الملف ده **متشغلوش تاني** — التنفيذ تم خلاص. إعادة تشغيله آمنة تقنيًا
-- (كل السحب idempotent) لكنها مش لازمة، وممكن تدي إحساس غلط إن الداتابيز
-- لسه مفتوحة. المرجع للتاريخ وللبيئات الجديدة (staging مثلًا).
--
-- المشكلة: جداول كتير في public عندها منح كتابة واسعة لدور anon
-- (INSERT/UPDATE/DELETE) من غير أي سياسة كتابة لـanon. يعني الأمان دلوقتي
-- واقف على RLS لوحده: أي سياسة كتابة تتضاف بالغلط بكرة تفتح الباب للكتابة
-- من غير تسجيل دخول. القاعدة: المنح لازم تكون أقل حاجة ممكنة (defense in depth).
--
-- اللي بيعمله الملف: بيلفّ على **كل جداول public** ويسحب من anon
-- (insert, update, delete, truncate, references, trigger) **بس** على الجداول
-- اللي مفيهاش سياسة كتابة فعلية لـanon (أو للدور public). أي جدول عنده سياسة
-- كتابة لـanon بيتخطى تلقائيًا وبيسيب المنح زي ما هي.
--
-- ليه DO block مش قايمة أسماء: القايمة بتتغير (جداول جديدة بتتضاف)، والقايمة
-- المكتوبة بالإيد بتقدم. الشرط هنا (سياسة كتابة لـanon؟) هو نفسه اللي بيحدد
-- الأمان، فبنشتق القرار منه مباشرة. وكل جدول بيتغير بيطلع في الـNOTICE.
--
-- اللي **مش** بيتمسح: منح SELECT (القراية العامة مقصودة)، وأي منح لـ
-- authenticated و service_role.

do $$
declare
  tbl record;
  has_anon_write_policy boolean;
  locked_count int := 0;
  skipped_count int := 0;
begin
  for tbl in
    select c.relname as name
    from pg_class c
    join pg_namespace n on n.oid = c.relnamespace
    where n.nspname = 'public'
      and c.relkind = 'r'          -- جداول عادية بس (مش views ولا sequences)
    order by c.relname
  loop
    -- هل فيه سياسة كتابة بتخص anon (أو الدور public اللي anon بيورثه)؟
    select exists (
      select 1
      from pg_policies p
      where p.schemaname = 'public'
        and p.tablename = tbl.name
        and p.cmd in ('INSERT', 'UPDATE', 'DELETE', 'ALL')
        and (p.roles && array['anon', 'public']::name[])
    ) into has_anon_write_policy;

    if has_anon_write_policy then
      raise notice 'SKIP  public.%  (عنده سياسة كتابة لـanon — المنح سايبها زي ما هي)', tbl.name;
      skipped_count := skipped_count + 1;
      continue;
    end if;

    execute format(
      'revoke insert, update, delete, truncate, references, trigger on public.%I from anon',
      tbl.name
    );
    raise notice 'LOCK  public.%  (مفيش سياسة كتابة لـanon — اتسحبت منح الكتابة)', tbl.name;
    locked_count := locked_count + 1;
  end loop;

  raise notice 'خلص: % جدول اتقفل، % جدول اتخطى.', locked_count, skipped_count;
end $$;

-- ============================================================
-- الاستثناء المعروف (للتوثيق — الكود فوق بيتعامل معاه تلقائيًا):
--   user_feedback: عنده سياسة anon INSERT، فبيتخطى. لو السياسة دي اتشالت
--   يوم، الفورم هيقف للمستخدم اللي مش مسجل — وده مقصود.
--
-- استعلام تحقق قبل التنفيذ (اقرأه أول، متعدلش حاجة):
--   -- الجداول اللي هتتأثر بالظبط:
--   select p.tablename, p.cmd, p.roles
--   from pg_policies p
--   where p.schemaname='public' and p.cmd in ('INSERT','UPDATE','DELETE','ALL')
--     and (p.roles && array['anon','public']::name[])
--   order by 1;
--
--   -- المنح الحالية لـanon على جداول public:
--   select table_name, string_agg(privilege_type, ', ' order by privilege_type)
--   from information_schema.role_table_grants
--   where grantee='anon' and table_schema='public'
--   group by 1 order by 1;
--
--   -- ⚠️ الأهم: الدوال اللي الزائر بينادي عليها وبتكتب في جداول.
--   -- لو أي واحدة منهم SECURITY INVOKER (مش DEFINER)، سحب منح anon هيكسرها
--   -- للزائر، لأنها بتنفذ بصلاحية اللي بينادي عليها.
--   select p.proname, p.prosecdef as security_definer
--   from pg_proc p join pg_namespace n on n.oid = p.pronamespace
--   where n.nspname='public'
--     and p.proname in (
--       'increment_section_view',        -- بيتنادى من كارت القسم في الرئيسية (زائر)
--       'record_community_event_view',   -- عدّاد مشاهدات الحدث
--       'increment_view_count',          -- عدّاد مشاهدات الفيديو
--       'increment_account_offer_views', -- عدّاد مشاهدات عرض الحساب
--       'get_hero_voting_leaderboard'    -- قراية فقط
--     )
--   order by 1;
--
--   لو أي واحدة طلعت security_definer = false، **متنفذش الملف** قبل ما نقرر:
--   إما نخليها definer، أو نستثني الجدول اللي بتكتب فيه من السحب.
-- ============================================================

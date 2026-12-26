-- 20261226000001_equipment_needs_translation.sql
--
-- وصف المعدة بالعربي (`short_description`) كان بيتكتب بإيد في seed مرة واحدة،
-- والسحب مابيكتبهوش خالص: النص الإنجليزي كان بيتخزن في `source_description`
-- ومابيتحولش للعربي، فكل معدة جديدة كانت بتظهر من غير وصف.
--
-- من هنا ورايح السحب بيترجم الوصف وقت المزامنة. ولو الترجمة فشلت، بينزل النص
-- الإنجليزي نفسه في الحقل العربي — الشاشة بتعرض حاجة بدل ما تبقى فاضية — وبيرفع
-- العلم `needs_translation` عشان تقارير الأدمن تعرف الصفوف اللي محتاجة مراجعة بشرية.
--
-- القيم:
--   false = الوصف عربي حقيقي (أو المعدة مالهاش وصف في المصدر أصلًا).
--   true  = الوصف اللي ظاهر حاليًا هو النص الإنجليزي fallback.

alter table public.equipment
  add column if not exists needs_translation boolean not null default false;

comment on column public.equipment.needs_translation is
  'true = short_description بيحمل النص الإنجليزي fallback لأن الترجمة ماجتش؛ false = عربي حقيقي أو مفيش وصف في المصدر';

create index if not exists equipment_needs_translation_idx
  on public.equipment (needs_translation)
  where needs_translation;

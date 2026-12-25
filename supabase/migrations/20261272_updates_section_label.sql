-- «التحديثات» في الرئيسية بقت «التحديثات والباتشات»: نفس الشاشة ونفس الاسم
-- اللي في «استكشف المزيد» وعنوان الشاشة نفسها. تحديث صفين بس، مفيش أي تشييل
-- (الرجوع: set title_ar = 'التحديثات' where key = 'updates').
update public.home_sections
   set title_ar = 'التحديثات والباتشات', updated_at = now()
 where key in ('updates', 'explore.updates')
   and title_ar <> 'التحديثات والباتشات';

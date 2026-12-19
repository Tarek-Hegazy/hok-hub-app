-- supabase/migrations/20261218130000_carousel_admin_write.sql
--
-- ✅ معتمد من طارق (18 ديسمبر 2026، رسالة 173126120): «ضيف يلا ونفذ».
--
-- اللي بيتعمل: سياسة كتابة واحدة على carousel_items، بنفس نمط الجداول التانية
-- اللي بتشتغل أصلاً (home_sections بـui.edit_sections، ui_strings بـui.edit_strings).
-- قبل كده كان عليه قراية عامة بس، فالكتابة كانت بتترفض بـRLS حتى للأدمن،
-- وكل تعديل كاروسيل كان لازم يعدي على SQL editor.
--
-- وكمان: منع المنح الافتراضية الزايدة على anon/authenticated، وتسليم الكتابة
-- للسياسة بس.
--
-- مش بيتعمل أي حاجة على home_sections و ui_strings: عندهم سياسات كتابة شغالة.

-- ١) اقفل المنح الزايدة
revoke insert, update, delete, truncate, references, trigger
  on public.carousel_items from anon;
revoke truncate, references, trigger
  on public.carousel_items from authenticated;
-- authenticated بيفضل معاه insert/update/delete كمنح، والـRLS هي اللي بتحكم.

-- ٢) سياسة الكتابة (من غير تكرار لو موجودة)
drop policy if exists "carousel write by permission" on public.carousel_items;
create policy "carousel write by permission"
  on public.carousel_items
  for all
  to authenticated
  using (public.has_permission('ui.edit_carousel'))
  with check (public.has_permission('ui.edit_carousel'));

-- للرجوع:
-- drop policy "carousel write by permission" on public.carousel_items;
-- grant insert, update, delete on public.carousel_items to anon;

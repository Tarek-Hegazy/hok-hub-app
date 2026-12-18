-- 20261218233000_user_feedback_data_request.sql
--
-- «اطلب نسخة من بياناتك» (بند ١٧): الزرار في إعدادات الحساب ← تاب الخصوصية
-- بيفتح نموذج بيفتح صف في user_feedback بفئة data_request.
--
-- ✅ **متنفذ على الداتا الحية** بتاريخ 18 ديسمبر 2026 — الزرار شغال.
--
-- الملف ده بيوسّع قيد الفئة على الجدول. القيد الحقيقي على الداتا كان
-- ('contact','suggestion') بس — يعني 'inquiry' و'problem' و'other' اللي
-- التطبيق بيبعتها من زمان (شاشة تواصل معنا + نموذج الاقتراحات) كانت كلها
-- بترجع check violation والرسالة بتضيع من غير ما حد يعرف. القيد دلوقتي بيشمل
-- الست فئات، فالفئات القديمة بقت تتحفظ صح وكمان data_request بقت مسموحة.
--
-- الملف بيشيل أي قيد فئة موجود بالاسم اللي هو عليه فعلاً وبعدين يحط قيد واحد
-- واضح، فلو اتعاد تشغيله مش بيتعارض مع نفسه.

do $$
declare
  v_name text;
begin
  for v_name in
    select conname
    from pg_constraint
    where conrelid = 'public.user_feedback'::regclass
      and contype = 'c'
      and pg_get_constraintdef(oid) ilike '%category%'
  loop
    execute format('alter table public.user_feedback drop constraint %I', v_name);
  end loop;
end $$;

alter table public.user_feedback
  add constraint user_feedback_category_check
  check (category in ('contact', 'suggestion', 'inquiry', 'problem', 'other', 'data_request'));

-- 20261218233000_user_feedback_data_request.sql
--
-- «اطلب نسخة من بياناتك» (بند ١٧): الزرار في إعدادات الحساب ← تاب الخصوصية
-- بيفتح نموذج بيفتح صف في user_feedback بفئة data_request.
--
-- الملف ده بيوسّع قيد الفئة على الجدول. الملف القديم
-- (20261211_v1_profile_feedback_voting.sql) بيقفلها على ('contact','suggestion')
-- بس، والتطبيق بيبعت 'inquiry' و'problem' و'other' من زمان، يعني القيد اللي
-- على الداتا الحقيقية أوسع من اللي في الملف. عشان كده بنشيل أي قيد فئة موجود
-- بالاسم اللي هو موجود فعلاً، وبعدين نحط قيد واحد واضح.
--
-- الحالة: متجهّز، لسه ما اتطبقش. لازم يتشغّل على الداتا الحقيقية قبل ما
-- الزرار يشتغل (من غيره الإدخال بيرجع check violation).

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

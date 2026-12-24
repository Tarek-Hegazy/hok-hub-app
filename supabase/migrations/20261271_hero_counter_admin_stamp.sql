-- 20261271_hero_counter_admin_stamp.sql
--
-- بيفرّق بين تعديل طارق الحقيقي والبذرة القديمة في hero_counter_guides.
--
-- الخلفية: القايمة اللي في الجدول دلوقتي (264 علاقة على 121 بطل) كتبها وكيل قديم
-- كنقطة بداية، ومش تعديلات طارق. القرار (٢٥ ديسمبر): البذرة دي تفضل بأقل سلطة
-- في دمج المواجهات، وأول ما هو يحفظ بطل من لوحة الإدارة، العلاقات بتاعته تتوسم
-- admin_edited_at وتاخد أعلى سلطة من ساعتها.
--
-- من غير العمود ده مفيش طريقة نعرف الصف اللي هو كتبه من الصف اللي اتزرع.

alter table public.hero_counter_guides
  add column if not exists admin_edited_at timestamptz;

comment on column public.hero_counter_guides.admin_edited_at is
  'وقت آخر حفظ لطارق من لوحة الإدارة. null = بذرة قديمة (سلطة أقل من كل المصادر المسحوبة)، مش null = تعديله وبيغلب كل المصادر.';

comment on table public.hero_counter_guides is
  'نصايح اللعب ضد البطل + قايمة مين يغلبه. القايمة بتتقرا في دمج المواجهات (sync/hero_matchups.py): admin_edited_at متسجل = سلطة عليا، null = بذرة بأقل سلطة.';

-- شرائح الكاروسيل بقت من قاعدة البيانات، فمحتاجة الحقول اللي الأدمن بيكتبها
-- بنفسه: سطور النص (bullets) ومكان الزرار على الصورة بالنسبة المئوية.
--
-- button_x / button_y هما ركن الزرار الأعلى الشمال، نسبة من عرض/طول الكارت.
-- الافتراضي 4% / 77% = تحت الشمال زي التصميم المعتمد.

alter table public.carousel_items
  add column if not exists bullets text[] not null default '{}',
  add column if not exists button_x numeric(5,2) not null default 4,
  add column if not exists button_y numeric(5,2) not null default 77,
  -- علامة إن الشريحة اتألفت من المحرر الجديد (صورة + زرار بمكانه).
  -- الرئيسية بتعرض صفوف design_version >= 1 بس، والصفوف القديمة بتسيب
  -- الشرائح المصمّمة زي ما هي لحد ما تتألف من جديد.
  add column if not exists design_version smallint not null default 0;

comment on column public.carousel_items.bullets is 'سطور قصيرة تحت العنوان، كل سطر في عنصر';
comment on column public.carousel_items.button_x is 'مكان الزرار الأفقي % من عرض الكارت (ركن أعلى شمال)';
comment on column public.carousel_items.button_y is 'مكان الزرار الرأسي % من طول الكارت (ركن أعلى شمال)';

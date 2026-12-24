-- تصنيف التعويذات: عمود في جدول spells بيتظبط من لوحة الإدارة (شاشة «تصنيف التعويذات»)،
-- وشاشة التعويذات بتتقسم مجموعات على أساسه. (24 ديسمبر)

alter table public.spells add column if not exists category text;

alter table public.spells drop constraint if exists spells_category_check;
alter table public.spells add constraint spells_category_check
  check (category is null or category in ('attack', 'defense', 'control', 'support'));

comment on column public.spells.category is
  'تصنيف التعويذة: attack / defense / control / support — بيتغيّر من لوحة الإدارة، وnull يعني غير مصنف.';

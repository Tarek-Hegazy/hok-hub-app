-- أقسام «استكشف الأقسام» في الرئيسية: ظهور/إخفاء وترتيب يدوي من لوحة الأدمن.
-- القراية للكل، والكتابة لصاحب ui.edit_sections بس.

create table if not exists public.home_sections (
  key text primary key,
  title_ar text not null,
  subtitle_ar text,
  route text not null,
  sort_order integer not null default 0,
  is_visible boolean not null default true,
  updated_at timestamptz not null default now()
);

alter table public.home_sections enable row level security;

grant select on public.home_sections to anon, authenticated;
grant insert, update, delete on public.home_sections to authenticated;

drop policy if exists home_sections_read on public.home_sections;
create policy home_sections_read on public.home_sections
  for select using (true);

drop policy if exists home_sections_write on public.home_sections;
create policy home_sections_write on public.home_sections
  for all to authenticated
  using (public.has_permission('ui.edit_sections'))
  with check (public.has_permission('ui.edit_sections'));

-- نفس ترتيب وشكل الرئيسية الحالي: الأبطال والمعدات ظاهرين، والباقي مخفي
-- لحد ما طارق يشغّل اللي عايزه.
insert into public.home_sections (key, title_ar, subtitle_ar, route, sort_order, is_visible) values
  ('heroes',  'الأبطال',        'تعرف على جميع الأبطال', 'HeroesList',  10, true),
  ('items',   'المعدات',        'ابنِ أقوى العتاد',      'ItemsList',   20, true),
  ('spells',  'التعويذات',      'اختر تعويذتك المثالية', 'SpellsList',  30, false),
  ('emblems', 'الأركانا',       'خصص قدراتك',            'EmblemsList', 40, false),
  ('updates', 'التحديثات',      'جديد الموسم',           'Updates',     50, false),
  ('vote',    'تصويت الأبطال',  'صوّت لأبطالك',          'HeroRanking', 60, false)
on conflict (key) do nothing;

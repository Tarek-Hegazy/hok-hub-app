-- مرحلة «التحكم الشامل»: صفوف إضافية للأقسام + جدول نصوص الواجهة.

alter table public.home_sections
  add column if not exists scope text not null default 'home',
  add column if not exists row text not null default 'tiles';

insert into public.home_sections (key,title_ar,subtitle_ar,route,sort_order,is_visible,scope,row) values
  ('tier',   'تير ليست',        null,'TierList',    10,true,'home','tools'),
  ('codes',  'أكواد الاسترداد', null,'RedeemCodes', 20,true,'home','tools'),
  ('compare','قارن البيلد',     null,'BuildCompare',30,true,'home','tools')
on conflict (key) do nothing;

insert into public.home_sections (key,title_ar,subtitle_ar,route,sort_order,is_visible,scope,row)
select 'explore.'||key, title_ar, subtitle_ar, route, sort_order, true, 'explore', 'tiles'
from public.home_sections where scope='home' and row='tiles'
on conflict (key) do nothing;

create table if not exists public.ui_strings (
  key text primary key,
  value_ar text not null,
  scope text not null default 'ui',
  updated_at timestamptz not null default now()
);
alter table public.ui_strings enable row level security;
grant select on public.ui_strings to anon, authenticated;
grant insert, update, delete on public.ui_strings to authenticated;

drop policy if exists ui_strings_read on public.ui_strings;
create policy ui_strings_read on public.ui_strings for select using (true);

drop policy if exists ui_strings_write on public.ui_strings;
create policy ui_strings_write on public.ui_strings for all to authenticated
  using (public.has_permission('ui.edit_strings'))
  with check (public.has_permission('ui.edit_strings'));

insert into public.ui_strings (key,value_ar,scope) values
  ('tab.home','الرئيسية','tabs'),
  ('tab.events','الأحداث','tabs'),
  ('tab.teams','الفرق','tabs'),
  ('tab.charge','الشحن','tabs'),
  ('tab.profile','الحساب','tabs'),
  ('home.sections_title','استكشف الأقسام','home'),
  ('home.sections_sub','كل ما تحتاجه للاحتراف','home'),
  ('home.more_button','عرض المزيد','home'),
  ('explore.title','استكشف المزيد','screens'),
  ('explore.sub','كل حاجة في التطبيق','screens'),
  ('screen.heroes.title','الأبطال','screens'),
  ('screen.items.title','المعدات','screens'),
  ('screen.spells.title','التعويذات','screens'),
  ('screen.emblems.title','الأركانا','screens'),
  ('screen.tier.title','تير ليست','screens'),
  ('hero.tab.overview','نظرة عامة','hero'),
  ('hero.tab.gameplay','أسلوب اللعب','hero'),
  ('hero.tab.matchups','المواجهات','hero'),
  ('profile.about','عن التطبيق','profile'),
  ('profile.contact','تواصل معنا','profile'),
  ('profile.privacy','سياسة الخصوصية','profile'),
  ('profile.terms','الشروط والأحكام','profile')
on conflict (key) do nothing;

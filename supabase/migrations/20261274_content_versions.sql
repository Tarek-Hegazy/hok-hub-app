-- 20261274_content_versions.sql
--
-- جدول نسخ واحد لكل جداول المحتوى: التطبيق بيسأل طلب واحد صغير بدل ما يسأل
-- كل جدول لوحده «في تغيير؟».
--
-- ليه: الفتحة الواحدة كانت بتعمل فحص إصدار لكل جدول (٩-١٢ طلب صغير) + ٧ جداول
-- مفيش عليها trigger بيحرّك updated_at فبتتنزّل كاملة كل فتحة. النسخة الموحّدة
-- بتخلّي الفتحة الهادية = طلب واحد، وبتقول للتطبيق أنهي جدول اتغيّر بالظبط
-- عشان ينزّل الصفوف المتغيرة بس (delta).
--
-- الشكل: صف لكل جدول فيه version (بيزيد مع أي INSERT/UPDATE/DELETE) و
-- rows_count (بيزيد/بيقل مع الإضافة/الحذف) — العدّاد هو اللي بيخلّي التطبيق
-- يعرف إن فيه صف اتشال، فيعمل استبدال كامل بدل ما الصف المحذوف يفضل على الجهاز.
--
-- القراءة عامة (anon) لأن التطبيق بيقراها من غير تسجيل دخول؛ الكتابة من الـ
-- triggers بس (security definer) ومفيش policy للكتابة.

create table if not exists public.content_versions (
  table_name text primary key,
  version bigint not null default 0,
  rows_count integer not null default 0,
  updated_at timestamptz not null default now()
);

alter table public.content_versions enable row level security;

drop policy if exists content_versions_read on public.content_versions;
create policy content_versions_read on public.content_versions
  for select using (true);

grant select on public.content_versions to anon, authenticated;
revoke insert, update, delete on public.content_versions from anon, authenticated;

-- app_promotions كان الجدول الوحيد من غير updated_at، فماكانش ينفع يتعامل
-- بالبصمة. العمود الجديد بيتملا بالقيمة الافتراضية للصفوف الموجودة، ومفيش أي
-- تعديل على بيانات موجودة.
alter table public.app_promotions
  add column if not exists updated_at timestamptz not null default now();

-- الجداول اللي كان ناقصها trigger بيحرّك updated_at: من غير كده أي تعديل من
-- لوحة الأدمن ماكانش بيبان في البصمة، وكان التطبيق بينزّلها كاملة كل فتحة
-- كتحوّط. الدالة set_updated_at موجودة أصلاً (نفس اللي على الأبطال والمعدات).
do $$
declare
  t text;
begin
  foreach t in array array[
    'hok_feed', 'hok_ranks', 'redeem_codes', 'home_sections',
    'ui_strings', 'app_settings', 'hero_content_overrides', 'app_promotions'
  ]
  loop
    execute format('drop trigger if exists trg_content_updated_at on public.%I', t);
    execute format(
      'create trigger trg_content_updated_at before update on public.%I '
      'for each row execute function public.set_updated_at()', t);
  end loop;
end $$;

-- الدالة اللي بتزوّد رقم النسخة. security definer عشان الكتابة من التطبيق
-- (anon/authenticated) تعدّي على الجدول من غير ما نفتح له policy كتابة.
create or replace function public.bump_content_version()
returns trigger
language plpgsql
security definer
set search_path = public
as $fn$
begin
  if tg_op = 'INSERT' then
    insert into public.content_versions (table_name, version, rows_count, updated_at)
    values (tg_table_name, 1, 1, now())
    on conflict (table_name) do update
      set version = content_versions.version + 1,
          rows_count = content_versions.rows_count + 1,
          updated_at = now();
  elsif tg_op = 'UPDATE' then
    insert into public.content_versions (table_name, version, rows_count, updated_at)
    values (tg_table_name, 1, 0, now())
    on conflict (table_name) do update
      set version = content_versions.version + 1,
          updated_at = now();
  else
    insert into public.content_versions (table_name, version, rows_count, updated_at)
    values (tg_table_name, 1, 0, now())
    on conflict (table_name) do update
      set version = content_versions.version + 1,
          rows_count = greatest(content_versions.rows_count - 1, 0),
          updated_at = now();
  end if;
  return null;
end;
$fn$;

revoke all on function public.bump_content_version() from public, anon, authenticated;

-- العدّاد الحالي لكل جدول، عشان أول قراءة من التطبيق تقارن صح. الأرقام دي
-- بتتقرا من الجداول نفسها (قراءة بس)، ومفيش أي صف فيها بيتغير.
insert into public.content_versions (table_name, version, rows_count, updated_at)
select
  t,
  0,
  coalesce(
    (xpath('/row/c/text()', query_to_xml(format('select count(*) as c from public.%I', t), false, true, '')))[1]::text::int,
    0
  ),
  now()
from unnest(array[
  'heroes', 'equipment', 'spells', 'talents', 'emblems', 'sections',
  'carousel_items', 'hok_feed', 'hok_ranks', 'redeem_codes', 'home_sections',
  'ui_strings', 'app_settings', 'app_promotions', 'hero_content_overrides'
]) as t
on conflict (table_name) do update set rows_count = excluded.rows_count;

-- ربط الزيادة بكل جدول محتوى.
do $$
declare
  t text;
begin
  foreach t in array array[
    'heroes', 'equipment', 'spells', 'talents', 'emblems', 'sections',
    'carousel_items', 'hok_feed', 'hok_ranks', 'redeem_codes', 'home_sections',
    'ui_strings', 'app_settings', 'app_promotions', 'hero_content_overrides'
  ]
  loop
    execute format('drop trigger if exists trg_content_version on public.%I', t);
    execute format(
      'create trigger trg_content_version after insert or update or delete on public.%I '
      'for each row execute function public.bump_content_version()', t);
  end loop;
end $$;

-- التراجع (rollback): كل حاجة هنا مضافة، والرجوع آمن:
--   do $$ declare t text; begin
--     foreach t in array array['heroes','equipment','spells','talents','emblems','sections',
--       'carousel_items','hok_feed','hok_ranks','redeem_codes','home_sections','ui_strings',
--       'app_settings','app_promotions','hero_content_overrides'] loop
--       execute format('drop trigger if exists trg_content_version on public.%I', t);
--       execute format('drop trigger if exists trg_content_updated_at on public.%I', t);
--     end loop; end $$;
--   drop function if exists public.bump_content_version();
--   drop table if exists public.content_versions;
-- (عمود app_promotions.updated_at بيتسيب مكانه: شيله مش لازم وأي شيل للأعمدة
--  مخاطرة مش مستحقة.)

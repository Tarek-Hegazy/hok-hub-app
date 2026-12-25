-- 20261225000003_patch_changes.sql
--
-- تعديلات الباتش نوتس كانت بتتحفظ في ملفات JSON بس، والتطبيق كان بيحاول
-- يخمّن البطل واسم المهارة وأيقونتها وقت العرض. أي صف مش لاقي بطله (زي
-- «Flowborn (All)» في الموسم ١٦) كان بيطلع من غير اسم عربي ومن غير صورة.
--
-- الجدول ده بيخزّن الصف بعد ما السحب يكمّله من كتالوج الأبطال: البطل، اسمه
-- العربي، صورته، اسم المهارة العربي، وأيقونتها — فالقراءة بقت من الداتا
-- الجاهزة مش من تخمين وقت العرض.
--
-- ملاحظة: `hero_id` بيفضل NULL في التعديل العام على كل نسخ بطل («(All)»)،
-- وفي الحالة دي `hero_family` و`hero_name_ar` و`portrait_url` هي اللي بتعرّفه.

create table if not exists public.patch_changes (
  id text primary key,
  season integer not null,
  season_name text,
  update_date date,
  hero_slug text,
  hero_id text,
  hero_family text,
  hero_name_en text,
  hero_name_ar text,
  portrait_url text,
  kind text,
  kind_label_en text,
  skill_label text,
  skill_no integer,
  skill_order integer,
  skill_name_en text,
  skill_name_ar text,
  skill_icon_url text,
  field_en text,
  before_value text,
  after_value text,
  direction text,
  note_en text,
  is_new boolean not null default false,
  source_content_id text,
  source_url text,
  updated_at timestamptz not null default now()
);

create index if not exists patch_changes_season_idx on public.patch_changes (season, update_date desc);

alter table public.patch_changes enable row level security;

drop policy if exists patch_changes_read on public.patch_changes;
create policy patch_changes_read on public.patch_changes
  for select to anon, authenticated using (true);

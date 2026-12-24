-- 20261224000000_game_data_source_columns.sql
--
-- أعمدة ربط بيانات المعدات والأركانا والتعويذات بمصدرها (HOKMeta / HubGame)،
-- اللي بيستخدمها `sync/sync_game_data.py`.
--
-- الفكرة: كل صف بيتعرف على مصدره بالـid الرقمي بتاع اللعبة (`source_id`)، مش
-- بالاسم — عشان إعادة تسمية معدة (Winter → Amble - Winter) تعدّل نفس الصف
-- بدل ما تعمل صف تاني.
--
-- `source_hash`: بصمة بيانات المصدر للصف. لو البصمة مطابقة، السحب بيتخطى الصف
-- من غير أي UPDATE — فإعادة التشغيل مابتغيّرش `updated_at`، والبصمة اللي
-- التطبيق بيقراها (`count:max(updated_at)`) مابتتحركش.
--
-- `source_synced_at`: آخر مرة المصدر اتفق فيها مع الصف ده.
--
-- الأعمدة كلها nullable، فإضافتها مابتلمسش أي صف موجود ومابتحركش updated_at.

alter table public.equipment add column if not exists source_id text;
alter table public.equipment add column if not exists source_synced_at timestamptz;
alter table public.equipment add column if not exists source_hash text;

alter table public.talents add column if not exists source_id text;
alter table public.talents add column if not exists source_synced_at timestamptz;
alter table public.talents add column if not exists source_hash text;

alter table public.spells add column if not exists source_id text;
alter table public.spells add column if not exists source_synced_at timestamptz;
alter table public.spells add column if not exists source_hash text;

create unique index if not exists equipment_source_id_key
  on public.equipment (source_id) where source_id is not null;

create unique index if not exists talents_source_id_key
  on public.talents (source_id) where source_id is not null;

create unique index if not exists spells_source_id_key
  on public.spells (source_id) where source_id is not null;

comment on column public.equipment.source_id is 'id المعدة في اللعبة (نفس id المصدر العالمي) — مفتاح المزامنة';
comment on column public.equipment.source_hash is 'بصمة بيانات المصدر: مطابقة = مفيش كتابة في إعادة التشغيل';
comment on column public.equipment.source_synced_at is 'آخر مرة المصدر اتفق مع الصف';
comment on column public.talents.source_id is 'id الأركانا في اللعبة (1503 = Inheritance)';
comment on column public.talents.source_hash is 'بصمة بيانات المصدر للأركانا';
comment on column public.talents.source_synced_at is 'آخر مرة المصدر اتفق مع الأركانا';
comment on column public.spells.source_id is 'id التعويذة في اللعبة (80104 = Smite)';
comment on column public.spells.source_hash is 'بصمة بيانات المصدر للتعويذة';
comment on column public.spells.source_synced_at is 'آخر مرة المصدر اتفق مع التعويذة';

-- النص الخام اللي المصدر رجّعه للمعدة (إنجليزي). منفصل عن
-- `short_description` اللي بيفضل نص عربي تحريري بيتكتب بالإيد.
alter table public.equipment add column if not exists source_description text;

comment on column public.equipment.source_description is 'نص المصدر الخام للمعدة (إنجليزي) — للرجوع، مش بيتعرض زي ما هو';

-- 20261276 — تحويل روابط صور الكاروسيل لكلاود فلير (دفعة ١ من ٥)
-- قابل للرجوع: كل قيمة قديمة بتتحفظ في public.image_url_backup قبل التحديث.

create table if not exists public.image_url_backup (
  id bigserial primary key,
  tbl text not null,
  col text not null,
  row_id text not null,
  old_value text,
  new_value text,
  batch text not null,
  backed_up_at timestamptz not null default now()
);
create index if not exists image_url_backup_lookup on public.image_url_backup (tbl, col, batch, row_id);

begin;

insert into public.image_url_backup (tbl, col, row_id, old_value, new_value, batch)
select 'carousel_items', 'image_url', t.id::text, t.image_url,
       'https://hokhub-images.tarek95506.workers.dev/carousel/' || v.f
from public.carousel_items t
join (values
  ('351b1c14-4ab6-4da0-a688-bc1dc9b1cd82', '128eaaa3-6c65-4ffc-ae0e-90a41e313a02.webp'),
  ('4862d2ec-e3f2-4638-a3cb-cab86ad2744d', 'slide3_community.webp'),
  ('48e0d48b-c6a5-4997-ba21-6a0a54f2a7b4', 'slide2_vote.webp'),
  ('79130978-e75e-4091-ac0f-9ec317a95747', 'slide1_updates_v2.webp'),
  ('c1a7f3b2-4d51-4f7a-9e21-6b8d0f17a001', 'season17-formless-slide-v2.webp')
) as v(id, f) on v.id = t.id::text
where not exists (
  select 1 from public.image_url_backup b
  where b.tbl='carousel_items' and b.col='image_url' and b.batch='carousel' and b.row_id = t.id::text
);

update public.carousel_items t
set image_url = b.new_value
from public.image_url_backup b
where b.tbl='carousel_items' and b.col='image_url' and b.batch='carousel'
  and b.row_id = t.id::text;

commit;

select count(*) as backed_up from public.image_url_backup where batch='carousel';
select id, image_url from public.carousel_items order by id;

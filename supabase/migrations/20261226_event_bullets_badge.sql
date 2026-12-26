-- 20261226_event_bullets_badge.sql
--
-- بوستات المجتمع بقت بتتكتب من لوحة الإدارة بنقاط قصيرة وشارة حرّة، بدل وصف
-- طويل وشارة «إعلان رسمي» الوحيدة اللي كانت مربوطة بـis_official.

alter table public.community_events add column if not exists bullets text[];
alter table public.community_events add column if not exists badge_label text;

comment on column public.community_events.bullets is 'نقاط قصيرة بتتعرض تحت عنوان البوست.';
comment on column public.community_events.badge_label is 'شارة حرّة (جديد / موسمي …) — مستقلة عن is_official.';

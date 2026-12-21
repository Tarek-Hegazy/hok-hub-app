-- 2026-12-21: صور WebP داخلية + كاش بإصدار
--
-- لكل جدول فيه صور: عمودين جداد
--   *_webp_url : اللينك الداخلي في bucket images (اسم الملف فيه هاش المحتوى)
--   *_hash     : أول 8 حروف من sha256 للمحتوى الأصلي — بيتغيّر لما الصورة تتغيّر
-- الأعمدة القديمة (image_url / full_image_url / icon_url) تفضل زي ما هي وتشتغل
-- كـfallback لأي صف لسه ما اتعملهوش migration.
--
-- آمن يتنفّذ أكتر من مرة (IF NOT EXISTS).

alter table public.heroes
  add column if not exists image_webp_url text,
  add column if not exists full_image_webp_url text,
  add column if not exists image_hash text,
  add column if not exists full_image_hash text;

alter table public.equipment
  add column if not exists image_webp_url text,
  add column if not exists image_hash text;

alter table public.spells
  add column if not exists image_webp_url text,
  add column if not exists image_hash text;

alter table public.emblems
  add column if not exists icon_webp_url text,
  add column if not exists icon_hash text;

alter table public.talents
  add column if not exists icon_webp_url text,
  add column if not exists icon_hash text;

alter table public.carousel_items
  add column if not exists image_webp_url text,
  add column if not exists image_hash text;

alter table public.sections
  add column if not exists image_webp_url text,
  add column if not exists image_hash text;

alter table public.account_offers
  add column if not exists cover_webp_url text,
  add column if not exists cover_hash text;

-- فهارس على الهاش مش محتاجة: البحث دايمًا بالـid.

-- ملاحظة: bucket اسمه images بيتعمل من الـAPI (public, cache-control 1 سنة)
-- لأن insert في storage.buckets مباشرة بيتخطى إعدادات الـstorage API.

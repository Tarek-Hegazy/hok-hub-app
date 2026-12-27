-- رجوع أي دفعة: غيّر قيمة :batch لاسم الدفعة (carousel / emblems / equipment / heroes / skills)
-- أو خليها من غير شرط عشان ترجع كل الدفعات مرة واحدة.

begin;

update public.carousel_items t set image_url = b.old_value
from public.image_url_backup b
where b.tbl='carousel_items' and b.col='image_url' and b.batch='carousel' and b.row_id = t.id::text;

commit;

select count(*) as remaining_new_links from public.image_url_backup b
where b.tbl='carousel_items' and exists (
  select 1 from public.carousel_items t where t.id::text=b.row_id and t.image_url = b.new_value
);

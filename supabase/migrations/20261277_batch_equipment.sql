insert into public.image_url_backup (tbl,col,row_id,old_value,new_value,batch)
select 'equipment','image_webp_url',t.id::text,t.image_webp_url, replace(t.image_webp_url,'https://tyfarmbivssjluzjaubn.supabase.co/storage/v1/object/public/images/','https://hokhub-images.tarek95506.workers.dev/'),'equipment'
from public.equipment t where t.image_webp_url like 'https://tyfarmbivssjluzjaubn.supabase.co/storage/v1/object/public/images/%'
and not exists (select 1 from public.image_url_backup b where b.tbl='equipment' and b.col='image_webp_url' and b.batch='equipment' and b.row_id=t.id::text);
update public.equipment t set image_webp_url=b.new_value from public.image_url_backup b
 where b.tbl='equipment' and b.col='image_webp_url' and b.batch='equipment' and b.row_id=t.id::text;
select 'equipment.image_webp_url' as target, count(*) filter (where image_webp_url like 'https://hokhub-images%') as on_cf, count(*) filter (where image_webp_url like '%supabase.co%') as on_supabase from public.equipment;

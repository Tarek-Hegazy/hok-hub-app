insert into public.image_url_backup (tbl,col,row_id,old_value,new_value,batch)
select 'spells','image_webp_url',t.id::text,t.image_webp_url, replace(t.image_webp_url,'https://tyfarmbivssjluzjaubn.supabase.co/storage/v1/object/public/images/','https://hokhub-images.tarek95506.workers.dev/'),'spells'
from public.spells t where t.image_webp_url like 'https://tyfarmbivssjluzjaubn.supabase.co/storage/v1/object/public/images/%'
and not exists (select 1 from public.image_url_backup b where b.tbl='spells' and b.col='image_webp_url' and b.batch='spells' and b.row_id=t.id::text);
update public.spells t set image_webp_url=b.new_value from public.image_url_backup b
 where b.tbl='spells' and b.col='image_webp_url' and b.batch='spells' and b.row_id=t.id::text;
select 'spells.image_webp_url' as target, count(*) filter (where image_webp_url like 'https://hokhub-images%') as on_cf, count(*) filter (where image_webp_url like '%supabase.co%') as on_supabase from public.spells;

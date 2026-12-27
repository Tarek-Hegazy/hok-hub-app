insert into public.image_url_backup (tbl,col,row_id,old_value,new_value,batch)
select 'emblems','icon_webp_url',t.id::text,t.icon_webp_url, replace(t.icon_webp_url,'https://tyfarmbivssjluzjaubn.supabase.co/storage/v1/object/public/images/','https://hokhub-images.tarek95506.workers.dev/'),'emblems'
from public.emblems t where t.icon_webp_url like 'https://tyfarmbivssjluzjaubn.supabase.co/storage/v1/object/public/images/%'
and not exists (select 1 from public.image_url_backup b where b.tbl='emblems' and b.col='icon_webp_url' and b.batch='emblems' and b.row_id=t.id::text);
update public.emblems t set icon_webp_url=b.new_value from public.image_url_backup b
 where b.tbl='emblems' and b.col='icon_webp_url' and b.batch='emblems' and b.row_id=t.id::text;
select 'emblems.icon_webp_url' as target, count(*) filter (where icon_webp_url like 'https://hokhub-images%') as on_cf, count(*) filter (where icon_webp_url like '%supabase.co%') as on_supabase from public.emblems;

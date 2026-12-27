insert into public.image_url_backup (tbl,col,row_id,old_value,new_value,batch)
select 'heroes','full_image_webp_url',t.id::text,t.full_image_webp_url, replace(t.full_image_webp_url,'https://tyfarmbivssjluzjaubn.supabase.co/storage/v1/object/public/images/','https://hokhub-images.tarek95506.workers.dev/'),'heroes_full'
from public.heroes t where t.full_image_webp_url like 'https://tyfarmbivssjluzjaubn.supabase.co/storage/v1/object/public/images/%'
and not exists (select 1 from public.image_url_backup b where b.tbl='heroes' and b.col='full_image_webp_url' and b.batch='heroes_full' and b.row_id=t.id::text);
update public.heroes t set full_image_webp_url=b.new_value from public.image_url_backup b
 where b.tbl='heroes' and b.col='full_image_webp_url' and b.batch='heroes_full' and b.row_id=t.id::text;
select 'heroes.full_image_webp_url' as target, count(*) filter (where full_image_webp_url like 'https://hokhub-images%') as on_cf, count(*) filter (where full_image_webp_url like '%supabase.co%') as on_supabase from public.heroes;

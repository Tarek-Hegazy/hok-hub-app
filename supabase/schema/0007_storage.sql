-- 0007_storage.sql — كل bucket بإعداداته (public/private، حد الحجم، mime).
-- سياسات storage.objects موجودة في 0005_rls_policies.sql.
-- ملاحظة: الملفات نفسها مش متصدّرة — لازم تترفع تاني أو تترجع من باك أب.

insert into storage.buckets (id,name,public,file_size_limit,allowed_mime_types) values ('account-images','account-images',true,2097152,'{image/jpeg,image/png,image/webp,image/heic,image/heif}') on conflict (id) do nothing;
insert into storage.buckets (id,name,public,file_size_limit,allowed_mime_types) values ('avatars','avatars',true,5242880,'{image/jpeg,image/png,image/webp,image/heic,image/heif}') on conflict (id) do nothing;
insert into storage.buckets (id,name,public,file_size_limit,allowed_mime_types) values ('community-posts','community-posts',true,10485760,'{image/jpeg,image/png,image/webp,image/heic,image/heif}') on conflict (id) do nothing;
insert into storage.buckets (id,name,public,file_size_limit,allowed_mime_types) values ('error-shots','error-shots',false,5242880,'{image/*}') on conflict (id) do nothing;
insert into storage.buckets (id,name,public,file_size_limit,allowed_mime_types) values ('feedback-images','feedback-images',false,5242880,'{image/*}') on conflict (id) do nothing;
insert into storage.buckets (id,name,public,file_size_limit,allowed_mime_types) values ('offer-images','offer-images',true,10485760,'{image/jpeg,image/png,image/webp,image/heic,image/heif}') on conflict (id) do nothing;

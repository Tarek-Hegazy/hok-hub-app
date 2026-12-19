-- supabase/schema/0011_feedback_image_cleanup.sql
--
-- صور «يتيمة»: الرفع نجح بس الصف في user_feedback ما اتكتبش (الشبكة قطعت،
-- أو الـinsert اترفض). التطبيق بيمسح الصورة فورًا لو الـinsert فشل، لكن ده
-- مش مضمون لو التطبيق نفسه قفل. الدالة دي بترجّع المسارات اللي مالهاش صف
-- عشان تمسح دوريًا (زي app_errors).
--
-- الاستخدام: select public.admin_list_orphan_feedback_images();
-- وبعدها: storage.objects بيتشال من الباكت بنفس المسارات (أو من التطبيق في
-- شاشة الأدمن). مفيش أي حذف تلقائي هنا — الدالة بتقرأ بس.

create or replace function public.admin_list_orphan_feedback_images()
returns text[]
language plpgsql
security definer
set search_path to 'public'
as $function$
declare
  v_paths text[];
begin
  if not (public.is_app_admin() or public.is_community_admin()) then
    raise exception 'admin only' using errcode = '42501';
  end if;

  select coalesce(array_agg(o.name order by o.name), '{}'::text[])
    into v_paths
    from storage.objects o
   where o.bucket_id = 'feedback-images'
     and not exists (
       select 1 from public.user_feedback f where f.image_path = o.name
     );

  return v_paths;
end;
$function$;

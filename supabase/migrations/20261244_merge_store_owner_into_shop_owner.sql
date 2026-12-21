-- دمج نوع صاحب المتجر في نوع واحد: SHOP_OWNER
-- طارق 21 ديسمبر: «صاحب المتجر» يبقى نوع واحد بس، سيب SHOP_OWNER وشيل STORE_OWNER.
-- مفيش أي مستخدم كان على STORE_OWNER وقت التنفيذ، بس النقل مكتوب عشان لو
-- النسخة اللي عليها التنفيذ فيها حد قديم، مايفقدش صلاحياته.

-- ١) نقل أي مستخدم على STORE_OWNER إلى SHOP_OWNER
-- account_type عمود enum (app_role) ومفيهوش STORE_OWNER أصلًا، فالنقل ده
-- احتياطي بحت ومكتوب بـ cast للنص عشان مايفشلش لو النسخة فيها قيمة غريبة.
update public.profiles
set account_type = 'SHOP_OWNER'::app_role
where upper(btrim(account_type::text)) = 'STORE_OWNER';

-- ٢) نقل أي صلاحية مفعّلة من STORE_OWNER إلى SHOP_OWNER قبل الحذف
insert into public.account_type_permissions (account_type, permission_key, enabled)
select 'SHOP_OWNER', s.permission_key, true
from public.account_type_permissions s
where upper(btrim(s.account_type)) = 'STORE_OWNER'
  and s.enabled = true
  and not exists (
    select 1 from public.account_type_permissions t
    where upper(btrim(t.account_type)) = 'SHOP_OWNER'
      and t.permission_key = s.permission_key
      and t.enabled = true
  );

-- ٣) حذف صفوف STORE_OWNER من الصلاحيات والألوان
delete from public.account_type_permissions
where upper(btrim(account_type)) = 'STORE_OWNER';

delete from public.account_type_styles
where upper(btrim(account_type)) = 'STORE_OWNER';

-- ٤) تصحيح الأسماء الإنجليزية المبنية على القيمة القديمة
update public.account_type_styles
set label_en = 'Shop Owner'
where upper(btrim(account_type)) = 'SHOP_OWNER'
  and (label_en is null or btrim(label_en) = '');

-- توسيع كتالوج الصلاحيات + حسم المفاتيح المكررة.
insert into public.permissions_catalog (key, label_ar, description_ar, category, sort_order) values
 ('items.edit','تعديل المعدات','إضافة وتعديل بيانات المعدات (الاسم، الصورة، الخصائص)','content',30),
 ('emblems.edit','تعديل الأركانا','إضافة وتعديل الأركانا وأوصافها','content',31),
 ('spells.edit','تعديل التعويذات','إضافة وتعديل التعويذات واستخداماتها','content',32),
 ('events.manage','إدارة الأحداث','إنشاء وتعديل وحذف أحداث المجتمع','community',33),
 ('tournaments.manage','إدارة البطولات والبث المباشر','التحكم في البطولة والبث المباشر وتشغيل البث','community',34),
 ('app_errors.view','سجل الأخطاء','مراجعة أخطاء التطبيق وحذفها','community',35),
 ('users.view','عرض المستخدمين','البحث في المستخدمين وفتح بياناتهم بدون تعديل','admin',36),
 ('codes.manage','إدارة أكواد الاسترداد','إضافة أكواد الاسترداد وتعديلها وحذفها','admin',37),
 ('teams.manage','إدارة الفرق','تعديل الفرق وطرد الأعضاء وحل الفرق','admin',38),
 ('shop.offers.manage','إدارة عروض الشحن','مراجعة عروض الشحن من أصحاب المتاجر وحذف المخالف','shop',39),
 ('shop.accounts.manage','إدارة عروض الحسابات','مراجعة عروض الحسابات المعروضة وحذف المخالف','shop',40),
 ('shop.payment_options.manage','إدارة وسائل الدفع','إضافة وتعديل وسائل الدفع الظاهرة في المتجر','shop',41)
on conflict (key) do update set label_ar=excluded.label_ar, description_ar=excluded.description_ar, category=excluded.category, sort_order=excluded.sort_order;

-- المكرر: ui.edit_* هو الرسمي (موافقة طارق).
delete from public.permissions_catalog where key in ('carousel.edit','tierlist.edit','sections.edit');
update public.permissions_catalog set key='ui.edit_heroes' where key='heroes.edit'
  and not exists (select 1 from public.permissions_catalog where key='ui.edit_heroes');

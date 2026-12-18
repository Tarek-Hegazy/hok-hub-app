-- سطر أسفل «استكشف المزيد» بدل بلوك «اللعبة» الفاضي، وقابل للتعديل من نصوص الواجهة.
insert into public.ui_strings (key, value_ar, scope) values
  ('explore.more_soon', 'سيتم إضافة المزيد مع الوقت', 'screens')
on conflict (key) do nothing;

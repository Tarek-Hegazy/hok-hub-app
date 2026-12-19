-- إعدادات نصية بسيطة يقدر الأدمن يغيّرها من التطبيق بدل ما تكون ثابتة في الكود
-- (أول استخدام: عنوان وسطر بانر «الشاشة الحرّة» في الرئيسية).
-- مفتاح/قيمة نصية، والقراية للكل والكتابة للأدمن بس.

create table if not exists public.app_settings (
  key text primary key,
  value text,
  updated_at timestamptz not null default now()
);

comment on column public.app_settings.key is 'مفتاح الإعداد، مثال: free_screen.banner_title';
comment on column public.app_settings.value is 'القيمة النصية اللي التطبيق بيعرضها';

alter table public.app_settings enable row level security;

drop policy if exists app_settings_read on public.app_settings;
create policy app_settings_read on public.app_settings
  for select using (true);

drop policy if exists app_settings_admin_write on public.app_settings;
create policy app_settings_admin_write on public.app_settings
  for all to authenticated
  using (public.is_community_admin())
  with check (public.is_community_admin());

revoke all on public.app_settings from public, anon, authenticated;
grant select on public.app_settings to anon, authenticated;
grant insert, update, delete on public.app_settings to authenticated;
grant all on public.app_settings to service_role;

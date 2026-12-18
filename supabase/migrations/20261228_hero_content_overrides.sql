-- تعديلات نصوص الأبطال: كل صف = حقل واحد في بطل واحد، بيتقرا فوق القيمة
-- الأصلية في جدول heroes. مسح الصف بيرجّع النص الأصلي زي ما كان، والأصل
-- نفسه ما بيتلمسش.

create table if not exists public.hero_content_overrides (
  hero_id text not null,
  field text not null,
  value jsonb,
  updated_by uuid,
  updated_at timestamptz not null default now(),
  primary key (hero_id, field)
);

comment on column public.hero_content_overrides.field is
  'اسم الحقل في جدول heroes: name / hero_title / description / playstyleGuide / skills / guideVideos / role / lane / difficulty / playstyle_tips / power_spikes / common_mistakes / pick_when / avoid_when / strengths / weaknesses';
comment on column public.hero_content_overrides.value is
  'القيمة البديلة بنفس شكل العمود الأصلي (JSON)';

-- مين يقدر يعدّل: أي حساب نوعه مفعّل عنده مفتاح heroes.edit
-- (الأدمن والمشرف اللي الإدارة فتحت له المفتاح).
create or replace function public.hero_content_edit_allowed()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.profiles p
    join public.account_type_permissions atp
      on atp.account_type = p.account_type::text
    where p.id = auth.uid()
      and atp.permission_key = 'heroes.edit'
      and atp.enabled = true
  );
$$;
revoke all on function public.hero_content_edit_allowed() from public, anon;
grant execute on function public.hero_content_edit_allowed() to authenticated, service_role;

alter table public.hero_content_overrides enable row level security;

-- القراية للكل: التطبيق بيرسم النص المعدّل لكل الزوار.
drop policy if exists hero_content_overrides_read on public.hero_content_overrides;
create policy hero_content_overrides_read on public.hero_content_overrides
  for select using (true);

drop policy if exists hero_content_overrides_write on public.hero_content_overrides;
create policy hero_content_overrides_write on public.hero_content_overrides
  for all to authenticated
  using (public.hero_content_edit_allowed())
  with check (public.hero_content_edit_allowed());

revoke all on public.hero_content_overrides from public, anon, authenticated;
grant select on public.hero_content_overrides to anon, authenticated;
grant insert, update, delete on public.hero_content_overrides to authenticated;
grant all on public.hero_content_overrides to service_role;

-- 20261219_push_notifications.sql
-- جداول الإشعارات: تفضيلات المستخدم، توكنات الأجهزة، وسجل الإرسال الجماعي.
-- كل الجداول محمية بـRLS: المستخدم بيشوف ويكتب صفوفه بس، والأدمن بيقرأ الكل.

create table if not exists public.notification_prefs (
  user_id uuid primary key references auth.users (id) on delete cascade,
  team_messages boolean not null default true,
  team_requests boolean not null default true,
  events boolean not null default true,
  codes boolean not null default true,
  daily_points boolean not null default true,
  updated_at timestamptz not null default now()
);

create table if not exists public.device_tokens (
  user_id uuid not null references auth.users (id) on delete cascade,
  token text not null,
  platform text,
  updated_at timestamptz not null default now(),
  primary key (user_id, token)
);

create table if not exists public.push_broadcasts (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  body text not null,
  deeplink text,
  kind text not null default 'events',
  created_by uuid references auth.users (id),
  sent_count integer not null default 0,
  failed_count integer not null default 0,
  created_at timestamptz not null default now()
);

create index if not exists device_tokens_user_id_idx on public.device_tokens (user_id);

alter table public.notification_prefs enable row level security;
alter table public.device_tokens enable row level security;
alter table public.push_broadcasts enable row level security;

-- helper: هل الحساب الحالي أدمن؟
create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.profiles p
    where p.id = auth.uid() and p.account_type = 'ADMIN'
  );
$$;

drop policy if exists notification_prefs_own on public.notification_prefs;
create policy notification_prefs_own on public.notification_prefs
  for all
  to authenticated
  using (user_id = auth.uid() or public.is_admin())
  with check (user_id = auth.uid());

drop policy if exists device_tokens_own on public.device_tokens;
create policy device_tokens_own on public.device_tokens
  for all
  to authenticated
  using (user_id = auth.uid() or public.is_admin())
  with check (user_id = auth.uid());

drop policy if exists push_broadcasts_admin_read on public.push_broadcasts;
create policy push_broadcasts_admin_read on public.push_broadcasts
  for select
  to authenticated
  using (public.is_admin());

-- الإرسال نفسه بيتم من edge function بمفتاح service role، فمفيش policy للكتابة هنا.

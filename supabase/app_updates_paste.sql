create table if not exists public.app_updates (
  id uuid primary key default gen_random_uuid(),
  version text not null unique,
  title_ar text not null,
  points_ar text[] not null default '{}',
  deeplink text not null default 'Updates',
  published_at timestamptz not null default now(),
  push_sent_at timestamptz,
  push_sent_count integer not null default 0,
  created_by uuid
);

create index if not exists app_updates_published_at_idx
  on public.app_updates (published_at desc);

alter table public.app_updates enable row level security;

drop policy if exists app_updates_public_read on public.app_updates;
create policy app_updates_public_read on public.app_updates
  for select using (true);

grant select on public.app_updates to anon, authenticated;
grant all on public.app_updates to service_role;

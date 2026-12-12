-- Remove the open posting and engagement system.
drop table if exists public.community_post_comments cascade;
drop table if exists public.community_post_reactions cascade;
drop table if exists public.community_engagement_rewards cascade;
drop table if exists public.community_posts cascade;
drop table if exists public.community_reward_settings cascade;
drop function if exists public.process_community_comment_reward(uuid, uuid) cascade;
drop function if exists public.update_community_post_counts() cascade;

create or replace function public.can_manage_community_events()
returns boolean language sql stable security definer set search_path = public
as $$ select exists (select 1 from public.profiles where id = auth.uid() and role in ('admin', 'moderator')); $$;
revoke all on function public.can_manage_community_events() from public, anon;
grant execute on function public.can_manage_community_events() to authenticated;

create table public.community_events (
  id uuid primary key default gen_random_uuid(),
  created_by uuid not null references public.profiles(id) on delete cascade,
  title text not null,
  description text not null,
  image_url text,
  mode text not null default 'single_entry' check (mode in ('announcement', 'single_entry')),
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index community_events_active_created_idx on public.community_events(is_active, created_at desc);

create table public.community_event_entries (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.community_events(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  code_or_text text not null,
  note text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (event_id, user_id)
);
create index community_event_entries_event_idx on public.community_event_entries(event_id, created_at);

create or replace function public.set_community_updated_at()
returns trigger language plpgsql set search_path = public
as $$ begin new.updated_at = now(); return new; end; $$;
revoke all on function public.set_community_updated_at() from public, anon, authenticated;
create trigger community_events_updated_at before update on public.community_events
for each row execute function public.set_community_updated_at();
create trigger community_event_entries_updated_at before update on public.community_event_entries
for each row execute function public.set_community_updated_at();

alter table public.community_events enable row level security;
alter table public.community_event_entries enable row level security;
create policy community_events_read_active on public.community_events for select to anon, authenticated using (is_active);
create policy community_events_manage on public.community_events for all to authenticated using (public.can_manage_community_events()) with check (public.can_manage_community_events());
create policy community_event_entries_read_active on public.community_event_entries for select to anon, authenticated using (
  exists (select 1 from public.community_events e where e.id = event_id and e.is_active and e.mode = 'single_entry')
);
create policy community_event_entries_insert_own on public.community_event_entries for insert to authenticated with check (
  auth.uid() = user_id and exists (select 1 from public.community_events e where e.id = event_id and e.is_active and e.mode = 'single_entry')
);
create policy community_event_entries_update_own on public.community_event_entries for update to authenticated using (auth.uid() = user_id)
  with check (auth.uid() = user_id and exists (select 1 from public.community_events e where e.id = event_id and e.is_active and e.mode = 'single_entry'));
create policy community_event_entries_delete_own_or_moderator on public.community_event_entries for delete to authenticated using (
  auth.uid() = user_id or public.can_manage_community_events()
);
revoke all on public.community_events, public.community_event_entries from public, anon, authenticated;
grant select on public.community_events, public.community_event_entries to anon, authenticated;
grant insert, update, delete on public.community_events to authenticated;
grant insert (event_id, user_id, code_or_text, note) on public.community_event_entries to authenticated;
grant update (code_or_text, note) on public.community_event_entries to authenticated;
grant delete on public.community_event_entries to authenticated;
grant all on public.community_events, public.community_event_entries to service_role;

-- The existing community-posts bucket remains the public image store for event banners.
drop policy if exists community_posts_upload_own on storage.objects;
create policy community_posts_upload_own on storage.objects for insert to authenticated with check (
  bucket_id = 'community-posts' and (storage.foldername(name))[1] = auth.uid()::text and public.can_manage_community_events()
);
drop policy if exists community_posts_update_own on storage.objects;
create policy community_posts_update_own on storage.objects for update to authenticated using (
  bucket_id = 'community-posts' and (storage.foldername(name))[1] = auth.uid()::text and public.can_manage_community_events()
) with check (bucket_id = 'community-posts' and (storage.foldername(name))[1] = auth.uid()::text and public.can_manage_community_events());
drop policy if exists community_posts_delete_own on storage.objects;
create policy community_posts_delete_own on storage.objects for delete to authenticated using (
  bucket_id = 'community-posts' and (storage.foldername(name))[1] = auth.uid()::text and public.can_manage_community_events()
);

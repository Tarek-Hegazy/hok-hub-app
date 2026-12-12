  -- Add optional event expiration and index the manager cleanup query.
  alter table public.community_events
    add column if not exists expires_at timestamptz;

  -- PostgREST upsert updates every supplied column on conflict, so users need
  -- UPDATE privileges on the conflict keys as well as the reply text. RLS still
  -- limits those updates to the caller's own row on open events.
  grant update (event_id, user_id, code_or_text) on public.community_event_entries to authenticated;

  drop policy if exists community_event_entries_read_active on public.community_event_entries;
  create policy community_event_entries_read_active on public.community_event_entries
  for select to anon, authenticated using (
    exists (select 1 from public.community_events e where e.id = event_id and e.is_active = true)
  );
  drop policy if exists community_event_entries_read_managers on public.community_event_entries;
  create policy community_event_entries_read_managers on public.community_event_entries
  for select to authenticated using (
    public.can_manage_community_events() and exists (
      select 1 from public.community_events e where e.id = event_id and e.is_active = false
    )
  );

  create index if not exists community_events_expires_at_idx
    on public.community_events (expires_at)
    where expires_at is not null;

  -- Managers may remove banners attached to events they manage, regardless of uploader.
  drop policy if exists community_posts_delete_own on storage.objects;
  drop policy if exists community_event_banners_delete_managers on storage.objects;
  create policy community_event_banners_delete_managers on storage.objects
  for delete to authenticated using (
    bucket_id = 'community-posts' and public.can_manage_community_events()
  );

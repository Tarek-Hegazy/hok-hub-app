-- Expand events for free-form labels, optional entry controls, links, view counts, and push tokens.
alter table public.community_events
  add column if not exists event_label text,
  add column if not exists allow_comments boolean,
  add column if not exists stream_url text,
  add column if not exists views_count integer;
update public.community_events set event_label = 'حدث' where event_label is null;
update public.community_events set allow_comments = true where allow_comments is null;
update public.community_events set views_count = 0 where views_count is null;
alter table public.community_events
  alter column event_label set default 'حدث',
  alter column event_label set not null,
  alter column allow_comments set default true,
  alter column allow_comments set not null,
  alter column views_count set default 0,
  alter column views_count set not null;

drop policy if exists community_event_entries_read_active on public.community_event_entries;
create policy community_event_entries_read_active on public.community_event_entries
for select to anon, authenticated using (
  exists (select 1 from public.community_events e where e.id = event_id and e.is_active)
);

drop policy if exists community_event_entries_insert_own on public.community_event_entries;
create policy community_event_entries_insert_own on public.community_event_entries
for insert to authenticated with check (
  auth.uid() = user_id and exists (
    select 1 from public.community_events e
    where e.id = event_id and e.is_active = true and e.allow_comments = true
  )
);

drop policy if exists community_event_entries_update_own on public.community_event_entries;
create policy community_event_entries_update_own on public.community_event_entries
for update to authenticated using (
  auth.uid() = user_id and exists (
    select 1 from public.community_events e
    where e.id = event_id and e.is_active = true and e.allow_comments = true
  )
)
with check (
  auth.uid() = user_id and exists (
    select 1 from public.community_events e
    where e.id = event_id and e.is_active = true and e.allow_comments = true
  )
);

create table if not exists public.community_event_views (
  event_id uuid not null references public.community_events(id) on delete cascade,
  viewer_key text not null,
  viewed_at timestamptz not null default now(),
  primary key (event_id, viewer_key)
);
alter table public.community_event_views enable row level security;
revoke all on public.community_event_views from public, anon, authenticated;

create or replace function public.record_community_event_view(p_event_id uuid, p_viewer_key text)
returns integer
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_inserted integer;
  v_views_count integer;
begin
  if p_viewer_key is null or length(btrim(p_viewer_key)) = 0 or length(p_viewer_key) > 200 then
    raise exception 'A valid viewer key is required' using errcode = '22023';
  end if;
  if not exists (select 1 from public.community_events where id = p_event_id and is_active = true) then
    raise exception 'Active event not found' using errcode = 'P0002';
  end if;

  insert into public.community_event_views (event_id, viewer_key)
  values (p_event_id, p_viewer_key)
  on conflict (event_id, viewer_key) do nothing;
  get diagnostics v_inserted = row_count;

  if v_inserted = 1 then
    update public.community_events
    set views_count = views_count + 1
    where id = p_event_id and is_active = true
    returning views_count into v_views_count;
    if not found then raise exception 'Active event not found' using errcode = 'P0002'; end if;
  else
    select views_count into v_views_count from public.community_events where id = p_event_id;
  end if;
  return v_views_count;
end;
$$;
revoke all on function public.record_community_event_view(uuid, text) from public;
grant execute on function public.record_community_event_view(uuid, text) to anon, authenticated;

alter table public.profiles add column if not exists expo_push_token text;
revoke update (expo_push_token) on public.profiles from public, anon, authenticated;
grant update (expo_push_token) on public.profiles to authenticated;
drop policy if exists profiles_update_own_push_token on public.profiles;
create policy profiles_update_own_push_token on public.profiles
for update to authenticated using (id = auth.uid()) with check (id = auth.uid());

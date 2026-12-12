-- Community roles, content, rewards, and public image storage.

alter table public.profiles
  add column if not exists role text not null default 'user';
alter table public.profiles
  add column if not exists xp integer not null default 0;
update public.profiles set role = 'user' where role is null;
alter table public.profiles alter column role set default 'user';
alter table public.profiles alter column role set not null;

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'profiles_community_role_check'
      and conrelid = 'public.profiles'::regclass
  ) then
    alter table public.profiles
      add constraint profiles_community_role_check
      check (role in ('user', 'streamer', 'moderator', 'admin')) not valid;
  end if;
end;
$$;

-- Keep profile editing available while preventing client writes to role, points, or XP.
revoke insert, update on public.profiles from public, anon, authenticated;
revoke insert (role, points, xp), update (role, points, xp)
  on public.profiles from public, anon, authenticated;
grant insert (id, username, avatar_url, background_url, age, gender, tags, highest_rank_id)
  on public.profiles to authenticated;
grant update (
  username, avatar_url, background_url, age, gender, tags, highest_rank_id,
  active_background_id, active_color_id, active_font_id, active_border_id
) on public.profiles to authenticated;

create or replace function public.is_community_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid() and role = 'admin'
  );
$$;
revoke all on function public.is_community_admin() from public, anon;
grant execute on function public.is_community_admin() to authenticated, service_role;

create table if not exists public.community_reward_settings (
  id integer primary key default 1 check (id = 1),
  create_post_points integer not null default 0 check (create_post_points >= 0),
  create_post_xp integer not null default 0 check (create_post_xp >= 0),
  commenter_points integer not null default 50 check (commenter_points >= 0),
  commenter_xp integer not null default 10 check (commenter_xp >= 0),
  author_per_commenter_points integer not null default 1 check (author_per_commenter_points >= 0),
  author_per_commenter_xp integer not null default 1 check (author_per_commenter_xp >= 0),
  updated_at timestamptz not null default now()
);
alter table public.community_reward_settings add column if not exists create_post_points integer not null default 0;
alter table public.community_reward_settings add column if not exists create_post_xp integer not null default 0;
alter table public.community_reward_settings add column if not exists commenter_points integer not null default 50;
alter table public.community_reward_settings add column if not exists commenter_xp integer not null default 10;
alter table public.community_reward_settings add column if not exists author_per_commenter_points integer not null default 1;
alter table public.community_reward_settings add column if not exists author_per_commenter_xp integer not null default 1;
alter table public.community_reward_settings add column if not exists updated_at timestamptz not null default now();
insert into public.community_reward_settings (id)
values (1)
on conflict (id) do nothing;
alter table public.community_reward_settings enable row level security;
drop policy if exists community_reward_settings_read on public.community_reward_settings;
create policy community_reward_settings_read on public.community_reward_settings
  for select to authenticated using (true);
drop policy if exists community_reward_settings_admin_update on public.community_reward_settings;
create policy community_reward_settings_admin_update on public.community_reward_settings
  for update to authenticated
  using (public.is_community_admin())
  with check (public.is_community_admin());
revoke all on public.community_reward_settings from public, anon, authenticated;
grant select on public.community_reward_settings to authenticated;
grant update (
  create_post_points, create_post_xp, commenter_points, commenter_xp,
  author_per_commenter_points, author_per_commenter_xp, updated_at
) on public.community_reward_settings to authenticated;
grant all on public.community_reward_settings to service_role;

create table if not exists public.community_posts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  title text not null check (char_length(btrim(title)) between 1 and 160),
  title_color text,
  content text not null check (char_length(btrim(content)) between 1 and 20000),
  image_url text,
  likes_count integer not null default 0 check (likes_count >= 0),
  comments_count integer not null default 0 check (comments_count >= 0),
  is_hidden boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists community_posts_created_at_idx
  on public.community_posts (created_at desc) where is_hidden = false;
create index if not exists community_posts_user_id_idx
  on public.community_posts (user_id, created_at desc);

create table if not exists public.community_post_reactions (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references public.community_posts(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  reaction_type text not null default 'like'
    check (char_length(btrim(reaction_type)) between 1 and 32),
  created_at timestamptz not null default now(),
  unique (post_id, user_id)
);
create index if not exists community_post_reactions_post_idx
  on public.community_post_reactions (post_id);

create table if not exists public.community_post_comments (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references public.community_posts(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  content text not null check (char_length(btrim(content)) between 1 and 10000),
  is_hidden boolean not null default false,
  created_at timestamptz not null default now()
);
create index if not exists community_post_comments_post_idx
  on public.community_post_comments (post_id, created_at);

create table if not exists public.community_engagement_rewards (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references public.community_posts(id) on delete cascade,
  actor_user_id uuid not null references public.profiles(id) on delete cascade,
  recipient_user_id uuid not null references public.profiles(id) on delete cascade,
  reward_type text not null check (reward_type in ('commenter_first_comment', 'author_unique_commenter')),
  points_awarded integer not null check (points_awarded >= 0),
  xp_awarded integer not null check (xp_awarded >= 0),
  created_at timestamptz not null default now(),
  unique (post_id, actor_user_id, reward_type)
);
alter table public.community_engagement_rewards enable row level security;
revoke all on public.community_engagement_rewards from public, anon, authenticated;
grant all on public.community_engagement_rewards to service_role;

alter table public.community_posts enable row level security;
alter table public.community_post_reactions enable row level security;
alter table public.community_post_comments enable row level security;

drop policy if exists community_posts_read_visible on public.community_posts;
create policy community_posts_read_visible on public.community_posts
  for select to anon, authenticated
  using (not is_hidden or user_id = (select auth.uid()));
drop policy if exists community_posts_insert_own on public.community_posts;
create policy community_posts_insert_own on public.community_posts
  for insert to authenticated
  with check (user_id = (select auth.uid()));
drop policy if exists community_posts_update_own on public.community_posts;
create policy community_posts_update_own on public.community_posts
  for update to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));
drop policy if exists community_posts_delete_own on public.community_posts;
create policy community_posts_delete_own on public.community_posts
  for delete to authenticated
  using (user_id = (select auth.uid()));

drop policy if exists community_post_comments_read_visible on public.community_post_comments;
create policy community_post_comments_read_visible on public.community_post_comments
  for select to anon, authenticated
  using (
    (not is_hidden or user_id = (select auth.uid()))
    and exists (
      select 1 from public.community_posts p
      where p.id = post_id and (not p.is_hidden or p.user_id = (select auth.uid()))
    )
  );
drop policy if exists community_post_comments_insert_own on public.community_post_comments;
create policy community_post_comments_insert_own on public.community_post_comments
  for insert to authenticated
  with check (
    user_id = (select auth.uid())
    and exists (select 1 from public.community_posts p where p.id = post_id and not p.is_hidden)
  );
drop policy if exists community_post_comments_update_own on public.community_post_comments;
create policy community_post_comments_update_own on public.community_post_comments
  for update to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));
drop policy if exists community_post_comments_delete_own on public.community_post_comments;
create policy community_post_comments_delete_own on public.community_post_comments
  for delete to authenticated
  using (user_id = (select auth.uid()));

drop policy if exists community_post_reactions_read_visible on public.community_post_reactions;
create policy community_post_reactions_read_visible on public.community_post_reactions
  for select to anon, authenticated
  using (exists (
    select 1 from public.community_posts p
    where p.id = post_id and (not p.is_hidden or p.user_id = (select auth.uid()))
  ));
drop policy if exists community_post_reactions_insert_own on public.community_post_reactions;
create policy community_post_reactions_insert_own on public.community_post_reactions
  for insert to authenticated
  with check (
    user_id = (select auth.uid())
    and exists (select 1 from public.community_posts p where p.id = post_id and not p.is_hidden)
  );
drop policy if exists community_post_reactions_update_own on public.community_post_reactions;
create policy community_post_reactions_update_own on public.community_post_reactions
  for update to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));
drop policy if exists community_post_reactions_delete_own on public.community_post_reactions;
create policy community_post_reactions_delete_own on public.community_post_reactions
  for delete to authenticated
  using (user_id = (select auth.uid()));

revoke all on public.community_posts, public.community_post_comments, public.community_post_reactions
  from public, anon, authenticated;
grant select on public.community_posts, public.community_post_comments, public.community_post_reactions
  to anon, authenticated;
grant insert (user_id, title, title_color, content, image_url)
  on public.community_posts to authenticated;
grant update (title, title_color, content, image_url)
  on public.community_posts to authenticated;
grant delete on public.community_posts to authenticated;
grant insert (post_id, user_id, reaction_type)
  on public.community_post_reactions to authenticated;
grant update (reaction_type) on public.community_post_reactions to authenticated;
grant delete on public.community_post_reactions to authenticated;
grant insert (post_id, user_id, content)
  on public.community_post_comments to authenticated;
grant update (content) on public.community_post_comments to authenticated;
grant delete on public.community_post_comments to authenticated;

create or replace function public.update_community_post_counts()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if tg_table_name = 'community_post_reactions' then
    if tg_op = 'INSERT' then
      update public.community_posts set likes_count = likes_count + 1 where id = new.post_id;
      return new;
    end if;
    update public.community_posts set likes_count = greatest(0, likes_count - 1) where id = old.post_id;
    return old;
  end if;

  if tg_op = 'INSERT' then
    if not new.is_hidden then
      update public.community_posts set comments_count = comments_count + 1 where id = new.post_id;
    end if;
    return new;
  end if;
  if not old.is_hidden then
    update public.community_posts set comments_count = greatest(0, comments_count - 1) where id = old.post_id;
  end if;
  return old;
end;
$$;
revoke all on function public.update_community_post_counts() from public, anon, authenticated;
drop trigger if exists community_post_reaction_count on public.community_post_reactions;
create trigger community_post_reaction_count
  after insert or delete on public.community_post_reactions
  for each row execute function public.update_community_post_counts();
drop trigger if exists community_post_comment_count on public.community_post_comments;
create trigger community_post_comment_count
  after insert or delete on public.community_post_comments
  for each row execute function public.update_community_post_counts();

create or replace function public.process_community_comment_reward(
  p_post_id uuid,
  p_commenter_id uuid
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_post public.community_posts%rowtype;
  v_settings public.community_reward_settings%rowtype;
  v_reward_id uuid;
  v_commenter_rewarded boolean := false;
  v_points_awarded integer := 0;
  v_xp_awarded integer := 0;
begin
  if p_commenter_id is null then
    raise exception 'commenter_id is required' using errcode = '22023';
  end if;
  if auth.uid() is distinct from p_commenter_id
     and coalesce(current_setting('request.jwt.claim.role', true), '') <> 'service_role' then
    raise exception 'not authorized to reward this commenter' using errcode = '42501';
  end if;

  select * into v_post
  from public.community_posts
  where id = p_post_id
  for update;
  if not found or v_post.is_hidden or v_post.user_id = p_commenter_id then
    return jsonb_build_object(
      'commenter_rewarded', false,
      'points_awarded', 0,
      'xp_awarded', 0,
      'author_rewarded', false,
      'author_points_awarded', 0,
      'author_xp_awarded', 0
    );
  end if;

  select * into v_settings from public.community_reward_settings where id = 1;

  insert into public.community_engagement_rewards (
    post_id, actor_user_id, recipient_user_id, reward_type, points_awarded, xp_awarded
  ) values (
    p_post_id, p_commenter_id, p_commenter_id, 'commenter_first_comment',
    coalesce(v_settings.commenter_points, 50), coalesce(v_settings.commenter_xp, 10)
  )
  on conflict (post_id, actor_user_id, reward_type) do nothing
  returning id into v_reward_id;

  if v_reward_id is not null then
    v_commenter_rewarded := true;
    v_points_awarded := coalesce(v_settings.commenter_points, 50);
    v_xp_awarded := coalesce(v_settings.commenter_xp, 10);
    update public.profiles
      set points = coalesce(points, 0) + v_points_awarded,
          xp = coalesce(xp, 0) + v_xp_awarded
      where id = p_commenter_id;
  end if;

  insert into public.community_engagement_rewards (
    post_id, actor_user_id, recipient_user_id, reward_type, points_awarded, xp_awarded
  ) values (
    p_post_id, p_commenter_id, v_post.user_id, 'author_unique_commenter',
    coalesce(v_settings.author_per_commenter_points, 1),
    coalesce(v_settings.author_per_commenter_xp, 1)
  )
  on conflict (post_id, actor_user_id, reward_type) do nothing
  returning id into v_reward_id;

  if v_reward_id is not null then
    update public.profiles
      set points = coalesce(points, 0) + coalesce(v_settings.author_per_commenter_points, 1),
          xp = coalesce(xp, 0) + coalesce(v_settings.author_per_commenter_xp, 1)
      where id = v_post.user_id;
  end if;

  return jsonb_build_object(
    'commenter_rewarded', v_commenter_rewarded,
    'points_awarded', v_points_awarded,
    'xp_awarded', v_xp_awarded,
    'author_rewarded', v_reward_id is not null,
    'author_points_awarded', case when v_reward_id is not null then coalesce(v_settings.author_per_commenter_points, 1) else 0 end,
    'author_xp_awarded', case when v_reward_id is not null then coalesce(v_settings.author_per_commenter_xp, 1) else 0 end
  );
end;
$$;
revoke all on function public.process_community_comment_reward(uuid, uuid) from public, anon, authenticated;
grant execute on function public.process_community_comment_reward(uuid, uuid) to service_role;

insert into storage.buckets (id, name, public)
values ('community-posts', 'community-posts', true)
on conflict (id) do update set public = true;

drop policy if exists community_posts_public_read on storage.objects;
create policy community_posts_public_read on storage.objects
  for select to anon, authenticated
  using (bucket_id = 'community-posts');
drop policy if exists community_posts_upload_own on storage.objects;
create policy community_posts_upload_own on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'community-posts'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );
drop policy if exists community_posts_update_own on storage.objects;
create policy community_posts_update_own on storage.objects
  for update to authenticated
  using (
    bucket_id = 'community-posts'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  )
  with check (
    bucket_id = 'community-posts'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );
drop policy if exists community_posts_delete_own on storage.objects;
create policy community_posts_delete_own on storage.objects
  for delete to authenticated
  using (
    bucket_id = 'community-posts'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

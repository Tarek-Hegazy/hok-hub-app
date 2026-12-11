-- V1 profile ranks, role-based hero votes, and user feedback.
-- The rank IDs use their stable rank keys so they match the local offline catalog.

create table if not exists public.hok_ranks (
  id text primary key,
  rank_key text not null unique,
  tier_order integer not null unique,
  name_ar text not null,
  name_en text not null,
  accent_color text not null,
  badge_url text,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint hok_ranks_tier_order_check check (tier_order between 1 and 10)
);

alter table public.hok_ranks add column if not exists rank_key text;
alter table public.hok_ranks add column if not exists tier_order integer;
alter table public.hok_ranks add column if not exists name_ar text;
alter table public.hok_ranks add column if not exists name_en text;
alter table public.hok_ranks add column if not exists accent_color text;
alter table public.hok_ranks add column if not exists badge_url text;
alter table public.hok_ranks add column if not exists is_active boolean not null default true;
alter table public.hok_ranks add column if not exists created_at timestamptz not null default now();
alter table public.hok_ranks add column if not exists updated_at timestamptz not null default now();
create unique index if not exists hok_ranks_rank_key_uidx
  on public.hok_ranks (rank_key);
create unique index if not exists hok_ranks_tier_order_uidx
  on public.hok_ranks (tier_order);

insert into public.hok_ranks (id, rank_key, tier_order, name_ar, name_en, accent_color)
values
  ('bronze', 'bronze', 1, 'البرونزي', 'Bronze', '#A66F4D'),
  ('silver', 'silver', 2, 'الفضي', 'Silver', '#B9C1CC'),
  ('gold', 'gold', 3, 'الذهبي', 'Gold', '#E7B847'),
  ('platinum', 'platinum', 4, 'البلاتيني', 'Platinum', '#56B88C'),
  ('diamond', 'diamond', 5, 'الماسي', 'Diamond', '#47B7D7'),
  ('master', 'master', 6, 'أستاذ', 'Master', '#4E78D0'),
  ('grandmaster', 'grandmaster', 7, 'أستاذ كبير', 'Grandmaster', '#8056CC'),
  ('mythic', 'mythic', 8, 'أسطوري', 'Mythic', '#C74BDB'),
  ('epic', 'epic', 9, 'ملحمي', 'Epic', '#F05B9C'),
  ('legend', 'legend', 10, 'خالد', 'Legend', '#E94F43')
on conflict (id) do nothing;

alter table public.profiles add column if not exists highest_rank_id text;
create index if not exists profiles_highest_rank_id_idx
  on public.profiles (highest_rank_id);

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'profiles_highest_rank_id_fkey'
      and conrelid = 'public.profiles'::regclass
  ) then
    alter table public.profiles
      add constraint profiles_highest_rank_id_fkey
      foreign key (highest_rank_id) references public.hok_ranks(id)
      on delete set null not valid;
  end if;
end;
$$;

alter table public.hok_ranks enable row level security;
drop policy if exists hok_ranks_read_active on public.hok_ranks;
create policy hok_ranks_read_active on public.hok_ranks
  for select to anon, authenticated
  using (is_active = true);
grant select on public.hok_ranks to anon, authenticated;

create table if not exists public.hero_votes (
  user_id uuid not null references auth.users(id) on delete cascade,
  role_key text not null check (role_key in ('tank', 'mage', 'fighter', 'marksman', 'support', 'assassin')),
  hero_id text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.hero_votes add column if not exists user_id uuid references auth.users(id) on delete cascade;
alter table public.hero_votes add column if not exists role_key text;
alter table public.hero_votes add column if not exists hero_id text;
alter table public.hero_votes add column if not exists created_at timestamptz not null default now();
alter table public.hero_votes add column if not exists updated_at timestamptz not null default now();
create unique index if not exists hero_votes_user_role_uidx
  on public.hero_votes (user_id, role_key);

alter table public.hero_votes enable row level security;
drop policy if exists hero_votes_read_own on public.hero_votes;
create policy hero_votes_read_own on public.hero_votes
  for select to authenticated
  using (user_id = (select auth.uid()));
grant select on public.hero_votes to authenticated;
revoke insert, update, delete on public.hero_votes from anon, authenticated;
create index if not exists hero_votes_hero_role_idx
  on public.hero_votes (role_key, hero_id);

drop function if exists public.cast_hero_vote(text, boolean);
drop function if exists public.cast_hero_vote(uuid);
create or replace function public.cast_hero_vote(
  p_hero_id text,
  p_confirm_switch boolean default false
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user_id uuid := auth.uid();
  v_hero jsonb;
  v_role jsonb;
  v_role_key text;
  v_previous public.hero_votes%rowtype;
  v_remaining_seconds integer;
begin
  if v_user_id is null then
    return jsonb_build_object('ok', false, 'code', 'AUTH_REQUIRED', 'role_key', null, 'hero_id', null, 'message', 'يجب تسجيل الدخول للتصويت.');
  end if;

  select to_jsonb(h) into v_hero
  from public.heroes h
  where h.id::text = p_hero_id;
  if v_hero is null then
    return jsonb_build_object('ok', false, 'code', 'HERO_NOT_FOUND', 'role_key', null, 'hero_id', p_hero_id, 'message', 'البطل غير موجود.');
  end if;

  v_role := v_hero -> 'role';
  if jsonb_typeof(v_role) = 'array' then
    v_role := v_role -> 0;
  elsif jsonb_typeof(v_role) = 'object' and jsonb_typeof(v_role -> 'all') = 'array' then
    v_role := v_role -> 'all' -> 0;
  end if;

  v_role_key := lower(coalesce(v_role ->> 'en', v_role ->> 'ar', v_role #>> '{}', ''));
  v_role_key := case v_role_key
    when 'tank' then 'tank'
    when 'defender' then 'tank'
    when 'مدافع' then 'tank'
    when 'مدرع' then 'tank'
    when 'mage' then 'mage'
    when 'ساحر' then 'mage'
    when 'fighter' then 'fighter'
    when 'مقاتل' then 'fighter'
    when 'marksman' then 'marksman'
    when 'رامي' then 'marksman'
    when 'قناص' then 'marksman'
    when 'support' then 'support'
    when 'داعم' then 'support'
    when 'assassin' then 'assassin'
    when 'قاتل' then 'assassin'
    else null
  end;
  if v_role_key is null then
    return jsonb_build_object('ok', false, 'code', 'ROLE_NOT_SUPPORTED', 'role_key', null, 'hero_id', p_hero_id, 'message', 'تعذر تحديد فئة التصويت لهذا البطل.');
  end if;

  -- Serialize first votes and switches for the same user/role before checking cooldown.
  perform pg_advisory_xact_lock(hashtextextended(v_user_id::text || ':' || v_role_key, 0));
  select * into v_previous
  from public.hero_votes
  where user_id = v_user_id and role_key = v_role_key
  for update;

  if found and v_previous.hero_id = p_hero_id then
    return jsonb_build_object('ok', true, 'code', 'ALREADY_VOTED', 'role_key', v_role_key, 'hero_id', p_hero_id, 'message', 'صوتك مسجل لهذا البطل بالفعل.');
  end if;
  if found and not coalesce(p_confirm_switch, false) then
    return jsonb_build_object('ok', false, 'code', 'CONFIRM_SWITCH_REQUIRED', 'role_key', v_role_key, 'hero_id', p_hero_id, 'message', 'لديك تصويت سابق في هذه الفئة.');
  end if;
  if found and v_previous.updated_at > now() - interval '24 hours' then
    v_remaining_seconds := greatest(0, ceil(extract(epoch from (v_previous.updated_at + interval '24 hours' - now())))::integer);
    return jsonb_build_object(
      'ok', false,
      'code', 'COOLDOWN_24H',
      'role_key', v_role_key,
      'hero_id', p_hero_id,
      'message', format('يمكنك تغيير تصويتك بعد %s ساعة و%s دقيقة.', v_remaining_seconds / 3600, ceil((v_remaining_seconds % 3600) / 60.0)::integer)
    );
  end if;

  insert into public.hero_votes (user_id, role_key, hero_id, created_at, updated_at)
  values (v_user_id, v_role_key, p_hero_id, now(), now())
  on conflict (user_id, role_key) do update
    set hero_id = excluded.hero_id, updated_at = excluded.updated_at;

  return jsonb_build_object('ok', true, 'code', 'VOTE_CAST', 'role_key', v_role_key, 'hero_id', p_hero_id, 'message', 'تم تسجيل تصويتك.');
end;
$$;

drop function if exists public.get_hero_voting_leaderboard(integer);
create or replace function public.get_hero_voting_leaderboard(p_top_n integer)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_limit integer := greatest(1, least(coalesce(p_top_n, 10), 100));
  v_overall_top jsonb;
  v_by_role jsonb;
begin
  select jsonb_build_object(
    'hero_id', totals.hero_id,
    'total_votes', totals.vote_count,
    'hero_name', coalesce((to_jsonb(h) -> 'name' ->> 'ar'), (to_jsonb(h) -> 'name' ->> 'en'), 'بطل'),
    'image_url', to_jsonb(h) ->> 'image_url',
    'full_image_url', to_jsonb(h) ->> 'full_image_url'
  ) into v_overall_top
  from (
    select hero_id, count(*)::integer as vote_count
    from public.hero_votes
    group by hero_id
    order by count(*) desc, hero_id asc
    limit v_limit
  ) totals
  join public.heroes h on h.id::text = totals.hero_id
  order by totals.vote_count desc, totals.hero_id asc
  limit 1;

  select jsonb_object_agg(roles.role_key, coalesce(role_rows.rows, '[]'::jsonb)) into v_by_role
  from (values ('tank'), ('mage'), ('fighter'), ('marksman'), ('support'), ('assassin')) as roles(role_key)
  left join lateral (
    select jsonb_agg(
      jsonb_build_object(
        'role_key', roles.role_key,
        'hero_id', ranked.hero_id,
        'votes_count', ranked.vote_count,
        'hero_name', coalesce((to_jsonb(h) -> 'name' ->> 'ar'), (to_jsonb(h) -> 'name' ->> 'en'), 'بطل'),
        'image_url', to_jsonb(h) ->> 'image_url',
        'full_image_url', to_jsonb(h) ->> 'full_image_url'
      ) order by ranked.vote_count desc, ranked.hero_id asc
    ) as rows
    from (
      select hero_id, count(*)::integer as vote_count
      from public.hero_votes
      where role_key = roles.role_key
      group by hero_id
      order by count(*) desc, hero_id asc
      limit v_limit
    ) ranked
    join public.heroes h on h.id::text = ranked.hero_id
  ) role_rows on true;

  return jsonb_build_object('overall_top', v_overall_top, 'by_role', coalesce(v_by_role, '{}'::jsonb));
end;
$$;

revoke all on function public.cast_hero_vote(text, boolean) from public, anon;
grant execute on function public.cast_hero_vote(text, boolean) to authenticated;
revoke all on function public.get_hero_voting_leaderboard(integer) from public;
grant execute on function public.get_hero_voting_leaderboard(integer) to anon, authenticated;

create table if not exists public.user_feedback (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete set null,
  category text not null check (category in ('contact', 'suggestion')),
  message text not null check (char_length(btrim(message)) between 10 and 5000),
  contact_email text check (contact_email is null or char_length(contact_email) <= 254),
  created_at timestamptz not null default now()
);

alter table public.user_feedback enable row level security;
drop policy if exists user_feedback_insert_anon on public.user_feedback;
create policy user_feedback_insert_anon on public.user_feedback
  for insert to anon
  with check (user_id is null);
drop policy if exists user_feedback_insert_authenticated on public.user_feedback;
create policy user_feedback_insert_authenticated on public.user_feedback
  for insert to authenticated
  with check (user_id is null or user_id = (select auth.uid()));
drop policy if exists user_feedback_read_admin on public.user_feedback;
create policy user_feedback_read_admin on public.user_feedback
  for select to authenticated
  using ((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin');
revoke all on public.user_feedback from public, anon, authenticated;
grant insert on public.user_feedback to anon, authenticated;
grant select on public.user_feedback to authenticated, service_role;

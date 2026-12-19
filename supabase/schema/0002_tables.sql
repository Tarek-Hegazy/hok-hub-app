-- 0002_tables.sql — كل جداول public (أعمدة + defaults + not null)، وبعدها كل القيود
-- (pk → unique → check → fk)، وبعدها الـview community_author_profiles.
-- ملاحظة: القيود مضافة بـalter table بعد كل الجداول عشان ترتيب الـFKs مايبقاش مشكلة.

create table public.account_deletions (
  id uuid default gen_random_uuid() not null,
  email_hash text,
  source text default 'in_app'::text not null,
  deleted_at timestamp with time zone default now() not null
);

create table public.account_offers (
  id uuid default gen_random_uuid() not null,
  owner_id uuid not null,
  title text not null,
  cover_image_url text,
  gallery_images text[] default '{}'::text[] not null,
  sections jsonb default '[]'::jsonb not null,
  price numeric(12,2) not null,
  currency text not null,
  negotiable boolean default false not null,
  rank_key text not null,
  skins_count integer default 0 not null,
  whatsapp_number text,
  facebook_url text,
  views_count bigint default 0 not null,
  is_active boolean default true not null,
  created_at timestamp with time zone default now() not null,
  updated_at timestamp with time zone default now() not null
);

create table public.account_type_permissions (
  id uuid default gen_random_uuid() not null,
  account_type text not null,
  permission_key text not null,
  enabled boolean default false not null,
  created_at timestamp with time zone default now(),
  updated_at timestamp with time zone default now()
);

create table public.account_type_styles (
  account_type text not null,
  label_ar text not null,
  name_color_dark text not null,
  name_color_light text not null,
  badge_bg text,
  badge_fg text,
  sort_order integer default 0 not null,
  updated_at timestamp with time zone default now() not null
);

create table public.app_errors (
  id uuid default gen_random_uuid() not null,
  user_id uuid,
  error_type text,
  error_message text,
  error_stack text,
  component_stack text,
  screen text,
  app_version text,
  platform text,
  device_info text,
  connection_state text,
  screenshot_path text,
  client_key text,
  created_at timestamp with time zone default now() not null,
  fingerprint text,
  day date default ((now() AT TIME ZONE 'utc'::text))::date not null,
  source text default 'auto'::text not null
);

create table public.app_promotions (
  event_key text not null,
  is_active boolean default false not null,
  multiplier integer default 1 not null,
  badge_text text,
  ends_at timestamp with time zone
);

create table public.app_settings (
  key text not null,
  value text,
  updated_at timestamp with time zone default now() not null
);

create table public.app_visitors (
  device_id text not null,
  first_seen_at timestamp with time zone default now() not null,
  last_seen_at timestamp with time zone default now() not null
);

create table public.carousel_items (
  id uuid default gen_random_uuid() not null,
  created_at timestamp with time zone default now() not null,
  updated_at timestamp with time zone default now() not null,
  title text not null,
  subtitle text,
  image_url text not null,
  action_type text default 'none'::text not null,
  action_value text,
  badge_text text,
  priority integer default 0 not null,
  start_date timestamp with time zone,
  end_date timestamp with time zone,
  is_active boolean default true not null,
  button_text text,
  text_position text default 'bottom'::text,
  bullets text[] default '{}'::text[] not null,
  button_x numeric(5,2) default 4 not null,
  button_y numeric(5,2) default 77 not null,
  design_version smallint default 0 not null
);

create table public.charge_offers (
  id uuid default gen_random_uuid() not null,
  owner_id uuid not null,
  company_name text not null,
  company_logo_url text,
  card_image_url text,
  offer_title text not null,
  description text,
  offer_images text[] default ARRAY[]::text[],
  badge_text text,
  badge_visible boolean default false not null,
  whatsapp_number text,
  payment_method_ids uuid[] default ARRAY[]::uuid[],
  created_at timestamp with time zone default now() not null,
  updated_at timestamp with time zone default now() not null,
  facebook_url text,
  pricing jsonb default '[]'::jsonb not null
);

create table public.chat_reports (
  id uuid default gen_random_uuid() not null,
  reporter_id uuid not null,
  reported_user_id uuid not null,
  team_id uuid,
  message_id uuid,
  message_text text not null,
  reason text,
  is_read boolean default false not null,
  created_at timestamp with time zone default now() not null
);

create table public.community_event_entries (
  id uuid default gen_random_uuid() not null,
  event_id uuid not null,
  user_id uuid not null,
  code_or_text text not null,
  note text,
  created_at timestamp with time zone default now() not null,
  updated_at timestamp with time zone default now() not null
);

create table public.community_event_views (
  event_id uuid not null,
  viewer_key text not null,
  viewed_at timestamp with time zone default now() not null
);

create table public.community_events (
  id uuid default gen_random_uuid() not null,
  created_by uuid not null,
  title text not null,
  description text not null,
  image_url text,
  mode text default 'single_entry'::text not null,
  is_active boolean default true not null,
  created_at timestamp with time zone default now() not null,
  updated_at timestamp with time zone default now() not null,
  event_label text default 'حدث'::text not null,
  allow_comments boolean default true not null,
  stream_url text,
  views_count integer default 0 not null,
  expires_at timestamp with time zone,
  is_pinned boolean default false,
  is_official boolean default false,
  is_hidden boolean default false
);

create table public.daily_rewards_log (
  user_id uuid not null,
  last_claimed_at timestamp with time zone default (now() - '25:00:00'::interval) not null
);

create table public.emblems (
  id text not null,
  name jsonb,
  icon_url text,
  attributes jsonb,
  updated_at timestamp with time zone default now(),
  is_visible boolean default true,
  description jsonb,
  summary jsonb,
  role_icon text,
  red_description jsonb,
  green_description jsonb,
  blue_description jsonb,
  recommended_arcana jsonb
);

create table public.equipment (
  id text not null,
  created_at timestamp with time zone default now() not null,
  name jsonb,
  cost bigint,
  attributes jsonb,
  passives jsonb,
  story jsonb,
  tips text,
  image_url text,
  category jsonb,
  suitable_for_heroes jsonb,
  countered_by jsonb,
  is_visible boolean default true,
  updated_at timestamp with time zone default now(),
  good_against_heroes jsonb,
  item_level text,
  short_description text,
  recipe jsonb,
  tags jsonb,
  build_priority integer default 3,
  patch_version text,
  hero_synergy jsonb,
  counter_notes jsonb,
  recommended_roles jsonb,
  active_skill jsonb
);

create table public.equipment_recipes (
  id bigint default nextval('equipment_recipes_id_seq'::regclass) not null,
  equipment_id text not null,
  component_id text not null,
  quantity integer default 1,
  sort_order integer default 1
);

create table public.free_screen_blocks (
  id uuid default gen_random_uuid() not null,
  kind text not null,
  title text,
  body text,
  image_url text,
  link_url text,
  sort_order integer default 0 not null,
  is_visible boolean default true not null,
  created_at timestamp with time zone default now() not null,
  updated_at timestamp with time zone default now() not null
);

create table public.hero_content_overrides (
  hero_id text not null,
  field text not null,
  value jsonb,
  updated_by uuid,
  updated_at timestamp with time zone default now() not null
);

create table public.hero_votes (
  id uuid default gen_random_uuid() not null,
  user_id uuid not null,
  role_key text not null,
  hero_id text not null,
  created_at timestamp with time zone default now() not null,
  updated_at timestamp with time zone default now() not null
);

create table public.heroes (
  id text not null,
  created_at timestamp with time zone default now() not null,
  name jsonb,
  role jsonb,
  lane jsonb,
  image_url text,
  full_image_url text,
  description jsonb,
  "playstyleGuide" jsonb,
  skills jsonb,
  combo jsonb,
  builds jsonb,
  "goodAgainstHeroIds" text[],
  "weakAgainstHeroIds" text[],
  "guideVideos" jsonb default '[]'::jsonb,
  "heartsCount" bigint default 0,
  updated_at timestamp with time zone default now(),
  hero_title jsonb,
  hero_story jsonb,
  skins jsonb default '[]'::jsonb,
  difficulty integer,
  hero_tags jsonb default '[]'::jsonb,
  strengths jsonb default '[]'::jsonb,
  weaknesses jsonb default '[]'::jsonb,
  "partnerHeroIds" text[],
  recommended_arcana jsonb,
  playstyle_tips jsonb,
  pick_when text[],
  avoid_when text[],
  power_spikes text[],
  common_mistakes text[],
  tier text,
  stats jsonb default '{}'::jsonb not null,
  patch_history jsonb default '[]'::jsonb not null,
  arabic_comments jsonb default '[]'::jsonb not null,
  wallpapers jsonb default '[]'::jsonb not null,
  hero_skins jsonb default '[]'::jsonb,
  tier_locked boolean default false,
  tier_locked_at timestamp with time zone
);

create table public.hok_feed (
  id text not null,
  feed_type text not null,
  season_id text,
  season_name text,
  title text,
  payload jsonb default '{}'::jsonb not null,
  updated_at timestamp with time zone default now() not null
);

create table public.hok_ranks (
  id text not null,
  name_ar text not null,
  name_en text not null,
  tier_order integer not null,
  badge_url text,
  accent_color text default '#D4AF37'::text not null,
  is_active boolean default true not null,
  created_at timestamp with time zone default now() not null,
  rank_key text,
  updated_at timestamp with time zone default now() not null
);

create table public.home_sections (
  key text not null,
  title_ar text not null,
  subtitle_ar text,
  route text not null,
  sort_order integer default 0 not null,
  is_visible boolean default true not null,
  updated_at timestamp with time zone default now() not null,
  scope text default 'home'::text not null,
  "row" text default 'tiles'::text not null
);

create table public.level_rewards (
  level integer not null,
  points_reward integer default 0 not null,
  border_reward_id uuid
);

create table public.live_poll_state (
  id integer default 1 not null,
  request_id bigint,
  fired_at timestamp with time zone
);

create table public.live_tournament (
  id integer default 1 not null,
  is_live boolean default false not null,
  video_id text,
  title text,
  tournament_name text,
  started_at timestamp with time zone,
  last_checked_at timestamp with time zone,
  updated_at timestamp with time zone default now() not null
);

create table public.payment_options (
  id uuid default gen_random_uuid() not null,
  name text not null,
  icon_url text not null,
  created_at timestamp with time zone default now() not null
);

create table public.permissions_catalog (
  key text not null,
  label_ar text not null,
  description_ar text,
  category text,
  sort_order integer default 0
);

create table public.profile_avatar_borders (
  id uuid default gen_random_uuid() not null,
  name text not null,
  image_url text not null,
  cost integer default 0 not null,
  is_pro boolean default false not null,
  is_free boolean default false not null,
  is_active boolean default true not null,
  is_giftable boolean default false not null,
  gift_limit integer,
  gift_count integer default 0 not null,
  available_until timestamp with time zone,
  created_at timestamp with time zone default now() not null,
  updated_at timestamp with time zone default now() not null,
  mask_url text
);

create table public.profile_backgrounds (
  id uuid default gen_random_uuid() not null,
  name text not null,
  image_url text not null,
  cost integer default 0 not null,
  is_pro boolean default false not null,
  created_at timestamp with time zone default now() not null,
  is_active boolean default true not null,
  is_free boolean default false not null,
  is_giftable boolean default true not null,
  available_until timestamp with time zone,
  gift_limit integer,
  gift_count integer default 0 not null
);

create table public.profile_name_colors (
  id uuid default gen_random_uuid() not null,
  name text not null,
  colors text[] not null,
  cost integer default 0 not null,
  is_pro boolean default false not null,
  is_free boolean default false not null,
  is_active boolean default true not null,
  is_giftable boolean default false not null,
  gift_limit integer,
  gift_count integer default 0 not null,
  available_until timestamp with time zone,
  created_at timestamp with time zone default now() not null,
  updated_at timestamp with time zone default now() not null
);

create table public.profile_name_fonts (
  id uuid default gen_random_uuid() not null,
  name text not null,
  font_family text not null,
  cost integer default 0 not null,
  is_pro boolean default false not null,
  is_free boolean default false not null,
  is_active boolean default true not null,
  is_giftable boolean default false not null,
  gift_limit integer,
  gift_count integer default 0 not null,
  available_until timestamp with time zone,
  created_at timestamp with time zone default now() not null,
  updated_at timestamp with time zone default now() not null
);

create table public.profile_permission_grants (
  profile_id uuid not null,
  permission_key text not null,
  enabled boolean default true not null,
  granted_by uuid,
  granted_at timestamp with time zone default now() not null
);

create table public.profiles (
  id uuid not null,
  username text,
  updated_at timestamp with time zone,
  avatar_url text,
  background_url text,
  points integer default 1000,
  is_verified boolean default false,
  tags jsonb,
  is_banned boolean default false,
  banned_until timestamp with time zone,
  muted_until timestamp with time zone,
  account_type app_role default 'USER'::app_role,
  is_premium boolean default false,
  level integer default 1,
  xp integer default 0,
  age smallint,
  gender user_gender,
  active_background_id text,
  short_id text,
  active_color_id uuid,
  active_font_id uuid,
  active_border_id uuid,
  highest_rank_id text,
  expo_push_token text,
  last_seen_at timestamp with time zone,
  username_changed_at timestamp with time zone,
  created_at timestamp with time zone default now(),
  is_active boolean default true,
  country text
);

create table public.recipe_components (
  id text not null,
  name jsonb not null,
  image_url text not null,
  short_description jsonb,
  attributes jsonb default '[]'::jsonb,
  category text,
  is_basic boolean default false,
  created_at timestamp without time zone default now(),
  updated_at timestamp without time zone default now()
);

create table public.redeem_codes (
  code text not null,
  reward text,
  expires_at date,
  updated_at timestamp with time zone default now()
);

create table public.section_views (
  section_key text not null,
  view_count integer default 1 not null
);

create table public.sections (
  id text not null,
  title jsonb not null,
  image_url text,
  navigateto text not null,
  "order" integer,
  updated_at timestamp with time zone default now(),
  key text not null
);

create table public.spells (
  id text not null,
  created_at timestamp with time zone default now() not null,
  name jsonb,
  image_url text,
  cooldown text,
  summary jsonb,
  description jsonb,
  updated_at timestamp with time zone default now(),
  use_cases jsonb,
  avoid_cases jsonb,
  recommended_roles jsonb,
  is_visible boolean default true
);

create table public.talents (
  id text not null,
  emblem_id text,
  name jsonb,
  benefits jsonb,
  description jsonb,
  icon_url text,
  updated_at timestamp with time zone default now(),
  arcana_color text,
  is_visible boolean default true,
  max_level integer default 5,
  quantity integer default 10,
  arcana_type text
);

create table public.team_join_requests (
  id uuid default gen_random_uuid() not null,
  team_id uuid not null,
  user_id uuid not null,
  status text default 'pending'::text not null,
  created_at timestamp with time zone default now() not null,
  message text
);

create table public.team_members (
  team_id uuid not null,
  user_id uuid not null,
  role text default 'member'::text not null,
  joined_at timestamp with time zone default now() not null
);

create table public.team_messages (
  id uuid default gen_random_uuid() not null,
  team_id uuid not null,
  sender_id uuid not null,
  message text not null,
  created_at timestamp with time zone default now() not null
);

create table public.teams (
  id uuid default gen_random_uuid() not null,
  leader_id uuid not null,
  name text not null,
  description text,
  image_url text,
  required_rank_id text,
  needed_roles text[] default '{}'::text[] not null,
  created_at timestamp with time zone default now() not null,
  join_question text,
  country text,
  tag text
);

create table public.ui_strings (
  key text not null,
  value_ar text not null,
  scope text default 'ui'::text not null,
  updated_at timestamp with time zone default now() not null
);

create table public.user_favorites (
  created_at timestamp with time zone default now() not null,
  user_id uuid not null,
  hero_id text not null,
  hero_role text not null
);

create table public.user_feedback (
  id uuid default gen_random_uuid() not null,
  user_id uuid,
  category text not null,
  message text not null,
  contact_email text,
  created_at timestamp with time zone default now() not null,
  is_read boolean default false not null,
  image_path text,
  app_version text,
  platform text,
  device_info text,
  connection_state text,
  error_type text,
  error_message text
);

create table public.user_gift_log (
  id uuid default gen_random_uuid() not null,
  sender_id uuid not null,
  recipient_id uuid not null,
  background_id uuid not null,
  created_at timestamp with time zone default now() not null
);

create table public.user_owned_backgrounds (
  user_id uuid not null,
  background_id uuid not null,
  created_at timestamp with time zone default now() not null
);

create table public.user_owned_borders (
  user_id uuid not null,
  border_id uuid not null
);

create table public.user_owned_colors (
  user_id uuid not null,
  color_id uuid not null,
  created_at timestamp with time zone default now() not null
);

create table public.user_owned_fonts (
  user_id uuid not null,
  font_id uuid not null
);

create table public.video_views (
  video_id text not null,
  view_count integer default 1 not null
);

alter table public.account_deletions add constraint account_deletions_pkey PRIMARY KEY (id);
alter table public.account_offers add constraint account_offers_pkey PRIMARY KEY (id);
alter table public.account_type_permissions add constraint account_type_permissions_pkey PRIMARY KEY (id);
alter table public.account_type_styles add constraint account_type_styles_pkey PRIMARY KEY (account_type);
alter table public.app_errors add constraint app_errors_pkey PRIMARY KEY (id);
alter table public.app_promotions add constraint app_promotions_pkey PRIMARY KEY (event_key);
alter table public.app_settings add constraint app_settings_pkey PRIMARY KEY (key);
alter table public.app_visitors add constraint app_visitors_pkey PRIMARY KEY (device_id);
alter table public.carousel_items add constraint carousel_items_pkey PRIMARY KEY (id);
alter table public.charge_offers add constraint charge_offers_pkey PRIMARY KEY (id);
alter table public.chat_reports add constraint chat_reports_pkey PRIMARY KEY (id);
alter table public.community_event_entries add constraint community_event_entries_pkey PRIMARY KEY (id);
alter table public.community_event_views add constraint community_event_views_pkey PRIMARY KEY (event_id, viewer_key);
alter table public.community_events add constraint community_events_pkey PRIMARY KEY (id);
alter table public.daily_rewards_log add constraint daily_rewards_log_pkey PRIMARY KEY (user_id);
alter table public.emblems add constraint emblems_pkey PRIMARY KEY (id);
alter table public.equipment add constraint equipment_pkey PRIMARY KEY (id);
alter table public.equipment_recipes add constraint equipment_recipes_pkey PRIMARY KEY (id);
alter table public.free_screen_blocks add constraint free_screen_blocks_pkey PRIMARY KEY (id);
alter table public.hero_content_overrides add constraint hero_content_overrides_pkey PRIMARY KEY (hero_id, field);
alter table public.hero_votes add constraint hero_votes_pkey PRIMARY KEY (id);
alter table public.heroes add constraint heroes_pkey PRIMARY KEY (id);
alter table public.hok_feed add constraint hok_feed_pkey PRIMARY KEY (id);
alter table public.hok_ranks add constraint hok_ranks_pkey PRIMARY KEY (id);
alter table public.home_sections add constraint home_sections_pkey PRIMARY KEY (key);
alter table public.level_rewards add constraint level_rewards_pkey PRIMARY KEY (level);
alter table public.live_poll_state add constraint live_poll_state_pkey PRIMARY KEY (id);
alter table public.live_tournament add constraint live_tournament_pkey PRIMARY KEY (id);
alter table public.payment_options add constraint payment_options_pkey PRIMARY KEY (id);
alter table public.permissions_catalog add constraint permissions_catalog_pkey PRIMARY KEY (key);
alter table public.profile_avatar_borders add constraint profile_avatar_borders_pkey PRIMARY KEY (id);
alter table public.profile_backgrounds add constraint profile_backgrounds_pkey PRIMARY KEY (id);
alter table public.profile_name_colors add constraint profile_name_colors_pkey PRIMARY KEY (id);
alter table public.profile_name_fonts add constraint profile_name_fonts_pkey PRIMARY KEY (id);
alter table public.profile_permission_grants add constraint profile_permission_grants_pkey PRIMARY KEY (profile_id, permission_key);
alter table public.profiles add constraint profiles_pkey PRIMARY KEY (id);
alter table public.recipe_components add constraint recipe_components_pkey PRIMARY KEY (id);
alter table public.redeem_codes add constraint redeem_codes_pkey PRIMARY KEY (code);
alter table public.section_views add constraint section_views_pkey PRIMARY KEY (section_key);
alter table public.sections add constraint sections_pkey PRIMARY KEY (id);
alter table public.spells add constraint spells_pkey PRIMARY KEY (id);
alter table public.talents add constraint talents_pkey PRIMARY KEY (id);
alter table public.team_join_requests add constraint team_join_requests_pkey PRIMARY KEY (id);
alter table public.team_members add constraint team_members_pkey PRIMARY KEY (team_id, user_id);
alter table public.team_messages add constraint team_messages_pkey PRIMARY KEY (id);
alter table public.teams add constraint teams_pkey PRIMARY KEY (id);
alter table public.ui_strings add constraint ui_strings_pkey PRIMARY KEY (key);
alter table public.user_favorites add constraint user_favorites_pkey PRIMARY KEY (user_id, hero_role);
alter table public.user_feedback add constraint user_feedback_pkey PRIMARY KEY (id);
alter table public.user_gift_log add constraint user_gift_log_pkey PRIMARY KEY (id);
alter table public.user_owned_backgrounds add constraint user_owned_backgrounds_pkey PRIMARY KEY (user_id, background_id);
alter table public.user_owned_borders add constraint user_owned_borders_pkey PRIMARY KEY (user_id, border_id);
alter table public.user_owned_colors add constraint user_owned_colors_pkey PRIMARY KEY (user_id, color_id);
alter table public.user_owned_fonts add constraint user_owned_fonts_pkey PRIMARY KEY (user_id, font_id);
alter table public.video_views add constraint video_views_pkey PRIMARY KEY (video_id);
alter table public.account_offers add constraint account_offers_owner_id_key UNIQUE (owner_id);
alter table public.account_type_permissions add constraint account_type_permissions_account_type_permission_key_key UNIQUE (account_type, permission_key);
alter table public.charge_offers add constraint charge_offers_owner_id_key UNIQUE (owner_id);
alter table public.community_event_entries add constraint community_event_entries_event_id_user_id_key UNIQUE (event_id, user_id);
alter table public.hero_votes add constraint uq_hero_votes_user_role UNIQUE (user_id, role_key);
alter table public.hok_ranks add constraint hok_ranks_tier_order_key UNIQUE (tier_order);
alter table public.profile_avatar_borders add constraint profile_avatar_borders_name_key UNIQUE (name);
alter table public.profile_backgrounds add constraint profile_backgrounds_name_key UNIQUE (name);
alter table public.profile_name_colors add constraint profile_name_colors_name_key UNIQUE (name);
alter table public.profile_name_fonts add constraint profile_name_fonts_name_key UNIQUE (name);
alter table public.profiles add constraint profiles_short_id_key UNIQUE (short_id);
alter table public.profiles add constraint profiles_username_key UNIQUE (username);
alter table public.sections add constraint sections_key_unique UNIQUE (key);
alter table public.team_join_requests add constraint team_join_requests_team_id_user_id_key UNIQUE (team_id, user_id);
alter table public.team_members add constraint team_members_user_id_key UNIQUE (user_id);
alter table public.teams add constraint teams_leader_id_key UNIQUE (leader_id);
alter table public.account_offers add constraint account_offers_currency_check CHECK ((currency ~ '^[A-Z]{3}$'::text));
alter table public.account_offers add constraint account_offers_gallery_images_check CHECK ((cardinality(gallery_images) <= 10));
alter table public.account_offers add constraint account_offers_price_check CHECK ((price > (0)::numeric));
alter table public.account_offers add constraint account_offers_rank_key_check CHECK ((rank_key = ANY (ARRAY['master'::text, 'grandmaster'::text, 'mythic'::text, 'epic'::text, 'legend'::text])));
alter table public.account_offers add constraint account_offers_sections_check CHECK ((jsonb_typeof(sections) = 'array'::text));
alter table public.account_offers add constraint account_offers_skins_count_check CHECK ((skins_count >= 0));
alter table public.account_offers add constraint account_offers_title_check CHECK (((char_length(btrim(title)) >= 3) AND (char_length(btrim(title)) <= 120)));
alter table public.account_offers add constraint account_offers_whatsapp_number_check CHECK (((whatsapp_number IS NULL) OR (whatsapp_number ~ '^[0-9]{8,15}$'::text)));
alter table public.app_errors add constraint app_errors_client_key_len CHECK (((client_key IS NULL) OR ((char_length(client_key) >= 8) AND (char_length(client_key) <= 100))));
alter table public.app_errors add constraint app_errors_conn_len CHECK (((connection_state IS NULL) OR (char_length(connection_state) <= 50)));
alter table public.app_errors add constraint app_errors_cstack_len CHECK (((component_stack IS NULL) OR (char_length(component_stack) <= 16000)));
alter table public.app_errors add constraint app_errors_device_len CHECK (((device_info IS NULL) OR (char_length(device_info) <= 2000)));
alter table public.app_errors add constraint app_errors_fingerprint_len CHECK (((fingerprint IS NULL) OR ((char_length(fingerprint) >= 8) AND (char_length(fingerprint) <= 128))));
alter table public.app_errors add constraint app_errors_message_len CHECK (((error_message IS NULL) OR (char_length(error_message) <= 4000)));
alter table public.app_errors add constraint app_errors_platform_len CHECK (((platform IS NULL) OR (char_length(platform) <= 50)));
alter table public.app_errors add constraint app_errors_screen_len CHECK (((screen IS NULL) OR (char_length(screen) <= 200)));
alter table public.app_errors add constraint app_errors_shot_len CHECK (((screenshot_path IS NULL) OR (char_length(screenshot_path) <= 500)));
alter table public.app_errors add constraint app_errors_source_check CHECK ((source = ANY (ARRAY['auto'::text, 'manual'::text])));
alter table public.app_errors add constraint app_errors_stack_len CHECK (((error_stack IS NULL) OR (char_length(error_stack) <= 16000)));
alter table public.app_errors add constraint app_errors_type_len CHECK (((error_type IS NULL) OR (char_length(error_type) <= 100)));
alter table public.app_errors add constraint app_errors_version_len CHECK (((app_version IS NULL) OR (char_length(app_version) <= 50)));
alter table public.carousel_items add constraint carousel_action_type_check CHECK ((action_type = ANY (ARRAY['none'::text, 'navigate'::text, 'url'::text])));
alter table public.community_events add constraint community_events_mode_check CHECK ((mode = ANY (ARRAY['announcement'::text, 'single_entry'::text])));
alter table public.free_screen_blocks add constraint free_screen_blocks_kind_check CHECK ((kind = ANY (ARRAY['image'::text, 'text'::text, 'badge'::text, 'button'::text])));
alter table public.hero_votes add constraint hero_votes_role_key_check CHECK ((role_key = ANY (ARRAY['tank'::text, 'mage'::text, 'fighter'::text, 'marksman'::text, 'support'::text, 'assassin'::text])));
alter table public.live_poll_state add constraint live_poll_state_single_row CHECK ((id = 1));
alter table public.live_tournament add constraint live_tournament_single_row CHECK ((id = 1));
alter table public.team_join_requests add constraint team_join_requests_status_check CHECK ((status = ANY (ARRAY['pending'::text, 'approved'::text, 'rejected'::text])));
alter table public.team_members add constraint team_members_role_check CHECK ((role = ANY (ARRAY['leader'::text, 'member'::text])));
alter table public.team_messages add constraint team_messages_message_check CHECK (((char_length(message) >= 1) AND (char_length(message) <= 2000)));
alter table public.teams add constraint teams_name_check CHECK (((char_length(name) >= 3) AND (char_length(name) <= 40)));
alter table public.teams add constraint teams_tag_len CHECK (((tag IS NULL) OR ((char_length(tag) >= 2) AND (char_length(tag) <= 4))));
alter table public.teams add constraint teams_tag_length CHECK (((tag IS NULL) OR ((char_length(tag) >= 2) AND (char_length(tag) <= 4)))) NOT VALID;
alter table public.user_feedback add constraint user_feedback_category_check CHECK ((category = ANY (ARRAY['contact'::text, 'suggestion'::text, 'inquiry'::text, 'problem'::text, 'other'::text, 'data_request'::text])));
alter table public.user_feedback add constraint user_feedback_contact_email_check CHECK (((contact_email IS NULL) OR (char_length(contact_email) <= 254)));
alter table public.user_feedback add constraint user_feedback_message_check CHECK (((char_length(btrim(message)) >= 10) AND (char_length(btrim(message)) <= 5000)));
alter table public.account_offers add constraint account_offers_owner_id_fkey FOREIGN KEY (owner_id) REFERENCES auth.users(id) ON DELETE CASCADE;
alter table public.account_type_permissions add constraint account_type_permissions_permission_key_fkey FOREIGN KEY (permission_key) REFERENCES permissions_catalog(key) ON DELETE CASCADE;
alter table public.app_errors add constraint app_errors_user_id_fkey FOREIGN KEY (user_id) REFERENCES profiles(id) ON DELETE SET NULL;
alter table public.charge_offers add constraint charge_offers_owner_id_fkey FOREIGN KEY (owner_id) REFERENCES profiles(id) ON DELETE CASCADE;
alter table public.chat_reports add constraint chat_reports_message_id_fkey FOREIGN KEY (message_id) REFERENCES team_messages(id) ON DELETE SET NULL;
alter table public.chat_reports add constraint chat_reports_reported_user_id_fkey FOREIGN KEY (reported_user_id) REFERENCES auth.users(id) ON DELETE CASCADE;
alter table public.chat_reports add constraint chat_reports_reporter_id_fkey FOREIGN KEY (reporter_id) REFERENCES auth.users(id) ON DELETE CASCADE;
alter table public.chat_reports add constraint chat_reports_team_id_fkey FOREIGN KEY (team_id) REFERENCES teams(id) ON DELETE SET NULL;
alter table public.community_event_entries add constraint community_event_entries_event_id_fkey FOREIGN KEY (event_id) REFERENCES community_events(id) ON DELETE CASCADE;
alter table public.community_event_entries add constraint community_event_entries_user_id_fkey FOREIGN KEY (user_id) REFERENCES profiles(id) ON DELETE CASCADE;
alter table public.community_event_views add constraint community_event_views_event_id_fkey FOREIGN KEY (event_id) REFERENCES community_events(id) ON DELETE CASCADE;
alter table public.community_events add constraint community_events_created_by_fkey FOREIGN KEY (created_by) REFERENCES profiles(id) ON DELETE CASCADE;
alter table public.daily_rewards_log add constraint daily_rewards_log_user_id_fkey FOREIGN KEY (user_id) REFERENCES profiles(id) ON DELETE CASCADE;
alter table public.hero_votes add constraint hero_votes_hero_id_fkey FOREIGN KEY (hero_id) REFERENCES heroes(id) ON DELETE CASCADE;
alter table public.hero_votes add constraint hero_votes_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;
alter table public.level_rewards add constraint level_rewards_border_reward_id_fkey FOREIGN KEY (border_reward_id) REFERENCES profile_avatar_borders(id);
alter table public.profile_permission_grants add constraint profile_permission_grants_granted_by_fkey FOREIGN KEY (granted_by) REFERENCES profiles(id) ON DELETE SET NULL;
alter table public.profile_permission_grants add constraint profile_permission_grants_permission_key_fkey FOREIGN KEY (permission_key) REFERENCES permissions_catalog(key) ON DELETE CASCADE;
alter table public.profile_permission_grants add constraint profile_permission_grants_profile_id_fkey FOREIGN KEY (profile_id) REFERENCES profiles(id) ON DELETE CASCADE;
alter table public.profiles add constraint profiles_active_border_id_fkey FOREIGN KEY (active_border_id) REFERENCES profile_avatar_borders(id);
alter table public.profiles add constraint profiles_active_color_id_fkey FOREIGN KEY (active_color_id) REFERENCES profile_name_colors(id);
alter table public.profiles add constraint profiles_active_font_id_fkey FOREIGN KEY (active_font_id) REFERENCES profile_name_fonts(id);
alter table public.profiles add constraint profiles_highest_rank_id_fkey FOREIGN KEY (highest_rank_id) REFERENCES hok_ranks(id) ON DELETE SET NULL;
alter table public.profiles add constraint profiles_id_fkey FOREIGN KEY (id) REFERENCES auth.users(id) ON DELETE CASCADE;
alter table public.talents add constraint talents_emblem_id_fkey FOREIGN KEY (emblem_id) REFERENCES emblems(id) ON DELETE CASCADE;
alter table public.team_join_requests add constraint team_join_requests_team_id_fkey FOREIGN KEY (team_id) REFERENCES teams(id) ON DELETE CASCADE;
alter table public.team_join_requests add constraint team_join_requests_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;
alter table public.team_members add constraint team_members_team_id_fkey FOREIGN KEY (team_id) REFERENCES teams(id) ON DELETE CASCADE;
alter table public.team_members add constraint team_members_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;
alter table public.team_messages add constraint team_messages_sender_id_fkey FOREIGN KEY (sender_id) REFERENCES auth.users(id) ON DELETE CASCADE;
alter table public.team_messages add constraint team_messages_team_id_fkey FOREIGN KEY (team_id) REFERENCES teams(id) ON DELETE CASCADE;
alter table public.teams add constraint teams_leader_id_fkey FOREIGN KEY (leader_id) REFERENCES auth.users(id) ON DELETE CASCADE;
alter table public.user_favorites add constraint user_favorites_hero_id_fkey FOREIGN KEY (hero_id) REFERENCES heroes(id) ON DELETE CASCADE;
alter table public.user_favorites add constraint user_favorites_user_id_fkey FOREIGN KEY (user_id) REFERENCES profiles(id) ON DELETE CASCADE;
alter table public.user_feedback add constraint user_feedback_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE SET NULL;
alter table public.user_gift_log add constraint user_gift_log_background_id_fkey FOREIGN KEY (background_id) REFERENCES profile_backgrounds(id) ON DELETE CASCADE;
alter table public.user_gift_log add constraint user_gift_log_recipient_id_fkey FOREIGN KEY (recipient_id) REFERENCES profiles(id) ON DELETE CASCADE;
alter table public.user_gift_log add constraint user_gift_log_sender_id_fkey FOREIGN KEY (sender_id) REFERENCES profiles(id) ON DELETE CASCADE;
alter table public.user_owned_backgrounds add constraint user_owned_backgrounds_background_id_fkey FOREIGN KEY (background_id) REFERENCES profile_backgrounds(id) ON DELETE CASCADE;
alter table public.user_owned_backgrounds add constraint user_owned_backgrounds_user_id_fkey FOREIGN KEY (user_id) REFERENCES profiles(id) ON DELETE CASCADE;
alter table public.user_owned_borders add constraint user_owned_borders_border_id_fkey FOREIGN KEY (border_id) REFERENCES profile_avatar_borders(id) ON DELETE CASCADE;
alter table public.user_owned_borders add constraint user_owned_borders_user_id_fkey FOREIGN KEY (user_id) REFERENCES profiles(id) ON DELETE CASCADE;
alter table public.user_owned_colors add constraint user_owned_colors_color_id_fkey FOREIGN KEY (color_id) REFERENCES profile_name_colors(id) ON DELETE CASCADE;
alter table public.user_owned_colors add constraint user_owned_colors_user_id_fkey FOREIGN KEY (user_id) REFERENCES profiles(id) ON DELETE CASCADE;
alter table public.user_owned_fonts add constraint user_owned_fonts_font_id_fkey FOREIGN KEY (font_id) REFERENCES profile_name_fonts(id) ON DELETE CASCADE;
alter table public.user_owned_fonts add constraint user_owned_fonts_user_id_fkey FOREIGN KEY (user_id) REFERENCES profiles(id) ON DELETE CASCADE;

create view public.community_author_profiles with (security_barrier=true) as
 SELECT id,
    username,
    avatar_url,
    background_url,
    active_color_id,
    active_font_id,
    active_border_id,
    is_premium,
    account_type,
    short_id,
        CASE
            WHEN tags IS NULL THEN NULL::jsonb
            ELSE jsonb_build_object('main_hero_id', tags -> 'main_hero_id'::text, 'roles', COALESCE(tags -> 'roles'::text, '[]'::jsonb))
        END AS tags,
    highest_rank_id,
    active_background_id
   FROM profiles p;

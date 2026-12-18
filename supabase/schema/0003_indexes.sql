-- 0003_indexes.sql — كل الفهارس اللي مش تابعة لـconstraint.
-- ملاحظة: نفّذها بعد 0002. الأسماء غير مؤهلة بالـschema (هتتعمل في public).

CREATE INDEX account_deletions_deleted_at_idx ON public.account_deletions USING btree (deleted_at DESC);
CREATE INDEX account_offers_created_idx ON public.account_offers USING btree (created_at DESC) WHERE is_active;
CREATE INDEX account_offers_filter_idx ON public.account_offers USING btree (currency, price) WHERE is_active;
CREATE INDEX account_offers_rank_idx ON public.account_offers USING btree (rank_key) WHERE is_active;
CREATE INDEX app_errors_created_at_idx ON public.app_errors USING btree (created_at DESC);
CREATE UNIQUE INDEX app_errors_dedupe_idx ON public.app_errors USING btree (client_key, fingerprint, day) WHERE (client_key IS NOT NULL);
CREATE INDEX app_errors_type_idx ON public.app_errors USING btree (error_type, created_at DESC);
CREATE INDEX idx_carousel_active ON public.carousel_items USING btree (is_active);
CREATE INDEX idx_carousel_priority ON public.carousel_items USING btree (priority DESC);
CREATE INDEX community_event_entries_event_idx ON public.community_event_entries USING btree (event_id, created_at);
CREATE INDEX community_events_active_created_idx ON public.community_events USING btree (is_active, created_at DESC);
CREATE INDEX community_events_expires_at_idx ON public.community_events USING btree (expires_at) WHERE (expires_at IS NOT NULL);
CREATE INDEX free_screen_blocks_order_idx ON public.free_screen_blocks USING btree (is_visible, sort_order);
CREATE INDEX hero_votes_hero_role_idx ON public.hero_votes USING btree (role_key, hero_id);
CREATE UNIQUE INDEX hero_votes_user_role_uidx ON public.hero_votes USING btree (user_id, role_key);
CREATE INDEX idx_hero_votes_hero ON public.hero_votes USING btree (hero_id);
CREATE INDEX idx_hero_votes_role_hero ON public.hero_votes USING btree (role_key, hero_id);
CREATE INDEX idx_hero_votes_user ON public.hero_votes USING btree (user_id);
CREATE INDEX idx_heroes_arabic_comments_gin ON public.heroes USING gin (arabic_comments);
CREATE INDEX idx_heroes_guide_videos_gin ON public.heroes USING gin ("guideVideos");
CREATE INDEX idx_heroes_stats_gin ON public.heroes USING gin (stats);
CREATE INDEX idx_hok_feed_type ON public.hok_feed USING btree (feed_type);
CREATE UNIQUE INDEX hok_ranks_rank_key_uidx ON public.hok_ranks USING btree (rank_key);
CREATE UNIQUE INDEX hok_ranks_tier_order_uidx ON public.hok_ranks USING btree (tier_order);
CREATE INDEX idx_profiles_highest_rank_id ON public.profiles USING btree (highest_rank_id);
CREATE INDEX profiles_highest_rank_id_idx ON public.profiles USING btree (highest_rank_id);
CREATE INDEX team_messages_team_time_idx ON public.team_messages USING btree (team_id, created_at DESC);
CREATE UNIQUE INDEX teams_name_unique_idx ON public.teams USING btree (lower(TRIM(BOTH FROM name)));

-- 0008_triggers.sql — كل trigger في public (تعريفاته من pg_get_triggerdef).
-- دوال الـtrigger موجودة في 0004.

CREATE TRIGGER account_offers_before_update BEFORE UPDATE ON public.account_offers FOR EACH ROW EXECUTE FUNCTION account_offers_before_update();
CREATE TRIGGER trg_carousel_updated_at BEFORE UPDATE ON public.carousel_items FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER on_charge_offers_updated BEFORE UPDATE ON public.charge_offers FOR EACH ROW EXECUTE FUNCTION handle_updated_at();
CREATE TRIGGER community_event_entries_updated_at BEFORE UPDATE ON public.community_event_entries FOR EACH ROW EXECUTE FUNCTION set_community_updated_at();
CREATE TRIGGER community_events_updated_at BEFORE UPDATE ON public.community_events FOR EACH ROW EXECUTE FUNCTION set_community_updated_at();
CREATE TRIGGER handle_updated_at BEFORE UPDATE ON public.emblems FOR EACH ROW EXECUTE FUNCTION moddatetime('updated_at');
CREATE TRIGGER handle_updated_at BEFORE UPDATE ON public.equipment FOR EACH ROW EXECUTE FUNCTION moddatetime('updated_at');
CREATE TRIGGER trg_normalize_hero_vote_role BEFORE INSERT OR UPDATE OF role_key ON public.hero_votes FOR EACH ROW EXECUTE FUNCTION normalize_hero_vote_role();
CREATE TRIGGER handle_updated_at BEFORE UPDATE ON public.heroes FOR EACH ROW EXECUTE FUNCTION moddatetime('updated_at');
CREATE TRIGGER on_new_profile_set_short_id BEFORE INSERT ON public.profiles FOR EACH ROW EXECUTE FUNCTION generate_short_id();
CREATE TRIGGER on_new_profile_setup AFTER INSERT ON public.profiles FOR EACH ROW EXECUTE FUNCTION setup_new_user_defaults();
CREATE TRIGGER on_profile_xp_update BEFORE UPDATE OF xp ON public.profiles FOR EACH ROW WHEN ((new.xp <> old.xp)) EXECUTE FUNCTION handle_level_up();
CREATE TRIGGER profiles_prevent_account_type_self_update BEFORE UPDATE OF account_type ON public.profiles FOR EACH ROW EXECUTE FUNCTION prevent_profile_account_type_self_update();
CREATE TRIGGER handle_updated_at BEFORE UPDATE ON public.sections FOR EACH ROW EXECUTE FUNCTION moddatetime('updated_at');
CREATE TRIGGER handle_updated_at BEFORE UPDATE ON public.spells FOR EACH ROW EXECUTE FUNCTION moddatetime('updated_at');
CREATE TRIGGER handle_updated_at BEFORE UPDATE ON public.talents FOR EACH ROW EXECUTE FUNCTION moddatetime('updated_at');
CREATE TRIGGER on_owned_background_deleted AFTER DELETE ON public.user_owned_backgrounds FOR EACH ROW EXECUTE FUNCTION handle_deleted_owned_background();

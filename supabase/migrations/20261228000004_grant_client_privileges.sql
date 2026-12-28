-- Explicit least-privilege table & sequence grants for PostgREST (anon / authenticated / service_role)
-- All client row access remains strictly governed by RLS policies.

GRANT USAGE ON SCHEMA public TO anon, authenticated, service_role;

-- Service role (Edge Functions) full access to public tables, views, sequences
GRANT ALL PRIVILEGES ON ALL TABLES IN SCHEMA public TO service_role;
GRANT ALL PRIVILEGES ON ALL SEQUENCES IN SCHEMA public TO service_role;
GRANT EXECUTE ON ALL FUNCTIONS IN SCHEMA public TO service_role;

-- Public read (published stages, share snapshots, stats view, public nicknames)
GRANT SELECT ON public.stages TO anon, authenticated;
GRANT SELECT ON public.share_snapshots TO anon, authenticated;
GRANT SELECT ON public.stage_stats TO anon, authenticated;
GRANT SELECT ON public.ssorapa_public_profiles TO anon, authenticated;

-- Authenticated user own-data & room tables
GRANT SELECT, UPDATE ON public.ssorapa_profiles TO authenticated;
GRANT SELECT, INSERT, UPDATE ON public.stage_progress TO authenticated;
GRANT SELECT ON public.stage_questions TO authenticated;
GRANT SELECT ON public.stage_submissions TO authenticated;
GRANT INSERT ON public.share_snapshots TO authenticated;

GRANT SELECT ON public.rooms TO authenticated;
GRANT SELECT ON public.room_puzzles TO authenticated;
GRANT SELECT ON public.room_players TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.room_player_drafts TO authenticated;
GRANT SELECT ON public.room_actions TO authenticated;
GRANT SELECT ON public.room_submissions TO authenticated;

-- Server-only tables: explicitly ensure zero client privileges
REVOKE ALL ON public.stage_solutions FROM anon, authenticated;
REVOKE ALL ON public.password_reset_logs FROM anon, authenticated;

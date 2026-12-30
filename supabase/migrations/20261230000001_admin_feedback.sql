-- Add admin privilege support to ssorapa_profiles and resolution timestamp to feedback_reports

ALTER TABLE public.ssorapa_profiles
  ADD COLUMN IF NOT EXISTS is_admin boolean NOT NULL DEFAULT false;

-- Prevent non-service clients from self-escalating is_admin
CREATE OR REPLACE FUNCTION public.ssorapa_prevent_is_admin_change()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  IF OLD.is_admin IS DISTINCT FROM NEW.is_admin
     AND COALESCE(auth.role(), '') <> 'service_role'
     AND current_user NOT IN ('postgres', 'supabase_admin', 'supabase_auth_admin') THEN
    RAISE EXCEPTION 'is_admin cannot be changed';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_ssorapa_profiles_immutable_is_admin ON public.ssorapa_profiles;
CREATE TRIGGER trg_ssorapa_profiles_immutable_is_admin
  BEFORE UPDATE ON public.ssorapa_profiles
  FOR EACH ROW EXECUTE FUNCTION public.ssorapa_prevent_is_admin_change();

-- Keep tip9004 as admin if the account is created after this migration
CREATE OR REPLACE FUNCTION public.handle_ssorapa_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_login_id text;
  v_nickname text;
BEGIN
  IF COALESCE(NEW.raw_user_meta_data->>'app', '') <> 'ssorapa' THEN
    RETURN NEW;
  END IF;

  v_login_id := trim(COALESCE(NEW.raw_user_meta_data->>'login_id', split_part(NEW.email, '@', 1)));
  v_nickname := trim(COALESCE(NEW.raw_user_meta_data->>'nickname', v_login_id));

  INSERT INTO public.ssorapa_profiles (id, login_id, nickname, current_stage, is_admin)
  VALUES (NEW.id, v_login_id, v_nickname, 1, lower(v_login_id) = 'tip9004')
  ON CONFLICT (id) DO NOTHING;

  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.handle_ssorapa_new_user() FROM PUBLIC, anon, authenticated;

-- Grant admin privilege to existing tip9004 account
UPDATE public.ssorapa_profiles
SET is_admin = true
WHERE lower(login_id) = 'tip9004';

-- Track when feedback items are completed
ALTER TABLE public.feedback_reports
  ADD COLUMN IF NOT EXISTS resolved_at timestamptz;

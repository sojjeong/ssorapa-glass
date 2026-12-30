-- Bug reports & suggestions table (server-written via submit-feedback Edge Function)

CREATE TABLE IF NOT EXISTS public.feedback_reports (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  nickname text,
  category text NOT NULL CHECK (category IN ('bug', 'idea', 'etc')),
  message text NOT NULL CHECK (char_length(message) BETWEEN 1 AND 2000),
  contact_email text,
  context_json jsonb NOT NULL DEFAULT '{}'::jsonb,
  status text NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'reviewing', 'resolved', 'closed')),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS feedback_reports_created_at_idx
  ON public.feedback_reports (created_at DESC);

CREATE INDEX IF NOT EXISTS feedback_reports_status_created_at_idx
  ON public.feedback_reports (status, created_at DESC);

ALTER TABLE public.feedback_reports ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.feedback_reports FROM anon, authenticated;
GRANT ALL PRIVILEGES ON public.feedback_reports TO service_role;

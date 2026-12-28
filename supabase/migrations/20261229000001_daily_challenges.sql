-- 날짜별 정답은 서비스 역할만 읽고, 10문제를 한 행으로 확정한다.
CREATE TABLE public.daily_challenges (
  challenge_date date PRIMARY KEY,
  solutions jsonb NOT NULL CHECK (
    jsonb_typeof(solutions) = 'array' AND jsonb_array_length(solutions) = 10
  )
);

ALTER TABLE public.daily_challenges ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.daily_challenges FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT ON public.daily_challenges TO service_role;

-- 기존 고정 문제 기록의 날짜는 NULL로 보관한다.
ALTER TABLE public.stage_progress
  ADD COLUMN challenge_date date REFERENCES public.daily_challenges(challenge_date),
  DROP CONSTRAINT stage_progress_user_id_stage_id_key,
  ADD UNIQUE NULLS NOT DISTINCT (user_id, challenge_date, stage_id);

CREATE INDEX stage_progress_daily_stats_idx
  ON public.stage_progress (challenge_date, stage_id);

-- 플레이 상태와 일일 기록은 서버에서 갱신하며, 클라이언트는 임시 설계도만 저장한다.
REVOKE INSERT, UPDATE ON public.stage_progress FROM authenticated;
GRANT UPDATE (draft_guess) ON public.stage_progress TO authenticated;
DROP POLICY stage_progress_insert_own ON public.stage_progress;
DROP POLICY stage_progress_update_own ON public.stage_progress;
CREATE POLICY stage_progress_update_today_draft ON public.stage_progress
  FOR UPDATE TO authenticated
  USING (auth.uid() = user_id AND status = 'playing' AND challenge_date = (now() AT TIME ZONE 'Asia/Seoul')::date)
  WITH CHECK (auth.uid() = user_id AND status = 'playing' AND challenge_date = (now() AT TIME ZONE 'Asia/Seoul')::date);

CREATE OR REPLACE VIEW public.stage_stats AS
WITH today_progress AS (
  SELECT * FROM public.stage_progress
  WHERE challenge_date = (now() AT TIME ZONE 'Asia/Seoul')::date
), agg AS (
  SELECT
    s.id AS stage_id,
    s.title,
    s.difficulty,
    COUNT(sp.id) FILTER (WHERE sp.status = 'solved' OR sp.best_tries IS NOT NULL) AS clear_count,
    COUNT(sp.id) FILTER (WHERE sp.tries > 0 OR sp.status IN ('solved', 'failed')) AS attempt_users,
    ROUND(AVG(sp.best_tries)::numeric, 2) AS avg_best_tries,
    MIN(sp.best_tries) AS min_best_tries
  FROM public.stages s
  LEFT JOIN today_progress sp ON sp.stage_id = s.id
  WHERE s.is_published = true
  GROUP BY s.id, s.title, s.difficulty
), top_solvers AS (
  SELECT sp.stage_id,
    ARRAY_AGG(p.nickname ORDER BY sp.solved_at ASC NULLS LAST, p.nickname ASC) AS top_nicknames
  FROM today_progress sp
  JOIN agg a ON a.stage_id = sp.stage_id AND sp.best_tries = a.min_best_tries
  JOIN public.ssorapa_profiles p ON p.id = sp.user_id
  GROUP BY sp.stage_id
)
SELECT a.stage_id, a.title, a.difficulty, a.clear_count, a.attempt_users,
  a.avg_best_tries, a.min_best_tries, COALESCE(ts.top_nicknames, ARRAY[]::text[]) AS top_nicknames,
  (now() AT TIME ZONE 'Asia/Seoul')::date AS challenge_date
FROM agg a
LEFT JOIN top_solvers ts ON ts.stage_id = a.stage_id
ORDER BY a.stage_id;

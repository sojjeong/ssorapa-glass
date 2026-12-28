-- 단계별 통계 뷰(stage_stats)에 최단 트라이 1등 닉네임 목록(top_nicknames) 컬럼 추가
-- login_id는 절대 포함하지 않고 공개 닉네임(nickname)만 노출한다.

CREATE OR REPLACE VIEW public.stage_stats AS
WITH agg AS (
  SELECT
    s.id AS stage_id,
    s.title,
    s.difficulty,
    COUNT(sp.id) FILTER (WHERE sp.status = 'solved' OR sp.best_tries IS NOT NULL) AS clear_count,
    COUNT(sp.id) FILTER (WHERE sp.tries > 0 OR sp.status IN ('solved', 'failed')) AS attempt_users,
    ROUND(AVG(sp.best_tries)::numeric, 2) AS avg_best_tries,
    MIN(sp.best_tries) AS min_best_tries
  FROM public.stages s
  LEFT JOIN public.stage_progress sp ON sp.stage_id = s.id
  WHERE s.is_published = true
  GROUP BY s.id, s.title, s.difficulty
),
top_solvers AS (
  SELECT
    sp.stage_id,
    ARRAY_AGG(p.nickname ORDER BY sp.solved_at ASC NULLS LAST, p.nickname ASC) AS top_nicknames
  FROM public.stage_progress sp
  JOIN agg a
    ON a.stage_id = sp.stage_id
   AND a.min_best_tries IS NOT NULL
   AND sp.best_tries = a.min_best_tries
  JOIN public.ssorapa_profiles p ON p.id = sp.user_id
  GROUP BY sp.stage_id
)
SELECT
  a.stage_id,
  a.title,
  a.difficulty,
  a.clear_count,
  a.attempt_users,
  a.avg_best_tries,
  a.min_best_tries,
  COALESCE(ts.top_nicknames, ARRAY[]::text[]) AS top_nicknames
FROM agg a
LEFT JOIN top_solvers ts ON ts.stage_id = a.stage_id
ORDER BY a.stage_id;

GRANT SELECT ON public.stage_stats TO anon, authenticated;

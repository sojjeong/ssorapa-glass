-- 쏘라파 글라스 (SSORAPA GLASS) 초기 데이터베이스 스키마 (DB_DESIGN.md 기준)
-- 기존 프로젝트의 public.profiles와 충돌하지 않도록 ssorapa_profiles / ssorapa_public_profiles 사용

-- 1. 공통 유틸리티 트리거 함수
CREATE OR REPLACE FUNCTION public.ssorapa_set_updated_at()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

-- 2. 프로필 (본인 전용 — login_id 타인 비공개)
CREATE TABLE IF NOT EXISTS public.ssorapa_profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  login_id text NOT NULL CHECK (login_id ~ '^[a-zA-Z0-9_]{4,20}$'),
  nickname text NOT NULL CHECK (char_length(trim(nickname)) BETWEEN 2 AND 16),
  current_stage smallint NOT NULL DEFAULT 1 CHECK (current_stage >= 1),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS ssorapa_profiles_login_id_lower_idx
  ON public.ssorapa_profiles (lower(login_id));

CREATE OR REPLACE FUNCTION public.ssorapa_prevent_login_id_change()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  IF OLD.login_id IS DISTINCT FROM NEW.login_id THEN
    RAISE EXCEPTION 'login_id cannot be changed';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_ssorapa_profiles_updated_at ON public.ssorapa_profiles;
CREATE TRIGGER trg_ssorapa_profiles_updated_at
  BEFORE UPDATE ON public.ssorapa_profiles
  FOR EACH ROW EXECUTE FUNCTION public.ssorapa_set_updated_at();

DROP TRIGGER IF EXISTS trg_ssorapa_profiles_immutable_login_id ON public.ssorapa_profiles;
CREATE TRIGGER trg_ssorapa_profiles_immutable_login_id
  BEFORE UPDATE ON public.ssorapa_profiles
  FOR EACH ROW EXECUTE FUNCTION public.ssorapa_prevent_login_id_change();

-- auth.users 가입 시 ssorapa 앱 유저만 자동 ssorapa_profiles 생성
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

  INSERT INTO public.ssorapa_profiles (id, login_id, nickname, current_stage)
  VALUES (NEW.id, v_login_id, v_nickname, 1)
  ON CONFLICT (id) DO NOTHING;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_ssorapa_auth_user_created ON auth.users;
CREATE TRIGGER on_ssorapa_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_ssorapa_new_user();

-- 공개 프로필 뷰 (login_id 제외)
CREATE OR REPLACE VIEW public.ssorapa_public_profiles AS
  SELECT id, nickname FROM public.ssorapa_profiles;

GRANT SELECT ON public.ssorapa_public_profiles TO anon, authenticated;

-- 아이디 중복 확인 RPC (boolean만 반환)
CREATE OR REPLACE FUNCTION public.check_login_id_available(p_login_id text)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT NOT EXISTS (
    SELECT 1 FROM public.ssorapa_profiles
    WHERE lower(login_id) = lower(trim(p_login_id))
  );
$$;

GRANT EXECUTE ON FUNCTION public.check_login_id_available(text) TO anon, authenticated;

-- 3. 패스워드 초기화 시도 기록 (서버 전용)
CREATE TABLE IF NOT EXISTS public.password_reset_logs (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  login_id text NOT NULL,
  user_id uuid NULL REFERENCES public.ssorapa_profiles(id) ON DELETE SET NULL,
  ip_hash text NULL,
  succeeded boolean NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS password_reset_logs_login_created_idx
  ON public.password_reset_logs (lower(login_id), created_at DESC);

CREATE INDEX IF NOT EXISTS password_reset_logs_ip_created_idx
  ON public.password_reset_logs (ip_hash, created_at DESC);

-- 4. Phase 1: 싱글플레이 스테이지 메타 & 정답(서버 전용)
CREATE TABLE IF NOT EXISTS public.stages (
  id smallint PRIMARY KEY,
  title text NOT NULL,
  difficulty text NOT NULL CHECK (difficulty IN ('easy', 'medium', 'hard')),
  mode text NOT NULL CHECK (mode IN ('basic', 'crystal', 'obsidian', 'both')),
  piece_ids text[] NOT NULL,
  max_wrong_guesses smallint NOT NULL DEFAULT 3 CHECK (max_wrong_guesses >= 1),
  is_published boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.stage_solutions (
  stage_id smallint PRIMARY KEY REFERENCES public.stages(id) ON DELETE CASCADE,
  pieces jsonb NOT NULL,
  metrics jsonb NULL
);

CREATE TABLE IF NOT EXISTS public.stage_progress (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.ssorapa_profiles(id) ON DELETE CASCADE,
  stage_id smallint NOT NULL REFERENCES public.stages(id) ON DELETE CASCADE,
  status text NOT NULL CHECK (status IN ('locked', 'playing', 'solved', 'failed')),
  attempt_no integer NOT NULL DEFAULT 1,
  tries integer NOT NULL DEFAULT 0,
  best_tries integer NULL,
  wrong_guesses integer NOT NULL DEFAULT 0,
  attempt_wrong_guesses smallint NOT NULL DEFAULT 0 CHECK (attempt_wrong_guesses >= 0),
  draft_guess jsonb NOT NULL DEFAULT '[]'::jsonb,
  solved_at timestamptz NULL,
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, stage_id)
);

DROP TRIGGER IF EXISTS trg_stage_progress_updated_at ON public.stage_progress;
CREATE TRIGGER trg_stage_progress_updated_at
  BEFORE UPDATE ON public.stage_progress
  FOR EACH ROW EXECUTE FUNCTION public.ssorapa_set_updated_at();

CREATE TABLE IF NOT EXISTS public.stage_questions (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  progress_id uuid NOT NULL REFERENCES public.stage_progress(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES public.ssorapa_profiles(id) ON DELETE CASCADE,
  stage_id smallint NOT NULL REFERENCES public.stages(id) ON DELETE CASCADE,
  attempt_no integer NOT NULL DEFAULT 1,
  kind text NOT NULL CHECK (kind IN ('beam-exit', 'beam-bounce')),
  question_key text NOT NULL,
  port_id text NOT NULL,
  exit_id text NULL,
  beam_color text NULL,
  bounces smallint NULL,
  absorbed boolean NOT NULL DEFAULT false,
  asked_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (progress_id, attempt_no, question_key)
);

CREATE INDEX IF NOT EXISTS stage_questions_lookup_idx
  ON public.stage_questions (progress_id, attempt_no, asked_at);

CREATE TABLE IF NOT EXISTS public.stage_submissions (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  progress_id uuid NOT NULL REFERENCES public.stage_progress(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES public.ssorapa_profiles(id) ON DELETE CASCADE,
  stage_id smallint NOT NULL REFERENCES public.stages(id) ON DELETE CASCADE,
  attempt_no integer NOT NULL,
  attempt_index smallint NOT NULL CHECK (attempt_index >= 1),
  guess_pieces jsonb NOT NULL,
  is_correct boolean NOT NULL,
  tries_at_submit integer NOT NULL,
  submitted_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.share_snapshots (
  short_code text PRIMARY KEY,
  user_id uuid NOT NULL REFERENCES public.ssorapa_profiles(id) ON DELETE CASCADE,
  nickname text NOT NULL,
  solved_count smallint NOT NULL,
  summary jsonb NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- 단계별 클리어 통계 뷰
CREATE OR REPLACE VIEW public.stage_stats AS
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
ORDER BY s.id;

GRANT SELECT ON public.stage_stats TO anon, authenticated;

-- 5. Phase 2: 실시간 멀티플레이어 (2~5명)
CREATE TABLE IF NOT EXISTS public.rooms (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code text UNIQUE NOT NULL,
  host_id uuid NOT NULL REFERENCES public.ssorapa_profiles(id),
  difficulty text NOT NULL DEFAULT 'medium' CHECK (difficulty IN ('easy', 'medium', 'hard')),
  mode text NOT NULL DEFAULT 'basic' CHECK (mode IN ('basic', 'crystal', 'obsidian', 'both')),
  max_players smallint NOT NULL DEFAULT 4 CHECK (max_players BETWEEN 2 AND 5),
  max_wrong_guesses smallint NOT NULL DEFAULT 3 CHECK (max_wrong_guesses >= 1),
  status text NOT NULL DEFAULT 'waiting' CHECK (status IN ('waiting', 'playing', 'finished', 'cancelled')),
  round_no smallint NOT NULL DEFAULT 1,
  current_turn_seat smallint NULL,
  turn_no integer NOT NULL DEFAULT 0,
  winner_id uuid NULL REFERENCES public.ssorapa_profiles(id),
  started_at timestamptz NULL,
  finished_at timestamptz NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS rooms_status_created_idx
  ON public.rooms (status, created_at DESC);

CREATE TABLE IF NOT EXISTS public.room_puzzles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  room_id uuid NOT NULL REFERENCES public.rooms(id) ON DELETE CASCADE,
  round_no smallint NOT NULL DEFAULT 1,
  difficulty text NOT NULL,
  mode text NOT NULL,
  piece_ids text[] NOT NULL,
  pieces jsonb NOT NULL,
  metrics jsonb NULL,
  seed text NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (room_id, round_no)
);

CREATE TABLE IF NOT EXISTS public.room_players (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  room_id uuid NOT NULL REFERENCES public.rooms(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES public.ssorapa_profiles(id) ON DELETE CASCADE,
  seat_no smallint NOT NULL,
  is_ready boolean NOT NULL DEFAULT false,
  wrong_guesses smallint NOT NULL DEFAULT 0 CHECK (wrong_guesses >= 0),
  joined_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (room_id, user_id),
  UNIQUE (room_id, seat_no)
);

CREATE TABLE IF NOT EXISTS public.room_player_drafts (
  room_player_id uuid PRIMARY KEY REFERENCES public.room_players(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES public.ssorapa_profiles(id) ON DELETE CASCADE,
  round_no smallint NOT NULL DEFAULT 1,
  draft_guess jsonb NOT NULL DEFAULT '[]'::jsonb,
  updated_at timestamptz NOT NULL DEFAULT now()
);

DROP TRIGGER IF EXISTS trg_room_player_drafts_updated_at ON public.room_player_drafts;
CREATE TRIGGER trg_room_player_drafts_updated_at
  BEFORE UPDATE ON public.room_player_drafts
  FOR EACH ROW EXECUTE FUNCTION public.ssorapa_set_updated_at();

CREATE TABLE IF NOT EXISTS public.room_actions (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  room_id uuid NOT NULL REFERENCES public.rooms(id) ON DELETE CASCADE,
  round_no smallint NOT NULL,
  turn_no integer NOT NULL,
  actor_id uuid NOT NULL REFERENCES public.ssorapa_profiles(id),
  kind text NOT NULL CHECK (kind IN ('beam-exit', 'beam-bounce', 'submit')),
  question_key text NULL,
  port_id text NULL,
  exit_id text NULL,
  beam_color text NULL,
  bounces smallint NULL,
  absorbed boolean NOT NULL DEFAULT false,
  is_correct boolean NULL,
  remaining_attempts smallint NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS room_actions_unique_question_idx
  ON public.room_actions (room_id, round_no, question_key)
  WHERE question_key IS NOT NULL;

CREATE INDEX IF NOT EXISTS room_actions_room_round_id_idx
  ON public.room_actions (room_id, round_no, id);

CREATE TABLE IF NOT EXISTS public.room_submissions (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  room_id uuid NOT NULL REFERENCES public.rooms(id) ON DELETE CASCADE,
  round_no smallint NOT NULL,
  action_id bigint NOT NULL REFERENCES public.room_actions(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES public.ssorapa_profiles(id),
  attempt_index smallint NOT NULL CHECK (attempt_index >= 1),
  guess_pieces jsonb NOT NULL,
  is_correct boolean NOT NULL,
  submitted_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS room_submissions_room_round_user_idx
  ON public.room_submissions (room_id, round_no, user_id);

-- 6. RLS 헬퍼 함수 (재귀 방지)
CREATE OR REPLACE FUNCTION public.is_room_member(p_room_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.room_players
    WHERE room_id = p_room_id AND user_id = auth.uid()
  );
$$;

-- 7. Row Level Security (RLS) 정책
ALTER TABLE public.ssorapa_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.password_reset_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.stages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.stage_solutions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.stage_progress ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.stage_questions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.stage_submissions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.share_snapshots ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.rooms ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.room_puzzles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.room_players ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.room_player_drafts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.room_actions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.room_submissions ENABLE ROW LEVEL SECURITY;

-- ssorapa_profiles: 본인만 조회/수정
CREATE POLICY "ssorapa_profiles_select_own" ON public.ssorapa_profiles
  FOR SELECT USING (auth.uid() = id);
CREATE POLICY "ssorapa_profiles_update_own" ON public.ssorapa_profiles
  FOR UPDATE USING (auth.uid() = id) WITH CHECK (auth.uid() = id);

-- stages: 공개 스테이지만 조회 가능
CREATE POLICY "stages_select_published" ON public.stages
  FOR SELECT USING (is_published = true);

-- stage_solutions: 클라이언트 직접 조회 차단 (서비스 롤/Edge Function만 접근)

-- stage_progress: 본인 조회 및 draft_guess 수정
CREATE POLICY "stage_progress_select_own" ON public.stage_progress
  FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "stage_progress_insert_own" ON public.stage_progress
  FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "stage_progress_update_own" ON public.stage_progress
  FOR UPDATE USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

-- stage_questions: 본인만 조회
CREATE POLICY "stage_questions_select_own" ON public.stage_questions
  FOR SELECT USING (auth.uid() = user_id);

-- stage_submissions: 본인만 조회
CREATE POLICY "stage_submissions_select_own" ON public.stage_submissions
  FOR SELECT USING (auth.uid() = user_id);

-- share_snapshots: 전체 공개 조회, 본인 작성
CREATE POLICY "share_snapshots_select_all" ON public.share_snapshots
  FOR SELECT USING (true);
CREATE POLICY "share_snapshots_insert_own" ON public.share_snapshots
  FOR INSERT WITH CHECK (auth.uid() = user_id);

-- rooms: 대기 중인 방 또는 소속 방 조회
CREATE POLICY "rooms_select_waiting_or_member" ON public.rooms
  FOR SELECT USING (status = 'waiting' OR public.is_room_member(id));

-- room_puzzles: 라운드 종료(finished) 시에만 방 참가자 조회 허용
CREATE POLICY "room_puzzles_select_when_finished" ON public.room_puzzles
  FOR SELECT USING (
    public.is_room_member(room_id)
    AND EXISTS (
      SELECT 1 FROM public.rooms r
      WHERE r.id = room_puzzles.room_id AND r.status = 'finished'
    )
  );

-- room_players: 같은 방 참가자 또는 대기실 조회
CREATE POLICY "room_players_select_room" ON public.room_players
  FOR SELECT USING (
    public.is_room_member(room_id)
    OR EXISTS (SELECT 1 FROM public.rooms r WHERE r.id = room_players.room_id AND r.status = 'waiting')
  );

-- room_player_drafts: 본인 추리 시트만 읽기/쓰기
CREATE POLICY "room_player_drafts_own_all" ON public.room_player_drafts
  FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

-- room_actions: 같은 방 참가자 조회
CREATE POLICY "room_actions_select_member" ON public.room_actions
  FOR SELECT USING (public.is_room_member(room_id));

-- room_submissions: 본인 또는 라운드 종료 시 방 참가자 조회
CREATE POLICY "room_submissions_select_own_or_finished" ON public.room_submissions
  FOR SELECT USING (
    auth.uid() = user_id
    OR (
      public.is_room_member(room_id)
      AND EXISTS (
        SELECT 1 FROM public.rooms r
        WHERE r.id = room_submissions.room_id AND r.status = 'finished'
      )
    )
  );

-- 8. Realtime Publication 활성화 (스포일러 테이블 제외)
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'rooms'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.rooms;
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'room_players'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.room_players;
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'room_actions'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.room_actions;
  END IF;
END $$;

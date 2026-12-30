import type {
  BeamColor,
  Difficulty,
  GameMode,
  PieceId,
  PiecePlacement,
  QuestionKind,
  StageStatus,
} from '@ssorapa/game-engine';
import { loginIdToInternalEmail, type ShareStageSummary } from '@ssorapa/shared';
import { invokeEdgeFunction, supabase } from '../lib/supabase';
import type { UserProfile } from '../store/useAppStore';

export interface StageRow {
  id: number;
  title: string;
  difficulty: Difficulty;
  mode: GameMode;
  piece_ids: PieceId[];
  max_wrong_guesses: number;
}

export interface StageProgressRow {
  id: string;
  user_id: string;
  stage_id: number;
  challenge_date: string;
  status: StageStatus;
  attempt_no: number;
  tries: number;
  best_tries: number | null;
  wrong_guesses: number;
  attempt_wrong_guesses: number;
  draft_guess: PiecePlacement[];
  solved_at: string | null;
  updated_at: string;
}

export interface StageQuestionRow {
  id: number;
  progress_id: string;
  stage_id: number;
  attempt_no: number;
  kind: QuestionKind;
  question_key: string;
  port_id: string;
  exit_id: string | null;
  beam_color: BeamColor | null;
  bounces: number | null;
  absorbed: boolean;
  asked_at: string;
}

export interface StageStatRow {
  stage_id: number;
  title: string;
  difficulty: Difficulty;
  clear_count: number;
  attempt_users: number;
  avg_best_tries: number | null;
  min_best_tries: number | null;
  top_nicknames?: string[];
}

export interface ShareSnapshotRow {
  short_code: string;
  nickname: string;
  solved_count: number;
  summary: { stages: ShareStageSummary[]; challengeDate?: string };
  created_at: string;
}

export interface RoomRow {
  id: string;
  code: string;
  host_id: string;
  difficulty: Difficulty;
  mode: GameMode;
  max_players: number;
  max_wrong_guesses: number;
  status: 'waiting' | 'playing' | 'finished' | 'cancelled';
  round_no: number;
  current_turn_seat: number | null;
  turn_no: number;
  winner_id: string | null;
  started_at: string | null;
  finished_at: string | null;
  created_at: string;
}

export interface RoomPlayerRow {
  id: string;
  room_id: string;
  user_id: string;
  seat_no: number;
  is_ready: boolean;
  wrong_guesses: number;
  joined_at: string;
  nickname?: string;
}

export interface RoomActionRow {
  id: number;
  room_id: string;
  round_no: number;
  turn_no: number;
  actor_id: string;
  kind: 'beam-exit' | 'beam-bounce' | 'submit';
  question_key: string | null;
  port_id: string | null;
  exit_id: string | null;
  beam_color: BeamColor | null;
  bounces: number | null;
  absorbed: boolean;
  is_correct: boolean | null;
  remaining_attempts: number | null;
  created_at: string;
}

export interface RoomSubmissionRow {
  id: number;
  user_id: string;
  attempt_index: number;
  guess_pieces: PiecePlacement[];
  is_correct: boolean;
  submitted_at: string;
}

export const authApi = {
  async checkLoginIdAvailable(loginId: string): Promise<boolean> {
    const { data, error } = await supabase.rpc('check_login_id_available', {
      p_login_id: loginId.trim(),
    });
    if (error) throw new Error(error.message);
    return Boolean(data);
  },

  async signup(loginId: string, password: string, nickname: string): Promise<UserProfile> {
    await invokeEdgeFunction('auth-signup', { loginId, password, nickname }, false);
    return authApi.login(loginId, password);
  },

  async login(loginId: string, password: string): Promise<UserProfile> {
    const email = loginIdToInternalEmail(loginId);
    const { data, error } = await supabase.auth.signInWithPassword({ email, password });
    if (error || !data.user) {
      throw new Error('아이디 또는 비밀번호가 올바르지 않습니다.');
    }
    const profile = await authApi.getMyProfile(data.user.id);
    if (!profile) {
      throw new Error('프로필 정보를 불러오지 못했습니다.');
    }
    return profile;
  },

  async logout(): Promise<void> {
    await supabase.auth.signOut();
  },

  async resetPassword(loginId: string, nickname: string, newPassword: string): Promise<void> {
    await invokeEdgeFunction('reset-password', { loginId, nickname, newPassword }, false);
  },

  async getMyProfile(userId: string): Promise<UserProfile | null> {
    const { data, error } = await supabase
      .from('ssorapa_profiles')
      .select('id, login_id, nickname, current_stage, is_admin')
      .eq('id', userId)
      .maybeSingle();
    if (error || !data) return null;
    const row = data as Omit<UserProfile, 'is_admin'> & { is_admin?: boolean | null };
    return {
      ...row,
      is_admin: Boolean(row.is_admin),
    };
  },
};

export const singleplayApi = {
  async fetchTodayChallenge() {
    return invokeEdgeFunction<{ date: string; nextAt: number; serverNow: number }>(
      'singleplay-action', { action: 'today' }, false,
    );
  },

  async fetchStages(): Promise<StageRow[]> {
    const { data, error } = await supabase
      .from('stages')
      .select('id, title, difficulty, mode, piece_ids, max_wrong_guesses')
      .eq('is_published', true)
      .order('id', { ascending: true });
    if (error) throw new Error(error.message);
    return (data ?? []) as StageRow[];
  },

  async fetchProgressMap(userId: string, challengeDate: string): Promise<Record<number, StageProgressRow>> {
    const { data, error } = await supabase
      .from('stage_progress')
      .select('*')
      .eq('user_id', userId)
      .eq('challenge_date', challengeDate);
    if (error) throw new Error(error.message);
    const map: Record<number, StageProgressRow> = {};
    for (const row of (data ?? []) as StageProgressRow[]) {
      map[row.stage_id] = row;
    }
    return map;
  },

  async fetchQuestions(progressId: string, attemptNo: number): Promise<StageQuestionRow[]> {
    const { data, error } = await supabase
      .from('stage_questions')
      .select('*')
      .eq('progress_id', progressId)
      .eq('attempt_no', attemptNo)
      .order('asked_at', { ascending: true });
    if (error) throw new Error(error.message);
    return (data ?? []) as StageQuestionRow[];
  },

  async askQuestion(challengeDate: string, stageId: number, kind: QuestionKind, portId: string) {
    return invokeEdgeFunction<{
      recorded: boolean;
      question: StageQuestionRow;
      progress: StageProgressRow;
    }>('singleplay-action', { action: 'ask', challengeDate, stageId, kind, portId });
  },

  async saveDraft(progressId: string, attemptNo: number, draft: PiecePlacement[]) {
    const { error } = await supabase
      .from('stage_progress')
      .update({ draft_guess: draft })
      .eq('id', progressId)
      .eq('attempt_no', attemptNo);
    if (error) throw new Error(error.message);
  },

  async submitGuess(challengeDate: string, stageId: number, pieces: PiecePlacement[]) {
    return invokeEdgeFunction<{
      isCorrect: boolean;
      status: StageStatus;
      remainingAttempts: number;
      progress: StageProgressRow;
      solution?: PiecePlacement[];
    }>('singleplay-action', { action: 'submit', challengeDate, stageId, pieces });
  },

  async restartStage(challengeDate: string, stageId: number) {
    return invokeEdgeFunction<{ progress: StageProgressRow }>('singleplay-action', {
      action: 'restart',
      challengeDate,
      stageId,
    });
  },

  async revealSolution(challengeDate: string, stageId: number) {
    return invokeEdgeFunction<{ solution: PiecePlacement[] }>('singleplay-action', {
      action: 'reveal',
      challengeDate,
      stageId,
    });
  },

  async fetchStats(challengeDate: string): Promise<StageStatRow[]> {
    const { data, error } = await supabase.from('stage_stats').select('*').eq('challenge_date', challengeDate);
    if (error) throw new Error(error.message);
    return (data ?? []) as StageStatRow[];
  },
};

export const shareApi = {
  async createSnapshot(
    userId: string,
    nickname: string,
    stages: ShareStageSummary[],
    challengeDate: string,
  ): Promise<string> {
    const chars = 'abcdefghjkmnpqrstuvwxyz23456789';
    let shortCode = '';
    for (let i = 0; i < 6; i++) shortCode += chars[Math.floor(Math.random() * chars.length)];
    const solvedCount = stages.filter((s) => s.status === 'solved').length;

    const { error } = await supabase.from('share_snapshots').insert({
      short_code: shortCode,
      user_id: userId,
      nickname,
      solved_count: solvedCount,
      summary: { stages, challengeDate },
    });
    if (error) throw new Error(error.message);
    return shortCode;
  },

  async fetchSnapshot(shortCode: string): Promise<ShareSnapshotRow | null> {
    const { data, error } = await supabase
      .from('share_snapshots')
      .select('short_code, nickname, solved_count, summary, created_at')
      .eq('short_code', shortCode)
      .maybeSingle();
    if (error) throw new Error(error.message);
    return data as ShareSnapshotRow | null;
  },
};

export const multiplayerApi = {
  async listWaitingRooms(): Promise<(RoomRow & { playerCount: number; hostNickname: string })[]> {
    const { data: rooms, error } = await supabase
      .from('rooms')
      .select('*')
      .eq('status', 'waiting')
      .order('created_at', { ascending: false })
      .limit(20);
    if (error) throw new Error(error.message);
    const list = (rooms ?? []) as RoomRow[];
    if (list.length === 0) return [];

    const roomIds = list.map((r) => r.id);
    const hostIds = [...new Set(list.map((r) => r.host_id))];

    const [{ data: players }, { data: profiles }] = await Promise.all([
      supabase.from('room_players').select('room_id').in('room_id', roomIds),
      supabase.from('ssorapa_public_profiles').select('id, nickname').in('id', hostIds),
    ]);

    const countMap = new Map<string, number>();
    for (const p of players ?? []) {
      countMap.set(p.room_id, (countMap.get(p.room_id) ?? 0) + 1);
    }
    const nickMap = new Map<string, string>(
      (profiles ?? []).map((p) => [p.id as string, p.nickname as string]),
    );

    return list.map((r) => ({
      ...r,
      playerCount: countMap.get(r.id) ?? 0,
      hostNickname: nickMap.get(r.host_id) ?? '복원 장인',
    }));
  },

  async createRoom(difficulty: Difficulty, mode: GameMode, maxPlayers: number): Promise<RoomRow> {
    const res = await invokeEdgeFunction<{ room: RoomRow }>('room-manage', {
      action: 'create',
      difficulty,
      mode,
      maxPlayers,
    });
    return res.room;
  },

  async joinRoom(code: string): Promise<RoomRow> {
    const res = await invokeEdgeFunction<{ room: RoomRow }>('room-manage', {
      action: 'join',
      code,
    });
    return res.room;
  },

  async leaveRoom(roomId: string): Promise<void> {
    await invokeEdgeFunction('room-manage', { action: 'leave', roomId });
  },

  async toggleReady(roomId: string): Promise<void> {
    await invokeEdgeFunction('room-manage', { action: 'toggle_ready', roomId });
  },

  async startRoom(roomId: string): Promise<RoomRow> {
    const res = await invokeEdgeFunction<{ room: RoomRow }>('room-manage', {
      action: 'start',
      roomId,
    });
    return res.room;
  },

  async rematchRoom(roomId: string): Promise<RoomRow> {
    const res = await invokeEdgeFunction<{ room: RoomRow }>('room-manage', {
      action: 'rematch',
      roomId,
    });
    return res.room;
  },

  async fetchRoomBundle(code: string, userId: string) {
    const { data: room, error } = await supabase
      .from('rooms')
      .select('*')
      .eq('code', code.toUpperCase())
      .maybeSingle();
    if (error) throw new Error(error.message);
    if (!room) return null;

    const typedRoom = room as RoomRow;
    const { data: rawPlayers } = await supabase
      .from('room_players')
      .select('*')
      .eq('room_id', typedRoom.id)
      .order('seat_no', { ascending: true });
    const players = (rawPlayers ?? []) as RoomPlayerRow[];

    const userIds = [...new Set(players.map((p) => p.user_id))];
    const { data: profiles } = userIds.length
      ? await supabase.from('ssorapa_public_profiles').select('id, nickname').in('id', userIds)
      : { data: [] };
    const nickMap = new Map<string, string>(
      (profiles ?? []).map((p) => [p.id as string, p.nickname as string]),
    );
    const enrichedPlayers = players.map((p) => ({
      ...p,
      nickname: nickMap.get(p.user_id) ?? '복원 장인',
    }));

    const { data: actions } = await supabase
      .from('room_actions')
      .select('*')
      .eq('room_id', typedRoom.id)
      .eq('round_no', typedRoom.round_no)
      .order('id', { ascending: true });

    const myPlayer = enrichedPlayers.find((p) => p.user_id === userId);
    let myDraft: PiecePlacement[] = [];
    if (myPlayer) {
      const { data: draftRow } = await supabase
        .from('room_player_drafts')
        .select('round_no, draft_guess')
        .eq('room_player_id', myPlayer.id)
        .maybeSingle();
      if (draftRow && draftRow.round_no === typedRoom.round_no) {
        myDraft = (draftRow.draft_guess ?? []) as PiecePlacement[];
      }
    }

    let solution: PiecePlacement[] | null = null;
    let submissions: RoomSubmissionRow[] = [];
    if (typedRoom.status === 'finished') {
      const [{ data: puzzleRow }, { data: subRows }] = await Promise.all([
        supabase
          .from('room_puzzles')
          .select('pieces')
          .eq('room_id', typedRoom.id)
          .eq('round_no', typedRoom.round_no)
          .maybeSingle(),
        supabase
          .from('room_submissions')
          .select('id, user_id, attempt_index, guess_pieces, is_correct, submitted_at')
          .eq('room_id', typedRoom.id)
          .eq('round_no', typedRoom.round_no)
          .order('submitted_at', { ascending: true }),
      ]);
      solution = (puzzleRow?.pieces as PiecePlacement[] | undefined) ?? null;
      submissions = (subRows ?? []) as RoomSubmissionRow[];
    }

    return {
      room: typedRoom,
      players: enrichedPlayers,
      actions: (actions ?? []) as RoomActionRow[],
      myPlayer: myPlayer ?? null,
      myDraft,
      solution,
      submissions,
    };
  },

  async saveRoomDraft(roomPlayerId: string, userId: string, roundNo: number, draft: PiecePlacement[]) {
    const { error } = await supabase.from('room_player_drafts').upsert(
      {
        room_player_id: roomPlayerId,
        user_id: userId,
        round_no: roundNo,
        draft_guess: draft,
      },
      { onConflict: 'room_player_id' },
    );
    if (error) throw new Error(error.message);
  },

  async ask(roomId: string, kind: QuestionKind, portId: string) {
    return invokeEdgeFunction('room-action', { action: 'ask', roomId, kind, portId });
  },

  async submit(roomId: string, pieces: PiecePlacement[]) {
    return invokeEdgeFunction<{
      isCorrect: boolean;
      remainingAttempts?: number;
      finished: boolean;
    }>('room-action', { action: 'submit', roomId, pieces });
  },
};

export interface FeedbackSubmitPayload {
  category: 'bug' | 'idea' | 'etc';
  message: string;
  contactEmail?: string;
  context?: Record<string, unknown>;
}

export type FeedbackStatus = 'open' | 'reviewing' | 'resolved' | 'closed';

export interface FeedbackReportRow {
  id: string;
  user_id: string | null;
  nickname: string | null;
  category: 'bug' | 'idea' | 'etc';
  message: string;
  contact_email: string | null;
  context_json: Record<string, unknown>;
  status: FeedbackStatus;
  created_at: string;
  resolved_at: string | null;
}

export const feedbackApi = {
  async submit(payload: FeedbackSubmitPayload) {
    return invokeEdgeFunction<{ ok: boolean; id: string }>(
      'submit-feedback',
      {
        category: payload.category,
        message: payload.message,
        contactEmail: payload.contactEmail,
        context: payload.context,
      },
      false,
    );
  },
};

export const adminFeedbackApi = {
  async list(): Promise<FeedbackReportRow[]> {
    const res = await invokeEdgeFunction<{ reports: FeedbackReportRow[] }>('admin-feedback', {
      action: 'list',
    });
    return res.reports ?? [];
  },

  async updateStatus(id: string, status: FeedbackStatus): Promise<FeedbackReportRow> {
    const res = await invokeEdgeFunction<{ ok: boolean; report: FeedbackReportRow }>(
      'admin-feedback',
      { action: 'update-status', id, status },
    );
    return res.report;
  },
};

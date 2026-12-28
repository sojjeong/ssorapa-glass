// localStorage 진행 상태 관리: 현재 단계, 단계별 트라이 횟수, 성공/실패 여부
export type StageStatus = 'locked' | 'playing' | 'solved' | 'failed';

// 단계별 질문 기록: 랜턴(위치·색 / 반사 횟수)과 칸 들여다보기
export type QuestionRecord =
  | { kind: 'beam-exit'; portId: string; exitId: string | null;
      color: string | null; absorbed: boolean; askedAt: string }
  | { kind: 'beam-bounce'; portId: string; bounces: number;
      absorbed: boolean; askedAt: string }
  | { kind: 'peek'; col: number; row: number;
      cellColor: string | null; askedAt: string };

export interface StageRecord {
  status: StageStatus;
  tries: number;       // 해당 단계에서 사용한 시도(질문/제출) 횟수
  wrongGuesses: number;
  solvedAt?: string;
  questions: QuestionRecord[]; // 질문 기록 (구버전 데이터에는 없을 수 있어 로드 시 보정)
}

export interface PlayerProgress {
  currentStage: number; // 1 ~ 10
  stages: Record<number, StageRecord>;
}

const STORAGE_KEY = 'ssorapa_glass_progress_v1';

const createInitialProgress = (): PlayerProgress => {
  const stages: Record<number, StageRecord> = {};
  for (let i = 1; i <= 10; i++) {
    stages[i] = {
      status: i === 1 ? 'playing' : 'locked',
      tries: 0,
      wrongGuesses: 0,
      questions: [],
    };
  }
  return { currentStage: 1, stages };
};

// 구버전(questions 없음) 데이터를 현재 구조로 보정
function normalizeProgress(parsed: unknown): PlayerProgress {
  const base = createInitialProgress();
  if (!parsed || typeof parsed !== 'object') return base;
  const p = parsed as Partial<PlayerProgress>;
  const stages: Record<number, StageRecord> = {};
  for (let i = 1; i <= 10; i++) {
    const rec = p.stages?.[i];
    stages[i] = {
      status: rec?.status ?? base.stages[i].status,
      tries: typeof rec?.tries === 'number' ? rec.tries : 0,
      wrongGuesses: typeof rec?.wrongGuesses === 'number' ? rec.wrongGuesses : 0,
      ...(rec?.solvedAt ? { solvedAt: rec.solvedAt } : {}),
      questions: Array.isArray(rec?.questions) ? rec.questions : [],
    };
  }
  const currentStage =
    typeof p.currentStage === 'number' && p.currentStage >= 1 && p.currentStage <= 10
      ? p.currentStage : 1;
  return { currentStage, stages };
}

export function loadProgress(): PlayerProgress {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return createInitialProgress();
    return normalizeProgress(JSON.parse(raw));
  } catch {
    return createInitialProgress();
  }
}

export function saveProgress(progress: PlayerProgress) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(progress));
}

// 트라이 횟수 +1
export function incrementTry(stage: number): PlayerProgress {
  const progress = loadProgress();
  const record = progress.stages[stage] ?? { status: 'playing' as StageStatus, tries: 0, wrongGuesses: 0, questions: [] };
  record.tries += 1;
  progress.stages[stage] = record;
  saveProgress(progress);
  return progress;
}

// 단계 클리어 시 다음 단계 자동 해금
export function markStageSolved(stage: number): PlayerProgress {
  const progress = loadProgress();
  progress.stages[stage] = {
    ...progress.stages[stage],
    status: 'solved',
    solvedAt: new Date().toISOString(),
  };

  if (stage < 10 && progress.stages[stage + 1]?.status === 'locked') {
    progress.stages[stage + 1].status = 'playing';
    progress.currentStage = stage + 1;
  }

  saveProgress(progress);
  return progress;
}

// 실패 기록
export function markStageFailed(stage: number): PlayerProgress {
  const progress = loadProgress();
  const record = progress.stages[stage];
  if (record) {
    record.status = 'failed';
    record.wrongGuesses += 1;
  }
  saveProgress(progress);
  return progress;
}

// 질문 중복 판정 키: 같은 포트+같은 모드, 같은 칸 재질문은 트라이 제외
export function questionKey(q: QuestionRecord): string {
  return q.kind === 'peek' ? `peek:${q.col},${q.row}` : `${q.kind}:${q.portId}`;
}

export function getStageQuestions(stage: number): QuestionRecord[] {
  return loadProgress().stages[stage]?.questions ?? [];
}

/**
 * 질문을 기록한다. 새 질문이면 트라이를 1 올리고 recorded=true,
 * 이미 물어본 질문이면 기록·트라이를 바꾸지 않고 recorded=false.
 */
export function recordQuestion(
  stage: number,
  question: QuestionRecord,
): { progress: PlayerProgress; recorded: boolean } {
  const progress = loadProgress();
  const record = progress.stages[stage] ??
    { status: 'playing' as StageStatus, tries: 0, wrongGuesses: 0, questions: [] };
  record.questions ??= [];
  if (record.questions.some((q) => questionKey(q) === questionKey(question))) {
    progress.stages[stage] = record;
    return { progress, recorded: false };
  }
  record.questions.push(question);
  record.tries += 1;
  progress.stages[stage] = record;
  saveProgress(progress);
  return { progress, recorded: true };
}

// 단계 다시 시작: 해당 단계 질문 기록만 지운다 (상태·트라이 누적은 유지)
export function clearStageQuestions(stage: number): PlayerProgress {
  const progress = loadProgress();
  if (progress.stages[stage]) {
    progress.stages[stage].questions = [];
    saveProgress(progress);
  }
  return progress;
}

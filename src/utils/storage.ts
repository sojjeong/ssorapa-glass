// localStorage 진행 상태 관리: 현재 단계, 단계별 트라이 횟수, 성공/실패 여부
export type StageStatus = 'locked' | 'playing' | 'solved' | 'failed';

export interface StageRecord {
  status: StageStatus;
  tries: number;       // 해당 단계에서 사용한 시도(질문/제출) 횟수
  wrongGuesses: number;
  solvedAt?: string;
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
    };
  }
  return { currentStage: 1, stages };
};

export function loadProgress(): PlayerProgress {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return createInitialProgress();
    return JSON.parse(raw) as PlayerProgress;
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
  const record = progress.stages[stage] ?? { status: 'playing' as StageStatus, tries: 0, wrongGuesses: 0 };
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

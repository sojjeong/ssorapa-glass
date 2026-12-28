import { DIFFICULTY_KO, type Difficulty, type StageStatus } from '@ssorapa/game-engine';

export interface ShareStageSummary {
  stage: number;
  difficulty: Difficulty;
  status: StageStatus;
  tries: number;
}

export function buildKakaoShareText(
  stages: readonly ShareStageSummary[],
  shareUrl: string,
  nickname?: string,
): string {
  const solved = stages.filter((s) => s.status === 'solved');
  const failed = stages.filter((s) => s.status === 'failed');
  const summaryLines = [...solved, ...failed].map(({ stage, difficulty, status, tries }) => {
    const result = status === 'solved' ? '✓ 성공' : '✗ 실패';
    return `${stage}단계 (${DIFFICULTY_KO[difficulty]}) · ${result} · 행동 ${tries}회`;
  });

  const owner = nickname ? `${nickname}님의 복원 기록` : '나의 복원 기록';
  const header = `🔮 쏘라파 글라스\n${owner} (${solved.length}/10 완료)\n`;

  return [
    header,
    summaryLines.length > 0 ? summaryLines.join('\n') : '아직 복원 기록이 없습니다.',
    `\n👉 빛 단서로 창 복원하기: ${shareUrl}`,
  ].join('\n');
}

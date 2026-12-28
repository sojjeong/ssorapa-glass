import type { Difficulty, StageStatus } from '@ssorapa/game-engine';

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

  const solvedLines = solved.map((s) => {
    const badge = s.difficulty === 'hard' ? '🔥' : s.difficulty === 'medium' ? '✨' : '🟢';
    return `${badge} ${s.stage}단계: ${s.tries}트라이 성공`;
  });
  const failedLines = failed.map((s) => `❌ ${s.stage}단계: ${s.tries}트라이 실패`);
  const summaryLines = [...solvedLines, ...failedLines];

  const owner = nickname ? `${nickname}님의 복원 기록` : '나의 복원 기록';
  const header = `🔮 쏘라파 글라스 (SSORAPA GLASS)\n${owner} (${solved.length}/10 완료)\n`;

  return [
    header,
    summaryLines.length > 0 ? summaryLines.join('\n') : '아직 도전 기록이 없습니다.',
    `\n👉 나도 도전하기: ${shareUrl}`,
  ].join('\n');
}

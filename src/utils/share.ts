// 카카오톡 공유 문구 생성기: Web Share API 또는 클립보드 복사
import type { PlayerProgress } from './storage.ts';
import { STATIC_STAGES } from '../data/stages.ts';

export function buildKakaoShareText(progress: PlayerProgress, siteUrl: string): string {
  const solvedStages = Object.entries(progress.stages)
    .filter(([, r]) => r.status === 'solved')
    .map(([stageNum, r]) => {
      const num = Number(stageNum);
      const info = STATIC_STAGES.find((s) => s.stage === num);
      const badge =
        info?.difficulty === 'hard'
          ? '🔥'
          : info?.difficulty === 'medium'
          ? '✨'
          : '🟢';
      return `${badge} ${num}단계: ${r.tries}트라이 성공`;
    });

  const failedStages = Object.entries(progress.stages)
    .filter(([, r]) => r.status === 'failed')
    .map(([stageNum, r]) => `❌ ${stageNum}단계: ${r.tries}트라이 실패`);

  const summaryLines = [...solvedStages, ...failedStages];
  const header = `🔮 쏘라파 글라스 (SSORAPA GLASS)\n나의 복원 기록 (${solvedStages.length}/10 완료)\n`;

  return [
    header,
    summaryLines.length > 0 ? summaryLines.join('\n') : '아직 도전 기록이 없습니다.',
    `\n👉 나도 도전하기: ${siteUrl}`,
  ].join('\n');
}

// 복사 & 카카오톡 공유 트리거
export async function shareProgress(progress: PlayerProgress, siteUrl: string) {
  const text = buildKakaoShareText(progress, siteUrl);

  // 모바일 네이티브 공유 시트 지원 시 (카카오톡 바로 선택 가능)
  if (typeof navigator !== 'undefined' && navigator.share) {
    try {
      await navigator.share({
        title: '쏘라파 글라스 - 나의 복원 기록',
        text,
      });
      return 'shared';
    } catch {
      // 사용자가 공유창을 닫았을 때는 무시
    }
  }

  // PC 또는 미지원 브라우저: 클립보드 복사
  await navigator.clipboard.writeText(text);
  return 'copied';
}

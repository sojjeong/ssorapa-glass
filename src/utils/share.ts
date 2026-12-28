// 카카오톡 공유 문구 생성기: Web Share API 또는 클립보드 복사
import { buildKakaoShareText as formatShareText, type ShareStageSummary } from '@ssorapa/shared';
import type { PlayerProgress } from './storage.ts';
import { STATIC_STAGES } from '../data/stages.ts';

export function buildKakaoShareText(progress: PlayerProgress, siteUrl: string): string {
  const stages = Object.entries(progress.stages).map<ShareStageSummary>(([stageNum, record]) => {
    const stage = Number(stageNum);
    const info = STATIC_STAGES.find((entry) => entry.stage === stage);
    return { stage, difficulty: info?.difficulty ?? 'easy', status: record.status, tries: record.tries };
  });
  return formatShareText(stages, siteUrl);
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

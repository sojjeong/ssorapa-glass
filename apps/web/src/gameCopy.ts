import type { QuestionKind } from '@ssorapa/game-engine';

export const RESTORATION_GOAL =
  '창틀 가장자리에 빛을 비춰 출구와 색깔을 확인하세요. 빛 단서로 스테인드 글라스 조각의 위치와 방향을 찾아 창을 복원하세요.';

export const BEAM_ACTION = '빛 비추기';
export const RESTORATION_DESIGN = '복원 설계도';
export const RESTORATION_DESIGN_HINT =
  '빛 단서를 바탕으로 조각을 돌리거나 뒤집어 복원 설계도에 배치하세요.';

export const BEAM_QUESTION_LABELS: Record<QuestionKind, string> = {
  'beam-exit': '출구·색깔',
  'beam-bounce': '반사 횟수',
};

export const BEAM_QUESTION_HINTS: Record<QuestionKind, string> = {
  'beam-exit': '창틀 가장자리를 누르면 빛이 나오는 출구와 색깔을 확인할 수 있어요.',
  'beam-bounce': '창틀 가장자리를 누르면 빛이 조각에 몇 번 반사됐는지 확인할 수 있어요.',
};

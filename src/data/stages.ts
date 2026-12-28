// 정적 10단계 데이터 (DB 없음)
// 좌표/회전 규약은 src/game-spec.ts와 동일하다:
// - x, y: 회전·뒤집기 후 정규화한 조각 다각형의 최소 격자점(왼쪽 위) 위치. x=0~9, y=0~7
// - rotation: 기본 방향에서 시계 방향 90도 단위 회전 (조각 변환은 game-spec의 transformPolygon과 동일)
// - flipped: 뒤집기(거울상) 여부
// 모양: tri_small은 앰버 직각이등변삼각형(두 변 각 2칸),
// tri_isosceles_small은 크리스탈 이등변삼각형(밑변 2칸·높이 1칸),
// obsidian_1x2도 같은 이등변삼각형(1×2칸)이다.
// 모든 배치는 배치 규칙 검증기(보드 안/변 접촉 금지/겹침 금지/완전 은폐 금지)와
// 36개 포트 시뮬레이터를 통과한 값이며, test/logic.test.js에서 검증한다.
export type GameMode = 'basic' | 'crystal' | 'obsidian' | 'both';
export type Difficulty = 'easy' | 'medium' | 'hard';
export type PieceColor = 'red' | 'yellow' | 'blue' | 'white' | 'crystal' | 'obsidian';
export type PieceShape =
  | 'parallelogram'
  | 'tri_small'
  | 'tri_large'
  | 'rhombus'
  | 'tri_isosceles_small'
  | 'obsidian_1x2';

export interface PiecePlacement {
  id: string;
  color: PieceColor;
  shape: PieceShape;
  x: number; // 0~9 (좌->우)
  y: number; // 0~7 (상->하)
  rotation: 0 | 90 | 180 | 270;
  flipped?: boolean;
}

export interface StageConfig {
  stage: number; // 1 ~ 10
  title: string;
  difficulty: Difficulty;
  mode: GameMode;
  pieces: PiecePlacement[];
}

export const STATIC_STAGES: StageConfig[] = [
  // 난이도 지표: 최대 반사 2회, 평균 반사 0.78회, 색 혼합 포트 0곳
  {
    stage: 1,
    title: '새벽의 첫 빛',
    difficulty: 'easy',
    mode: 'basic',
    pieces: [
      { id: 'red', color: 'red', shape: 'parallelogram', x: 3, y: 6, rotation: 180, flipped: true },
      { id: 'yellow', color: 'yellow', shape: 'tri_small', x: 6, y: 5, rotation: 90 },
      { id: 'blue', color: 'blue', shape: 'tri_large', x: 1, y: 2, rotation: 90, flipped: true },
      { id: 'white_r', color: 'white', shape: 'rhombus', x: 7, y: 3, rotation: 270 },
      { id: 'white_t', color: 'white', shape: 'tri_large', x: 5, y: 2, rotation: 270 },
    ],
  },
  // 난이도 지표: 최대 반사 2회, 평균 반사 0.89회, 색 혼합 포트 2곳
  {
    stage: 2,
    title: '고요한 회랑',
    difficulty: 'easy',
    mode: 'basic',
    pieces: [
      { id: 'red', color: 'red', shape: 'parallelogram', x: 3, y: 3, rotation: 180, flipped: true },
      { id: 'yellow', color: 'yellow', shape: 'tri_small', x: 5, y: 2, rotation: 180 },
      { id: 'blue', color: 'blue', shape: 'tri_large', x: 5, y: 5, rotation: 180 },
      { id: 'white_r', color: 'white', shape: 'rhombus', x: 8, y: 1, rotation: 180 },
      { id: 'white_t', color: 'white', shape: 'tri_large', x: 2, y: 0, rotation: 270, flipped: true },
    ],
  },
  // 난이도 지표: 최대 반사 2회, 평균 반사 1회, 색 혼합 포트 2곳
  {
    stage: 3,
    title: '빛이 머무는 창',
    difficulty: 'easy',
    mode: 'basic',
    pieces: [
      { id: 'red', color: 'red', shape: 'parallelogram', x: 5, y: 7, rotation: 180, flipped: true },
      { id: 'yellow', color: 'yellow', shape: 'tri_small', x: 3, y: 5, rotation: 90 },
      { id: 'blue', color: 'blue', shape: 'tri_large', x: 8, y: 3, rotation: 270 },
      { id: 'white_r', color: 'white', shape: 'rhombus', x: 4, y: 0, rotation: 90 },
      { id: 'white_t', color: 'white', shape: 'tri_large', x: 4, y: 2, rotation: 90, flipped: true },
    ],
  },
  // 난이도 지표: 최대 반사 4회, 평균 반사 1회, 색 혼합 포트 4곳
  {
    stage: 4,
    title: '색이 섞이는 오후',
    difficulty: 'medium',
    mode: 'basic',
    pieces: [
      { id: 'red', color: 'red', shape: 'parallelogram', x: 2, y: 4, rotation: 270 },
      { id: 'yellow', color: 'yellow', shape: 'tri_small', x: 1, y: 1, rotation: 270 },
      { id: 'blue', color: 'blue', shape: 'tri_large', x: 3, y: 4, rotation: 0, flipped: true },
      { id: 'white_r', color: 'white', shape: 'rhombus', x: 3, y: 0, rotation: 90, flipped: true },
      { id: 'white_t', color: 'white', shape: 'tri_large', x: 4, y: 1, rotation: 0 },
    ],
  },
  // 난이도 지표: 최대 반사 3회, 평균 반사 1.11회, 색 혼합 포트 6곳
  {
    stage: 5,
    title: '얽힌 빛줄기',
    difficulty: 'medium',
    mode: 'basic',
    pieces: [
      { id: 'red', color: 'red', shape: 'parallelogram', x: 5, y: 4, rotation: 270 },
      { id: 'yellow', color: 'yellow', shape: 'tri_small', x: 3, y: 1, rotation: 180 },
      { id: 'blue', color: 'blue', shape: 'tri_large', x: 7, y: 2, rotation: 270 },
      { id: 'white_r', color: 'white', shape: 'rhombus', x: 0, y: 4, rotation: 270, flipped: true },
      { id: 'white_t', color: 'white', shape: 'tri_large', x: 1, y: 6, rotation: 180, flipped: true },
    ],
  },
  // 난이도 지표: 최대 반사 3회, 평균 반사 1.22회, 색 혼합 포트 6곳
  {
    stage: 6,
    title: '보라빛 미로',
    difficulty: 'medium',
    mode: 'basic',
    pieces: [
      { id: 'red', color: 'red', shape: 'parallelogram', x: 6, y: 1, rotation: 0, flipped: true },
      { id: 'yellow', color: 'yellow', shape: 'tri_small', x: 2, y: 3, rotation: 270 },
      { id: 'blue', color: 'blue', shape: 'tri_large', x: 0, y: 0, rotation: 270 },
      { id: 'white_r', color: 'white', shape: 'rhombus', x: 7, y: 6, rotation: 90, flipped: true },
      { id: 'white_t', color: 'white', shape: 'tri_large', x: 4, y: 4, rotation: 90 },
    ],
  },
  // 난이도 지표: 최대 반사 3회, 평균 반사 1.28회, 색 혼합 포트 6곳
  {
    stage: 7,
    title: '투명한 프리즘의 회랑',
    difficulty: 'hard',
    mode: 'crystal',
    pieces: [
      { id: 'red', color: 'red', shape: 'parallelogram', x: 1, y: 2, rotation: 0, flipped: true },
      { id: 'yellow', color: 'yellow', shape: 'tri_small', x: 6, y: 2, rotation: 180, flipped: true },
      { id: 'blue', color: 'blue', shape: 'tri_large', x: 0, y: 3, rotation: 0 },
      { id: 'white_r', color: 'white', shape: 'rhombus', x: 3, y: 5, rotation: 270, flipped: true },
      { id: 'white_t', color: 'white', shape: 'tri_large', x: 5, y: 4, rotation: 270 },
      { id: 'crystal', color: 'crystal', shape: 'tri_isosceles_small', x: 6, y: 4, rotation: 0 },
    ],
  },
  // 난이도 지표: 최대 반사 7회, 평균 반사 1.31회, 색 혼합 포트 9곳, 소멸 포트 5곳
  {
    stage: 8,
    title: '그림자가 삼킨 창',
    difficulty: 'hard',
    mode: 'obsidian',
    pieces: [
      { id: 'red', color: 'red', shape: 'parallelogram', x: 0, y: 3, rotation: 270 },
      { id: 'yellow', color: 'yellow', shape: 'tri_small', x: 2, y: 0, rotation: 180, flipped: true },
      { id: 'blue', color: 'blue', shape: 'tri_large', x: 4, y: 3, rotation: 0 },
      { id: 'white_r', color: 'white', shape: 'rhombus', x: 1, y: 2, rotation: 90 },
      { id: 'white_t', color: 'white', shape: 'tri_large', x: 4, y: 0, rotation: 180 },
      { id: 'obsidian', color: 'obsidian', shape: 'obsidian_1x2', x: 5, y: 6, rotation: 270, flipped: true },
    ],
  },
  // 난이도 지표: 최대 반사 5회, 평균 반사 1.39회, 색 혼합 포트 8곳
  {
    stage: 9,
    title: '크리스탈의 심연',
    difficulty: 'hard',
    mode: 'crystal',
    pieces: [
      { id: 'red', color: 'red', shape: 'parallelogram', x: 5, y: 6, rotation: 0, flipped: true },
      { id: 'yellow', color: 'yellow', shape: 'tri_small', x: 0, y: 6, rotation: 180, flipped: true },
      { id: 'blue', color: 'blue', shape: 'tri_large', x: 5, y: 2, rotation: 270 },
      { id: 'white_r', color: 'white', shape: 'rhombus', x: 2, y: 1, rotation: 0, flipped: true },
      { id: 'white_t', color: 'white', shape: 'tri_large', x: 0, y: 4, rotation: 180 },
      { id: 'crystal', color: 'crystal', shape: 'tri_isosceles_small', x: 8, y: 5, rotation: 90 },
    ],
  },
  // 난이도 지표: 최대 반사 7회, 평균 반사 1.47회, 색 혼합 포트 6곳, 소멸 포트 6곳
  {
    stage: 10,
    title: '대성당의 마지막 설계도',
    difficulty: 'hard',
    mode: 'both',
    pieces: [
      { id: 'red', color: 'red', shape: 'parallelogram', x: 3, y: 6, rotation: 180 },
      { id: 'yellow', color: 'yellow', shape: 'tri_small', x: 8, y: 6, rotation: 0, flipped: true },
      { id: 'blue', color: 'blue', shape: 'tri_large', x: 1, y: 3, rotation: 90, flipped: true },
      { id: 'white_r', color: 'white', shape: 'rhombus', x: 4, y: 0, rotation: 90, flipped: true },
      { id: 'white_t', color: 'white', shape: 'tri_large', x: 8, y: 2, rotation: 90, flipped: true },
      { id: 'crystal', color: 'crystal', shape: 'tri_isosceles_small', x: 2, y: 0, rotation: 180 },
      { id: 'obsidian', color: 'obsidian', shape: 'obsidian_1x2', x: 6, y: 2, rotation: 0 },
    ],
  },
];

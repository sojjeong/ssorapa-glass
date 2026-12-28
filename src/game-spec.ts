// 쏘라파 글라스 (SSORAPA GLASS) 구현 스펙
// 규칙 원문은 RULES.md, 조각 모양은 제공된 룰북 PDF의 배치/반사 예시 도판에서 읽은 값이다.
// 좌표계: 보드 격자점 기준. x=0..10 (왼쪽→오른쪽), y=0..8 (위→아래). 단위는 칸.

export const BOARD = { cols: 10, rows: 8 } as const;

export type Color = 'red' | 'yellow' | 'blue' | 'white' | 'transparent' | 'black';
export type Point = readonly [number, number];

export interface PieceDef {
  id: string;
  nameKo: string;
  color: Color;
  /** 기본 배치 방향의 꼭짓점 (격자점). 회전은 90도 단위, 뒤집기(거울상) 가능 여부는 배치 규칙 참조 */
  polygon: readonly Point[];
  expansion?: 'crystal' | 'obsidian';
}

export const PIECES: readonly PieceDef[] = [
  {
    id: 'ruby',
    nameKo: '루비(빨강) 평행사변형',
    color: 'red',
    // 가로 3 × 세로 1, 위변이 오른쪽으로 1칸 밀린 평행사변형
    polygon: [[1, 0], [3, 0], [2, 1], [0, 1]],
  },
  {
    id: 'amber',
    nameKo: '앰버(노랑) 직각삼각형',
    color: 'yellow',
    // 직각을 낀 두 변이 각 2칸인 직각이등변삼각형
    polygon: [[0, 0], [2, 2], [0, 2]],
  },
  {
    id: 'sapphire',
    nameKo: '사파이어(파랑) 큰 삼각형',
    color: 'blue',
    // 밑변 4칸, 높이 2칸인 이등변삼각형
    polygon: [[2, 0], [4, 2], [0, 2]],
  },
  {
    id: 'opal-square',
    nameKo: '오팔(흰색) 마름모',
    color: 'white',
    // 대각선 2×2인 마름모(45도 회전한 정사각형)
    polygon: [[1, 0], [2, 1], [1, 2], [0, 1]],
  },
  {
    id: 'opal-triangle',
    nameKo: '오팔(흰색) 큰 삼각형',
    color: 'white',
    // 밑변 4칸, 높이 2칸인 이등변삼각형 (파랑과 같은 모양)
    polygon: [[2, 0], [4, 2], [0, 2]],
  },
  {
    id: 'crystal',
    nameKo: '클리어 크리스탈(투명)',
    color: 'transparent',
    expansion: 'crystal',
    // 밑변 2칸, 높이 1칸인 이등변삼각형 (룰북 확장 도판 기준)
    polygon: [[1, 0], [2, 1], [0, 1]],
  },
  {
    id: 'obsidian',
    nameKo: '흑요석 납 블록(검정)',
    color: 'black',
    expansion: 'obsidian',
    // 1×2칸을 차지하는 이등변삼각형, 뾰족한 쪽을 위로 세워 배치
    polygon: [[1, 0], [2, 1], [0, 1]],
  },
] as const;

/**
 * 가장자리 포트 36개.
 * 위쪽 1~10 (왼쪽→오른쪽, 아래 방향 진입), 오른쪽 11~18 (위→아래, 왼쪽 진입),
 * 아래쪽 I~R (왼쪽→오른쪽, 위 방향 진입), 왼쪽 A~H (위→아래, 오른쪽 진입).
 * 포트는 해당 행/열의 칸 중심선으로 진입한다.
 */
export interface Port {
  id: string;
  entry: Point; // 보드 경계 위 진입점 (칸 중심)
  dir: Point; // 진입 방향 단위벡터
}

export const PORTS: readonly Port[] = [
  ...Array.from({ length: 10 }, (_, i) => ({
    id: String(i + 1),
    entry: [i + 0.5, 0] as Point,
    dir: [0, 1] as Point,
  })),
  ...Array.from({ length: 8 }, (_, i) => ({
    id: String(11 + i),
    entry: [10, i + 0.5] as Point,
    dir: [-1, 0] as Point,
  })),
  ...Array.from({ length: 10 }, (_, i) => ({
    id: String.fromCharCode('I'.charCodeAt(0) + i),
    entry: [i + 0.5, 8] as Point,
    dir: [0, -1] as Point,
  })),
  ...Array.from({ length: 8 }, (_, i) => ({
    id: String.fromCharCode('A'.charCodeAt(0) + i),
    entry: [0, i + 0.5] as Point,
    dir: [1, 0] as Point,
  })),
];

/**
 * 빛 반사 모델:
 * - 빛은 칸 중심선을 따라 직선으로 진행하다가 조각의 변에 닿으면 거울 반사한다.
 *   (수평/수직 변: 진행 방향의 수직 성분 반전, 45도 변: 수평↔수직 전환)
 * - 꼭짓점에 정확히 닿는 경우는 룰북 예시 기준으로 반사 방향을 정해야 하며,
 *   구현 시 "닿은 두 변 중 빛이 향한 쪽"으로 처리하고 테스트 케이스로 고정한다.
 * - 검정 조각에 닿으면 소멸 (출구/색 없음).
 * - 닿은 색의 집합(중복 무시, 투명 제외)으로 최종 색을 정한다.
 */
export type BeamColor =
  | 'transparent' | 'red' | 'yellow' | 'blue' | 'white'
  | 'orange' | 'purple' | 'green' | 'black'
  | 'pink' | 'lemon' | 'sky'
  | 'light-orange' | 'light-purple' | 'light-green' | 'gray';

export function mixColors(hit: ReadonlySet<Color>): BeamColor {
  const r = hit.has('red'), y = hit.has('yellow'), b = hit.has('blue'), w = hit.has('white');
  const primaries = [r, y, b].filter(Boolean).length;
  if (primaries === 3) return w ? 'gray' : 'black';
  if (primaries === 2) {
    const base = r && y ? 'orange' : r && b ? 'purple' : 'green';
    return (w ? `light-${base}` : base) as BeamColor;
  }
  if (primaries === 1) {
    if (!w) return r ? 'red' : y ? 'yellow' : 'blue';
    return r ? 'pink' : y ? 'lemon' : 'sky';
  }
  return w ? 'white' : 'transparent';
}

export const BEAM_COLOR_KO: Record<BeamColor, string> = {
  transparent: '투명색', red: '빨간색', yellow: '노란색', blue: '파란색', white: '흰색',
  orange: '주홍색', purple: '보라색', green: '녹색', black: '검은색',
  pink: '분홍색', lemon: '레몬색', sky: '하늘색',
  'light-orange': '연한 주홍색', 'light-purple': '연한 보라색', 'light-green': '연한 녹색',
  gray: '회색',
};

/**
 * 배치 규칙 (RULES.md 2장):
 * 1. 꼭짓점·내부선이 격자점/격자선과 일치 (90도 단위 회전만, 기울여 놓기 금지)
 * 2. 보드 밖으로 벗어날 수 없음 (가장자리 선에 닿는 것은 가능)
 * 3. 조각끼리 변끼리 맞닿을 수 없음 (꼭짓점-변, 꼭짓점-꼭짓점 접촉은 가능)
 * 4. 어떤 조각도 다른 조각들에 둘러싸여 가장자리에서 완전히 보이지 않게 놓을 수 없음
 *    → 구현: 각 조각마다 최소 하나의 포트에서 쏜 빛이 그 조각에 닿을 수 있는지 검사
 */
export const PLACEMENT_RULES = {
  rotationsDeg: [0, 90, 180, 270],
  allowFlip: true, // 평행사변형·직각삼각형은 뒤집어야 반대 기울기가 됨 (실물 조각 뒤집기 가능 전제)
  edgeToEdgeContact: false,
  vertexContact: true,
  fullyHiddenPiece: false,
} as const;

/** 차례 행동: A 랜턴 비추기 / B 특정 칸 들여다보기 / C 설계도 제출. 재질문은 차례 소모 없음 */
export const ACTIONS = ['beam', 'peek', 'submit'] as const;

/** 종료 규칙은 RULES.md 5·6장 참조 (선공 정답 시 후공에게 마지막 기회 1회 등) */

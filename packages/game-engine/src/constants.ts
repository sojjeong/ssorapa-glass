import type { BeamColor, Difficulty, GameMode, PieceColor, PieceDef, PieceId, Point, Port, QuestionKind } from './types.js';

export const BOARD = { cols: 10, rows: 8 } as const;

export const MAX_WRONG_GUESSES = 3 as const;

export const PIECES: readonly PieceDef[] = [
  {
    id: 'ruby',
    nameKo: '루비 (빨간색)',
    shortNameKo: '루비',
    color: 'red',
    polygon: [
      [1, 0],
      [3, 0],
      [2, 1],
      [0, 1],
    ],
  },
  {
    id: 'amber',
    nameKo: '앰버 (노란색)',
    shortNameKo: '앰버',
    color: 'yellow',
    polygon: [
      [0, 0],
      [2, 2],
      [0, 2],
    ],
  },
  {
    id: 'sapphire',
    nameKo: '사파이어 (파란색)',
    shortNameKo: '사파이어',
    color: 'blue',
    polygon: [
      [2, 0],
      [4, 2],
      [0, 2],
    ],
  },
  {
    id: 'opal-square',
    nameKo: '오팔 마름모 (흰색)',
    shortNameKo: '오팔 마름모',
    color: 'white',
    polygon: [
      [1, 0],
      [2, 1],
      [1, 2],
      [0, 1],
    ],
  },
  {
    id: 'opal-triangle',
    nameKo: '오팔 삼각형 (흰색)',
    shortNameKo: '오팔 삼각형',
    color: 'white',
    polygon: [
      [2, 0],
      [4, 2],
      [0, 2],
    ],
  },
  {
    id: 'crystal',
    nameKo: '투명 크리스탈',
    shortNameKo: '투명 크리스탈',
    color: 'transparent',
    expansion: 'crystal',
    polygon: [
      [1, 0],
      [2, 1],
      [0, 1],
    ],
  },
  {
    id: 'obsidian',
    nameKo: '흑요석 (검은색)',
    shortNameKo: '흑요석',
    color: 'black',
    expansion: 'obsidian',
    polygon: [
      [0, 0],
      [2, 0],
      [2, 1],
      [0, 1],
    ],
  },
] as const;

export const PIECE_BY_ID: Record<PieceId, PieceDef> = Object.fromEntries(
  PIECES.map((p) => [p.id, p]),
) as Record<PieceId, PieceDef>;

export const BASIC_PIECE_IDS: readonly PieceId[] = [
  'ruby',
  'amber',
  'sapphire',
  'opal-square',
  'opal-triangle',
] as const;

export const MODE_PIECE_IDS: Record<GameMode, readonly PieceId[]> = {
  basic: BASIC_PIECE_IDS,
  crystal: [...BASIC_PIECE_IDS, 'crystal'],
  obsidian: [...BASIC_PIECE_IDS, 'obsidian'],
  both: [...BASIC_PIECE_IDS, 'crystal', 'obsidian'],
};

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

export const PORT_BY_ID: Record<string, Port> = Object.fromEntries(PORTS.map((p) => [p.id, p]));

export const BEAM_COLOR_KO: Record<BeamColor, string> = {
  transparent: '투명',
  red: '빨간색',
  yellow: '노란색',
  blue: '파란색',
  white: '흰색',
  orange: '주홍색',
  purple: '보라색',
  green: '녹색',
  black: '검은색',
  pink: '분홍색',
  lemon: '레몬색',
  sky: '하늘색',
  'light-orange': '연한 주홍색',
  'light-purple': '연한 보라색',
  'light-green': '연한 녹색',
  gray: '회색',
};

/** 이전 index.html 기준 스테인드글라스 & 혼합 빛 색상 */
export const BEAM_COLOR_HEX: Record<BeamColor, string> = {
  transparent: '#cfd8dc',
  red: '#e53935',
  yellow: '#fdd835',
  blue: '#1e88e5',
  white: '#fafafa',
  orange: '#fb8c00',
  purple: '#8e24aa',
  green: '#43a047',
  black: '#212121',
  pink: '#f48fb1',
  lemon: '#ffee58',
  sky: '#4fc3f7',
  'light-orange': '#ffcc80',
  'light-purple': '#ce93d8',
  'light-green': '#a5d6a7',
  gray: '#9e9e9e',
};

export const PIECE_HEX: Record<PieceColor, string> = {
  red: '#e53935',
  yellow: '#fdd835',
  blue: '#1e88e5',
  white: '#fafafa',
  transparent: '#a8d8ea',
  black: '#151515',
};

export const DIFFICULTY_KO: Record<Difficulty, string> = {
  easy: '쉬움',
  medium: '중간',
  hard: '어려움',
};

export const MODE_KO: Record<GameMode, string> = {
  basic: '기본 5조각',
  crystal: `기본 5조각 + ${PIECE_BY_ID.crystal.shortNameKo}`,
  obsidian: `기본 5조각 + ${PIECE_BY_ID.obsidian.shortNameKo}`,
  both: `기본 5조각 + ${PIECE_BY_ID.crystal.shortNameKo} + ${PIECE_BY_ID.obsidian.shortNameKo}`,
};

export function buildQuestionKey(kind: QuestionKind, portId: string): string {
  return `${kind}:${portId}`;
}

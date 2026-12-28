export type PieceId =
  | 'ruby'
  | 'amber'
  | 'sapphire'
  | 'opal-square'
  | 'opal-triangle'
  | 'crystal'
  | 'obsidian';

export type PieceColor = 'red' | 'yellow' | 'blue' | 'white' | 'transparent' | 'black';

export type Point = readonly [number, number];

export type Rotation = 0 | 1 | 2 | 3;

export type GameMode = 'basic' | 'crystal' | 'obsidian' | 'both';

export type Difficulty = 'easy' | 'medium' | 'hard';

export type BeamColor =
  | 'transparent'
  | 'red'
  | 'yellow'
  | 'blue'
  | 'white'
  | 'orange'
  | 'purple'
  | 'green'
  | 'black'
  | 'pink'
  | 'lemon'
  | 'sky'
  | 'light-orange'
  | 'light-purple'
  | 'light-green'
  | 'gray';

export interface PieceDef {
  id: PieceId;
  nameKo: string;
  shortNameKo: string;
  color: PieceColor;
  polygon: readonly Point[];
  expansion?: 'crystal' | 'obsidian';
}

export interface PiecePlacement {
  pieceId: PieceId;
  x: number;
  y: number;
  rot: Rotation;
  flip: boolean;
}

export interface Port {
  id: string;
  entry: Point;
  dir: Point;
}

export interface BeamResult {
  exitId: string | null;
  color: BeamColor | null;
  hitPieceIds: PieceId[];
  path: Point[];
  bounces: number;
  loop: boolean;
  absorbed: boolean;
}

export interface PuzzleMetrics {
  maxBounces: number;
  avgBounces: number;
  mixedColorPorts: number;
  absorbedPorts: number;
  hasLoop: boolean;
}

export interface StageDefinition {
  id: number;
  title: string;
  difficulty: Difficulty;
  mode: GameMode;
  pieceIds: PieceId[];
  pieces: PiecePlacement[];
}

export type QuestionKind = 'beam-exit' | 'beam-bounce';

export type QuestionRecord =
  | {
      kind: 'beam-exit';
      portId: string;
      exitId: string | null;
      color: BeamColor | null;
      absorbed: boolean;
      askedAt: string;
    }
  | {
      kind: 'beam-bounce';
      portId: string;
      bounces: number;
      absorbed: boolean;
      askedAt: string;
    };

export type StageStatus = 'locked' | 'playing' | 'solved' | 'failed';

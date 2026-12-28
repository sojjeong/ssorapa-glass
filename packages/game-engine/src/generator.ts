import { BOARD, MODE_PIECE_IDS } from './constants.js';
import { getUniqueOrientations } from './geometry.js';
import type { Difficulty, GameMode, PieceId, PiecePlacement, PuzzleMetrics } from './types.js';
import { checkPlacement, computePuzzleMetrics, validatePlacement } from './validator.js';

function hashSeed(seed: string): number {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < seed.length; i++) {
    h ^= seed.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function createRng(seed: string): () => number {
  let a = hashSeed(seed) || 1;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const PLACEMENT_ORDER: Record<PieceId, number> = {
  sapphire: 0,
  'opal-triangle': 1,
  ruby: 2,
  amber: 3,
  'opal-square': 4,
  crystal: 5,
  obsidian: 6,
};

function matchesDifficulty(
  difficulty: Difficulty,
  mode: GameMode,
  m: PuzzleMetrics,
): boolean {
  if (m.hasLoop) return false;
  const hasObsidian = mode === 'obsidian' || mode === 'both';
  if (hasObsidian && m.absorbedPorts < 2) return false;

  if (difficulty === 'easy') {
    return m.maxBounces <= 3 && m.avgBounces <= 1.15 && m.mixedColorPorts <= 4;
  }
  if (difficulty === 'medium') {
    return (
      m.maxBounces >= 3 &&
      m.maxBounces <= 5 &&
      m.avgBounces >= 0.85 &&
      m.avgBounces <= 1.35 &&
      m.mixedColorPorts >= 3
    );
  }
  return m.maxBounces >= 4 && m.avgBounces >= 1.1 && m.mixedColorPorts >= 5;
}

function difficultyDistance(difficulty: Difficulty, m: PuzzleMetrics): number {
  if (m.hasLoop) return 9999;
  if (difficulty === 'easy') {
    return (
      Math.max(0, m.maxBounces - 3) * 3 +
      Math.max(0, m.avgBounces - 1.15) * 10 +
      Math.max(0, m.mixedColorPorts - 4) * 2
    );
  }
  if (difficulty === 'medium') {
    return (
      Math.abs(m.maxBounces - 4) * 2 +
      Math.abs(m.avgBounces - 1.1) * 8 +
      Math.max(0, 3 - m.mixedColorPorts) * 2
    );
  }
  return (
    Math.max(0, 4 - m.maxBounces) * 3 +
    Math.max(0, 1.1 - m.avgBounces) * 10 +
    Math.max(0, 5 - m.mixedColorPorts) * 2
  );
}

export interface GeneratedPuzzle {
  seed: string;
  difficulty: Difficulty;
  mode: GameMode;
  pieceIds: PieceId[];
  pieces: PiecePlacement[];
  metrics: PuzzleMetrics;
}

export function generatePuzzle(
  difficulty: Difficulty,
  mode: GameMode,
  seed?: string,
): GeneratedPuzzle {
  const actualSeed =
    seed ?? `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
  const rng = createRng(actualSeed);
  const pieceIds = [...MODE_PIECE_IDS[mode]];
  const sortedIds = [...pieceIds].sort((a, b) => PLACEMENT_ORDER[a] - PLACEMENT_ORDER[b]);

  let bestCandidate: { pieces: PiecePlacement[]; metrics: PuzzleMetrics; score: number } | null =
    null;

  for (let attempt = 0; attempt < 250; attempt++) {
    const placed: PiecePlacement[] = [];
    let ok = true;

    for (const pieceId of sortedIds) {
      const orientations = getUniqueOrientations(pieceId);
      let piecePlaced = false;

      for (let tries = 0; tries < 50; tries++) {
        const ori = orientations[Math.floor(rng() * orientations.length)];
        const maxX = BOARD.cols - ori.width;
        const maxY = BOARD.rows - ori.height;
        const x = Math.floor(rng() * (maxX + 1));
        const y = Math.floor(rng() * (maxY + 1));
        const cand: PiecePlacement = { pieceId, x, y, rot: ori.rot, flip: ori.flip };
        if (checkPlacement(cand, placed) === null) {
          placed.push(cand);
          piecePlaced = true;
          break;
        }
      }

      if (!piecePlaced) {
        ok = false;
        break;
      }
    }

    if (!ok) continue;
    if (validatePlacement(placed).length > 0) continue;

    const metrics = computePuzzleMetrics(placed);
    if (metrics.hasLoop) continue;

    // 원래 pieceIds 순서로 정렬
    const ordered = pieceIds.map(
      (id) => placed.find((p) => p.pieceId === id) as PiecePlacement,
    );

    if (matchesDifficulty(difficulty, mode, metrics)) {
      return { seed: actualSeed, difficulty, mode, pieceIds, pieces: ordered, metrics };
    }

    const score = difficultyDistance(difficulty, metrics);
    if (!bestCandidate || score < bestCandidate.score) {
      bestCandidate = { pieces: ordered, metrics, score };
    }
  }

  if (bestCandidate) {
    return {
      seed: actualSeed,
      difficulty,
      mode,
      pieceIds,
      pieces: bestCandidate.pieces,
      metrics: bestCandidate.metrics,
    };
  }

  throw new Error(`Failed to generate puzzle for difficulty=${difficulty}, mode=${mode}`);
}

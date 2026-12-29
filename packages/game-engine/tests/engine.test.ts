import { describe, expect, it } from 'vitest';
import {
  BOARD,
  PIECES,
  PORTS,
  STATIC_STAGES,
  checkPlacement,
  computePuzzleMetrics,
  generatePuzzle,
  getUniqueOrientations,
  isCorrectGuess,
  mixColors,
  placedPolygon,
  polygonOverlapArea,
  traceBeam,
  validatePlacement,
} from '../src/index.js';
import type { PieceColor, PiecePlacement } from '../src/index.js';
import {
  PIECE_BY_ID as SUPABASE_PIECE_BY_ID,
  isCorrectGuess as supabaseIsCorrectGuess,
} from '../../../supabase/functions/_shared/engine.js';

describe('@ssorapa/game-engine', () => {
  it('defines 36 ports and 7 pieces on a 10x8 board', () => {
    expect(BOARD).toEqual({ cols: 10, rows: 8 });
    expect(PORTS).toHaveLength(36);
    expect(PIECES).toHaveLength(7);
  });

  it('validates all 10 static stages with zero rule violations and no loops', () => {
    expect(STATIC_STAGES).toHaveLength(10);
    for (const stage of STATIC_STAGES) {
      const errors = validatePlacement(stage.pieces);
      expect(errors, `stage ${stage.id} errors`).toEqual([]);
      const metrics = computePuzzleMetrics(stage.pieces);
      expect(metrics.hasLoop, `stage ${stage.id} loop`).toBe(false);
    }
  });

  it('matches documented color mixing table for all 16 combinations', () => {
    const cases: [PieceColor[], string][] = [
      [[], 'transparent'],
      [['transparent'], 'transparent'],
      [['red'], 'red'],
      [['yellow'], 'yellow'],
      [['blue'], 'blue'],
      [['white'], 'white'],
      [['red', 'yellow'], 'orange'],
      [['red', 'blue'], 'purple'],
      [['yellow', 'blue'], 'green'],
      [['red', 'yellow', 'blue'], 'black'],
      [['red', 'white'], 'pink'],
      [['yellow', 'white'], 'lemon'],
      [['blue', 'white'], 'sky'],
      [['red', 'yellow', 'white'], 'light-orange'],
      [['red', 'blue', 'white'], 'light-purple'],
      [['yellow', 'blue', 'white'], 'light-green'],
      [['red', 'yellow', 'blue', 'white'], 'gray'],
      [['red', 'transparent', 'red'], 'red'],
    ];
    for (const [colors, expected] of cases) {
      expect(mixColors(new Set(colors))).toBe(expected);
    }
  });

  it('absorbs beam on obsidian and keeps color unchanged on crystal', () => {
    const obsidianStage = STATIC_STAGES[7]; // stage 8 has obsidian
    const metrics8 = computePuzzleMetrics(obsidianStage.pieces);
    expect(metrics8.absorbedPorts).toBeGreaterThan(0);

    const absorbedPort = PORTS.find((p) => traceBeam(obsidianStage.pieces, p.id).absorbed);
    expect(absorbedPort).toBeDefined();
    const res = traceBeam(obsidianStage.pieces, absorbedPort!.id);
    expect(res.absorbed).toBe(true);
    expect(res.exitId).toBeNull();
    expect(res.color).toBeNull();

    const singleCrystal: PiecePlacement[] = [
      { pieceId: 'crystal', x: 2, y: 2, rot: 0, flip: false },
    ];
    const crystalRes = traceBeam(singleCrystal, '3');
    expect(crystalRes.bounces).toBe(1);
    expect(crystalRes.color).toBe('transparent');
    expect(crystalRes.absorbed).toBe(false);
  });

  it('detects overlap accurately even when centroids are outside each other', () => {
    const a: PiecePlacement = { pieceId: 'ruby', x: 2, y: 2, rot: 0, flip: false };
    const b: PiecePlacement = { pieceId: 'amber', x: 3, y: 2, rot: 0, flip: false };
    expect(polygonOverlapArea(placedPolygon(a), placedPolygon(b))).toBeGreaterThan(0);
    expect(checkPlacement(b, [a])).toContain('겹쳐서');
    expect(validatePlacement([a, b]).some((e) => e.includes('겹침'))).toBe(true);
  });

  it('rejects edge-to-edge contact while allowing vertex-to-vertex contact', () => {
    const a: PiecePlacement = { pieceId: 'amber', x: 0, y: 0, rot: 0, flip: false };
    // Edge-to-edge on bottom edge y=2
    const edgeTouch: PiecePlacement = { pieceId: 'ruby', x: 0, y: 2, rot: 0, flip: false };
    expect(checkPlacement(edgeTouch, [a])).toContain('변끼리');

    // Vertex-to-vertex at (2, 2)
    const vertexTouch: PiecePlacement = { pieceId: 'opal-square', x: 2, y: 1, rot: 0, flip: false };
    expect(checkPlacement(vertexTouch, [a])).toBeNull();
  });

  it('checks solution equivalence invariant to symmetric rotations/flips', () => {
    const stage1 = STATIC_STAGES[0].pieces;
    expect(isCorrectGuess(stage1, stage1)).toBe(true);
    // Opal-square is symmetric under all rotations/flips at the same (x, y)
    const rotatedOpal = stage1.map((p) =>
      p.pieceId === 'opal-square' ? { ...p, rot: 0 as const, flip: true } : p,
    );
    expect(isCorrectGuess(rotatedOpal, stage1)).toBe(true);

    const wrong = stage1.map((p) => (p.pieceId === 'ruby' ? { ...p, x: 0, y: 0 } : p));
    expect(isCorrectGuess(wrong, stage1)).toBe(false);
  });

  it('treats obsidian as a 2x1 rectangle invariant to 180-degree rotation and flip', () => {
    const obsidianOrientations = getUniqueOrientations('obsidian');
    expect(obsidianOrientations).toHaveLength(2);
    expect(obsidianOrientations.map((o) => [o.width, o.height])).toEqual([
      [2, 1],
      [1, 2],
    ]);
    expect(SUPABASE_PIECE_BY_ID.obsidian.polygon).toEqual([
      [0, 0],
      [2, 0],
      [2, 1],
      [0, 1],
    ]);

    // Stage 10 has horizontal obsidian at (6, 2, rot: 0, flip: false)
    const stage10 = STATIC_STAGES[9].pieces;
    for (const rot of [0, 2] as const) {
      for (const flip of [false, true]) {
        const guess = stage10.map((p) => (p.pieceId === 'obsidian' ? { ...p, rot, flip } : p));
        expect(isCorrectGuess(guess, stage10)).toBe(true);
        expect(supabaseIsCorrectGuess(guess, stage10)).toBe(true);
      }
    }
    const verticalWrong = stage10.map((p) =>
      p.pieceId === 'obsidian' ? { ...p, rot: 1 as const, flip: false } : p,
    );
    expect(isCorrectGuess(verticalWrong, stage10)).toBe(false);
    expect(supabaseIsCorrectGuess(verticalWrong, stage10)).toBe(false);

    // Stage 8 has vertical obsidian at (5, 6, rot: 3, flip: true)
    const stage8 = STATIC_STAGES[7].pieces;
    for (const rot of [1, 3] as const) {
      for (const flip of [false, true]) {
        const guess = stage8.map((p) => (p.pieceId === 'obsidian' ? { ...p, rot, flip } : p));
        expect(isCorrectGuess(guess, stage8)).toBe(true);
        expect(supabaseIsCorrectGuess(guess, stage8)).toBe(true);
      }
    }

    // Absorbs beams hitting from all four directions, including on board edge
    const edgeObsidian: PiecePlacement[] = [
      { pieceId: 'obsidian', x: 4, y: 0, rot: 0, flip: false },
    ];
    for (const portId of ['5', '6', 'M', 'N', 'A', '11']) {
      const res = traceBeam(edgeObsidian, portId);
      expect(res.absorbed, `port ${portId} should be absorbed`).toBe(true);
      expect(res.exitId).toBeNull();
      expect(res.color).toBeNull();
    }
  });

  it('generates valid puzzles deterministically across all difficulties and modes', () => {
    const combos = [
      ['easy', 'basic'],
      ['medium', 'basic'],
      ['hard', 'crystal'],
      ['hard', 'obsidian'],
      ['hard', 'both'],
    ] as const;

    for (const [difficulty, mode] of combos) {
      const p1 = generatePuzzle(difficulty, mode, `seed-${difficulty}-${mode}`);
      const p2 = generatePuzzle(difficulty, mode, `seed-${difficulty}-${mode}`);
      expect(p1.pieces).toEqual(p2.pieces);
      expect(validatePlacement(p1.pieces)).toEqual([]);
      expect(p1.metrics.hasLoop).toBe(false);
    }
  });
});

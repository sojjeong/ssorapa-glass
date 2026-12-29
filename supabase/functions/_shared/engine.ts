// Pure TypeScript game engine mirror for Supabase Edge Functions (Deno)
// Kept in sync with packages/game-engine/src/*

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
  | 'transparent' | 'red' | 'yellow' | 'blue' | 'white'
  | 'orange' | 'purple' | 'green' | 'black'
  | 'pink' | 'lemon' | 'sky'
  | 'light-orange' | 'light-purple' | 'light-green' | 'gray';

export interface PiecePlacement {
  pieceId: PieceId;
  x: number;
  y: number;
  rot: Rotation;
  flip: boolean;
}

export interface PuzzleMetrics {
  maxBounces: number;
  avgBounces: number;
  mixedColorPorts: number;
  absorbedPorts: number;
  hasLoop: boolean;
}

export const BOARD = { cols: 10, rows: 8 } as const;

export const PIECES: readonly { id: PieceId; color: PieceColor; polygon: readonly Point[] }[] = [
  { id: 'ruby', color: 'red', polygon: [[1, 0], [3, 0], [2, 1], [0, 1]] },
  { id: 'amber', color: 'yellow', polygon: [[0, 0], [2, 2], [0, 2]] },
  { id: 'sapphire', color: 'blue', polygon: [[2, 0], [4, 2], [0, 2]] },
  { id: 'opal-square', color: 'white', polygon: [[1, 0], [2, 1], [1, 2], [0, 1]] },
  { id: 'opal-triangle', color: 'white', polygon: [[2, 0], [4, 2], [0, 2]] },
  { id: 'crystal', color: 'transparent', polygon: [[1, 0], [2, 1], [0, 1]] },
  { id: 'obsidian', color: 'black', polygon: [[0, 0], [2, 0], [2, 1], [0, 1]] },
];

export const PIECE_BY_ID = Object.fromEntries(PIECES.map((p) => [p.id, p])) as Record<
  PieceId,
  (typeof PIECES)[number]
>;

export const MODE_PIECE_IDS: Record<GameMode, readonly PieceId[]> = {
  basic: ['ruby', 'amber', 'sapphire', 'opal-square', 'opal-triangle'],
  crystal: ['ruby', 'amber', 'sapphire', 'opal-square', 'opal-triangle', 'crystal'],
  obsidian: ['ruby', 'amber', 'sapphire', 'opal-square', 'opal-triangle', 'obsidian'],
  both: ['ruby', 'amber', 'sapphire', 'opal-square', 'opal-triangle', 'crystal', 'obsidian'],
};

export const PORTS: readonly { id: string; entry: Point; dir: Point }[] = [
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

export const PORT_BY_ID = Object.fromEntries(PORTS.map((p) => [p.id, p]));

export function transformPolygon(polygon: readonly Point[], rot: Rotation, flip: boolean): Point[] {
  let pts: [number, number][] = polygon.map(([x, y]) => (flip ? [-x, y] : [x, y]));
  for (let i = 0; i < ((rot % 4) + 4) % 4; i++) {
    pts = pts.map(([x, y]) => [y, -x]);
  }
  const minX = Math.min(...pts.map((p) => p[0]));
  const minY = Math.min(...pts.map((p) => p[1]));
  return pts.map(([x, y]) => [x - minX, y - minY] as const);
}

export function placedPolygon(pl: PiecePlacement): Point[] {
  return transformPolygon(PIECE_BY_ID[pl.pieceId].polygon, pl.rot, pl.flip).map(
    ([x, y]) => [x + pl.x, y + pl.y] as const,
  );
}

export function polygonKey(poly: readonly Point[]): string {
  return poly.map((p) => `${p[0]},${p[1]}`).sort().join(' ');
}

export function segmentsOverlapCollinear(a: Point, b: Point, c: Point, d: Point): boolean {
  const cross = (p: Point, q: Point, r: Point) =>
    (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]);
  if (Math.abs(cross(a, b, c)) > 1e-9 || Math.abs(cross(a, b, d)) > 1e-9) return false;
  const axis = Math.abs(b[0] - a[0]) >= Math.abs(b[1] - a[1]) ? 0 : 1;
  const lo = Math.max(Math.min(a[axis], b[axis]), Math.min(c[axis], d[axis]));
  const hi = Math.min(Math.max(a[axis], b[axis]), Math.max(c[axis], d[axis]));
  return hi - lo > 1e-9;
}

export function polygonOverlapArea(subject: readonly Point[], clip: readonly Point[]): number {
  let pts: readonly Point[] = subject;
  const area2 = clip.reduce((s, p, i) => {
    const q = clip[(i + 1) % clip.length];
    return s + p[0] * q[1] - q[0] * p[1];
  }, 0);
  const sign = area2 >= 0 ? 1 : -1;
  for (let i = 0; i < clip.length; i++) {
    const a = clip[i];
    const b = clip[(i + 1) % clip.length];
    const dist = (p: Point) => (b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]);
    const inside = (p: Point) => sign * dist(p) >= -1e-9;
    const inter = (p: Point, q: Point): Point => {
      const d1 = dist(p);
      const d2 = dist(q);
      const t = d1 / (d1 - d2);
      return [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t];
    };
    const out: Point[] = [];
    for (let j = 0; j < pts.length; j++) {
      const cur = pts[j];
      const prev = pts[(j + pts.length - 1) % pts.length];
      if (inside(cur)) {
        if (!inside(prev)) out.push(inter(prev, cur));
        out.push(cur);
      } else if (inside(prev)) {
        out.push(inter(prev, cur));
      }
    }
    pts = out;
    if (!pts.length) return 0;
  }
  let area = 0;
  for (let i = 0; i < pts.length; i++) {
    const [x1, y1] = pts[i];
    const [x2, y2] = pts[(i + 1) % pts.length];
    area += x1 * y2 - x2 * y1;
  }
  return Math.abs(area / 2);
}

export function mixColors(hit: ReadonlySet<PieceColor>): BeamColor {
  const r = hit.has('red'), y = hit.has('yellow'), b = hit.has('blue'), w = hit.has('white');
  const n = [r, y, b].filter(Boolean).length;
  if (n === 3) return w ? 'gray' : 'black';
  if (n === 2) {
    const base = r && y ? 'orange' : r && b ? 'purple' : 'green';
    return (w ? `light-${base}` : base) as BeamColor;
  }
  if (n === 1) {
    if (!w) return r ? 'red' : y ? 'yellow' : 'blue';
    return r ? 'pink' : y ? 'lemon' : 'sky';
  }
  return w ? 'white' : 'transparent';
}

function raySegment(pos: Point, dir: Point, a: Point, b: Point, minT = 1e-9): number | null {
  const ex = b[0] - a[0], ey = b[1] - a[1];
  const denom = dir[0] * ey - dir[1] * ex;
  if (Math.abs(denom) < 1e-9) return null;
  const dx = a[0] - pos[0], dy = a[1] - pos[1];
  const t = (dx * ey - dy * ex) / denom;
  const u = (dx * dir[1] - dy * dir[0]) / denom;
  if (t > minT && u >= -1e-9 && u <= 1 + 1e-9) return Math.max(t, 0);
  return null;
}

function reflect(dir: Point, a: Point, b: Point): Point {
  let ex = b[0] - a[0], ey = b[1] - a[1];
  const len = Math.hypot(ex, ey);
  ex /= len; ey /= len;
  const dot = dir[0] * ex + dir[1] * ey;
  return [Math.round(2 * dot * ex - dir[0]), Math.round(2 * dot * ey - dir[1])];
}

function findExitPort(pos: Point, dir: Point) {
  let t = Infinity;
  if (dir[0] > 0) t = (BOARD.cols - pos[0]) / dir[0];
  if (dir[0] < 0) t = (0 - pos[0]) / dir[0];
  if (dir[1] > 0) t = (BOARD.rows - pos[1]) / dir[1];
  if (dir[1] < 0) t = (0 - pos[1]) / dir[1];
  const end: Point = [pos[0] + dir[0] * t, pos[1] + dir[1] * t];
  const port = PORTS.find(
    (p) => Math.abs(p.entry[0] - end[0]) < 1e-9 && Math.abs(p.entry[1] - end[1]) < 1e-9,
  );
  return { port, end, t };
}

export function traceBeam(placements: readonly PiecePlacement[], portId: string) {
  const port = PORT_BY_ID[portId];
  if (!port) throw new Error(`Invalid portId: ${portId}`);
  const polys = placements.map((pl) => ({
    pl,
    poly: placedPolygon(pl),
    color: PIECE_BY_ID[pl.pieceId].color,
  }));
  let pos: Point = [port.entry[0], port.entry[1]];
  let dir: Point = [port.dir[0], port.dir[1]];
  const hitColors = new Set<PieceColor>();
  const hitPieceIds: PieceId[] = [];
  let bounces = 0;
  const seen = new Set<string>();

  for (let step = 0; step < 200; step++) {
    const state = `${pos[0]},${pos[1]}|${dir[0]},${dir[1]}`;
    if (seen.has(state)) {
      return { exitId: null, color: mixColors(hitColors), hitPieceIds, bounces, loop: true, absorbed: false };
    }
    seen.add(state);
    const exit = findExitPort(pos, dir);
    let best: { t: number; a: Point; b: Point; pl: PiecePlacement; color: PieceColor } | null = null;
    for (const { pl, poly, color } of polys) {
      for (let i = 0; i < poly.length; i++) {
        const a = poly[i], b = poly[(i + 1) % poly.length];
        const t = raySegment(pos, dir, a, b, step === 0 ? -1e-9 : 1e-9);
        if (t !== null && t < exit.t - 1e-9 && (!best || t < best.t)) {
          best = { t, a, b, pl, color };
        }
      }
    }
    if (!best) {
      return {
        exitId: exit.port?.id ?? null,
        color: mixColors(hitColors),
        hitPieceIds,
        bounces,
        loop: false,
        absorbed: false,
      };
    }
    pos = [pos[0] + dir[0] * best.t, pos[1] + dir[1] * best.t];
    hitColors.add(best.color);
    if (!hitPieceIds.includes(best.pl.pieceId)) hitPieceIds.push(best.pl.pieceId);
    if (best.color === 'black') {
      return { exitId: null, color: null, hitPieceIds, bounces, loop: false, absorbed: true };
    }
    bounces++;
    dir = reflect(dir, best.a, best.b);
  }
  return { exitId: null, color: mixColors(hitColors), hitPieceIds, bounces, loop: true, absorbed: false };
}

export function checkPlacement(cand: PiecePlacement, others: readonly PiecePlacement[]): string | null {
  const poly = placedPolygon(cand);
  for (const [x, y] of poly) {
    if (x < 0 || x > BOARD.cols || y < 0 || y > BOARD.rows) return '창틀 밖으로 벗어났습니다.';
  }
  for (const other of others) {
    const op = placedPolygon(other);
    if (polygonOverlapArea(poly, op) > 1e-9) return '다른 조각과 겹칩니다.';
    for (let i = 0; i < poly.length; i++) {
      for (let j = 0; j < op.length; j++) {
        if (segmentsOverlapCollinear(poly[i], poly[(i + 1) % poly.length], op[j], op[(j + 1) % op.length])) {
          return '변끼리 맞닿을 수 없습니다.';
        }
      }
    }
  }
  return null;
}

export function validatePlacement(placements: readonly PiecePlacement[]): string[] {
  const errors: string[] = [];
  const polys = placements.map((pl) => ({ pl, poly: placedPolygon(pl) }));
  for (const { pl, poly } of polys) {
    for (const [x, y] of poly) {
      if (x < 0 || x > BOARD.cols || y < 0 || y > BOARD.rows) {
        errors.push(`${pl.pieceId}: 보드 밖`);
        break;
      }
    }
  }
  for (let i = 0; i < polys.length; i++) {
    for (let j = i + 1; j < polys.length; j++) {
      const A = polys[i], B = polys[j];
      if (polygonOverlapArea(A.poly, B.poly) > 1e-9) errors.push(`${A.pl.pieceId}-${B.pl.pieceId}: 겹침`);
      for (let a = 0; a < A.poly.length; a++) {
        for (let b = 0; b < B.poly.length; b++) {
          if (segmentsOverlapCollinear(A.poly[a], A.poly[(a + 1) % A.poly.length], B.poly[b], B.poly[(b + 1) % B.poly.length])) {
            errors.push(`${A.pl.pieceId}-${B.pl.pieceId}: 변 접촉`);
          }
        }
      }
    }
  }
  const reached = new Set<PieceId>();
  for (const port of PORTS) {
    for (const id of traceBeam(placements, port.id).hitPieceIds) reached.add(id);
  }
  for (const pl of placements) {
    if (!reached.has(pl.pieceId)) errors.push(`${pl.pieceId}: 완전 은폐`);
  }
  return errors;
}

export function isCorrectGuess(guess: readonly PiecePlacement[], solution: readonly PiecePlacement[]): boolean {
  if (guess.length !== solution.length) return false;
  const want = new Map<PieceId, string>(solution.map((pl) => [pl.pieceId, polygonKey(placedPolygon(pl))]));
  const seen = new Set<PieceId>();
  for (const pl of guess) {
    if (seen.has(pl.pieceId) || !PIECE_BY_ID[pl.pieceId]) return false;
    seen.add(pl.pieceId);
    if (want.get(pl.pieceId) !== polygonKey(placedPolygon(pl))) return false;
  }
  return seen.size === solution.length;
}

const MIXED_COLORS = new Set<BeamColor>([
  'orange', 'purple', 'green', 'black', 'pink', 'lemon', 'sky',
  'light-orange', 'light-purple', 'light-green', 'gray',
]);

export function computePuzzleMetrics(placements: readonly PiecePlacement[]): PuzzleMetrics {
  let maxBounces = 0, totalBounces = 0, mixedColorPorts = 0, absorbedPorts = 0, hasLoop = false;
  for (const port of PORTS) {
    const res = traceBeam(placements, port.id);
    if (res.loop) hasLoop = true;
    if (res.absorbed) absorbedPorts++;
    if (res.bounces > maxBounces) maxBounces = res.bounces;
    totalBounces += res.bounces;
    if (res.color && MIXED_COLORS.has(res.color)) mixedColorPorts++;
  }
  return {
    maxBounces,
    avgBounces: Number((totalBounces / PORTS.length).toFixed(2)),
    mixedColorPorts,
    absorbedPorts,
    hasLoop,
  };
}

function getUniqueOrientations(pieceId: PieceId) {
  const def = PIECE_BY_ID[pieceId];
  const seen = new Set<string>();
  const list: { rot: Rotation; flip: boolean; width: number; height: number }[] = [];
  for (const flip of [false, true]) {
    for (const rot of [0, 1, 2, 3] as Rotation[]) {
      const poly = transformPolygon(def.polygon, rot, flip);
      const key = polygonKey(poly);
      if (seen.has(key)) continue;
      seen.add(key);
      list.push({
        rot,
        flip,
        width: Math.max(...poly.map((p) => p[0])),
        height: Math.max(...poly.map((p) => p[1])),
      });
    }
  }
  return list;
}

const PLACEMENT_ORDER: Record<PieceId, number> = {
  sapphire: 0, 'opal-triangle': 1, ruby: 2, amber: 3, 'opal-square': 4, crystal: 5, obsidian: 6,
};

export function matchesPuzzleDifficulty(difficulty: Difficulty, mode: GameMode, metrics: PuzzleMetrics) {
  if (metrics.hasLoop) return false;
  if ((mode === 'obsidian' || mode === 'both') && metrics.absorbedPorts < 2) return false;
  if (difficulty === 'easy') {
    return metrics.maxBounces <= 3 && metrics.avgBounces <= 1.15 && metrics.mixedColorPorts <= 4;
  }
  if (difficulty === 'medium') {
    return metrics.maxBounces >= 3 && metrics.maxBounces <= 5 && metrics.avgBounces >= 0.85 &&
      metrics.avgBounces <= 1.35 && metrics.mixedColorPorts >= 3;
  }
  return metrics.maxBounces >= 4 && metrics.avgBounces >= 1.1 && metrics.mixedColorPorts >= 5;
}

export function generatePuzzle(difficulty: Difficulty, mode: GameMode, seed?: string) {
  const actualSeed = seed ?? `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
  let h = 2166136261 >>> 0;
  for (let i = 0; i < actualSeed.length; i++) {
    h ^= actualSeed.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  let a = (h >>> 0) || 1;
  const rng = () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };

  const pieceIds = [...MODE_PIECE_IDS[mode]];
  const sortedIds = [...pieceIds].sort((x, y) => PLACEMENT_ORDER[x] - PLACEMENT_ORDER[y]);
  const orientationsMap = Object.fromEntries(sortedIds.map((id) => [id, getUniqueOrientations(id)]));
  let best: { pieces: PiecePlacement[]; metrics: PuzzleMetrics; score: number } | null = null;

  for (let attempt = 0; attempt < 250; attempt++) {
    const placed: PiecePlacement[] = [];
    let ok = true;
    for (const pieceId of sortedIds) {
      const oris = orientationsMap[pieceId];
      let done = false;
      for (let tries = 0; tries < 50; tries++) {
        const ori = oris[Math.floor(rng() * oris.length)];
        const x = Math.floor(rng() * (BOARD.cols - ori.width + 1));
        const y = Math.floor(rng() * (BOARD.rows - ori.height + 1));
        const cand: PiecePlacement = { pieceId, x, y, rot: ori.rot, flip: ori.flip };
        if (checkPlacement(cand, placed) === null) {
          placed.push(cand);
          done = true;
          break;
        }
      }
      if (!done) { ok = false; break; }
    }
    if (!ok || validatePlacement(placed).length > 0) continue;
    const metrics = computePuzzleMetrics(placed);
    if (metrics.hasLoop) continue;
    const ordered = pieceIds.map((id) => placed.find((p) => p.pieceId === id)!);
    if (matchesPuzzleDifficulty(difficulty, mode, metrics)) {
      return { seed: actualSeed, difficulty, mode, pieceIds, pieces: ordered, metrics };
    }
    const score = difficulty === 'easy'
      ? Math.max(0, metrics.maxBounces - 3) * 3 + Math.max(0, metrics.avgBounces - 1.15) * 10
      : difficulty === 'medium'
      ? Math.abs(metrics.maxBounces - 4) * 2 + Math.abs(metrics.avgBounces - 1.1) * 8
      : Math.max(0, 4 - metrics.maxBounces) * 3 + Math.max(0, 1.1 - metrics.avgBounces) * 10;
    if (!best || score < best.score) best = { pieces: ordered, metrics, score };
  }
  if (best) return { seed: actualSeed, difficulty, mode, pieceIds, pieces: best.pieces, metrics: best.metrics };
  throw new Error('Failed to generate puzzle');
}

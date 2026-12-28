import { PIECE_BY_ID } from './constants.js';
import type { PieceId, PiecePlacement, Point, Rotation } from './types.js';

export function transformPolygon(
  polygon: readonly Point[],
  rot: Rotation,
  flip: boolean,
): Point[] {
  let pts: [number, number][] = polygon.map(([x, y]) => (flip ? [-x, y] : [x, y]));
  const steps = ((rot % 4) + 4) % 4;
  for (let i = 0; i < steps; i++) {
    pts = pts.map(([x, y]) => [y, -x]);
  }
  const minX = Math.min(...pts.map((p) => p[0]));
  const minY = Math.min(...pts.map((p) => p[1]));
  return pts.map(([x, y]) => [x - minX, y - minY] as const);
}

export function placedPolygon(placement: PiecePlacement): Point[] {
  const def = PIECE_BY_ID[placement.pieceId];
  return transformPolygon(def.polygon, placement.rot, placement.flip).map(
    ([x, y]) => [x + placement.x, y + placement.y] as const,
  );
}

export function polygonBounds(poly: readonly Point[]): {
  width: number;
  height: number;
} {
  const maxX = Math.max(...poly.map((p) => p[0]));
  const maxY = Math.max(...poly.map((p) => p[1]));
  return { width: maxX, height: maxY };
}

export function polygonKey(poly: readonly Point[]): string {
  return poly
    .map((p) => `${p[0]},${p[1]}`)
    .sort()
    .join(' ');
}

/** 두 선분이 같은 직선 위에서 양의 길이로 겹치는지 판정 (변끼리 접촉) */
export function segmentsOverlapCollinear(
  a: Point,
  b: Point,
  c: Point,
  d: Point,
): boolean {
  const cross = (p: Point, q: Point, r: Point) =>
    (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]);
  if (Math.abs(cross(a, b, c)) > 1e-9 || Math.abs(cross(a, b, d)) > 1e-9) {
    return false;
  }
  const axis = Math.abs(b[0] - a[0]) >= Math.abs(b[1] - a[1]) ? 0 : 1;
  const lo = Math.max(Math.min(a[axis], b[axis]), Math.min(c[axis], d[axis]));
  const hi = Math.min(Math.max(a[axis], b[axis]), Math.max(c[axis], d[axis]));
  return hi - lo > 1e-9;
}

/** 두 볼록 다각형의 교집합 면적 (Sutherland–Hodgman 클리핑) */
export function polygonOverlapArea(
  subject: readonly Point[],
  clip: readonly Point[],
): number {
  let pts: readonly Point[] = subject;
  const area2 = clip.reduce((sum, p, i) => {
    const q = clip[(i + 1) % clip.length];
    return sum + p[0] * q[1] - q[0] * p[1];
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

export interface PieceOrientation {
  rot: Rotation;
  flip: boolean;
  polygon: Point[];
  width: number;
  height: number;
}

const orientationCache = new Map<PieceId, PieceOrientation[]>();

export function getUniqueOrientations(pieceId: PieceId): readonly PieceOrientation[] {
  const cached = orientationCache.get(pieceId);
  if (cached) return cached;

  const def = PIECE_BY_ID[pieceId];
  const seen = new Set<string>();
  const list: PieceOrientation[] = [];
  const rots: Rotation[] = [0, 1, 2, 3];

  for (const flip of [false, true]) {
    for (const rot of rots) {
      const poly = transformPolygon(def.polygon, rot, flip);
      const key = polygonKey(poly);
      if (seen.has(key)) continue;
      seen.add(key);
      const { width, height } = polygonBounds(poly);
      list.push({ rot, flip, polygon: poly, width, height });
    }
  }
  orientationCache.set(pieceId, list);
  return list;
}

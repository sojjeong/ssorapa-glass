import { BOARD, PIECE_BY_ID, PORT_BY_ID, PORTS } from './constants.js';
import { placedPolygon } from './geometry.js';
import type { BeamColor, BeamResult, PieceColor, PieceId, PiecePlacement, Point } from './types.js';

export function mixColors(hit: ReadonlySet<PieceColor>): BeamColor {
  const r = hit.has('red');
  const y = hit.has('yellow');
  const b = hit.has('blue');
  const w = hit.has('white');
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

export function raySegment(
  pos: Point,
  dir: Point,
  a: Point,
  b: Point,
  minT = 1e-9,
): number | null {
  const ex = b[0] - a[0];
  const ey = b[1] - a[1];
  const denom = dir[0] * ey - dir[1] * ex;
  if (Math.abs(denom) < 1e-9) return null;
  const dx = a[0] - pos[0];
  const dy = a[1] - pos[1];
  const t = (dx * ey - dy * ex) / denom;
  const u = (dx * dir[1] - dy * dir[0]) / denom;
  if (t > minT && u >= -1e-9 && u <= 1 + 1e-9) {
    return Math.max(t, 0);
  }
  return null;
}

export function reflect(dir: Point, a: Point, b: Point): Point {
  let ex = b[0] - a[0];
  let ey = b[1] - a[1];
  const len = Math.hypot(ex, ey);
  ex /= len;
  ey /= len;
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

export function traceBeam(placements: readonly PiecePlacement[], portId: string): BeamResult {
  const port = PORT_BY_ID[portId];
  if (!port) {
    throw new Error(`Invalid portId: ${portId}`);
  }

  const polys = placements.map((pl) => ({
    pl,
    poly: placedPolygon(pl),
    color: PIECE_BY_ID[pl.pieceId].color,
  }));

  let pos: Point = [port.entry[0], port.entry[1]];
  let dir: Point = [port.dir[0], port.dir[1]];
  const hitColors = new Set<PieceColor>();
  const hitPieceIds: PieceId[] = [];
  const path: Point[] = [pos];
  let bounces = 0;
  const seen = new Set<string>();

  for (let step = 0; step < 200; step++) {
    const state = `${pos[0]},${pos[1]}|${dir[0]},${dir[1]}`;
    if (seen.has(state)) {
      return {
        exitId: null,
        color: mixColors(hitColors),
        hitPieceIds,
        path,
        bounces,
        loop: true,
        absorbed: false,
      };
    }
    seen.add(state);

    const exit = findExitPort(pos, dir);
    let best: {
      t: number;
      a: Point;
      b: Point;
      pl: PiecePlacement;
      color: PieceColor;
    } | null = null;

    for (const { pl, poly, color } of polys) {
      for (let i = 0; i < poly.length; i++) {
        const a = poly[i];
        const b = poly[(i + 1) % poly.length];
        const t = raySegment(pos, dir, a, b, step === 0 ? -1e-9 : 1e-9);
        if (t !== null && t < exit.t - 1e-9 && (!best || t < best.t)) {
          best = { t, a, b, pl, color };
        }
      }
    }

    if (!best) {
      path.push(exit.end);
      return {
        exitId: exit.port?.id ?? null,
        color: mixColors(hitColors),
        hitPieceIds,
        path,
        bounces,
        loop: false,
        absorbed: false,
      };
    }

    pos = [pos[0] + dir[0] * best.t, pos[1] + dir[1] * best.t];
    path.push(pos);
    hitColors.add(best.color);
    if (!hitPieceIds.includes(best.pl.pieceId)) {
      hitPieceIds.push(best.pl.pieceId);
    }
    if (best.color === 'black') {
      return {
        exitId: null,
        color: null,
        hitPieceIds,
        path,
        bounces,
        loop: false,
        absorbed: true,
      };
    }
    bounces++;
    dir = reflect(dir, best.a, best.b);
  }

  return {
    exitId: null,
    color: mixColors(hitColors),
    hitPieceIds,
    path,
    bounces,
    loop: true,
    absorbed: false,
  };
}

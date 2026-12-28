import { BOARD, PORTS } from './constants.js';
import {
  placedPolygon,
  polygonKey,
  polygonOverlapArea,
  segmentsOverlapCollinear,
} from './geometry.js';
import { traceBeam } from './raytracer.js';
import type { BeamColor, PieceId, PiecePlacement, PuzzleMetrics } from './types.js';

const MIXED_COLORS = new Set<BeamColor>([
  'orange',
  'purple',
  'green',
  'black',
  'pink',
  'lemon',
  'sky',
  'light-orange',
  'light-purple',
  'light-green',
  'gray',
]);

/**
 * 복원 설계도에 조각 하나를 놓을 수 있는지 검사.
 * 불가능하면 한국어 오류 문구 반환, 가능하면 null.
 */
export function checkPlacement(
  cand: PiecePlacement,
  others: readonly PiecePlacement[],
): string | null {
  const poly = placedPolygon(cand);
  for (const [x, y] of poly) {
    if (x < 0 || x > BOARD.cols || y < 0 || y > BOARD.rows) {
      return '창틀 밖으로 벗어나서 놓을 수 없어요. 가장자리 선에 닿는 것까지만 가능해요.';
    }
  }
  for (const other of others) {
    const op = placedPolygon(other);
    if (polygonOverlapArea(poly, op) > 1e-9) {
      return '다른 조각과 겹쳐서 놓을 수 없어요.';
    }
    for (let i = 0; i < poly.length; i++) {
      for (let j = 0; j < op.length; j++) {
        if (
          segmentsOverlapCollinear(
            poly[i],
            poly[(i + 1) % poly.length],
            op[j],
            op[(j + 1) % op.length],
          )
        ) {
          return '조각끼리 변끼리 맞닿을 수 없어요. 꼭짓점이 닿는 것은 괜찮아요.';
        }
      }
    }
  }
  return null;
}

/**
 * 전체 배치 규칙 검증 (보드 범위, 중복 조각 금지, 겹침 금지, 변 접촉 금지, 완전 은폐 금지)
 */
export function validatePlacement(placements: readonly PiecePlacement[]): string[] {
  const errors: string[] = [];
  const seenIds = new Set<PieceId>();
  const polys = placements.map((pl) => ({ pl, poly: placedPolygon(pl) }));

  for (const { pl, poly } of polys) {
    if (seenIds.has(pl.pieceId)) {
      errors.push(`${pl.pieceId}: 중복 배치`);
    }
    seenIds.add(pl.pieceId);

    for (const [x, y] of poly) {
      if (x < 0 || x > BOARD.cols || y < 0 || y > BOARD.rows) {
        errors.push(`${pl.pieceId}: 보드 밖`);
        break;
      }
    }
  }

  for (let i = 0; i < polys.length; i++) {
    for (let j = i + 1; j < polys.length; j++) {
      const A = polys[i];
      const B = polys[j];
      if (polygonOverlapArea(A.poly, B.poly) > 1e-9) {
        errors.push(`${A.pl.pieceId}-${B.pl.pieceId}: 겹침`);
      }
      let edgeTouch = false;
      for (let a = 0; a < A.poly.length && !edgeTouch; a++) {
        for (let b = 0; b < B.poly.length; b++) {
          if (
            segmentsOverlapCollinear(
              A.poly[a],
              A.poly[(a + 1) % A.poly.length],
              B.poly[b],
              B.poly[(b + 1) % B.poly.length],
            )
          ) {
            errors.push(`${A.pl.pieceId}-${B.pl.pieceId}: 변끼리 접촉`);
            edgeTouch = true;
            break;
          }
        }
      }
    }
  }

  const reached = new Set<PieceId>();
  for (const port of PORTS) {
    const res = traceBeam(placements, port.id);
    for (const id of res.hitPieceIds) {
      reached.add(id);
    }
  }
  for (const pl of placements) {
    if (!reached.has(pl.pieceId)) {
      errors.push(`${pl.pieceId}: 완전히 가려짐`);
    }
  }

  return errors;
}

export function isCorrectGuess(
  guess: readonly PiecePlacement[],
  solution: readonly PiecePlacement[],
): boolean {
  if (guess.length !== solution.length) return false;
  const want = new Map<PieceId, string>(
    solution.map((pl) => [pl.pieceId, polygonKey(placedPolygon(pl))]),
  );
  const seen = new Set<PieceId>();
  for (const pl of guess) {
    if (seen.has(pl.pieceId)) return false;
    seen.add(pl.pieceId);
    if (want.get(pl.pieceId) !== polygonKey(placedPolygon(pl))) {
      return false;
    }
  }
  return seen.size === solution.length;
}

export function computePuzzleMetrics(placements: readonly PiecePlacement[]): PuzzleMetrics {
  let maxBounces = 0;
  let totalBounces = 0;
  let mixedColorPorts = 0;
  let absorbedPorts = 0;
  let hasLoop = false;

  for (const port of PORTS) {
    const res = traceBeam(placements, port.id);
    if (res.loop) hasLoop = true;
    if (res.absorbed) absorbedPorts++;
    if (res.bounces > maxBounces) maxBounces = res.bounces;
    totalBounces += res.bounces;
    if (res.color && MIXED_COLORS.has(res.color)) {
      mixedColorPorts++;
    }
  }

  return {
    maxBounces,
    avgBounces: Number((totalBounces / PORTS.length).toFixed(2)),
    mixedColorPorts,
    absorbedPorts,
    hasLoop,
  };
}

import { useMemo, useState } from 'react';
import {
  BEAM_COLOR_KO,
  BOARD,
  PIECE_BY_ID,
  PORTS,
  checkPlacement,
  placedPolygon,
  type BeamColor,
  type PieceId,
  type PiecePlacement,
  type Rotation,
} from '@ssorapa/game-engine';
import { BEAM_FILL, PIECE_FILL, getPieceStroke } from '../styles/gameColors';

export interface PortMarkerInfo {
  askedExit?: boolean;
  askedBounce?: boolean;
  color?: BeamColor | null;
  exitId?: string | null;
  bounces?: number | null;
  absorbed?: boolean;
}

interface BoardCanvasProps {
  guessPieces: PiecePlacement[];
  solutionPieces?: PiecePlacement[] | null;
  selectedPieceId: PieceId | null;
  selRot?: Rotation;
  selFlip?: boolean;
  mode: 'beam' | 'design';
  showGuides?: boolean;
  portMarkers: Record<string, PortMarkerInfo>;
  lastInPort?: string | null;
  lastOutPort?: string | null;
  highlightedInPort?: string | null;
  highlightedOutPort?: string | null;
  disabledPorts?: boolean;
  disabledCells?: boolean;
  onPortClick: (portId: string) => void;
  onCellClick: (col: number, row: number) => void;
}

function PieceSvg({
  placement,
  opacity,
  selected,
  solution = false,
}: {
  placement: PiecePlacement;
  opacity: number;
  selected: boolean;
  solution?: boolean;
}) {
  const def = PIECE_BY_ID[placement.pieceId];
  const poly = placedPolygon(placement);
  const isCrystal = def.color === 'transparent';
  const stroke = selected || solution ? 'var(--accent)' : getPieceStroke(def.color);
  const dashArray = solution
    ? '0.16 0.08'
    : selected
      ? '0.16 0.08'
      : isCrystal
        ? '0.12 0.07'
        : 'none';

  return (
    <polygon
      points={poly.map((p) => p.join(',')).join(' ')}
      fill={PIECE_FILL[def.color]}
      fillOpacity={opacity}
      stroke={stroke}
      strokeWidth={selected || solution ? 0.065 : 0.055}
      strokeDasharray={dashArray}
      strokeLinejoin="round"
      pointerEvents="none"
    />
  );
}

export function BoardCanvas({
  guessPieces,
  solutionPieces,
  selectedPieceId,
  selRot = 0,
  selFlip = false,
  mode,
  showGuides = true,
  portMarkers,
  lastInPort,
  lastOutPort,
  highlightedInPort,
  highlightedOutPort,
  disabledPorts = false,
  disabledCells = false,
  onPortClick,
  onCellClick,
}: BoardCanvasProps) {
  const [hoverCell, setHoverCell] = useState<{ col: number; row: number } | null>(null);

  const activeInPort = highlightedInPort ?? lastInPort ?? null;
  const activeOutPort = highlightedOutPort ?? lastOutPort ?? null;

  // 복원 설계도 모드 실시간 호버 고스트 프리뷰 계산
  const ghostPreview = useMemo(() => {
    if (mode !== 'design' || disabledCells || !selectedPieceId || !hoverCell) return null;
    const cand: PiecePlacement = {
      pieceId: selectedPieceId,
      x: hoverCell.col,
      y: hoverCell.row,
      rot: selRot,
      flip: selFlip,
    };
    const others = guessPieces.filter((p) => p.pieceId !== selectedPieceId);
    const err = checkPlacement(cand, others);
    return {
      poly: placedPolygon(cand),
      valid: err === null,
      color: PIECE_BY_ID[selectedPieceId].color,
    };
  }, [mode, disabledCells, selectedPieceId, hoverCell, selRot, selFlip, guessPieces]);

  const portsInteractive = !disabledPorts && mode === 'beam';

  return (
    <div className="boardwrap">
      <svg
        className="board"
        viewBox="-1.18 -1.18 12.36 10.36"
        role="img"
        aria-label="10×8 스테인드 글라스 창틀"
        onMouseLeave={() => setHoverCell(null)}
      >
        {/* 외곽 창틀 프레임 */}
        <rect
          x={-0.04}
          y={-0.04}
          width={BOARD.cols + 0.08}
          height={BOARD.rows + 0.08}
          fill="none"
          stroke="var(--board-frame)"
          strokeWidth={0.05}
          rx={0.08}
          pointerEvents="none"
        />

        {/* 10x8 칸 */}
        {Array.from({ length: BOARD.rows }, (_, r) =>
          Array.from({ length: BOARD.cols }, (_, c) => (
            <rect
              key={`${c}-${r}`}
              x={c}
              y={r}
              width={1}
              height={1}
              className={`cell${!disabledCells && mode === 'design' ? ' interactive' : ''}`}
              onMouseEnter={() => {
                if (!disabledCells && mode === 'design') {
                  setHoverCell({ col: c, row: r });
                }
              }}
              onClick={() => {
                if (!disabledCells) onCellClick(c, r);
              }}
            />
          )),
        )}

        {/* 45° 대각선 보조선 */}
        {showGuides && (
          <g pointerEvents="none" stroke="var(--board-guide)" strokeWidth={0.018}>
            {Array.from({ length: BOARD.rows }, (_, r) =>
              Array.from({ length: BOARD.cols }, (_, c) => (
                <g key={`g-${c}-${r}`}>
                  <line x1={c} y1={r} x2={c + 1} y2={r + 1} />
                  <line x1={c + 1} y1={r} x2={c} y2={r + 1} />
                </g>
              )),
            )}
          </g>
        )}

        {/* 복원 설계도 조각 */}
        {guessPieces.map((pl) => (
          <PieceSvg
            key={`guess-${pl.pieceId}`}
            placement={pl}
            opacity={1}
            selected={pl.pieceId === selectedPieceId && mode === 'design'}
          />
        ))}

        {/* 설계도 호버 고스트 프리뷰 */}
        {ghostPreview && (
          <polygon
            points={ghostPreview.poly.map((p) => p.join(',')).join(' ')}
            fill={ghostPreview.valid ? PIECE_FILL[ghostPreview.color] : 'var(--danger)'}
            fillOpacity={ghostPreview.valid ? 0.38 : 0.28}
            stroke={ghostPreview.valid ? 'var(--ok)' : 'var(--danger)'}
            strokeWidth={0.065}
            strokeDasharray="0.14 0.08"
            strokeLinejoin="round"
            pointerEvents="none"
          />
        )}

        {/* 게임 종료 시 정답 공개 */}
        {solutionPieces?.map((pl) => (
          <PieceSvg
            key={`sol-${pl.pieceId}`}
            placement={pl}
            opacity={0.48}
            selected={false}
            solution
          />
        ))}

        {/* 가장자리 포트 */}
        {PORTS.map((port) => {
          const [ex, ey] = port.entry;
          const px = ex === 0 ? -0.62 : ex === BOARD.cols ? BOARD.cols + 0.62 : ex;
          const py = ey === 0 ? -0.62 : ey === BOARD.rows ? BOARD.rows + 0.62 : ey;
          const marker = portMarkers[port.id];
          const isAsked = Boolean(marker?.askedExit || marker?.askedBounce);
          const isIn = port.id === activeInPort;
          const isOut = port.id === activeOutPort;

          const cls =
            'port' +
            (isAsked ? ' asked' : '') +
            (isIn ? ' last-in' : '') +
            (isOut ? ' last-out' : '') +
            (!portsInteractive ? ' disabled' : '') +
            (mode === 'design' && !isIn && !isOut && !isAsked ? ' dimmed' : '');

          const tooltipParts: string[] = [`창틀 ${port.id}`];
          if (marker?.absorbed) {
            tooltipParts.push('빛 흡수 (흑요석)');
          } else if (marker?.askedExit && marker.color) {
            tooltipParts.push(
              `출구 ${marker.exitId ?? '?'} · 빛의 색깔 ${BEAM_COLOR_KO[marker.color]}`,
            );
          }
          if (marker?.askedBounce && marker.bounces !== undefined && marker.bounces !== null) {
            tooltipParts.push(`반사 ${marker.bounces}회`);
          }
          if (mode === 'design') {
            tooltipParts.push('빛을 비추려면 빛 비추기 탭을 선택하세요.');
          }

          return (
            <g
              key={port.id}
              className={cls}
              onClick={() => {
                if (portsInteractive) onPortClick(port.id);
              }}
            >
              <title>{tooltipParts.join(' — ')}</title>
              <circle className="port-bg" cx={px} cy={py} r={0.44} />
              <text className="port-label" x={px} y={py}>
                {port.id}
              </text>

              {/* 질문 결과 시각 배지 (색상 점 / 소멸 ✕ / 반사 횟수 점) */}
              {marker?.absorbed ? (
                <g pointerEvents="none">
                  <circle
                    cx={px + 0.31}
                    cy={py - 0.31}
                    r={0.18}
                    fill="var(--danger-bg)"
                    stroke="var(--danger)"
                    strokeWidth={0.04}
                  />
                  <text
                    x={px + 0.31}
                    y={py - 0.31}
                    fill="var(--danger)"
                    fontSize={0.22}
                    fontWeight={800}
                    textAnchor="middle"
                    dominantBaseline="central"
                  >
                    ✕
                  </text>
                </g>
              ) : marker?.askedExit && marker.color ? (
                <circle
                  cx={px + 0.31}
                  cy={py - 0.31}
                  r={0.17}
                  fill={BEAM_FILL[marker.color]}
                  stroke="var(--panel)"
                  strokeWidth={0.045}
                  pointerEvents="none"
                />
              ) : marker?.askedBounce ? (
                <g pointerEvents="none">
                  <circle
                    cx={px + 0.31}
                    cy={py - 0.31}
                    r={0.18}
                    fill="var(--panel)"
                    stroke="var(--accent)"
                    strokeWidth={0.04}
                  />
                  <text
                    x={px + 0.31}
                    y={py - 0.31}
                    fill="var(--accent)"
                    fontSize={0.21}
                    fontWeight={800}
                    textAnchor="middle"
                    dominantBaseline="central"
                  >
                    {marker.bounces ?? '·'}
                  </text>
                </g>
              ) : null}
            </g>
          );
        })}
      </svg>
    </div>
  );
}

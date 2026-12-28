import {
  BOARD,
  PIECE_BY_ID,
  PIECE_HEX,
  PORTS,
  placedPolygon,
  type BeamColor,
  type PieceId,
  type PiecePlacement,
} from '@ssorapa/game-engine';

export interface PortMarkerInfo {
  askedExit?: boolean;
  askedBounce?: boolean;
  color?: BeamColor | null;
  absorbed?: boolean;
}

interface BoardCanvasProps {
  guessPieces: PiecePlacement[];
  solutionPieces?: PiecePlacement[] | null;
  selectedPieceId: PieceId | null;
  mode: 'beam' | 'design';
  portMarkers: Record<string, PortMarkerInfo>;
  lastInPort?: string | null;
  lastOutPort?: string | null;
  disabledPorts?: boolean;
  disabledCells?: boolean;
  onPortClick: (portId: string) => void;
  onCellClick: (col: number, row: number) => void;
}

function PieceSvg({
  placement,
  opacity,
  dash,
}: {
  placement: PiecePlacement;
  opacity: number;
  dash: boolean;
}) {
  const def = PIECE_BY_ID[placement.pieceId];
  const poly = placedPolygon(placement);
  return (
    <polygon
      points={poly.map((p) => p.join(',')).join(' ')}
      fill={PIECE_HEX[def.color]}
      fillOpacity={opacity}
      stroke={dash ? '#ffd98a' : 'rgba(0,0,0,.45)'}
      strokeWidth={dash ? 0.05 : 0.03}
      strokeDasharray={dash ? '0.14 0.08' : 'none'}
      pointerEvents="none"
    />
  );
}

export function BoardCanvas({
  guessPieces,
  solutionPieces,
  selectedPieceId,
  mode,
  portMarkers,
  lastInPort,
  lastOutPort,
  disabledPorts = false,
  disabledCells = false,
  onPortClick,
  onCellClick,
}: BoardCanvasProps) {
  return (
    <div className="boardwrap">
      <svg
        className="board"
        viewBox="-1.15 -1.15 12.3 10.3"
        role="img"
        aria-label="창틀 보드"
      >
        {/* 10x8 칸 */}
        {Array.from({ length: BOARD.rows }, (_, r) =>
          Array.from({ length: BOARD.cols }, (_, c) => (
            <rect
              key={`${c}-${r}`}
              x={c}
              y={r}
              width={1}
              height={1}
              className="cell"
              onClick={() => {
                if (!disabledCells) onCellClick(c, r);
              }}
            />
          )),
        )}

        {/* 추리 시트 조각 */}
        {guessPieces.map((pl) => (
          <PieceSvg
            key={`guess-${pl.pieceId}`}
            placement={pl}
            opacity={0.85}
            dash={pl.pieceId === selectedPieceId && mode === 'design'}
          />
        ))}

        {/* 게임 종료 시 정답 공개 */}
        {solutionPieces?.map((pl) => (
          <PieceSvg
            key={`sol-${pl.pieceId}`}
            placement={pl}
            opacity={0.45}
            dash
          />
        ))}

        {/* 가장자리 포트 */}
        {PORTS.map((port) => {
          const [ex, ey] = port.entry;
          const px = ex === 0 ? -0.62 : ex === BOARD.cols ? BOARD.cols + 0.62 : ex;
          const py = ey === 0 ? -0.62 : ey === BOARD.rows ? BOARD.rows + 0.62 : ey;
          const marker = portMarkers[port.id];
          const isAsked = Boolean(marker?.askedExit || marker?.askedBounce);
          const cls =
            'port' +
            (isAsked ? ' asked' : '') +
            (port.id === lastInPort ? ' last-in' : '') +
            (port.id === lastOutPort ? ' last-out' : '') +
            (disabledPorts ? ' disabled' : '');

          return (
            <g
              key={port.id}
              className={cls}
              onClick={() => {
                if (!disabledPorts) onPortClick(port.id);
              }}
            >
              <circle cx={px} cy={py} r={0.42} />
              <text x={px} y={py}>
                {port.id}
              </text>
            </g>
          );
        })}
      </svg>
    </div>
  );
}

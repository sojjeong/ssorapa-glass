import {
  PIECE_BY_ID,
  PIECE_HEX,
  transformPolygon,
  type PieceId,
  type PiecePlacement,
  type Rotation,
} from '@ssorapa/game-engine';

interface PieceTrayProps {
  pieceIds: PieceId[];
  guessMap: Map<PieceId, PiecePlacement>;
  selectedPieceId: PieceId;
  selRot: Rotation;
  selFlip: boolean;
  disabled?: boolean;
  onSelectPiece: (id: PieceId) => void;
  onRotate: () => void;
  onFlip: () => void;
  onRemove: () => void;
  onNudge: (dx: number, dy: number) => void;
}

export function PieceTray({
  pieceIds,
  guessMap,
  selectedPieceId,
  selRot,
  selFlip,
  disabled = false,
  onSelectPiece,
  onRotate,
  onFlip,
  onRemove,
  onNudge,
}: PieceTrayProps) {
  return (
    <div className="palette">
      <div className="pieces">
        {pieceIds.map((id) => {
          const def = PIECE_BY_ID[id];
          const isSelected = id === selectedPieceId;
          const isPlaced = guessMap.has(id);
          const poly = transformPolygon(
            def.polygon,
            isSelected ? selRot : 0,
            isSelected ? selFlip : false,
          );
          const w = Math.max(...poly.map((p) => p[0]));
          const h = Math.max(...poly.map((p) => p[1]));

          return (
            <button
              key={id}
              type="button"
              disabled={disabled}
              className={`piece-btn${isSelected ? ' on' : ''}${isPlaced ? ' placed' : ''}`}
              onClick={() => onSelectPiece(id)}
            >
              <svg viewBox={`-0.2 -0.2 ${w + 0.4} ${h + 0.4}`} preserveAspectRatio="xMidYMid meet">
                <polygon
                  points={poly.map((p) => p.join(',')).join(' ')}
                  fill={PIECE_HEX[def.color]}
                  stroke="rgba(0,0,0,.45)"
                  strokeWidth={0.05}
                />
              </svg>
              {def.nameKo}
              {isPlaced ? ' ✓' : ''}
            </button>
          );
        })}
      </div>

      <div className="controls">
        <button type="button" disabled={disabled} onClick={onRotate}>
          ↻ 회전
        </button>
        <button type="button" disabled={disabled} onClick={onFlip}>
          ⇋ 뒤집기
        </button>
        <button type="button" disabled={disabled} onClick={onRemove}>
          조각 빼기
        </button>
      </div>

      <div className="controls" aria-label="조각 이동">
        <button type="button" disabled={disabled} onClick={() => onNudge(0, -1)}>
          ↑
        </button>
        <button type="button" disabled={disabled} onClick={() => onNudge(0, 1)}>
          ↓
        </button>
        <button type="button" disabled={disabled} onClick={() => onNudge(-1, 0)}>
          ←
        </button>
        <button type="button" disabled={disabled} onClick={() => onNudge(1, 0)}>
          →
        </button>
      </div>
    </div>
  );
}

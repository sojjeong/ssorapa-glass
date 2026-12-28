import {
  PIECE_BY_ID,
  transformPolygon,
  type PieceId,
  type PiecePlacement,
  type Rotation,
} from '@ssorapa/game-engine';
import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp, FlipHorizontal2, RotateCw, Trash2 } from 'lucide-react';
import { PIECE_FILL, getPieceStroke } from '../styles/gameColors';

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
  const isSelectedPlaced = guessMap.has(selectedPieceId);
  const selectedDef = PIECE_BY_ID[selectedPieceId];

  return (
    <div className="palette">
      <div className="flex items-center justify-between gap-2 mb-2.5 flex-wrap">
        <span style={{ fontSize: 14, fontWeight: 700, color: 'var(--ink)' }}>
          선택된 조각:{' '}
          <span style={{ color: 'var(--accent)' }}>{selectedDef?.nameKo}</span>
          {isSelectedPlaced ? (
            <span style={{ color: 'var(--ok)', marginLeft: 6, fontSize: 13 }}>(배치됨)</span>
          ) : (
            <span style={{ color: 'var(--muted)', marginLeft: 6, fontSize: 13 }}>(미배치)</span>
          )}
        </span>
        <span
          className="hidden sm:inline"
          style={{ fontSize: 12.5, color: 'var(--muted)' }}
        >
          단축키: R 회전 · F 뒤집기 · 방향키 이동 · Del 빼기
        </span>
      </div>

      <div className="pieces">
        {pieceIds.map((id) => {
          const def = PIECE_BY_ID[id];
          const isSelected = id === selectedPieceId;
          const isPlaced = guessMap.has(id);
          const placed = guessMap.get(id);
          const rot = isSelected ? selRot : (placed?.rot ?? 0);
          const flip = isSelected ? selFlip : (placed?.flip ?? false);
          const poly = transformPolygon(def.polygon, rot, flip);
          const w = Math.max(...poly.map((p) => p[0]));
          const h = Math.max(...poly.map((p) => p[1]));
          return (
            <button
              key={id}
              type="button"
              disabled={disabled}
              className={`piece-btn${isSelected ? ' on' : ''}`}
              onClick={() => onSelectPiece(id)}
              aria-pressed={isSelected}
            >
              {isPlaced && <span className="placed-badge">✓</span>}
              <svg viewBox={`-0.25 -0.25 ${w + 0.5} ${h + 0.5}`} preserveAspectRatio="xMidYMid meet">
                <polygon
                  points={poly.map((p) => p.join(',')).join(' ')}
                  fill={PIECE_FILL[def.color]}
                  stroke={getPieceStroke(def.color)}
                  strokeWidth={0.07}
                  strokeDasharray={def.color === 'transparent' ? '0.16 0.08' : 'none'}
                  strokeLinejoin="round"
                />
              </svg>
              <span>{def.nameKo}</span>
            </button>
          );
        })}
      </div>

      <div className="controls">
        <button type="button" disabled={disabled} onClick={onRotate} title="90° 회전 (R)">
          <RotateCw className="w-4 h-4" /> 회전
        </button>
        <button type="button" disabled={disabled} onClick={onFlip} title="좌우 뒤집기 (F)">
          <FlipHorizontal2 className="w-4 h-4" /> 뒤집기
        </button>
        <button
          type="button"
          disabled={disabled || !isSelectedPlaced}
          onClick={onRemove}
          title="보드에서 조각 빼기 (Delete)"
        >
          <Trash2 className="w-4 h-4" /> 조각 빼기
        </button>
      </div>

      <div className="controls" aria-label="배치된 조각 한 칸 이동">
        <button
          type="button"
          disabled={disabled || !isSelectedPlaced}
          onClick={() => onNudge(0, -1)}
          aria-label="위로 이동"
          title="위로 한 칸 (↑)"
        >
          <ArrowUp className="w-4 h-4" />
        </button>
        <button
          type="button"
          disabled={disabled || !isSelectedPlaced}
          onClick={() => onNudge(0, 1)}
          aria-label="아래로 이동"
          title="아래로 한 칸 (↓)"
        >
          <ArrowDown className="w-4 h-4" />
        </button>
        <button
          type="button"
          disabled={disabled || !isSelectedPlaced}
          onClick={() => onNudge(-1, 0)}
          aria-label="왼쪽으로 이동"
          title="왼쪽으로 한 칸 (←)"
        >
          <ArrowLeft className="w-4 h-4" />
        </button>
        <button
          type="button"
          disabled={disabled || !isSelectedPlaced}
          onClick={() => onNudge(1, 0)}
          aria-label="오른쪽으로 이동"
          title="오른쪽으로 한 칸 (→)"
        >
          <ArrowRight className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
}

import { BEAM_COLOR_HEX, type BeamColor, type PieceColor } from '@ssorapa/game-engine';

export const PIECE_FILL: Record<PieceColor, string> = {
  red: 'var(--glass-ruby)',
  yellow: 'var(--glass-amber)',
  blue: 'var(--glass-sapphire)',
  white: 'var(--glass-opal)',
  transparent: 'var(--glass-clear)',
  black: 'var(--glass-obsidian)',
};

export const BEAM_FILL: Record<BeamColor, string> = {
  ...BEAM_COLOR_HEX,
  red: PIECE_FILL.red,
  yellow: PIECE_FILL.yellow,
  blue: PIECE_FILL.blue,
  white: PIECE_FILL.white,
};

export function getPieceStroke(color: PieceColor): string {
  if (color === 'black') return 'var(--piece-obsidian-stroke)';
  if (color === 'transparent') return 'var(--piece-crystal-stroke)';
  return 'var(--lead-line)';
}

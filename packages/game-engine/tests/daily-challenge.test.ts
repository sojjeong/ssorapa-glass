import { describe, expect, it } from 'vitest';
import { generateDailySolutions, getChallengeWindow } from '../../../supabase/functions/_shared/daily-challenge';
import {
  computePuzzleMetrics,
  isCorrectGuess,
  matchesPuzzleDifficulty,
  validatePlacement,
} from '../../../supabase/functions/_shared/engine';
import { STATIC_STAGES } from '../src/stages';

const stages = STATIC_STAGES.map(({ id, difficulty, mode, pieceIds }) => ({
  id, difficulty, mode, piece_ids: [...pieceIds],
}));

describe('daily challenge', () => {
  it('switches dates exactly at Korean midnight across a year boundary', () => {
    const midnight = Date.parse('2026-12-31T15:00:00Z');
    expect(getChallengeWindow(midnight - 1)).toEqual({
      date: '2026-12-31', previousDate: '2026-12-30', nextAt: midnight,
    });
    expect(getChallengeWindow(midnight)).toEqual({
      date: '2027-01-01', previousDate: '2026-12-31', nextAt: Date.parse('2027-01-01T15:00:00Z'),
    });
  });

  it('makes ten distinct solutions with the required difficulty and pieces for every stage', () => {
    const previous = generateDailySolutions(stages, [], 'previous-day');
    const today = generateDailySolutions(stages, previous, 'current-day');

    expect(today).toHaveLength(10);
    today.forEach((pieces, index) => {
      const stage = stages[index];
      expect(pieces.map((piece) => piece.pieceId)).toEqual(stage.piece_ids);
      expect(validatePlacement(pieces)).toEqual([]);
      expect(matchesPuzzleDifficulty(stage.difficulty, stage.mode, computePuzzleMetrics(pieces))).toBe(true);
      expect([...previous, ...today.slice(0, index)].some((other) => isCorrectGuess(pieces, other))).toBe(false);
    });
  });
});

import {
  generatePuzzle,
  isCorrectGuess,
  matchesPuzzleDifficulty,
  type Difficulty,
  type GameMode,
  type PieceId,
  type PiecePlacement,
} from './engine.ts';

const DAY_MS = 24 * 60 * 60 * 1000;
const KST_OFFSET_MS = 9 * 60 * 60 * 1000;

export function getChallengeWindow(now = Date.now()) {
  const koreaDayStart = Math.floor((now + KST_OFFSET_MS) / DAY_MS) * DAY_MS;
  return {
    date: new Date(koreaDayStart).toISOString().slice(0, 10),
    previousDate: new Date(koreaDayStart - DAY_MS).toISOString().slice(0, 10),
    nextAt: koreaDayStart + DAY_MS - KST_OFFSET_MS,
  };
}

interface DailyStage {
  id: number;
  difficulty: Difficulty;
  mode: GameMode;
  piece_ids: PieceId[];
}

export function generateDailySolutions(
  stages: DailyStage[],
  previous: PiecePlacement[][],
  seed: string,
): PiecePlacement[][] {
  if (stages.length !== 10 || stages.some((stage, index) => stage.id !== index + 1)) {
    throw new Error('오늘의 챌린지에 1~10단계가 필요합니다.');
  }

  const solutions: PiecePlacement[][] = [];
  for (const stage of stages) {
    for (let attempt = 0; attempt < 5; attempt++) {
      const puzzle = generatePuzzle(stage.difficulty, stage.mode, `${seed}:${stage.id}:${attempt}`);
      if (stage.piece_ids.length !== puzzle.pieceIds.length ||
        stage.piece_ids.some((id) => !puzzle.pieceIds.includes(id))) {
        throw new Error(`${stage.id}단계의 조각 설정이 일치하지 않습니다.`);
      }
      if (!matchesPuzzleDifficulty(stage.difficulty, stage.mode, puzzle.metrics)) continue;
      if (solutions.some((pieces) => isCorrectGuess(puzzle.pieces, pieces)) ||
        previous.some((pieces) => isCorrectGuess(puzzle.pieces, pieces))) continue;

      solutions.push(puzzle.pieces);
      break;
    }
    if (solutions.length !== stage.id) {
      throw new Error(`${stage.id}단계의 난이도에 맞는 문제를 생성하지 못했습니다.`);
    }
  }
  return solutions;
}

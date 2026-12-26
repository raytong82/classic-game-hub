import { readStorage, removeStorage, writeStorage } from '../../../platform/storage';
import type { GameStatsSummary } from '../../../platform/types';
import type { SudokuDifficulty } from '../engine/sudoku';

const RECORDS_KEY = 'cgh_v1_sudoku_records';

export interface SudokuBucket {
  bestTimeSeconds: number | null;
  wins: number;
  played: number;
}

export type SudokuRecords = Record<SudokuDifficulty, SudokuBucket>;

export function createDefaultSudokuRecords(): SudokuRecords {
  return {
    easy: { bestTimeSeconds: null, wins: 0, played: 0 },
    normal: { bestTimeSeconds: null, wins: 0, played: 0 },
    hard: { bestTimeSeconds: null, wins: 0, played: 0 },
  };
}

export function readSudokuRecords(): SudokuRecords {
  const defaults = createDefaultSudokuRecords();
  const saved = readStorage<Partial<SudokuRecords> | null>(RECORDS_KEY, null);
  if (!saved || typeof saved !== 'object') return defaults;

  for (const d of ['easy', 'normal', 'hard'] as SudokuDifficulty[]) {
    const b = saved[d];
    if (b && typeof b === 'object') {
      defaults[d] = {
        bestTimeSeconds: typeof b.bestTimeSeconds === 'number' ? b.bestTimeSeconds : null,
        wins: typeof b.wins === 'number' ? b.wins : 0,
        played: typeof b.played === 'number' ? b.played : 0,
      };
    }
  }
  return defaults;
}

export function recordSudokuWin(
  difficulty: SudokuDifficulty,
  elapsedSeconds: number,
): SudokuRecords {
  const next = readSudokuRecords();
  const cur = next[difficulty];
  const sec = Math.max(1, Math.round(elapsedSeconds));
  next[difficulty] = {
    bestTimeSeconds: cur.bestTimeSeconds === null ? sec : Math.min(cur.bestTimeSeconds, sec),
    wins: cur.wins + 1,
    played: cur.played + 1,
  };
  writeStorage(RECORDS_KEY, next);
  return next;
}

export function clearSudokuRecords(): SudokuRecords {
  removeStorage(RECORDS_KEY);
  return createDefaultSudokuRecords();
}

export function getSudokuSummary(): GameStatsSummary {
  const records = readSudokuRecords();
  let totalWins = 0;
  let bestTimeSeconds: number | null = null;
  for (const b of Object.values(records)) {
    totalWins += b.wins;
    if (b.bestTimeSeconds !== null) {
      bestTimeSeconds = bestTimeSeconds === null ? b.bestTimeSeconds : Math.min(bestTimeSeconds, b.bestTimeSeconds);
    }
  }
  return { totalWins, bestTimeSeconds };
}

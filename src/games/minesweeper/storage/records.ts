import { readStorage, removeStorage, writeStorage } from '../../../platform/storage';
import type { GameStatsSummary } from '../../../platform/types';
import type { MineDifficulty } from '../engine/minesweeper';

const RECORDS_KEY = 'cgh_v1_minesweeper_records';

export interface MineBucket {
  bestTimeSeconds: number | null;
  wins: number;
  played: number;
}

export type MineRecords = Record<MineDifficulty, MineBucket>;

export function createDefaultMineRecords(): MineRecords {
  return {
    easy: { bestTimeSeconds: null, wins: 0, played: 0 },
    normal: { bestTimeSeconds: null, wins: 0, played: 0 },
    hard: { bestTimeSeconds: null, wins: 0, played: 0 },
  };
}

export function readMineRecords(): MineRecords {
  const defaults = createDefaultMineRecords();
  const saved = readStorage<Partial<MineRecords> | null>(RECORDS_KEY, null);
  if (!saved || typeof saved !== 'object') return defaults;

  for (const d of ['easy', 'normal', 'hard'] as MineDifficulty[]) {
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

export function recordMineOutcome(
  difficulty: MineDifficulty,
  won: boolean,
  elapsedSeconds: number,
): MineRecords {
  const next = readMineRecords();
  const cur = next[difficulty];
  const sec = Math.max(1, Math.round(elapsedSeconds));
  next[difficulty] = {
    bestTimeSeconds: won
      ? cur.bestTimeSeconds === null
        ? sec
        : Math.min(cur.bestTimeSeconds, sec)
      : cur.bestTimeSeconds,
    wins: cur.wins + (won ? 1 : 0),
    played: cur.played + 1,
  };
  writeStorage(RECORDS_KEY, next);
  return next;
}

export function clearMineRecords(): MineRecords {
  removeStorage(RECORDS_KEY);
  return createDefaultMineRecords();
}

export function getMinesweeperSummary(): GameStatsSummary {
  const records = readMineRecords();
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

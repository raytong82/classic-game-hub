import { readStorage, removeStorage, writeStorage } from '../../../platform/storage';
import type { GameStatsSummary } from '../../../platform/types';
import type { MemoryDifficulty } from '../engine/memory';

const RECORDS_KEY = 'cgh_v1_memory_records';

export interface MemoryBucket {
  bestMoves: number | null;
  bestTimeSeconds: number | null;
  wins: number;
}

export type MemoryRecords = Record<MemoryDifficulty, MemoryBucket>;

export function createDefaultMemoryRecords(): MemoryRecords {
  return {
    easy: { bestMoves: null, bestTimeSeconds: null, wins: 0 },
    normal: { bestMoves: null, bestTimeSeconds: null, wins: 0 },
    hard: { bestMoves: null, bestTimeSeconds: null, wins: 0 },
  };
}

export function readMemoryRecords(): MemoryRecords {
  const defaults = createDefaultMemoryRecords();
  const saved = readStorage<Partial<MemoryRecords> | null>(RECORDS_KEY, null);
  if (!saved || typeof saved !== 'object') return defaults;

  for (const d of ['easy', 'normal', 'hard'] as MemoryDifficulty[]) {
    const b = saved[d];
    if (b && typeof b === 'object') {
      defaults[d] = {
        bestMoves: typeof b.bestMoves === 'number' ? b.bestMoves : null,
        bestTimeSeconds: typeof b.bestTimeSeconds === 'number' ? b.bestTimeSeconds : null,
        wins: typeof b.wins === 'number' ? b.wins : 0,
      };
    }
  }
  return defaults;
}

export function saveMemoryWin(
  difficulty: MemoryDifficulty,
  moves: number,
  elapsedSeconds: number,
): MemoryRecords {
  const next = readMemoryRecords();
  const cur = next[difficulty];
  const sec = Math.max(1, Math.round(elapsedSeconds));
  next[difficulty] = {
    bestMoves: cur.bestMoves === null ? moves : Math.min(cur.bestMoves, moves),
    bestTimeSeconds: cur.bestTimeSeconds === null ? sec : Math.min(cur.bestTimeSeconds, sec),
    wins: cur.wins + 1,
  };
  writeStorage(RECORDS_KEY, next);
  return next;
}

export function clearMemoryRecords(): MemoryRecords {
  removeStorage(RECORDS_KEY);
  return createDefaultMemoryRecords();
}

export function getMemorySummary(): GameStatsSummary {
  const records = readMemoryRecords();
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

import { readStorage, removeStorage, writeStorage } from '../../../platform/storage';
import type { GameStatsSummary } from '../../../platform/types';
import type { GemDifficulty } from '../engine/gemswap';

const RECORDS_KEY = 'cgh_v1_gemswap_records';

export interface GemBucket {
  bestScore: number;
  maxCombo: number;
  wins: number;
}

export type GemRecords = Record<GemDifficulty, GemBucket>;

export function createDefaultGemRecords(): GemRecords {
  return {
    easy: { bestScore: 0, maxCombo: 0, wins: 0 },
    normal: { bestScore: 0, maxCombo: 0, wins: 0 },
    hard: { bestScore: 0, maxCombo: 0, wins: 0 },
  };
}

export function readGemRecords(): GemRecords {
  const defaults = createDefaultGemRecords();
  const saved = readStorage<Partial<GemRecords> | null>(RECORDS_KEY, null);
  if (!saved || typeof saved !== 'object') return defaults;

  for (const d of ['easy', 'normal', 'hard'] as GemDifficulty[]) {
    const b = saved[d];
    if (b && typeof b === 'object') {
      defaults[d] = {
        bestScore: typeof b.bestScore === 'number' ? b.bestScore : 0,
        maxCombo: typeof b.maxCombo === 'number' ? b.maxCombo : 0,
        wins: typeof b.wins === 'number' ? b.wins : 0,
      };
    }
  }
  return defaults;
}

export function updateGemRecord(
  difficulty: GemDifficulty,
  score: number,
  maxCombo: number,
  won: boolean,
): GemRecords {
  const next = readGemRecords();
  const cur = next[difficulty];
  next[difficulty] = {
    bestScore: Math.max(cur.bestScore, score),
    maxCombo: Math.max(cur.maxCombo, maxCombo),
    wins: cur.wins + (won ? 1 : 0),
  };
  writeStorage(RECORDS_KEY, next);
  return next;
}

export function clearGemRecords(): GemRecords {
  removeStorage(RECORDS_KEY);
  return createDefaultGemRecords();
}

export function getGemSwapSummary(): GameStatsSummary {
  const records = readGemRecords();
  let bestScore = 0;
  let totalWins = 0;
  for (const b of Object.values(records)) {
    bestScore = Math.max(bestScore, b.bestScore);
    totalWins += b.wins;
  }
  return { bestScore, totalWins };
}

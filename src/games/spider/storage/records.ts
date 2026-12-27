import { readStorage, removeStorage, writeStorage } from '../../../platform/storage';
import type { GameStatsSummary } from '../../../platform/types';
import type { SpiderDifficulty } from '../engine/spider';

const RECORDS_KEY = 'cgh_v1_spider_records';

export interface SpiderBucket {
  bestScore: number;
  wins: number;
}

export type SpiderRecords = Record<SpiderDifficulty, SpiderBucket>;

export function createDefaultSpiderRecords(): SpiderRecords {
  return {
    '1suit': { bestScore: 0, wins: 0 },
    '2suit': { bestScore: 0, wins: 0 },
    '4suit': { bestScore: 0, wins: 0 },
  };
}

export function readSpiderRecords(): SpiderRecords {
  const defaults = createDefaultSpiderRecords();
  const saved = readStorage<Partial<SpiderRecords> | null>(RECORDS_KEY, null);
  if (!saved || typeof saved !== 'object') return defaults;
  for (const d of ['1suit', '2suit', '4suit'] as SpiderDifficulty[]) {
    const b = saved[d];
    if (b && typeof b === 'object') {
      defaults[d] = {
        bestScore: typeof b.bestScore === 'number' ? b.bestScore : 0,
        wins: typeof b.wins === 'number' ? b.wins : 0,
      };
    }
  }
  return defaults;
}

export function saveSpiderWin(difficulty: SpiderDifficulty, score: number): SpiderRecords {
  const next = readSpiderRecords();
  next[difficulty] = {
    bestScore: Math.max(next[difficulty].bestScore, score),
    wins: next[difficulty].wins + 1,
  };
  writeStorage(RECORDS_KEY, next);
  return next;
}

export function clearSpiderRecords(): SpiderRecords {
  removeStorage(RECORDS_KEY);
  return createDefaultSpiderRecords();
}

export function getSpiderSummary(): GameStatsSummary {
  const r = readSpiderRecords();
  return {
    bestScore: Math.max(r['1suit'].bestScore, r['2suit'].bestScore, r['4suit'].bestScore),
    totalWins: r['1suit'].wins + r['2suit'].wins + r['4suit'].wins,
  };
}

import { readStorage, removeStorage, writeStorage } from '../../../platform/storage';
import type { GameStatsSummary } from '../../../platform/types';
import type { Size2048 } from '../engine/game2048';

const RECORDS_KEY = 'cgh_v1_game2048_records';

export interface Bucket2048 {
  bestScore: number;
  maxTile: number;
  wins: number;
}

export type Records2048 = Record<'3' | '4' | '5', Bucket2048>;

export function createDefault2048Records(): Records2048 {
  return {
    '3': { bestScore: 0, maxTile: 0, wins: 0 },
    '4': { bestScore: 0, maxTile: 0, wins: 0 },
    '5': { bestScore: 0, maxTile: 0, wins: 0 },
  };
}

export function read2048Records(): Records2048 {
  const defaults = createDefault2048Records();
  const saved = readStorage<Partial<Records2048> | null>(RECORDS_KEY, null);
  if (!saved || typeof saved !== 'object') return defaults;

  for (const k of ['3', '4', '5'] as const) {
    const b = saved[k];
    if (b && typeof b === 'object') {
      defaults[k] = {
        bestScore: typeof b.bestScore === 'number' ? b.bestScore : 0,
        maxTile: typeof b.maxTile === 'number' ? b.maxTile : 0,
        wins: typeof b.wins === 'number' ? b.wins : 0,
      };
    }
  }
  return defaults;
}

export function update2048Record(
  size: Size2048,
  score: number,
  maxTile: number,
  reachedTargetNow: boolean,
): Records2048 {
  const next = read2048Records();
  const k = String(size) as '3' | '4' | '5';
  const cur = next[k];
  next[k] = {
    bestScore: Math.max(cur.bestScore, score),
    maxTile: Math.max(cur.maxTile, maxTile),
    wins: cur.wins + (reachedTargetNow ? 1 : 0),
  };
  writeStorage(RECORDS_KEY, next);
  return next;
}

export function clear2048Records(): Records2048 {
  removeStorage(RECORDS_KEY);
  return createDefault2048Records();
}

export function get2048Summary(): GameStatsSummary {
  const records = read2048Records();
  let bestScore = 0;
  let maxTile = 0;
  let totalWins = 0;
  for (const b of Object.values(records)) {
    bestScore = Math.max(bestScore, b.bestScore);
    maxTile = Math.max(maxTile, b.maxTile);
    totalWins += b.wins;
  }
  return { bestScore, maxTile, totalWins };
}

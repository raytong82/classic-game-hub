import { readStorage, writeStorage } from '../../../platform/storage';
import type { GameStatsSummary } from '../../../platform/types';

const KEY = 'cgh_v1_snake_records';

export interface SnakeRecords {
  bestScore: number;
  gamesPlayed: number;
}

const DEFAULT: SnakeRecords = { bestScore: 0, gamesPlayed: 0 };

export function readSnakeRecords(): SnakeRecords {
  return { ...DEFAULT, ...readStorage<Partial<SnakeRecords>>(KEY, DEFAULT) };
}

export function saveSnakeScore(score: number): SnakeRecords {
  const cur = readSnakeRecords();
  const next: SnakeRecords = {
    bestScore: Math.max(cur.bestScore, score),
    gamesPlayed: cur.gamesPlayed + 1,
  };
  writeStorage(KEY, next);
  return next;
}

export function getSnakeSummary(): GameStatsSummary {
  const r = readSnakeRecords();
  return { bestScore: r.bestScore };
}

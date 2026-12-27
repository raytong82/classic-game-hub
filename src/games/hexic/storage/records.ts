import { readStorage, writeStorage } from '../../../platform/storage';
import type { GameStatsSummary } from '../../../platform/types';
import type { HexicDifficulty } from '../engine/hexic';

const KEY = 'cgh_v1_hexic_records';

export interface HexicRecords {
  easy: { bestScore: number };
  normal: { bestScore: number };
  hard: { bestScore: number };
  duelGames: number;
}

const DEFAULT_RECORDS: HexicRecords = {
  easy: { bestScore: 0 },
  normal: { bestScore: 0 },
  hard: { bestScore: 0 },
  duelGames: 0,
};

export function readHexicRecords(): HexicRecords {
  return readStorage<HexicRecords>(KEY, DEFAULT_RECORDS);
}

export function saveHexicScore(diff: HexicDifficulty, score: number): HexicRecords {
  const cur = readHexicRecords();
  const next: HexicRecords = {
    ...cur,
    [diff]: { bestScore: Math.max(cur[diff].bestScore, score) },
  };
  writeStorage(KEY, next);
  return next;
}

export function saveHexicDuel(): HexicRecords {
  const cur = readHexicRecords();
  const next: HexicRecords = { ...cur, duelGames: cur.duelGames + 1 };
  writeStorage(KEY, next);
  return next;
}

export function getHexicSummary(): GameStatsSummary {
  const r = readHexicRecords();
  return { bestScore: Math.max(r.easy.bestScore, r.normal.bestScore, r.hard.bestScore) };
}

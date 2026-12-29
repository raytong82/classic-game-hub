import { readStorage, writeStorage } from '../../../platform/storage';
import type { GameStatsSummary } from '../../../platform/types';

const KEY = 'cgh_v1_mahjong_records';

export interface MahjongRecords {
  wins: number;
  bestTimeSec: number | null;
}

const DEFAULT_RECORDS: MahjongRecords = { wins: 0, bestTimeSec: null };

export function readMahjongRecords(): MahjongRecords {
  return readStorage<MahjongRecords>(KEY, DEFAULT_RECORDS);
}

export function saveMahjongWin(elapsedSec: number): MahjongRecords {
  const cur = readMahjongRecords();
  const next: MahjongRecords = {
    wins: cur.wins + 1,
    bestTimeSec: cur.bestTimeSec === null ? elapsedSec : Math.min(cur.bestTimeSec, elapsedSec),
  };
  writeStorage(KEY, next);
  return next;
}

export function getMahjongSummary(): GameStatsSummary {
  const r = readMahjongRecords();
  return { totalWins: r.wins, bestTimeSeconds: r.bestTimeSec ?? undefined };
}

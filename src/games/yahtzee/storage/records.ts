import { readStorage, writeStorage } from '../../../platform/storage';
import type { GameStatsSummary } from '../../../platform/types';

const KEY = 'cgh_v1_yahtzee_records';

export interface YahtzeeRecords {
  bestScore: number;
  gamesPlayed: number;
}

const DEFAULT: YahtzeeRecords = { bestScore: 0, gamesPlayed: 0 };

export function readYahtzeeRecords(): YahtzeeRecords {
  return { ...DEFAULT, ...readStorage<Partial<YahtzeeRecords>>(KEY, DEFAULT) };
}

export function saveYahtzeeScore(score: number): YahtzeeRecords {
  const cur = readYahtzeeRecords();
  const next: YahtzeeRecords = {
    bestScore: Math.max(cur.bestScore, score),
    gamesPlayed: cur.gamesPlayed + 1,
  };
  writeStorage(KEY, next);
  return next;
}

export function getYahtzeeSummary(): GameStatsSummary {
  const r = readYahtzeeRecords();
  return { bestScore: r.bestScore };
}

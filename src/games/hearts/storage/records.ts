import { readStorage, removeStorage, writeStorage } from '../../../platform/storage';
import type { GameStatsSummary } from '../../../platform/types';

const RECORDS_KEY = 'cgh_v1_hearts_records';

export interface HeartsRecords {
  wins: number;
  played: number;
  bestWinningScore: number | null;
  moonShots: number;
}

export function createDefaultHeartsRecords(): HeartsRecords {
  return {
    wins: 0,
    played: 0,
    bestWinningScore: null,
    moonShots: 0,
  };
}

export function readHeartsRecords(): HeartsRecords {
  const defaults = createDefaultHeartsRecords();
  const saved = readStorage<Partial<HeartsRecords> | null>(RECORDS_KEY, null);
  if (!saved || typeof saved !== 'object') return defaults;
  return {
    wins: typeof saved.wins === 'number' ? saved.wins : 0,
    played: typeof saved.played === 'number' ? saved.played : 0,
    bestWinningScore: typeof saved.bestWinningScore === 'number' ? saved.bestWinningScore : null,
    moonShots: typeof saved.moonShots === 'number' ? saved.moonShots : 0,
  };
}

export function recordHeartsGame(params: {
  won: boolean;
  score: number;
  moonShots: number;
}): HeartsRecords {
  const prev = readHeartsRecords();
  const bestWinningScore = params.won
    ? prev.bestWinningScore === null
      ? params.score
      : Math.min(prev.bestWinningScore, params.score)
    : prev.bestWinningScore;
  const next: HeartsRecords = {
    wins: prev.wins + (params.won ? 1 : 0),
    played: prev.played + 1,
    bestWinningScore,
    moonShots: prev.moonShots + Math.max(0, params.moonShots),
  };
  writeStorage(RECORDS_KEY, next);
  return next;
}

export function clearHeartsRecords(): HeartsRecords {
  removeStorage(RECORDS_KEY);
  return createDefaultHeartsRecords();
}

export function getHeartsSummary(): GameStatsSummary {
  const r = readHeartsRecords();
  return {
    totalWins: r.wins,
  };
}

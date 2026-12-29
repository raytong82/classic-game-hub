import { readStorage, writeStorage } from '../../../platform/storage';
import type { GameStatsSummary } from '../../../platform/types';

const KEY = 'cgh_v1_mastermind_records';

export interface MastermindRecords {
  wins: number;
  bestTurns: number | null;
}

const DEFAULT_RECORDS: MastermindRecords = { wins: 0, bestTurns: null };

export function readMastermindRecords(): MastermindRecords {
  return readStorage<MastermindRecords>(KEY, DEFAULT_RECORDS);
}

export function saveMastermindWin(turns: number): MastermindRecords {
  const cur = readMastermindRecords();
  const next: MastermindRecords = {
    wins: cur.wins + 1,
    bestTurns: cur.bestTurns === null ? turns : Math.min(cur.bestTurns, turns),
  };
  writeStorage(KEY, next);
  return next;
}

export function getMastermindSummary(): GameStatsSummary {
  return { totalWins: readMastermindRecords().wins };
}

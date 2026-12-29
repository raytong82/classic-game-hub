import { readStorage, writeStorage } from '../../../platform/storage';
import type { GameStatsSummary } from '../../../platform/types';

const KEY = 'cgh_v1_bigtwo_records';

export interface BigTwoRecords {
  wins: number;
  gamesPlayed: number;
}

const DEFAULT_RECORDS: BigTwoRecords = { wins: 0, gamesPlayed: 0 };

export function readBigTwoRecords(): BigTwoRecords {
  return readStorage<BigTwoRecords>(KEY, DEFAULT_RECORDS);
}

export function saveBigTwoResult(won: boolean): BigTwoRecords {
  const cur = readBigTwoRecords();
  const next: BigTwoRecords = {
    wins: cur.wins + (won ? 1 : 0),
    gamesPlayed: cur.gamesPlayed + 1,
  };
  writeStorage(KEY, next);
  return next;
}

export function getBigTwoSummary(): GameStatsSummary {
  return { totalWins: readBigTwoRecords().wins };
}

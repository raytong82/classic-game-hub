import { readStorage, writeStorage } from '../../../platform/storage';
import type { GameStatsSummary } from '../../../platform/types';

const KEY = 'cgh_v1_nonogram_records';

export interface NonogramRecords {
  solved: number;
}

const DEFAULT: NonogramRecords = { solved: 0 };

export function readNonogramRecords(): NonogramRecords {
  return { ...DEFAULT, ...readStorage<Partial<NonogramRecords>>(KEY, DEFAULT) };
}

export function saveNonogramWin(): NonogramRecords {
  const cur = readNonogramRecords();
  const next = { solved: cur.solved + 1 };
  writeStorage(KEY, next);
  return next;
}

export function getNonogramSummary(): GameStatsSummary {
  return { totalWins: readNonogramRecords().solved };
}

import { readStorage, writeStorage } from '../../../platform/storage';
import type { GameStatsSummary } from '../../../platform/types';

const KEY = 'cgh_v1_tetris_records';

export interface TetrisRecords {
  bestScore: number;
  bestLines: number;
  gamesPlayed: number;
}

const DEFAULT_RECORDS: TetrisRecords = { bestScore: 0, bestLines: 0, gamesPlayed: 0 };

export function readTetrisRecords(): TetrisRecords {
  return readStorage<TetrisRecords>(KEY, DEFAULT_RECORDS);
}

export function saveTetrisResult(score: number, lines: number): TetrisRecords {
  const cur = readTetrisRecords();
  const next: TetrisRecords = {
    bestScore: Math.max(cur.bestScore, score),
    bestLines: Math.max(cur.bestLines, lines),
    gamesPlayed: cur.gamesPlayed + 1,
  };
  writeStorage(KEY, next);
  return next;
}

export function getTetrisSummary(): GameStatsSummary {
  return { bestScore: readTetrisRecords().bestScore };
}

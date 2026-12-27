import { readStorage, removeStorage, writeStorage } from '../../../platform/storage';
import type { GameStatsSummary } from '../../../platform/types';

const RECORDS_KEY = 'cgh_v1_freecell_records';

export interface FreeCellRecords {
  bestMoves: number | null;
  bestTimeSeconds: number | null;
  wins: number;
}

export function createDefaultFreeCellRecords(): FreeCellRecords {
  return { bestMoves: null, bestTimeSeconds: null, wins: 0 };
}

export function readFreeCellRecords(): FreeCellRecords {
  const saved = readStorage<Partial<FreeCellRecords> | null>(RECORDS_KEY, null);
  if (!saved || typeof saved !== 'object') return createDefaultFreeCellRecords();
  return {
    bestMoves: typeof saved.bestMoves === 'number' ? saved.bestMoves : null,
    bestTimeSeconds: typeof saved.bestTimeSeconds === 'number' ? saved.bestTimeSeconds : null,
    wins: typeof saved.wins === 'number' ? saved.wins : 0,
  };
}

export function saveFreeCellWin(moves: number, elapsedSeconds: number): FreeCellRecords {
  const cur = readFreeCellRecords();
  const sec = Math.max(1, Math.round(elapsedSeconds));
  const next: FreeCellRecords = {
    bestMoves: cur.bestMoves === null ? moves : Math.min(cur.bestMoves, moves),
    bestTimeSeconds: cur.bestTimeSeconds === null ? sec : Math.min(cur.bestTimeSeconds, sec),
    wins: cur.wins + 1,
  };
  writeStorage(RECORDS_KEY, next);
  return next;
}

export function clearFreeCellRecords(): FreeCellRecords {
  removeStorage(RECORDS_KEY);
  return createDefaultFreeCellRecords();
}

export function getFreeCellSummary(): GameStatsSummary {
  const r = readFreeCellRecords();
  return { totalWins: r.wins, bestTimeSeconds: r.bestTimeSeconds };
}

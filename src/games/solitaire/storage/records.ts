import { readStorage, removeStorage, writeStorage } from '../../../platform/storage';
import type { GameStatsSummary } from '../../../platform/types';
import type { KlondikeDrawMode } from '../engine/solitaire';

const RECORDS_KEY = 'cgh_v1_solitaire_records';

export interface SolitaireBucket {
  bestScore: number;
  bestTimeSeconds: number | null;
  wins: number;
}

export type SolitaireRecords = Record<KlondikeDrawMode, SolitaireBucket>;

export function createDefaultSolitaireRecords(): SolitaireRecords {
  return {
    draw1: { bestScore: 0, bestTimeSeconds: null, wins: 0 },
    draw3: { bestScore: 0, bestTimeSeconds: null, wins: 0 },
  };
}

export function readSolitaireRecords(): SolitaireRecords {
  const defaults = createDefaultSolitaireRecords();
  const saved = readStorage<Partial<SolitaireRecords> | null>(RECORDS_KEY, null);
  if (!saved || typeof saved !== 'object') return defaults;
  for (const m of ['draw1', 'draw3'] as KlondikeDrawMode[]) {
    const b = saved[m];
    if (b && typeof b === 'object') {
      defaults[m] = {
        bestScore: typeof b.bestScore === 'number' ? b.bestScore : 0,
        bestTimeSeconds: typeof b.bestTimeSeconds === 'number' ? b.bestTimeSeconds : null,
        wins: typeof b.wins === 'number' ? b.wins : 0,
      };
    }
  }
  return defaults;
}

export function saveSolitaireWin(
  mode: KlondikeDrawMode,
  score: number,
  elapsedSeconds: number,
): SolitaireRecords {
  const next = readSolitaireRecords();
  const cur = next[mode];
  const sec = Math.max(1, Math.round(elapsedSeconds));
  next[mode] = {
    bestScore: Math.max(cur.bestScore, score),
    bestTimeSeconds: cur.bestTimeSeconds === null ? sec : Math.min(cur.bestTimeSeconds, sec),
    wins: cur.wins + 1,
  };
  writeStorage(RECORDS_KEY, next);
  return next;
}

export function clearSolitaireRecords(): SolitaireRecords {
  removeStorage(RECORDS_KEY);
  return createDefaultSolitaireRecords();
}

export function getSolitaireSummary(): GameStatsSummary {
  const r = readSolitaireRecords();
  return {
    bestScore: Math.max(r.draw1.bestScore, r.draw3.bestScore),
    totalWins: r.draw1.wins + r.draw3.wins,
  };
}

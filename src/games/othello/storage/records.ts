import { readStorage, removeStorage, writeStorage } from '../../../platform/storage';
import type { GameStatsSummary } from '../../../platform/types';
import type { OthelloDifficulty } from '../engine/othello';

const RECORDS_KEY = 'cgh_v1_othello_records';

export interface OthelloBucket {
  wins: number;
  losses: number;
  draws: number;
}

export interface OthelloRecords {
  ai: Record<OthelloDifficulty, OthelloBucket>;
  local2pGames: number;
}

function emptyBucket(): OthelloBucket {
  return { wins: 0, losses: 0, draws: 0 };
}

export function createDefaultOthelloRecords(): OthelloRecords {
  return {
    ai: { easy: emptyBucket(), normal: emptyBucket(), hard: emptyBucket() },
    local2pGames: 0,
  };
}

export function readOthelloRecords(): OthelloRecords {
  const defaults = createDefaultOthelloRecords();
  const saved = readStorage<Partial<OthelloRecords> | null>(RECORDS_KEY, null);
  if (!saved || typeof saved !== 'object') return defaults;
  for (const d of ['easy', 'normal', 'hard'] as OthelloDifficulty[]) {
    const b = saved.ai?.[d];
    if (b && typeof b === 'object') {
      defaults.ai[d] = {
        wins: typeof b.wins === 'number' ? b.wins : 0,
        losses: typeof b.losses === 'number' ? b.losses : 0,
        draws: typeof b.draws === 'number' ? b.draws : 0,
      };
    }
  }
  if (typeof saved.local2pGames === 'number') defaults.local2pGames = saved.local2pGames;
  return defaults;
}

export function recordOthelloAiResult(
  difficulty: OthelloDifficulty,
  outcome: 'win' | 'loss' | 'draw',
): OthelloRecords {
  const next = readOthelloRecords();
  if (outcome === 'win') next.ai[difficulty].wins += 1;
  else if (outcome === 'loss') next.ai[difficulty].losses += 1;
  else next.ai[difficulty].draws += 1;
  writeStorage(RECORDS_KEY, next);
  return next;
}

export function recordOthelloLocalGame(): OthelloRecords {
  const next = readOthelloRecords();
  next.local2pGames += 1;
  writeStorage(RECORDS_KEY, next);
  return next;
}

export function clearOthelloRecords(): OthelloRecords {
  removeStorage(RECORDS_KEY);
  return createDefaultOthelloRecords();
}

export function getOthelloSummary(): GameStatsSummary {
  const r = readOthelloRecords();
  return { totalWins: r.ai.easy.wins + r.ai.normal.wins + r.ai.hard.wins };
}

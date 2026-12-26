import { readStorage, removeStorage, writeStorage } from '../../../platform/storage';
import type { GameStatsSummary } from '../../../platform/types';
import type { GomokuDifficulty } from '../engine/gomoku';

const RECORDS_KEY = 'cgh_v1_gomoku_records';

export interface GomokuBucket {
  wins: number;
  losses: number;
  draws: number;
}

export interface GomokuRecords {
  ai: Record<GomokuDifficulty, GomokuBucket>;
  local2pGames: number;
}

function emptyBucket(): GomokuBucket {
  return { wins: 0, losses: 0, draws: 0 };
}

export function createDefaultGomokuRecords(): GomokuRecords {
  return {
    ai: {
      easy: emptyBucket(),
      normal: emptyBucket(),
      hard: emptyBucket(),
    },
    local2pGames: 0,
  };
}

export function readGomokuRecords(): GomokuRecords {
  const defaults = createDefaultGomokuRecords();
  const saved = readStorage<Partial<GomokuRecords> | null>(RECORDS_KEY, null);
  if (!saved || typeof saved !== 'object') return defaults;

  for (const d of ['easy', 'normal', 'hard'] as GomokuDifficulty[]) {
    const b = saved.ai?.[d];
    if (b && typeof b === 'object') {
      defaults.ai[d] = {
        wins: typeof b.wins === 'number' ? b.wins : 0,
        losses: typeof b.losses === 'number' ? b.losses : 0,
        draws: typeof b.draws === 'number' ? b.draws : 0,
      };
    }
  }
  if (typeof saved.local2pGames === 'number') {
    defaults.local2pGames = saved.local2pGames;
  }
  return defaults;
}

export function recordGomokuAiResult(
  difficulty: GomokuDifficulty,
  outcome: 'win' | 'loss' | 'draw',
): GomokuRecords {
  const next = readGomokuRecords();
  if (outcome === 'win') next.ai[difficulty].wins += 1;
  else if (outcome === 'loss') next.ai[difficulty].losses += 1;
  else next.ai[difficulty].draws += 1;
  writeStorage(RECORDS_KEY, next);
  return next;
}

export function recordGomokuLocalGame(): GomokuRecords {
  const next = readGomokuRecords();
  next.local2pGames += 1;
  writeStorage(RECORDS_KEY, next);
  return next;
}

export function clearGomokuRecords(): GomokuRecords {
  removeStorage(RECORDS_KEY);
  return createDefaultGomokuRecords();
}

export function getGomokuSummary(): GameStatsSummary {
  const records = readGomokuRecords();
  const totalWins =
    records.ai.easy.wins + records.ai.normal.wins + records.ai.hard.wins;
  return { totalWins };
}

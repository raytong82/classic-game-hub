import { readStorage, writeStorage } from '../../../platform/storage';
import type { GameStatsSummary } from '../../../platform/types';

const KEY = 'cgh_v1_checkers_records';

export interface CheckersRecords {
  aiWins: number;
  aiLosses: number;
  aiDraws: number;
  local2pGames: number;
}

const DEFAULT_RECORDS: CheckersRecords = { aiWins: 0, aiLosses: 0, aiDraws: 0, local2pGames: 0 };

export function readCheckersRecords(): CheckersRecords {
  return readStorage<CheckersRecords>(KEY, DEFAULT_RECORDS);
}

export function saveCheckersResult(kind: 'win' | 'loss' | 'draw' | 'local2p'): CheckersRecords {
  const cur = readCheckersRecords();
  const next: CheckersRecords = {
    aiWins: cur.aiWins + (kind === 'win' ? 1 : 0),
    aiLosses: cur.aiLosses + (kind === 'loss' ? 1 : 0),
    aiDraws: cur.aiDraws + (kind === 'draw' ? 1 : 0),
    local2pGames: cur.local2pGames + (kind === 'local2p' ? 1 : 0),
  };
  writeStorage(KEY, next);
  return next;
}

export function getCheckersSummary(): GameStatsSummary {
  return { totalWins: readCheckersRecords().aiWins };
}

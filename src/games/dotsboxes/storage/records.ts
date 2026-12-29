import { readStorage, writeStorage } from '../../../platform/storage';
import type { GameStatsSummary } from '../../../platform/types';

const KEY = 'cgh_v1_dotsboxes_records';

export interface DotsBoxesRecords {
  aiWins: number;
  aiLosses: number;
  aiDraws: number;
  local2pGames: number;
}

const DEFAULT_RECORDS: DotsBoxesRecords = { aiWins: 0, aiLosses: 0, aiDraws: 0, local2pGames: 0 };

export function readDotsBoxesRecords(): DotsBoxesRecords {
  return readStorage<DotsBoxesRecords>(KEY, DEFAULT_RECORDS);
}

export function saveDotsBoxesResult(kind: 'win' | 'loss' | 'draw' | 'local2p'): DotsBoxesRecords {
  const cur = readDotsBoxesRecords();
  const next: DotsBoxesRecords = {
    aiWins: cur.aiWins + (kind === 'win' ? 1 : 0),
    aiLosses: cur.aiLosses + (kind === 'loss' ? 1 : 0),
    aiDraws: cur.aiDraws + (kind === 'draw' ? 1 : 0),
    local2pGames: cur.local2pGames + (kind === 'local2p' ? 1 : 0),
  };
  writeStorage(KEY, next);
  return next;
}

export function getDotsBoxesSummary(): GameStatsSummary {
  return { totalWins: readDotsBoxesRecords().aiWins };
}

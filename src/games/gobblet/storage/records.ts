import { readStorage, writeStorage } from '../../../platform/storage';
import type { GameStatsSummary } from '../../../platform/types';

const KEY = 'cgh_v1_gobblet_records';

export interface GobbletRecords {
  aiWins: number;
  aiLosses: number;
  local2pGames: number;
}

const DEFAULT_RECORDS: GobbletRecords = { aiWins: 0, aiLosses: 0, local2pGames: 0 };

export function readGobbletRecords(): GobbletRecords {
  return readStorage<GobbletRecords>(KEY, DEFAULT_RECORDS);
}

export function saveGobbletResult(kind: 'win' | 'loss' | 'local2p'): GobbletRecords {
  const cur = readGobbletRecords();
  const next: GobbletRecords = {
    aiWins: cur.aiWins + (kind === 'win' ? 1 : 0),
    aiLosses: cur.aiLosses + (kind === 'loss' ? 1 : 0),
    local2pGames: cur.local2pGames + (kind === 'local2p' ? 1 : 0),
  };
  writeStorage(KEY, next);
  return next;
}

export function getGobbletSummary(): GameStatsSummary {
  const r = readGobbletRecords();
  return { totalWins: r.aiWins };
}

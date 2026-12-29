import { readStorage, writeStorage } from '../../../platform/storage';
import type { GameStatsSummary } from '../../../platform/types';

const KEY = 'cgh_v1_banqi_records';

export interface BanqiRecords {
  aiWins: number;
  aiLosses: number;
  aiDraws: number;
  local2pGames: number;
}

const DEFAULT_RECORDS: BanqiRecords = { aiWins: 0, aiLosses: 0, aiDraws: 0, local2pGames: 0 };

export function readBanqiRecords(): BanqiRecords {
  return readStorage<BanqiRecords>(KEY, DEFAULT_RECORDS);
}

export function saveBanqiResult(kind: 'win' | 'loss' | 'draw' | 'local2p'): BanqiRecords {
  const cur = readBanqiRecords();
  const next: BanqiRecords = {
    aiWins: cur.aiWins + (kind === 'win' ? 1 : 0),
    aiLosses: cur.aiLosses + (kind === 'loss' ? 1 : 0),
    aiDraws: cur.aiDraws + (kind === 'draw' ? 1 : 0),
    local2pGames: cur.local2pGames + (kind === 'local2p' ? 1 : 0),
  };
  writeStorage(KEY, next);
  return next;
}

export function getBanqiSummary(): GameStatsSummary {
  return { totalWins: readBanqiRecords().aiWins };
}

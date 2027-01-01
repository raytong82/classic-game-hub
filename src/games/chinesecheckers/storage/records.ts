import { readStorage, writeStorage } from '../../../platform/storage';
import type { GameStatsSummary } from '../../../platform/types';

const KEY = 'cgh_v1_chinesecheckers_records';

export interface CcRecords {
  aiWins: number;
  aiLosses: number;
  local2pGames: number;
}

const DEFAULT: CcRecords = { aiWins: 0, aiLosses: 0, local2pGames: 0 };

export function readCcRecords(): CcRecords {
  return { ...DEFAULT, ...readStorage<Partial<CcRecords>>(KEY, DEFAULT) };
}

export function saveCcResult(result: 'win' | 'loss' | 'local2p'): CcRecords {
  const cur = readCcRecords();
  const next: CcRecords = {
    aiWins: cur.aiWins + (result === 'win' ? 1 : 0),
    aiLosses: cur.aiLosses + (result === 'loss' ? 1 : 0),
    local2pGames: cur.local2pGames + (result === 'local2p' ? 1 : 0),
  };
  writeStorage(KEY, next);
  return next;
}

export function getCcSummary(): GameStatsSummary {
  const r = readCcRecords();
  return { totalWins: r.aiWins };
}

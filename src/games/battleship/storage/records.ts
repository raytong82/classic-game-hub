import { readStorage, writeStorage } from '../../../platform/storage';
import type { GameStatsSummary } from '../../../platform/types';

const KEY = 'cgh_v1_battleship_records';

export interface BsRecords {
  aiWins: number;
  aiLosses: number;
  local2pGames: number;
}

export function readBsRecords(): BsRecords {
  return readStorage<BsRecords>(KEY, { aiWins: 0, aiLosses: 0, local2pGames: 0 });
}

export function saveBsResult(kind: 'win' | 'loss' | 'local2p'): BsRecords {
  const cur = readBsRecords();
  const next: BsRecords = {
    aiWins: cur.aiWins + (kind === 'win' ? 1 : 0),
    aiLosses: cur.aiLosses + (kind === 'loss' ? 1 : 0),
    local2pGames: cur.local2pGames + (kind === 'local2p' ? 1 : 0),
  };
  writeStorage(KEY, next);
  return next;
}

export function getBsSummary(): GameStatsSummary {
  return { totalWins: readBsRecords().aiWins };
}

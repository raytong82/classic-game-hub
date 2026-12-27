import { readStorage, writeStorage } from '../../../platform/storage';
import type { GameStatsSummary } from '../../../platform/types';

const KEY = 'cgh_v1_backgammon_records';

export interface BgRecords {
  aiWins: number;
  aiLosses: number;
  local2pGames: number;
}

export function readBgRecords(): BgRecords {
  return readStorage<BgRecords>(KEY, { aiWins: 0, aiLosses: 0, local2pGames: 0 });
}

export function saveBgResult(kind: 'win' | 'loss' | 'local2p'): BgRecords {
  const cur = readBgRecords();
  const next: BgRecords = {
    aiWins: cur.aiWins + (kind === 'win' ? 1 : 0),
    aiLosses: cur.aiLosses + (kind === 'loss' ? 1 : 0),
    local2pGames: cur.local2pGames + (kind === 'local2p' ? 1 : 0),
  };
  writeStorage(KEY, next);
  return next;
}

export function getBgSummary(): GameStatsSummary {
  return { totalWins: readBgRecords().aiWins };
}

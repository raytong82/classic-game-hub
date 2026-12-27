import { readStorage, writeStorage } from '../../../platform/storage';
import type { GameStatsSummary } from '../../../platform/types';

const KEY = 'cgh_v1_tictactoe_records';

export interface TttRecords {
  aiWins: number;
  infinityWins: number;
  aiLosses: number;
  local2pGames: number;
}

const DEFAULT_RECORDS: TttRecords = { aiWins: 0, infinityWins: 0, aiLosses: 0, local2pGames: 0 };

export function readTttRecords(): TttRecords {
  return readStorage<TttRecords>(KEY, DEFAULT_RECORDS);
}

export function saveTttResult(kind: 'classicWin' | 'infinityWin' | 'loss' | 'local2p'): TttRecords {
  const cur = readTttRecords();
  const next: TttRecords = {
    aiWins: cur.aiWins + (kind === 'classicWin' || kind === 'infinityWin' ? 1 : 0),
    infinityWins: cur.infinityWins + (kind === 'infinityWin' ? 1 : 0),
    aiLosses: cur.aiLosses + (kind === 'loss' ? 1 : 0),
    local2pGames: cur.local2pGames + (kind === 'local2p' ? 1 : 0),
  };
  writeStorage(KEY, next);
  return next;
}

export function getTttSummary(): GameStatsSummary {
  const r = readTttRecords();
  return { totalWins: r.aiWins };
}

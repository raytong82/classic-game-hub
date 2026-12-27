import { readStorage, writeStorage } from '../../../platform/storage';
import type { GameStatsSummary } from '../../../platform/types';

const KEY = 'cgh_v1_connect4_records';

export interface Connect4Records {
  aiWins: number;
  aiLosses: number;
  aiDraws: number;
  local2pGames: number;
}

const DEFAULT_RECORDS: Connect4Records = { aiWins: 0, aiLosses: 0, aiDraws: 0, local2pGames: 0 };

export function readConnect4Records(): Connect4Records {
  return readStorage<Connect4Records>(KEY, DEFAULT_RECORDS);
}

export function saveConnect4Result(kind: 'win' | 'loss' | 'draw' | 'local2p'): Connect4Records {
  const cur = readConnect4Records();
  const next: Connect4Records = {
    aiWins: cur.aiWins + (kind === 'win' ? 1 : 0),
    aiLosses: cur.aiLosses + (kind === 'loss' ? 1 : 0),
    aiDraws: cur.aiDraws + (kind === 'draw' ? 1 : 0),
    local2pGames: cur.local2pGames + (kind === 'local2p' ? 1 : 0),
  };
  writeStorage(KEY, next);
  return next;
}

export function getConnect4Summary(): GameStatsSummary {
  const r = readConnect4Records();
  return { totalWins: r.aiWins };
}

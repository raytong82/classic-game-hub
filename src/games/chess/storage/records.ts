import { readStorage, writeStorage } from '../../../platform/storage';
import type { GameStatsSummary } from '../../../platform/types';

const KEY = 'cgh_v1_chess_records';

export interface ChessRecords {
  aiWins: number;
  aiLosses: number;
  draws: number;
  local2pGames: number;
}

const DEFAULT: ChessRecords = { aiWins: 0, aiLosses: 0, draws: 0, local2pGames: 0 };

export function readChessRecords(): ChessRecords {
  return { ...DEFAULT, ...readStorage<Partial<ChessRecords>>(KEY, DEFAULT) };
}

export function saveChessResult(result: 'win' | 'loss' | 'draw' | 'local2p'): ChessRecords {
  const cur = readChessRecords();
  const next: ChessRecords = {
    aiWins: cur.aiWins + (result === 'win' ? 1 : 0),
    aiLosses: cur.aiLosses + (result === 'loss' ? 1 : 0),
    draws: cur.draws + (result === 'draw' ? 1 : 0),
    local2pGames: cur.local2pGames + (result === 'local2p' ? 1 : 0),
  };
  writeStorage(KEY, next);
  return next;
}

export function getChessSummary(): GameStatsSummary {
  const r = readChessRecords();
  return { totalWins: r.aiWins };
}

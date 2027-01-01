import { readStorage, writeStorage } from '../../../platform/storage';
import type { GameStatsSummary } from '../../../platform/types';

const KEY = 'cgh_v1_xiangqi_records';

export interface XiangqiRecords {
  aiWins: number;
  aiLosses: number;
  draws: number;
  local2pGames: number;
}

const DEFAULT: XiangqiRecords = { aiWins: 0, aiLosses: 0, draws: 0, local2pGames: 0 };

export function readXiangqiRecords(): XiangqiRecords {
  return { ...DEFAULT, ...readStorage<Partial<XiangqiRecords>>(KEY, DEFAULT) };
}

export function saveXiangqiResult(result: 'win' | 'loss' | 'draw' | 'local2p'): XiangqiRecords {
  const cur = readXiangqiRecords();
  const next: XiangqiRecords = {
    aiWins: cur.aiWins + (result === 'win' ? 1 : 0),
    aiLosses: cur.aiLosses + (result === 'loss' ? 1 : 0),
    draws: cur.draws + (result === 'draw' ? 1 : 0),
    local2pGames: cur.local2pGames + (result === 'local2p' ? 1 : 0),
  };
  writeStorage(KEY, next);
  return next;
}

export function getXiangqiSummary(): GameStatsSummary {
  const r = readXiangqiRecords();
  return { totalWins: r.aiWins };
}

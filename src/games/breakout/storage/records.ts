import { readStorage, writeStorage } from '../../../platform/storage';
import type { GameStatsSummary } from '../../../platform/types';

const KEY = 'cgh_v1_breakout_records';

export interface BreakoutRecords {
  bestScore: number;
  highestStage: number;
}

const DEFAULT: BreakoutRecords = { bestScore: 0, highestStage: 1 };

export function readBreakoutRecords(): BreakoutRecords {
  return { ...DEFAULT, ...readStorage<Partial<BreakoutRecords>>(KEY, DEFAULT) };
}

export function saveBreakoutResult(score: number, stage: number): BreakoutRecords {
  const cur = readBreakoutRecords();
  const next: BreakoutRecords = {
    bestScore: Math.max(cur.bestScore, score),
    highestStage: Math.max(cur.highestStage, stage),
  };
  writeStorage(KEY, next);
  return next;
}

export function getBreakoutSummary(): GameStatsSummary {
  const r = readBreakoutRecords();
  return { bestScore: r.bestScore, highestStage: r.highestStage };
}

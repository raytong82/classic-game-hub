import { readStorage, writeStorage } from '../../../platform/storage';
import type { GameStatsSummary } from '../../../platform/types';

const KEY = 'cgh_v1_bubbleshooter_records';

export interface BubbleShooterRecords {
  bestScore: number;
  clears: number;
}

const DEFAULT_RECORDS: BubbleShooterRecords = { bestScore: 0, clears: 0 };

export function readBubbleRecords(): BubbleShooterRecords {
  return readStorage<BubbleShooterRecords>(KEY, DEFAULT_RECORDS);
}

export function saveBubbleResult(score: number, cleared: boolean): BubbleShooterRecords {
  const cur = readBubbleRecords();
  const next: BubbleShooterRecords = {
    bestScore: Math.max(cur.bestScore, score),
    clears: cur.clears + (cleared ? 1 : 0),
  };
  writeStorage(KEY, next);
  return next;
}

export function getBubbleSummary(): GameStatsSummary {
  return { bestScore: readBubbleRecords().bestScore };
}

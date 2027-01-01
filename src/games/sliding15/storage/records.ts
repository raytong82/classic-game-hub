import { readStorage, writeStorage } from '../../../platform/storage';
import type { GameStatsSummary } from '../../../platform/types';
import type { SlidingSize } from '../engine/sliding15';

const KEY = 'cgh_v1_sliding15_records';

export interface Sliding15Records {
  bestTime: Record<SlidingSize, number | null>;
  wins: number;
}

const DEFAULT: Sliding15Records = { bestTime: { 3: null, 4: null, 5: null }, wins: 0 };

export function readSliding15Records(): Sliding15Records {
  const raw = readStorage<Partial<Sliding15Records>>(KEY, DEFAULT);
  return {
    bestTime: { ...DEFAULT.bestTime, ...(raw.bestTime ?? {}) },
    wins: raw.wins ?? 0,
  };
}

export function saveSliding15Win(size: SlidingSize, sec: number): Sliding15Records {
  const cur = readSliding15Records();
  const prev = cur.bestTime[size];
  const next: Sliding15Records = {
    bestTime: { ...cur.bestTime, [size]: prev === null ? sec : Math.min(prev, sec) },
    wins: cur.wins + 1,
  };
  writeStorage(KEY, next);
  return next;
}

export function getSliding15Summary(): GameStatsSummary {
  const r = readSliding15Records();
  return { bestTimeSeconds: r.bestTime[4] ?? r.bestTime[3], totalWins: r.wins };
}

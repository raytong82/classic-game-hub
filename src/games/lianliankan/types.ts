export type DifficultyId = 'easy' | 'normal' | 'hard';

export type PlayMode = 'quick' | 'campaign';

export type ShiftMode =
  | 'none'
  | 'down'
  | 'left'
  | 'up'
  | 'right'
  | 'split-vertical'
  | 'center-horizontal';

export type IconPackId = 'classic' | 'animals' | 'symbols';

export interface Tile {
  uid: string;
  iconId: string;
}

export type Board = (Tile | null)[][];

export interface GridPos {
  r: number;
  c: number;
}

/**
 * Coordinates in the padded grid where playable cell (r, c) maps to (r + 1, c + 1),
 * and the outer empty border occupies r = 0, r = rows + 1, c = 0, c = cols + 1.
 */
export interface PaddedPos {
  r: number;
  c: number;
}

export interface MatchPath {
  a: GridPos;
  b: GridPos;
  points: PaddedPos[];
  turns: number;
  length: number;
}

export interface ItemCounts {
  /** null represents unlimited uses */
  hint: number | null;
  shuffle: number;
  bomb: number;
}

export interface DifficultyConfig {
  id: DifficultyId;
  rows: number;
  cols: number;
  iconCount: number;
  baseTimeSeconds: number;
  matchTimeBonus: number;
  comboWindowMs: number;
  initialItems: ItemCounts;
  comboRechargeStep: number;
  basePairScore: number;
}

export interface ModeRecord {
  bestScore: number;
  bestTimeSeconds: number | null;
  bestCombo: number;
  wins: number;
  played: number;
}

export type RecordBucketKey =
  | 'easy_timed'
  | 'easy_relaxed'
  | 'normal_timed'
  | 'normal_relaxed'
  | 'hard_timed'
  | 'hard_relaxed';

export interface LianliankanRecords {
  buckets: Record<RecordBucketKey, ModeRecord>;
  highestCampaignStage: number;
}

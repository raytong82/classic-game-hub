import { readStorage, removeStorage, writeStorage } from '../../../platform/storage';
import type { GameStatsSummary } from '../../../platform/types';
import type { DifficultyId, LianliankanRecords, ModeRecord, RecordBucketKey } from '../types';

const RECORDS_KEY = 'cgh_v1_lianliankan_records';

function createEmptyModeRecord(): ModeRecord {
  return {
    bestScore: 0,
    bestTimeSeconds: null,
    bestCombo: 0,
    wins: 0,
    played: 0,
  };
}

export function createDefaultRecords(): LianliankanRecords {
  return {
    buckets: {
      easy_timed: createEmptyModeRecord(),
      easy_relaxed: createEmptyModeRecord(),
      normal_timed: createEmptyModeRecord(),
      normal_relaxed: createEmptyModeRecord(),
      hard_timed: createEmptyModeRecord(),
      hard_relaxed: createEmptyModeRecord(),
    },
    highestCampaignStage: 1,
  };
}

export function getRecordBucketKey(difficulty: DifficultyId, relaxed: boolean): RecordBucketKey {
  return `${difficulty}_${relaxed ? 'relaxed' : 'timed'}` as RecordBucketKey;
}

export function readRecords(): LianliankanRecords {
  const defaults = createDefaultRecords();
  const saved = readStorage<Partial<LianliankanRecords> | null>(RECORDS_KEY, null);
  if (!saved || typeof saved !== 'object') {
    return defaults;
  }

  const mergedBuckets = { ...defaults.buckets };
  if (saved.buckets && typeof saved.buckets === 'object') {
    for (const key of Object.keys(defaults.buckets) as RecordBucketKey[]) {
      const candidate = saved.buckets[key];
      if (candidate && typeof candidate === 'object') {
        mergedBuckets[key] = {
          bestScore: typeof candidate.bestScore === 'number' ? candidate.bestScore : 0,
          bestTimeSeconds:
            typeof candidate.bestTimeSeconds === 'number' ? candidate.bestTimeSeconds : null,
          bestCombo: typeof candidate.bestCombo === 'number' ? candidate.bestCombo : 0,
          wins: typeof candidate.wins === 'number' ? candidate.wins : 0,
          played: typeof candidate.played === 'number' ? candidate.played : 0,
        };
      }
    }
  }

  return {
    buckets: mergedBuckets,
    highestCampaignStage:
      typeof saved.highestCampaignStage === 'number' && saved.highestCampaignStage >= 1
        ? saved.highestCampaignStage
        : 1,
  };
}

export interface RecordOutcomeInput {
  difficulty: DifficultyId;
  relaxed: boolean;
  won: boolean;
  score: number;
  maxCombo: number;
  elapsedSeconds: number;
  campaignStageCleared?: number;
}

export interface RecordOutcomeResult {
  records: LianliankanRecords;
  isNewBestScore: boolean;
  isNewBestTime: boolean;
}

export function saveGameOutcome(input: RecordOutcomeInput): RecordOutcomeResult {
  const current = readRecords();
  const key = getRecordBucketKey(input.difficulty, input.relaxed);
  const prev = current.buckets[key];

  const isNewBestScore = input.score > 0 && input.score > prev.bestScore;
  const roundedElapsed = Math.max(1, Math.round(input.elapsedSeconds));
  const isNewBestTime =
    input.won && (prev.bestTimeSeconds === null || roundedElapsed < prev.bestTimeSeconds);

  const updatedBucket: ModeRecord = {
    bestScore: Math.max(prev.bestScore, input.score),
    bestTimeSeconds: input.won
      ? prev.bestTimeSeconds === null
        ? roundedElapsed
        : Math.min(prev.bestTimeSeconds, roundedElapsed)
      : prev.bestTimeSeconds,
    bestCombo: Math.max(prev.bestCombo, input.maxCombo),
    wins: prev.wins + (input.won ? 1 : 0),
    played: prev.played + 1,
  };

  const nextCampaignStage = input.campaignStageCleared
    ? Math.max(current.highestCampaignStage, input.campaignStageCleared + 1)
    : current.highestCampaignStage;

  const records: LianliankanRecords = {
    buckets: {
      ...current.buckets,
      [key]: updatedBucket,
    },
    highestCampaignStage: nextCampaignStage,
  };

  writeStorage(RECORDS_KEY, records);
  return { records, isNewBestScore, isNewBestTime };
}

export function clearRecords(): LianliankanRecords {
  removeStorage(RECORDS_KEY);
  return createDefaultRecords();
}

export function getLianliankanSummary(): GameStatsSummary {
  const records = readRecords();
  let bestScore = 0;
  let totalWins = 0;
  for (const bucket of Object.values(records.buckets)) {
    if (bucket.bestScore > bestScore) bestScore = bucket.bestScore;
    totalWins += bucket.wins;
  }
  return {
    bestScore,
    highestStage: records.highestCampaignStage,
    totalWins,
  };
}

import { DIFFICULTY_CONFIGS } from '../config';
import type { DifficultyId, ShiftMode } from '../types';
import { createBoard, createSeededRng, shuffleBoard } from './board';
import { countRemainingTiles, findConnectionPath, hasAnyValidMove } from './pathfinder';
import { applyBoardShift } from './shift';

/**
 * Deterministic PRNG stream for online Lianliankan shuffles.
 * step === 0: automatic deadlock shuffle executed immediately after clearIndex.
 * step >= 1: manual shuffle or incoming opponent shuffle attack executed before clearIndex.
 */
export function deriveLlkShuffleRng(seed: number, clearIndex: number, step: number): () => number {
  const mixed = ((seed ^ Math.imul(clearIndex + 1, 0x9e3779b1) ^ Math.imul(step + 1, 0x85ebca6b)) >>> 0) || 1;
  return createSeededRng(mixed);
}

export interface LlkReplayClearEntry {
  clearIndex: number;
  aRow: number;
  aCol: number;
  bRow: number;
  bCol: number;
  iconId: string;
  viaBomb: boolean;
  shufflesBefore: number;
  createdAtMs?: number;
}

export interface LlkReplayResult {
  valid: boolean;
  reason?: string;
  bombCount: number;
  totalShuffles: number;
  maxTheoreticalScore: number;
}

export function replayLlkClears(params: {
  difficulty: DifficultyId;
  shiftMode: ShiftMode;
  seed: number;
  totalPairs: number;
  clears: LlkReplayClearEntry[];
  receivedShuffleAttacks: number;
  expectedClears?: number;
  receivedShuffleAttackTimesMs?: number[];
  reportedScore?: number;
  reportedBombsUsed?: number;
}): LlkReplayResult {
  const {
    difficulty,
    shiftMode,
    seed,
    totalPairs,
    clears,
    receivedShuffleAttacks,
    expectedClears,
    receivedShuffleAttackTimesMs,
    reportedScore,
    reportedBombsUsed,
  } = params;

  const cfg = DIFFICULTY_CONFIGS[difficulty];
  if (!cfg || totalPairs !== Math.floor((cfg.rows * cfg.cols) / 2)) {
    return { valid: false, reason: 'invalid_config', bombCount: 0, totalShuffles: 0, maxTheoreticalScore: 0 };
  }
  const targetClears = expectedClears ?? totalPairs;
  if (!Number.isInteger(targetClears) || targetClears < 0 || targetClears > totalPairs) {
    return { valid: false, reason: 'invalid_config', bombCount: 0, totalShuffles: 0, maxTheoreticalScore: 0 };
  }
  if (clears.length !== targetClears) {
    return { valid: false, reason: 'length_mismatch', bombCount: 0, totalShuffles: 0, maxTheoreticalScore: 0 };
  }
  if (targetClears === 0) {
    if (reportedBombsUsed !== undefined && reportedBombsUsed !== 0) {
      return { valid: false, reason: 'bombs_used_mismatch', bombCount: 0, totalShuffles: 0, maxTheoreticalScore: 0 };
    }
    if (reportedScore !== undefined && reportedScore !== 0) {
      return { valid: false, reason: 'score_exceeded', bombCount: 0, totalShuffles: 0, maxTheoreticalScore: 0 };
    }
    return { valid: true, bombCount: 0, totalShuffles: 0, maxTheoreticalScore: 0 };
  }

  const canonicalIcons = Array.from({ length: cfg.iconCount }, (_, i) => `slot-${i}`);
  let board = createBoard(cfg.rows, cfg.cols, canonicalIcons, createSeededRng(seed));

  const sorted = clears.slice().sort((a, b) => a.clearIndex - b.clearIndex);
  const maxAllowedShuffles = 2 + Math.max(0, receivedShuffleAttacks);

  let bombCount = 0;
  let totalShuffles = 0;
  let maxTheoreticalScore = 0;
  let nonBombStreak = 0;

  for (let idx = 1; idx <= targetClears; idx++) {
    const c = sorted[idx - 1];
    if (
      !c ||
      !Number.isInteger(c.clearIndex) ||
      c.clearIndex !== idx ||
      !Number.isInteger(c.shufflesBefore) ||
      c.shufflesBefore < 0 ||
      c.shufflesBefore > 12 ||
      typeof c.viaBomb !== 'boolean' ||
      typeof c.iconId !== 'string' ||
      c.iconId.length < 1 ||
      c.iconId.length > 40 ||
      !Number.isInteger(c.aRow) ||
      !Number.isInteger(c.aCol) ||
      !Number.isInteger(c.bRow) ||
      !Number.isInteger(c.bCol) ||
      c.aRow < 0 ||
      c.aRow >= cfg.rows ||
      c.aCol < 0 ||
      c.aCol >= cfg.cols ||
      c.bRow < 0 ||
      c.bRow >= cfg.rows ||
      c.bCol < 0 ||
      c.bCol >= cfg.cols ||
      (c.aRow === c.bRow && c.aCol === c.bCol)
    ) {
      return { valid: false, reason: 'invalid_entry', bombCount, totalShuffles, maxTheoreticalScore };
    }

    totalShuffles += c.shufflesBefore;
    if (totalShuffles > maxAllowedShuffles) {
      return { valid: false, reason: 'excess_shuffles', bombCount, totalShuffles, maxTheoreticalScore };
    }
    if (receivedShuffleAttackTimesMs) {
      if (typeof c.createdAtMs !== 'number' || !Number.isFinite(c.createdAtMs)) {
        return { valid: false, reason: 'missing_timestamp', bombCount, totalShuffles, maxTheoreticalScore };
      }
      const attacksArrivedByClear = receivedShuffleAttackTimesMs.filter((t) => t <= c.createdAtMs!).length;
      if (totalShuffles > 2 + attacksArrivedByClear) {
        return { valid: false, reason: 'excess_shuffles_timing', bombCount, totalShuffles, maxTheoreticalScore };
      }
    }

    for (let step = 1; step <= c.shufflesBefore; step++) {
      board = shuffleBoard(board, deriveLlkShuffleRng(seed, idx, step));
    }

    const tileA = board[c.aRow]?.[c.aCol];
    const tileB = board[c.bRow]?.[c.bCol];
    if (!tileA || !tileB || tileA.iconId !== tileB.iconId) {
      return { valid: false, reason: 'tile_mismatch', bombCount, totalShuffles, maxTheoreticalScore };
    }

    if (c.viaBomb) {
      bombCount += 1;
      if (bombCount > 1) {
        return { valid: false, reason: 'excess_bombs', bombCount, totalShuffles, maxTheoreticalScore };
      }
      maxTheoreticalScore += Math.round(cfg.basePairScore * 0.8);
    } else {
      const path = findConnectionPath(board, { r: c.aRow, c: c.aCol }, { r: c.bRow, c: c.bCol });
      if (!path) {
        return { valid: false, reason: 'no_path', bombCount, totalShuffles, maxTheoreticalScore };
      }
      nonBombStreak += 1;
      const mult = 1 + Math.min(nonBombStreak - 1, 8) * 0.25;
      maxTheoreticalScore += Math.round(cfg.basePairScore * mult);
    }

    board[c.aRow][c.aCol] = null;
    board[c.bRow][c.bCol] = null;

    if (idx < totalPairs) {
      board = applyBoardShift(board, shiftMode);
      if (!hasAnyValidMove(board)) {
        board = shuffleBoard(board, deriveLlkShuffleRng(seed, idx, 0));
      }
    }
  }

  if (countRemainingTiles(board) !== (totalPairs - targetClears) * 2) {
    return { valid: false, reason: 'board_not_empty', bombCount, totalShuffles, maxTheoreticalScore };
  }
  if (reportedBombsUsed !== undefined && reportedBombsUsed !== bombCount) {
    return { valid: false, reason: 'bombs_used_mismatch', bombCount, totalShuffles, maxTheoreticalScore };
  }
  if (reportedScore !== undefined && (reportedScore < 0 || reportedScore > maxTheoreticalScore)) {
    return { valid: false, reason: 'score_exceeded', bombCount, totalShuffles, maxTheoreticalScore };
  }

  return {
    valid: true,
    bombCount,
    totalShuffles,
    maxTheoreticalScore,
  };
}

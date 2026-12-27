import { describe, expect, it } from 'vitest';
import { DIFFICULTY_CONFIGS } from '../config';
import { getIconIdsForDifficulty } from '../icons/iconPacks';
import type { Board, IconPackId, ShiftMode } from '../types';
import { createBoard, createSeededRng, shuffleBoard } from './board';
import {
  deriveLlkShuffleRng,
  replayLlkClears,
  type LlkReplayClearEntry,
} from './onlineReplay';
import {
  findBestHintPair,
  findBombPair,
  findConnectionPath,
  hasAnyValidMove,
} from './pathfinder';
import { applyBoardShift } from './shift';

function simulateEasyGame(options: {
  seed: number;
  shiftMode: ShiftMode;
  iconPack: IconPackId;
  manualShuffleAt?: number;
  attackShuffleAt?: number;
  bombAt?: number;
}): { clears: LlkReplayClearEntry[]; score: number; bombsUsed: number; receivedShuffleAttacks: number } {
  const cfg = DIFFICULTY_CONFIGS.easy;
  const totalPairs = Math.floor((cfg.rows * cfg.cols) / 2);
  const icons = getIconIdsForDifficulty(options.iconPack, cfg.iconCount);
  let board: Board = createBoard(cfg.rows, cfg.cols, icons, createSeededRng(options.seed));

  const clears: LlkReplayClearEntry[] = [];
  let score = 0;
  let bombsUsed = 0;
  let nonBombStreak = 0;
  let receivedShuffleAttacks = 0;

  for (let idx = 1; idx <= totalPairs; idx++) {
    let shufflesBefore = 0;
    if (options.manualShuffleAt === idx) {
      shufflesBefore += 1;
      board = shuffleBoard(board, deriveLlkShuffleRng(options.seed, idx, shufflesBefore));
    }
    if (options.attackShuffleAt === idx) {
      shufflesBefore += 1;
      receivedShuffleAttacks += 1;
      board = shuffleBoard(board, deriveLlkShuffleRng(options.seed, idx, shufflesBefore));
    }

    const useBomb = options.bombAt === idx;
    const pair = useBomb ? findBombPair(board) : findBestHintPair(board);
    if (!pair) throw new Error(`Expected valid pair at clearIndex ${idx}`);
    const a = pair.a;
    const b = pair.b;
    const tile = board[a.r][a.c]!;

    clears.push({
      clearIndex: idx,
      aRow: a.r,
      aCol: a.c,
      bRow: b.r,
      bCol: b.c,
      iconId: tile.iconId,
      viaBomb: useBomb,
      shufflesBefore,
    });

    if (useBomb) {
      bombsUsed += 1;
      score += Math.round(cfg.basePairScore * 0.8);
    } else {
      nonBombStreak += 1;
      const mult = 1 + Math.min(nonBombStreak - 1, 8) * 0.25;
      score += Math.round(cfg.basePairScore * mult);
    }

    board[a.r][a.c] = null;
    board[b.r][b.c] = null;

    if (idx < totalPairs) {
      board = applyBoardShift(board, options.shiftMode);
      if (!hasAnyValidMove(board)) {
        board = shuffleBoard(board, deriveLlkShuffleRng(options.seed, idx, 0));
      }
    }
  }

  return { clears, score, bombsUsed, receivedShuffleAttacks };
}

describe('onlineReplay', () => {
  it('verifies a full easy match with down shift, manual + attack shuffle, and one bomb', () => {
    const seed = 424242;
    const sim = simulateEasyGame({
      seed,
      shiftMode: 'down',
      iconPack: 'classic',
      manualShuffleAt: 3,
      attackShuffleAt: 7,
      bombAt: 10,
    });

    const res = replayLlkClears({
      difficulty: 'easy',
      shiftMode: 'down',
      seed,
      totalPairs: 24,
      clears: sim.clears,
      receivedShuffleAttacks: sim.receivedShuffleAttacks,
      reportedScore: sim.score,
      reportedBombsUsed: sim.bombsUsed,
    });

    expect(res.valid).toBe(true);
    expect(res.bombCount).toBe(1);
    expect(res.totalShuffles).toBe(2);
    expect(res.maxTheoreticalScore).toBe(sim.score);
  });

  it('is isomorphic across icon packs when replayed using canonical slot IDs', () => {
    const seed = 13371337;
    const sim = simulateEasyGame({
      seed,
      shiftMode: 'split-vertical',
      iconPack: 'animals',
      manualShuffleAt: 2,
    });

    const res = replayLlkClears({
      difficulty: 'easy',
      shiftMode: 'split-vertical',
      seed,
      totalPairs: 24,
      clears: sim.clears,
      receivedShuffleAttacks: 0,
      reportedScore: sim.score,
      reportedBombsUsed: 0,
    });

    expect(res.valid).toBe(true);
    expect(res.totalShuffles).toBe(1);
  });

  it('rejects fabricated dummy clears', () => {
    const dummyClears: LlkReplayClearEntry[] = Array.from({ length: 24 }, (_, i) => ({
      clearIndex: i + 1,
      aRow: 0,
      aCol: 0,
      bRow: 0,
      bCol: 1,
      iconId: 'a',
      viaBomb: false,
      shufflesBefore: 0,
    }));

    const res = replayLlkClears({
      difficulty: 'easy',
      shiftMode: 'none',
      seed: 98765,
      totalPairs: 24,
      clears: dummyClears,
      receivedShuffleAttacks: 0,
    });

    expect(res.valid).toBe(false);
  });

  it('rejects blocked non-bomb pairs and mismatched tiles', () => {
    const seed = 123456;
    const cfg = DIFFICULTY_CONFIGS.easy;
    const icons = getIconIdsForDifficulty('classic', cfg.iconCount);
    const board = createBoard(cfg.rows, cfg.cols, icons, createSeededRng(seed));

    // Find either a blocked matching pair or fall back to mismatched pair
    let blockedPair: { a: { r: number; c: number }; b: { r: number; c: number } } | null = null;
    for (let r1 = 0; r1 < cfg.rows && !blockedPair; r1++) {
      for (let c1 = 0; c1 < cfg.cols && !blockedPair; c1++) {
        const t1 = board[r1][c1];
        if (!t1) continue;
        for (let r2 = r1; r2 < cfg.rows && !blockedPair; r2++) {
          for (let c2 = r2 === r1 ? c1 + 1 : 0; c2 < cfg.cols && !blockedPair; c2++) {
            const t2 = board[r2][c2];
            if (!t2 || t1.iconId !== t2.iconId) continue;
            if (!findConnectionPath(board, { r: r1, c: c1 }, { r: r2, c: c2 })) {
              blockedPair = { a: { r: r1, c: c1 }, b: { r: r2, c: c2 } };
            }
          }
        }
      }
    }

    const sim = simulateEasyGame({ seed, shiftMode: 'none', iconPack: 'classic' });
    if (blockedPair) {
      const tampered = sim.clears.slice();
      tampered[0] = {
        ...tampered[0],
        aRow: blockedPair.a.r,
        aCol: blockedPair.a.c,
        bRow: blockedPair.b.r,
        bCol: blockedPair.b.c,
        viaBomb: false,
      };
      const blockedRes = replayLlkClears({
        difficulty: 'easy',
        shiftMode: 'none',
        seed,
        totalPairs: 24,
        clears: tampered,
        receivedShuffleAttacks: 0,
      });
      expect(blockedRes.valid).toBe(false);
      expect(blockedRes.reason).toBe('no_path');
    }

    // Mismatched icons
    const first = sim.clears[0];
    let diffR = first.bRow;
    let diffC = first.bCol;
    for (let r = 0; r < cfg.rows; r++) {
      for (let c = 0; c < cfg.cols; c++) {
        if (board[r][c] && board[r][c]!.iconId !== board[first.aRow][first.aCol]!.iconId) {
          diffR = r;
          diffC = c;
          break;
        }
      }
    }
    const mismatched = sim.clears.slice();
    mismatched[0] = { ...mismatched[0], bRow: diffR, bCol: diffC };
    const mismatchRes = replayLlkClears({
      difficulty: 'easy',
      shiftMode: 'none',
      seed,
      totalPairs: 24,
      clears: mismatched,
      receivedShuffleAttacks: 0,
    });
    expect(mismatchRes.valid).toBe(false);
    expect(mismatchRes.reason).toBe('tile_mismatch');
  });

  it('rejects excess shuffles, excess bombs, and inflated reported scores', () => {
    const seed = 77777;
    const sim = simulateEasyGame({
      seed,
      shiftMode: 'none',
      iconPack: 'classic',
      manualShuffleAt: 2,
      attackShuffleAt: 4,
      bombAt: 6,
    });

    const excessShuffles = replayLlkClears({
      difficulty: 'easy',
      shiftMode: 'none',
      seed,
      totalPairs: 24,
      clears: sim.clears.map((c, i) => (i === 0 ? { ...c, shufflesBefore: 4 } : c)),
      receivedShuffleAttacks: 1,
    });
    expect(excessShuffles.valid).toBe(false);
    expect(excessShuffles.reason).toBe('excess_shuffles');

    const excessBombs = replayLlkClears({
      difficulty: 'easy',
      shiftMode: 'none',
      seed,
      totalPairs: 24,
      clears: sim.clears.map((c, i) => (i === 0 ? { ...c, viaBomb: true } : c)),
      receivedShuffleAttacks: 1,
    });
    expect(excessBombs.valid).toBe(false);
    expect(excessBombs.reason).toBe('excess_bombs');

    const inflatedScore = replayLlkClears({
      difficulty: 'easy',
      shiftMode: 'none',
      seed,
      totalPairs: 24,
      clears: sim.clears,
      receivedShuffleAttacks: 1,
      reportedScore: sim.score + 1,
      reportedBombsUsed: sim.bombsUsed,
    });
    expect(inflatedScore.valid).toBe(false);
    expect(inflatedScore.reason).toBe('score_exceeded');
  });

  it('verifies partial-prefix and zero-clear timeout replays and rejects bogus prefixes', () => {
    const seed = 202612;
    const sim = simulateEasyGame({
      seed,
      shiftMode: 'down',
      iconPack: 'classic',
    });

    const partial = replayLlkClears({
      difficulty: 'easy',
      shiftMode: 'down',
      seed,
      totalPairs: 24,
      expectedClears: 10,
      clears: sim.clears.slice(0, 10),
      receivedShuffleAttacks: 0,
    });
    expect(partial.valid).toBe(true);

    const bogusPartial = replayLlkClears({
      difficulty: 'easy',
      shiftMode: 'down',
      seed,
      totalPairs: 24,
      expectedClears: 10,
      clears: sim.clears.slice(0, 10).map((c, i) => (i === 9 ? { ...c, aRow: 0, aCol: 0, bRow: 0, bCol: 1 } : c)),
      receivedShuffleAttacks: 0,
    });
    expect(bogusPartial.valid).toBe(false);

    const zeroValid = replayLlkClears({
      difficulty: 'easy',
      shiftMode: 'down',
      seed,
      totalPairs: 24,
      expectedClears: 0,
      clears: [],
      receivedShuffleAttacks: 0,
      reportedScore: 0,
      reportedBombsUsed: 0,
    });
    expect(zeroValid.valid).toBe(true);

    const zeroBadScore = replayLlkClears({
      difficulty: 'easy',
      shiftMode: 'down',
      seed,
      totalPairs: 24,
      expectedClears: 0,
      clears: [],
      receivedShuffleAttacks: 0,
      reportedScore: 100,
      reportedBombsUsed: 0,
    });
    expect(zeroBadScore.valid).toBe(false);
    expect(zeroBadScore.reason).toBe('score_exceeded');
  });

  it('enforces shuffle attack timestamp ordering against clear createdAtMs', () => {
    const seed = 314159;
    const cfg = DIFFICULTY_CONFIGS.easy;
    const icons = getIconIdsForDifficulty('classic', cfg.iconCount);
    let board: Board = createBoard(cfg.rows, cfg.cols, icons, createSeededRng(seed));

    const clears: LlkReplayClearEntry[] = [];
    for (let idx = 1; idx <= 24; idx++) {
      let shufflesBefore = 0;
      if (idx === 1) {
        shufflesBefore = 3;
        for (let s = 1; s <= 3; s++) {
          board = shuffleBoard(board, deriveLlkShuffleRng(seed, idx, s));
        }
      }
      const pair = findBestHintPair(board);
      if (!pair) throw new Error(`Expected valid pair at ${idx}`);
      clears.push({
        clearIndex: idx,
        aRow: pair.a.r,
        aCol: pair.a.c,
        bRow: pair.b.r,
        bCol: pair.b.c,
        iconId: board[pair.a.r][pair.a.c]!.iconId,
        viaBomb: false,
        shufflesBefore,
        createdAtMs: idx * 1000,
      });
      board[pair.a.r][pair.a.c] = null;
      board[pair.b.r][pair.b.c] = null;
      if (idx < 24 && !hasAnyValidMove(board)) {
        board = shuffleBoard(board, deriveLlkShuffleRng(seed, idx, 0));
      }
    }

    // Attack arrives at 5000ms, AFTER clear 1 (1000ms) spent 3 shuffles
    const tooEarly = replayLlkClears({
      difficulty: 'easy',
      shiftMode: 'none',
      seed,
      totalPairs: 24,
      clears,
      receivedShuffleAttacks: 1,
      receivedShuffleAttackTimesMs: [5000],
    });
    expect(tooEarly.valid).toBe(false);
    expect(tooEarly.reason).toBe('excess_shuffles_timing');

    // Attack arrives at 500ms, BEFORE clear 1 (1000ms)
    const onTime = replayLlkClears({
      difficulty: 'easy',
      shiftMode: 'none',
      seed,
      totalPairs: 24,
      clears,
      receivedShuffleAttacks: 1,
      receivedShuffleAttackTimesMs: [500],
    });
    expect(onTime.valid).toBe(true);
  });

  it('rejects clears missing or non-finite createdAtMs when shuffle attack timestamps are supplied', () => {
    const seed = 515151;
    const sim = simulateEasyGame({
      seed,
      shiftMode: 'none',
      iconPack: 'classic',
    });

    const missingTs = replayLlkClears({
      difficulty: 'easy',
      shiftMode: 'none',
      seed,
      totalPairs: 24,
      clears: sim.clears.map((c, i) => (i === 0 ? c : { ...c, createdAtMs: i * 1000 })),
      receivedShuffleAttacks: 0,
      receivedShuffleAttackTimesMs: [],
    });
    expect(missingTs.valid).toBe(false);
    expect(missingTs.reason).toBe('missing_timestamp');

    const nanTs = replayLlkClears({
      difficulty: 'easy',
      shiftMode: 'none',
      seed,
      totalPairs: 24,
      clears: sim.clears.map((c, i) => ({ ...c, createdAtMs: i === 2 ? Number.NaN : (i + 1) * 1000 })),
      receivedShuffleAttacks: 0,
      receivedShuffleAttackTimesMs: [],
    });
    expect(nanTs.valid).toBe(false);
    expect(nanTs.reason).toBe('missing_timestamp');
  });
});

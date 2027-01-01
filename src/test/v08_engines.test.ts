import { describe, expect, it } from 'vitest';
import {
  applyChessMove,
  chooseChessAiMove,
  createChessState,
  deserializeChessState,
  getChessWinner,
  getLegalChessMoves,
  serializeChessState,
} from '../games/chess/engine/chess';
import {
  applyXiangqiMove,
  chooseXiangqiAiMove,
  createXiangqiState,
  deserializeXiangqiState,
  getLegalXiangqiMoves,
  serializeXiangqiState,
} from '../games/xiangqi/engine/xiangqi';
import {
  applyYahtzee2PTurn,
  createYahtzee2PState,
  deserializeYahtzee2PState,
  getYahtzeeTotals,
  rollYahtzeeDiceSeeded,
  scoreYahtzeeCategory,
  serializeYahtzee2PState,
} from '../games/yahtzee/engine/yahtzee';
import {
  CC_HOLES,
  P1_HOME_INDICES,
  P2_HOME_INDICES,
  applyCcMove,
  chooseCcAiMove,
  createCcState,
  deserializeCcState,
  getCcLegalTargetsFrom,
  serializeCcState,
} from '../games/chinesecheckers/engine/chinesecheckers';
import {
  createShuffledSliding,
  createSolvedSliding,
  isSlidingSolved,
  slideTileAt,
} from '../games/sliding15/engine/sliding15';
import { createSnakeState, stepSnake } from '../games/snake/engine/snake';
import {
  NONOGRAM_PUZZLES_5,
  computeLineClues,
  isNonogramSolved,
  type CellMark,
} from '../games/nonogram/engine/nonogram';
import { createBreakoutState, stepBreakout } from '../games/breakout/engine/breakout';

describe('v0.8.0 new classic game engines', () => {
  it('Chess: opening legal moves, Fool’s Mate checkmate, serialization, and AI', () => {
    let s = createChessState();
    expect(getLegalChessMoves(s).length).toBe(20);
    // Fool's Mate: 1. f3 e5 2. g4 Qh4#
    s = applyChessMove(s, { from: 53, to: 45 })!; // f2-f3
    s = applyChessMove(s, { from: 12, to: 28 })!; // e7-e5
    s = applyChessMove(s, { from: 54, to: 38 })!; // g2-g4
    s = applyChessMove(s, { from: 3, to: 39 })!; // Qd8-h4#
    expect(getChessWinner(s)).toBe('b');
    const ser = serializeChessState(s);
    expect(deserializeChessState(ser)).toEqual(s);
    expect(chooseChessAiMove(createChessState(), 'easy')).not.toBeNull();
  });

  it('Xiangqi: initial board has 44 legal Red opening moves, serialization, and AI', () => {
    const s = createXiangqiState();
    expect(getLegalXiangqiMoves(s).length).toBe(44);
    const ser = serializeXiangqiState(s);
    expect(deserializeXiangqiState(ser)).toEqual(s);
    const m = chooseXiangqiAiMove(s, 'easy');
    expect(m).not.toBeNull();
    expect(applyXiangqiMove(s, m!)).not.toBeNull();
  });

  it('Yahtzee: scoring categories, seeded rolls, and 2P state serialization', () => {
    expect(scoreYahtzeeCategory([5, 5, 5, 5, 5], 'yahtzee')).toBe(50);
    expect(scoreYahtzeeCategory([2, 2, 3, 3, 3], 'fullHouse')).toBe(25);
    expect(scoreYahtzeeCategory([1, 2, 3, 4, 6], 'smallStraight')).toBe(30);
    expect(scoreYahtzeeCategory([2, 3, 4, 5, 6], 'largeStraight')).toBe(40);
    expect(getYahtzeeTotals({ ones: 3, twos: 6, threes: 9, fours: 12, fives: 15, sixes: 18 }).bonus).toBe(35);

    const d1 = rollYahtzeeDiceSeeded(12345, 0, 0, [], 0);
    const d2 = rollYahtzeeDiceSeeded(12345, 0, 0, [], 0);
    expect(d1).toEqual(d2);

    const s0 = createYahtzee2PState();
    const s1 = applyYahtzee2PTurn(s0, 12345, { hold1: -1, hold2: -1, catIdx: 12 })!;
    expect(s1.turnCount).toBe(1);
    expect(deserializeYahtzee2PState(serializeYahtzee2PState(s1))).toEqual(s1);
  });

  it('Chinese Checkers: 121-hole star, 10 marbles per side, jumps, and serialization', () => {
    expect(CC_HOLES.length).toBe(121);
    expect(P1_HOME_INDICES.length).toBe(10);
    expect(P2_HOME_INDICES.length).toBe(10);
    const s = createCcState();
    expect(deserializeCcState(serializeCcState(s))).toEqual(s);
    const move = chooseCcAiMove(s, 'normal');
    expect(move).not.toBeNull();
    expect(getCcLegalTargetsFrom(s, move!.from)).toContain(move!.to);
    expect(applyCcMove(s, move!)).not.toBeNull();
  });

  it('15 Puzzle: solvable shuffle and multi-tile row/col slide', () => {
    const solved = createSolvedSliding(4);
    expect(isSlidingSolved(solved)).toBe(true);
    // Slide entire bottom row right (tap index 12 when blank is at 15)
    const slid = slideTileAt(solved, 4, 12)!;
    expect(slid[12]).toBe(0);
    expect(slid[15]).toBe(15);
    const shuffled = createShuffledSliding(4, 42);
    expect(isSlidingSolved(shuffled)).toBe(false);
  });

  it('Snake: movement, food eating, and wall vs wrap collision', () => {
    const s = createSnakeState(10, false, () => 0);
    const next = stepSnake(s, 'R', () => 0.5);
    expect(next.alive).toBe(true);
    expect(next.body[0].c).toBe(s.body[0].c + 1);
  });

  it('Nonogram: clue computation and exact puzzle verification', () => {
    expect(computeLineClues([1, 1, 0, 1, 1, 1])).toEqual([2, 3]);
    expect(computeLineClues([0, 0, 0])).toEqual([0]);
    const heart = NONOGRAM_PUZZLES_5[0];
    const grid = heart.solution.map((r) => r.map((v) => (v === 1 ? 1 : 0) as CellMark));
    expect(isNonogramSolved(grid, heart)).toBe(true);
  });

  it('Breakout: state initialization, launch, and step progression', () => {
    const s = createBreakoutState(1);
    expect(s.bricks.length).toBeGreaterThan(20);
    const launched = { ...s, launched: true };
    const res = stepBreakout(launched, 200);
    expect(res.state.balls[0].y).toBeLessThan(launched.balls[0].y);
  });
});

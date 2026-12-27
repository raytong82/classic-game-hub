import { describe, expect, it } from 'vitest';
import {
  applyFreeCellMove,
  autoCollectSafeFoundations,
  dealFreeCell,
  getMaxSupermove,
  isFreeCellWon,
  type FreeCellState,
} from './freecell';

describe('freecell engine', () => {
  it('deals deterministic 52-card layouts by deal number', () => {
    const a = dealFreeCell(11982);
    const b = dealFreeCell(11982);
    expect(a.cascades).toEqual(b.cascades);
    expect(a.cascades.map((c) => c.length)).toEqual([7, 7, 7, 7, 6, 6, 6, 6]);
    expect(a.freeCells).toEqual([null, null, null, null]);
  });

  it('computes supermove capacity and enforces stack limit', () => {
    const card = (id: string, suit: 'spades' | 'hearts', rank: 1 | 2 | 3 | 4 | 5 | 6) => ({
      id,
      suit,
      rank,
      faceUp: true,
    });
    const base: FreeCellState = {
      freeCells: [null, null, null, null],
      foundations: { spades: [], hearts: [], diamonds: [], clubs: [] },
      cascades: [[], [], [], [], [], [], [], []],
      dealNumber: 1,
      moves: 0,
    };
    // 4 free cells + 7 usable empty cascades (when moving to empty target) = 5 * 2^7 = 640
    expect(getMaxSupermove(base.freeCells, base.cascades, true)).toBe(640);
    // 0 free cells + 0 empty cascades = 1
    const fullState: FreeCellState = {
      freeCells: [
        card('f0', 'spades', 1),
        card('f1', 'spades', 2),
        card('f2', 'spades', 3),
        card('f3', 'spades', 4),
      ],
      foundations: { spades: [], hearts: [], diamonds: [], clubs: [] },
      cascades: [
        [card('a', 'spades', 5), card('b', 'hearts', 4)],
        [card('c', 'spades', 6)],
        [card('d', 'hearts', 1)],
        [card('e', 'hearts', 2)],
        [card('g', 'hearts', 3)],
        [card('h', 'hearts', 5)],
        [card('i', 'hearts', 6)],
        [card('j', 'spades', 1)],
      ],
      dealNumber: 2,
      moves: 0,
    };
    expect(getMaxSupermove(fullState.freeCells, fullState.cascades, false)).toBe(1);
    // Moving 2-card run fails when max supermove is 1
    expect(
      applyFreeCellMove(fullState, { kind: 'cascade', col: 0, index: 0 }, { kind: 'cascade', col: 1 }),
    ).toBeNull();
  });

  it('safely auto-collects exposed Aces and Twos and detects win', () => {
    const state: FreeCellState = {
      freeCells: [{ id: 's1', suit: 'spades', rank: 1, faceUp: true }, null, null, null],
      foundations: { spades: [], hearts: [], diamonds: [], clubs: [] },
      cascades: [
        [{ id: 's2', suit: 'spades', rank: 2, faceUp: true }],
        [{ id: 'h1', suit: 'hearts', rank: 1, faceUp: true }],
        [],
        [],
        [],
        [],
        [],
        [],
      ],
      dealNumber: 9,
      moves: 0,
    };
    const res = autoCollectSafeFoundations(state);
    expect(res.movedCount).toBe(3);
    expect(res.state.foundations.spades.length).toBe(2);
    expect(res.state.foundations.hearts.length).toBe(1);
    expect(isFreeCellWon(res.state)).toBe(false);
  });
});

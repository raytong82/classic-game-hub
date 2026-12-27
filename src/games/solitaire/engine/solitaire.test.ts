import { describe, expect, it } from 'vitest';
import { createSeededCardRng } from '../../../platform/cards/deck';
import {
  canAutoCompleteKlondike,
  canPlaceOnFoundation,
  canPlaceOnTableau,
  dealKlondike,
  drawKlondikeStock,
  isKlondikeWon,
  moveKlondikeCards,
  stepAutoCompleteKlondike,
  type KlondikeState,
} from './solitaire';

describe('klondike solitaire engine', () => {
  it('deals 28 tableau cards (only top faceUp) and 24 stock cards', () => {
    const state = dealKlondike('draw1', createSeededCardRng(12345));
    expect(state.tableau.map((c) => c.length)).toEqual([1, 2, 3, 4, 5, 6, 7]);
    expect(state.stock.length).toBe(24);
    expect(state.waste.length).toBe(0);
    for (const col of state.tableau) {
      expect(col[col.length - 1].faceUp).toBe(true);
      for (let i = 0; i < col.length - 1; i++) {
        expect(col[i].faceUp).toBe(false);
      }
    }
  });

  it('draws 1 or 3 cards and recycles waste when stock empties', () => {
    let s1 = dealKlondike('draw1', createSeededCardRng(7));
    s1 = drawKlondikeStock(s1);
    expect(s1.waste.length).toBe(1);
    expect(s1.stock.length).toBe(23);

    let s3 = dealKlondike('draw3', createSeededCardRng(7));
    s3 = drawKlondikeStock(s3);
    expect(s3.waste.length).toBe(3);
    expect(s3.stock.length).toBe(21);

    for (let i = 0; i < 7; i++) s3 = drawKlondikeStock(s3);
    expect(s3.stock.length).toBe(0);
    s3 = drawKlondikeStock(s3);
    expect(s3.stock.length).toBe(24);
    expect(s3.waste.length).toBe(0);
  });

  it('enforces foundation/tableau rules and auto-completes winning board', () => {
    const aceH = { id: 'h1', suit: 'hearts' as const, rank: 1 as const, faceUp: true };
    const twoH = { id: 'h2', suit: 'hearts' as const, rank: 2 as const, faceUp: true };
    const twoS = { id: 's2', suit: 'spades' as const, rank: 2 as const, faceUp: true };
    const kingS = { id: 'sk', suit: 'spades' as const, rank: 13 as const, faceUp: true };

    expect(canPlaceOnFoundation(aceH, [])).toBe(true);
    expect(canPlaceOnFoundation(twoH, [])).toBe(false);
    expect(canPlaceOnFoundation(twoH, [aceH])).toBe(true);
    expect(canPlaceOnTableau(kingS, [])).toBe(true);
    expect(canPlaceOnTableau(twoS, [])).toBe(false);
    expect(canPlaceOnTableau(aceH, [twoS])).toBe(true);
    expect(canPlaceOnTableau(twoH, [twoS])).toBe(false);

    let state: KlondikeState = {
      stock: [],
      waste: [],
      foundations: {
        spades: Array.from({ length: 13 }, (_, i) => ({
          id: `s${i + 1}`,
          suit: 'spades',
          rank: (i + 1) as 1,
          faceUp: true,
        })),
        hearts: Array.from({ length: 12 }, (_, i) => ({
          id: `h${i + 1}`,
          suit: 'hearts',
          rank: (i + 1) as 1,
          faceUp: true,
        })),
        diamonds: Array.from({ length: 13 }, (_, i) => ({
          id: `d${i + 1}`,
          suit: 'diamonds',
          rank: (i + 1) as 1,
          faceUp: true,
        })),
        clubs: Array.from({ length: 13 }, (_, i) => ({
          id: `c${i + 1}`,
          suit: 'clubs',
          rank: (i + 1) as 1,
          faceUp: true,
        })),
      },
      tableau: [[{ id: 'hk', suit: 'hearts', rank: 13, faceUp: true }], [], [], [], [], [], []],
      drawMode: 'draw1',
      moves: 0,
      score: 0,
    };

    expect(canAutoCompleteKlondike(state)).toBe(true);
    state = stepAutoCompleteKlondike(state)!;
    expect(isKlondikeWon(state)).toBe(true);

    // Reject moving mismatched suit to foundation
    expect(
      moveKlondikeCards(
        {
          ...state,
          tableau: [[aceH], [], [], [], [], [], []],
        },
        { kind: 'tableau', col: 0, index: 0 },
        { kind: 'foundation', suit: 'spades' },
      ),
    ).toBeNull();
  });
});

import { describe, expect, it } from 'vitest';
import { createSeededCardRng, createSuitRun } from '../../../platform/cards/deck';
import {
  dealSpider,
  dealSpiderStockRow,
  isMovableSpiderRun,
  isSpiderWon,
  moveSpiderRun,
  type SpiderState,
} from './spider';

describe('spider solitaire engine', () => {
  it('deals 104 cards across 10 columns (54 board + 50 stock)', () => {
    const s = dealSpider('1suit', createSeededCardRng(42));
    expect(s.columns.map((c) => c.length)).toEqual([6, 6, 6, 6, 5, 5, 5, 5, 5, 5]);
    expect(s.stock.length).toBe(50);
    expect(s.score).toBe(500);
    for (const col of s.columns) {
      expect(col[col.length - 1].faceUp).toBe(true);
    }
  });

  it('guards dealing stock when a column is empty and allows dealing when full', () => {
    const s = dealSpider('2suit', createSeededCardRng(99));
    s.columns[0] = [];
    const blocked = dealSpiderStockRow(s);
    expect(blocked.blockedByEmptyColumn).toBe(true);
    expect(blocked.state.stock.length).toBe(50);

    const filled = dealSpider('2suit', createSeededCardRng(99));
    const dealt = dealSpiderStockRow(filled);
    expect(dealt.blockedByEmptyColumn).toBe(false);
    expect(dealt.state.stock.length).toBe(40);
  });

  it('checks same-suit movable runs and auto-extracts completed K-to-A sequence', () => {
    const mixed = [
      { id: '1', suit: 'spades' as const, rank: 5 as const, faceUp: true },
      { id: '2', suit: 'hearts' as const, rank: 4 as const, faceUp: true },
    ];
    expect(isMovableSpiderRun(mixed)).toBe(false);

    const run = createSuitRun('spades', 0, true).reverse(); // K..A
    expect(isMovableSpiderRun(run)).toBe(true);

    const state: SpiderState = {
      columns: [
        run.slice(0, 12), // K..2
        [run[12]], // A
        [],
        [],
        [],
        [],
        [],
        [],
        [],
        [],
      ],
      stock: [],
      completedRuns: ['spades', 'spades', 'spades', 'spades', 'spades', 'spades', 'spades'],
      difficulty: '1suit',
      moves: 0,
      score: 500,
    };

    const moved = moveSpiderRun(state, 1, 0, 0);
    expect(moved).not.toBeNull();
    expect(moved!.completedCount).toBe(1);
    expect(moved!.state.completedRuns.length).toBe(8);
    expect(isSpiderWon(moved!.state)).toBe(true);
    expect(moved!.state.score).toBe(599); // -1 move + 100 run bonus
  });
});

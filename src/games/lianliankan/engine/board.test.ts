import { describe, expect, it } from 'vitest';
import type { Board } from '../types';
import { createBoard, createSeededRng, shuffleBoard } from './board';
import { countRemainingTiles, hasAnyValidMove } from './pathfinder';

function seededRng(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (1664525 * state + 1013904223) >>> 0;
    return state / 0x100000000;
  };
}

function multisetCounts(board: Board): Map<string, number> {
  const counts = new Map<string, number>();
  for (const row of board) {
    for (const tile of row) {
      if (!tile) continue;
      counts.set(tile.iconId, (counts.get(tile.iconId) ?? 0) + 1);
    }
  }
  return counts;
}

describe('board engine', () => {
  it('creates balanced solvable boards with even icon counts', () => {
    const icons = Array.from({ length: 10 }, (_, i) => `ic-${i}`);
    const board = createBoard(6, 8, icons, seededRng(42));
    expect(board.length).toBe(6);
    expect(board[0].length).toBe(8);
    expect(countRemainingTiles(board)).toBe(48);
    expect(hasAnyValidMove(board)).toBe(true);

    const counts = multisetCounts(board);
    for (const c of counts.values()) {
      expect(c % 2).toBe(0);
    }
  });

  it('produces identical boards when given the same createSeededRng seed', () => {
    const icons = Array.from({ length: 10 }, (_, i) => `ic-${i}`);
    const a = createBoard(6, 8, icons, createSeededRng(20261226));
    const b = createBoard(6, 8, icons, createSeededRng(20261226));
    const c = createBoard(6, 8, icons, createSeededRng(20261227));
    expect(a).toEqual(b);
    expect(a).not.toEqual(c);
  });

  it('rejects odd cell counts and empty icon lists', () => {
    expect(() => createBoard(3, 3, ['a'])).toThrow();
    expect(() => createBoard(2, 2, [])).toThrow();
  });

  it('shuffles remaining tiles in-place while preserving null slots and multiset', () => {
    const deadlocked: Board = [
      [
        { uid: '1', iconId: 'A' },
        { uid: '2', iconId: 'B' },
        null,
      ],
      [
        { uid: '3', iconId: 'B' },
        { uid: '4', iconId: 'A' },
        { uid: '5', iconId: 'C' },
      ],
      [
        null,
        { uid: '6', iconId: 'D' },
        { uid: '7', iconId: 'C' },
      ],
      [
        { uid: '8', iconId: 'D' },
        null,
        null,
      ],
    ];

    const beforeNulls = deadlocked.flatMap((row, r) =>
      row.map((cell, c) => (cell === null ? `${r},${c}` : null)).filter(Boolean),
    );
    const beforeCounts = multisetCounts(deadlocked);

    const shuffled = shuffleBoard(deadlocked, seededRng(99));
    const afterNulls = shuffled.flatMap((row, r) =>
      row.map((cell, c) => (cell === null ? `${r},${c}` : null)).filter(Boolean),
    );

    expect(afterNulls).toEqual(beforeNulls);
    expect(multisetCounts(shuffled)).toEqual(beforeCounts);
    expect(hasAnyValidMove(shuffled)).toBe(true);
  });

  it('constructively resolves a deadlocked 2x2 diagonal layout', () => {
    const deadlocked: Board = [
      [
        { uid: 'a1', iconId: 'A' },
        { uid: 'b1', iconId: 'B' },
      ],
      [
        { uid: 'b2', iconId: 'B' },
        { uid: 'a2', iconId: 'A' },
      ],
    ];
    expect(hasAnyValidMove(deadlocked)).toBe(false);

    // Constant RNG forces identical shuffle order every retry, proving constructive fallback works
    const solved = shuffleBoard(deadlocked, () => 0.999999);
    expect(hasAnyValidMove(solved)).toBe(true);
    expect(countRemainingTiles(solved)).toBe(4);
  });
});

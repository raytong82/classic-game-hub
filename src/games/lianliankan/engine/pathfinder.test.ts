import { describe, expect, it } from 'vitest';
import type { Board, Tile } from '../types';
import {
  countRemainingTiles,
  findBestHintPair,
  findBombPair,
  findConnectionPath,
  hasAnyValidMove,
} from './pathfinder';

function makeBoard(pattern: (string | null)[][]): Board {
  let seq = 0;
  return pattern.map((row) =>
    row.map((iconId): Tile | null => (iconId ? { uid: `t-${seq++}`, iconId } : null)),
  );
}

describe('pathfinder', () => {
  it('finds 0-turn straight adjacent and spaced matches', () => {
    const board = makeBoard([
      ['A', 'A', null, 'B'],
      [null, null, null, null],
      ['C', null, 'C', 'B'],
    ]);

    const adj = findConnectionPath(board, { r: 0, c: 0 }, { r: 0, c: 1 });
    expect(adj).not.toBeNull();
    expect(adj?.turns).toBe(0);
    expect(adj?.length).toBe(1);

    const acrossGap = findConnectionPath(board, { r: 2, c: 0 }, { r: 2, c: 2 });
    expect(acrossGap).not.toBeNull();
    expect(acrossGap?.turns).toBe(0);
    expect(acrossGap?.length).toBe(2);

    const verticalGap = findConnectionPath(board, { r: 0, c: 3 }, { r: 2, c: 3 });
    expect(verticalGap).not.toBeNull();
    expect(verticalGap?.turns).toBe(0);
  });

  it('finds 1-turn L-shaped match', () => {
    const board = makeBoard([
      ['A', 'X'],
      [null, 'A'],
    ]);
    const path = findConnectionPath(board, { r: 0, c: 0 }, { r: 1, c: 1 });
    expect(path).not.toBeNull();
    expect(path?.turns).toBe(1);
    expect(path?.points).toEqual([
      { r: 1, c: 1 },
      { r: 2, c: 1 },
      { r: 2, c: 2 },
    ]);
  });

  it('finds 2-turn wrap-around paths along all four outer borders', () => {
    // Top border wrap
    const topWrap = makeBoard([
      ['A', 'X', 'A'],
      ['Y', 'Z', 'W'],
    ]);
    const topPath = findConnectionPath(topWrap, { r: 0, c: 0 }, { r: 0, c: 2 });
    expect(topPath).not.toBeNull();
    expect(topPath?.turns).toBe(2);
    expect(topPath?.points.some((p) => p.r === 0)).toBe(true);

    // Bottom border wrap
    const bottomWrap = makeBoard([
      ['Y', 'Z', 'W'],
      ['A', 'X', 'A'],
    ]);
    const bottomPath = findConnectionPath(bottomWrap, { r: 1, c: 0 }, { r: 1, c: 2 });
    expect(bottomPath).not.toBeNull();
    expect(bottomPath?.turns).toBe(2);
    expect(bottomPath?.points.some((p) => p.r === 3)).toBe(true);

    // Left border wrap
    const leftWrap = makeBoard([
      ['A', 'X'],
      ['Y', 'Z'],
      ['A', 'W'],
    ]);
    const leftPath = findConnectionPath(leftWrap, { r: 0, c: 0 }, { r: 2, c: 0 });
    expect(leftPath).not.toBeNull();
    expect(leftPath?.turns).toBe(2);
    expect(leftPath?.points.some((p) => p.c === 0)).toBe(true);

    // Right border wrap
    const rightWrap = makeBoard([
      ['X', 'A'],
      ['Y', 'Z'],
      ['W', 'A'],
    ]);
    const rightPath = findConnectionPath(rightWrap, { r: 0, c: 1 }, { r: 2, c: 1 });
    expect(rightPath).not.toBeNull();
    expect(rightPath?.turns).toBe(2);
    expect(rightPath?.points.some((p) => p.c === 3)).toBe(true);
  });

  it('rejects blocked pairs requiring more than 2 turns and mismatched icons', () => {
    const blocked = makeBoard([
      ['X', 'A', 'Y'],
      ['Z', 'W', 'Q'],
      ['R', 'A', 'S'],
    ]);
    expect(findConnectionPath(blocked, { r: 0, c: 1 }, { r: 2, c: 1 })).toBeNull();
    expect(hasAnyValidMove(blocked)).toBe(false);

    const diffIcon = makeBoard([['A', 'B']]);
    expect(findConnectionPath(diffIcon, { r: 0, c: 0 }, { r: 0, c: 1 })).toBeNull();
    expect(findConnectionPath(diffIcon, { r: 0, c: 0 }, { r: 0, c: 0 })).toBeNull();
  });

  it('selects shortest valid hint and prefers blocked pairs for bomb', () => {
    const board = makeBoard([
      ['X', 'A', 'Y'],
      ['Z', 'W', 'Q'],
      ['R', 'A', 'S'],
      ['B', 'B', null],
    ]);
    const hint = findBestHintPair(board);
    expect(hint).not.toBeNull();
    expect(hint?.turns).toBe(0);
    expect(board[hint!.a.r][hint!.a.c]?.iconId).toBe('B');

    const bomb = findBombPair(board);
    expect(bomb).not.toBeNull();
    expect(board[bomb!.a.r][bomb!.a.c]?.iconId).toBe('A');
    expect(countRemainingTiles(board)).toBe(11);
  });
});

import { describe, expect, it } from 'vitest';
import type { Board, Tile } from '../types';
import { applyBoardShift } from './shift';

function toGrid(pattern: (string | null)[][]): Board {
  return pattern.map((row, r) =>
    row.map((id, c): Tile | null => (id ? { uid: `${r}-${c}-${id}`, iconId: id } : null)),
  );
}

function toPattern(board: Board): (string | null)[][] {
  return board.map((row) => row.map((tile) => tile?.iconId ?? null));
}

describe('shift engine', () => {
  const sample = toGrid([
    ['A', null, 'B', null],
    [null, 'C', null, 'D'],
    ['E', null, null, null],
    [null, null, 'F', 'G'],
  ]);

  it('keeps board unchanged in none mode', () => {
    expect(toPattern(applyBoardShift(sample, 'none'))).toEqual(toPattern(sample));
  });

  it('shifts down', () => {
    expect(toPattern(applyBoardShift(sample, 'down'))).toEqual([
      [null, null, null, null],
      [null, null, null, null],
      ['A', null, 'B', 'D'],
      ['E', 'C', 'F', 'G'],
    ]);
  });

  it('shifts up', () => {
    expect(toPattern(applyBoardShift(sample, 'up'))).toEqual([
      ['A', 'C', 'B', 'D'],
      ['E', null, 'F', 'G'],
      [null, null, null, null],
      [null, null, null, null],
    ]);
  });

  it('shifts left', () => {
    expect(toPattern(applyBoardShift(sample, 'left'))).toEqual([
      ['A', 'B', null, null],
      ['C', 'D', null, null],
      ['E', null, null, null],
      ['F', 'G', null, null],
    ]);
  });

  it('shifts right', () => {
    expect(toPattern(applyBoardShift(sample, 'right'))).toEqual([
      [null, null, 'A', 'B'],
      [null, null, 'C', 'D'],
      [null, null, null, 'E'],
      [null, null, 'F', 'G'],
    ]);
  });

  it('splits vertically (top floats up, bottom falls down)', () => {
    expect(toPattern(applyBoardShift(sample, 'split-vertical'))).toEqual([
      ['A', 'C', 'B', 'D'],
      [null, null, null, null],
      [null, null, null, null],
      ['E', null, 'F', 'G'],
    ]);
  });

  it('compacts horizontally toward center', () => {
    expect(toPattern(applyBoardShift(sample, 'center-horizontal'))).toEqual([
      [null, 'A', 'B', null],
      [null, 'C', 'D', null],
      [null, 'E', null, null],
      [null, null, 'F', 'G'],
    ]);
  });
});

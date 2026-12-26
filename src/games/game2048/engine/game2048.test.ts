import { describe, expect, it } from 'vitest';
import { canAnyMove, slideGrid, suggestBestDirection } from './game2048';

describe('2048 engine', () => {
  it('merges each tile at most once per move in all 4 directions', () => {
    const grid = [
      [2, 2, 4, 0],
      [4, 4, 4, 4],
      [0, 0, 0, 0],
      [2, 0, 2, 2],
    ];
    const left = slideGrid(grid, 'left');
    expect(left.moved).toBe(true);
    expect(left.grid[0]).toEqual([4, 4, 0, 0]);
    expect(left.grid[1]).toEqual([8, 8, 0, 0]);
    expect(left.grid[3]).toEqual([4, 2, 0, 0]);
    expect(left.scoreDelta).toBe(4 + 16 + 4);

    const right = slideGrid(grid, 'right');
    expect(right.grid[0]).toEqual([0, 0, 4, 4]);
    expect(right.grid[3]).toEqual([0, 0, 2, 4]);

    const up = slideGrid(
      [
        [2, 0],
        [2, 4],
      ],
      'up',
    );
    expect(up.grid).toEqual([
      [4, 4],
      [0, 0],
    ]);

    const down = slideGrid(
      [
        [2, 0],
        [2, 4],
      ],
      'down',
    );
    expect(down.grid).toEqual([
      [0, 0],
      [4, 4],
    ]);
  });

  it('detects stuck board and suggests valid direction', () => {
    const stuck = [
      [2, 4, 2, 4],
      [4, 2, 4, 2],
      [2, 4, 2, 4],
      [4, 2, 4, 2],
    ];
    expect(canAnyMove(stuck)).toBe(false);
    expect(suggestBestDirection(stuck)).toBeNull();

    const playable = [
      [2, 2, 4, 8],
      [0, 0, 0, 0],
      [0, 0, 0, 0],
      [0, 0, 0, 0],
    ];
    expect(canAnyMove(playable)).toBe(true);
    expect(suggestBestDirection(playable)).not.toBeNull();
  });
});

import { describe, expect, it } from 'vitest';
import {
  applySwapAndResolveOnce,
  createGemBoard,
  findBestSwapHint,
  findMatchRuns,
  resolveCascadeStep,
  type GemBoard,
} from './gemswap';

function makeBoard(colors: number[][]): GemBoard {
  let id = 0;
  return colors.map((row) =>
    row.map((color) => ({ uid: `t-${id++}`, color, special: 'normal' as const })),
  );
}

describe('gemswap engine', () => {
  it('generates boards with no initial matches and at least one valid swap', () => {
    const board = createGemBoard(8, 6);
    expect(findMatchRuns(board).length).toBe(0);
    expect(findBestSwapHint(board)).not.toBeNull();
  });

  it('creates row blaster on 4-match and rainbow bomb on 5-match', () => {
    const four = makeBoard([
      [0, 0, 0, 0, 1],
      [2, 3, 4, 5, 2],
      [3, 4, 5, 1, 3],
      [4, 5, 1, 2, 4],
      [5, 1, 2, 3, 5],
    ]);
    const res4 = resolveCascadeStep(four, 6, 1, { r: 0, c: 2 });
    expect(res4.specialsCreated).toBe(1);
    expect(res4.clearedCells.length).toBeGreaterThanOrEqual(4);
    expect(res4.spawnedKeys.length).toBeGreaterThanOrEqual(1);
    const hasRowSpecial = res4.board.flat().some((g) => g.special === 'row');
    expect(hasRowSpecial).toBe(true);

    const five = makeBoard([
      [1, 1, 1, 1, 1],
      [2, 3, 4, 5, 0],
      [3, 4, 5, 0, 2],
      [4, 5, 0, 2, 3],
      [5, 0, 2, 3, 4],
    ]);
    const res5 = resolveCascadeStep(five, 6, 1, { r: 0, c: 2 });
    expect(res5.board.flat().some((g) => g.special === 'rainbow')).toBe(true);
    expect(res5.clearedCells.length).toBe(5);
  });

  it('triggers laserRows and rainbowTargets FX metadata on special activations', () => {
    const rowBlast = makeBoard([
      [0, 0, 0, 1],
      [2, 3, 4, 5],
      [3, 4, 5, 1],
      [4, 5, 1, 2],
    ]);
    rowBlast[0][1].special = 'row';
    const laserRes = resolveCascadeStep(rowBlast, 6, 1);
    expect(laserRes.laserRows).toEqual([0]);
    expect(laserRes.clearedCount).toBe(4);

    const rainbowBoard = makeBoard([
      [2, 1, 2, 3],
      [3, 2, 4, 5],
      [4, 5, 1, 2],
      [5, 3, 4, 1],
    ]);
    rainbowBoard[0][1].special = 'rainbow';
    const rbRes = applySwapAndResolveOnce(rainbowBoard, { r: 0, c: 1 }, { r: 0, c: 0 }, 6);
    expect(rbRes).not.toBeNull();
    expect(rbRes!.rainbowOrigin).toBeDefined();
    expect(rbRes!.rainbowTargets.length).toBeGreaterThanOrEqual(2);
  });

  it('executes valid swap and rejects non-matching swap', () => {
    const board = makeBoard([
      [0, 0, 1, 0],
      [2, 3, 0, 4],
      [3, 4, 5, 1],
      [4, 5, 2, 3],
    ]);
    const ok = applySwapAndResolveOnce(board, { r: 0, c: 2 }, { r: 1, c: 2 }, 6);
    expect(ok).not.toBeNull();
    expect(ok!.clearedCount).toBeGreaterThanOrEqual(3);
    expect(ok!.clearedCells.length).toBe(ok!.clearedCount);

    const bad = applySwapAndResolveOnce(board, { r: 3, c: 0 }, { r: 3, c: 1 }, 6);
    expect(bad).toBeNull();
  });
});

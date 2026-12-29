import { describe, expect, it } from 'vitest';
import { createSeededRng } from '../../../platform/rng';
import {
  castAimRay,
  createBubbleGrid,
  findFloatingBubbles,
  resolveBubbleShot,
} from './bubbleshooter';

describe('bubble shooter engine', () => {
  it('pops 3+ matching clusters and detects floating islands', () => {
    const grid = createBubbleGrid('easy', createSeededRng(10));
    for (let r = 0; r < grid.length; r++) for (let c = 0; c < grid[r].length; c++) grid[r][c] = null;
    grid[0][0] = 0;
    grid[0][1] = 0;
    grid[1][0] = 1; // anchored only through (0,0)/(0,1)
    const res = resolveBubbleShot(grid, { row: 0, col: 2 }, 0, 0);
    expect(res.popped).toBe(3);
    expect(res.dropped).toBe(1);
    expect(findFloatingBubbles(res.grid, 0)).toHaveLength(0);
  });

  it('bounces aim ray off side walls within arena bounds', () => {
    const grid = createBubbleGrid('easy', createSeededRng(20));
    const { path, snap } = castAimRay(grid, 65, 0);
    expect(path.length).toBeGreaterThanOrEqual(3);
    expect(snap.row).toBeGreaterThanOrEqual(0);
  });
});

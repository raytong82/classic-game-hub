export type Size2048 = 3 | 4 | 5;
export type Direction2048 = 'up' | 'down' | 'left' | 'right';
export type Grid2048 = number[][];

export const TARGET_BY_SIZE: Record<Size2048, number> = {
  3: 256,
  4: 2048,
  5: 4096,
};

export interface SlideResult {
  grid: Grid2048;
  moved: boolean;
  scoreDelta: number;
  mergedKeys: string[];
}

export function createEmptyGrid(size: number): Grid2048 {
  return Array.from({ length: size }, () => Array<number>(size).fill(0));
}

export function cloneGrid(grid: Grid2048): Grid2048 {
  return grid.map((row) => row.slice());
}

export function spawnRandomTile(grid: Grid2048, rng: () => number = Math.random): Grid2048 {
  const empty: Array<[number, number]> = [];
  for (let r = 0; r < grid.length; r++) {
    for (let c = 0; c < grid[r].length; c++) {
      if (grid[r][c] === 0) empty.push([r, c]);
    }
  }
  if (empty.length === 0) return cloneGrid(grid);
  const next = cloneGrid(grid);
  const [r, c] = empty[Math.floor(rng() * empty.length)];
  next[r][c] = rng() < 0.9 ? 2 : 4;
  return next;
}

export function createInitialGrid(size: Size2048, rng: () => number = Math.random): Grid2048 {
  const g1 = spawnRandomTile(createEmptyGrid(size), rng);
  return spawnRandomTile(g1, rng);
}

/**
 * Slides and merges a single line toward index 0 (single merge per tile per turn).
 */
function slideLineLeft(line: number[]): { out: number[]; scoreDelta: number; mergedIndices: number[] } {
  const nonZero = line.filter((v) => v !== 0);
  const out: number[] = [];
  const mergedIndices: number[] = [];
  let scoreDelta = 0;

  let i = 0;
  while (i < nonZero.length) {
    if (i + 1 < nonZero.length && nonZero[i] === nonZero[i + 1]) {
      const merged = nonZero[i] * 2;
      mergedIndices.push(out.length);
      out.push(merged);
      scoreDelta += merged;
      i += 2;
    } else {
      out.push(nonZero[i]);
      i += 1;
    }
  }

  while (out.length < line.length) {
    out.push(0);
  }
  return { out, scoreDelta, mergedIndices };
}

export function slideGrid(grid: Grid2048, dir: Direction2048): SlideResult {
  const n = grid.length;
  const next = createEmptyGrid(n);
  let moved = false;
  let scoreDelta = 0;
  const mergedKeys: string[] = [];

  if (dir === 'left' || dir === 'right') {
    for (let r = 0; r < n; r++) {
      const raw = dir === 'left' ? grid[r].slice() : grid[r].slice().reverse();
      const res = slideLineLeft(raw);
      const finalRow = dir === 'left' ? res.out : res.out.slice().reverse();
      next[r] = finalRow;
      scoreDelta += res.scoreDelta;
      for (const idx of res.mergedIndices) {
        const c = dir === 'left' ? idx : n - 1 - idx;
        mergedKeys.push(`${r},${c}`);
      }
      for (let c = 0; c < n; c++) {
        if (next[r][c] !== grid[r][c]) moved = true;
      }
    }
    return { grid: next, moved, scoreDelta, mergedKeys };
  }

  // up or down
  for (let c = 0; c < n; c++) {
    const col = Array.from({ length: n }, (_, r) => grid[r][c]);
    const raw = dir === 'up' ? col : col.slice().reverse();
    const res = slideLineLeft(raw);
    const finalCol = dir === 'up' ? res.out : res.out.slice().reverse();
    for (let r = 0; r < n; r++) {
      next[r][c] = finalCol[r];
      if (next[r][c] !== grid[r][c]) moved = true;
    }
    scoreDelta += res.scoreDelta;
    for (const idx of res.mergedIndices) {
      const r = dir === 'up' ? idx : n - 1 - idx;
      mergedKeys.push(`${r},${c}`);
    }
  }

  return { grid: next, moved, scoreDelta, mergedKeys };
}

export function getMaxTile(grid: Grid2048): number {
  let max = 0;
  for (const row of grid) {
    for (const val of row) {
      if (val > max) max = val;
    }
  }
  return max;
}

export function canAnyMove(grid: Grid2048): boolean {
  const n = grid.length;
  for (let r = 0; r < n; r++) {
    for (let c = 0; c < n; c++) {
      const v = grid[r][c];
      if (v === 0) return true;
      if (r + 1 < n && grid[r + 1][c] === v) return true;
      if (c + 1 < n && grid[r][c + 1] === v) return true;
    }
  }
  return false;
}

function evaluateGrid(grid: Grid2048, scoreDelta: number): number {
  const n = grid.length;
  let empty = 0;
  let maxVal = 0;
  let maxPosCorner = false;
  let smoothness = 0;

  for (let r = 0; r < n; r++) {
    for (let c = 0; c < n; c++) {
      const v = grid[r][c];
      if (v === 0) {
        empty++;
      } else {
        if (v > maxVal) {
          maxVal = v;
          maxPosCorner = (r === 0 || r === n - 1) && (c === 0 || c === n - 1);
        }
        const lv = Math.log2(v);
        if (c + 1 < n && grid[r][c + 1] > 0) smoothness -= Math.abs(lv - Math.log2(grid[r][c + 1]));
        if (r + 1 < n && grid[r + 1][c] > 0) smoothness -= Math.abs(lv - Math.log2(grid[r + 1][c]));
      }
    }
  }

  return scoreDelta * 2 + empty * 35 + (maxPosCorner ? maxVal * 0.45 : 0) + smoothness * 8;
}

export function suggestBestDirection(grid: Grid2048): Direction2048 | null {
  const dirs: Direction2048[] = ['left', 'down', 'right', 'up'];
  let bestDir: Direction2048 | null = null;
  let bestScore = -Infinity;

  for (const dir of dirs) {
    const res = slideGrid(grid, dir);
    if (!res.moved) continue;
    const score = evaluateGrid(res.grid, res.scoreDelta);
    if (score > bestScore) {
      bestScore = score;
      bestDir = dir;
    }
  }
  return bestDir;
}

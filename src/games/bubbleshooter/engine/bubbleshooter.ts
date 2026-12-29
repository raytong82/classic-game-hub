export const BUBBLE_ROWS = 11;
export const BUBBLE_COLS_EVEN = 8;
export const BUBBLE_COLS_ODD = 7;
export const BUBBLE_RADIUS = 20;
export const BUBBLE_ROW_H = 35; // sqrt(3) * 20 ≈ 34.64
export const ARENA_WIDTH = BUBBLE_COLS_EVEN * BUBBLE_RADIUS * 2; // 320
export const ARENA_HEIGHT = 440;
export const LAUNCHER_X = ARENA_WIDTH / 2;
export const LAUNCHER_Y = ARENA_HEIGHT - 28;
export const DANGER_Y = BUBBLE_RADIUS * 2 + (BUBBLE_ROWS - 1) * BUBBLE_ROW_H - 12;

export type BubbleDifficulty = 'easy' | 'normal' | 'hard';
export type BubbleColor = 0 | 1 | 2 | 3 | 4 | 5;

export const BUBBLE_PALETTE: Record<BubbleColor, { fill: string; stroke: string; label: string }> = {
  0: { fill: '#ef4444', stroke: '#991b1b', label: 'R' }, // red circle
  1: { fill: '#2563eb', stroke: '#1e3a8a', label: 'B' }, // blue diamond
  2: { fill: '#16a34a', stroke: '#14532d', label: 'G' }, // green triangle
  3: { fill: '#eab308', stroke: '#854d0e', label: 'Y' }, // yellow star
  4: { fill: '#9333ea', stroke: '#581c87', label: 'P' }, // purple square
  5: { fill: '#06b6d4', stroke: '#155e75', label: 'C' }, // cyan cross
};

export const CEILING_SHOT_THRESHOLD: Record<BubbleDifficulty, number> = {
  easy: 8,
  normal: 6,
  hard: 5,
};

export type BubbleGrid = Array<Array<BubbleColor | null>>;

export function rowCols(row: number, parityOffset: number): number {
  return (row + parityOffset) % 2 === 0 ? BUBBLE_COLS_EVEN : BUBBLE_COLS_ODD;
}

export function bubbleCenter(row: number, col: number, parityOffset: number): { x: number; y: number } {
  const isOdd = (row + parityOffset) % 2 === 1;
  return {
    x: col * BUBBLE_RADIUS * 2 + BUBBLE_RADIUS + (isOdd ? BUBBLE_RADIUS : 0),
    y: row * BUBBLE_ROW_H + BUBBLE_RADIUS,
  };
}

export function createBubbleGrid(difficulty: BubbleDifficulty, rng: () => number = Math.random): BubbleGrid {
  const startRows = difficulty === 'easy' ? 4 : difficulty === 'normal' ? 5 : 6;
  const colorCount = difficulty === 'easy' ? 4 : difficulty === 'normal' ? 5 : 6;
  const grid: BubbleGrid = [];
  for (let r = 0; r < BUBBLE_ROWS; r++) {
    const cols = rowCols(r, 0);
    const row: Array<BubbleColor | null> = [];
    for (let c = 0; c < cols; c++) {
      row.push(r < startRows ? (Math.floor(rng() * colorCount) as BubbleColor) : null);
    }
    grid.push(row);
  }
  return grid;
}

export function getBubbleNeighbors(row: number, col: number, parityOffset: number): Array<[number, number]> {
  const isOdd = (row + parityOffset) % 2 === 1;
  const deltas: Array<[number, number]> = isOdd
    ? [[0, -1], [0, 1], [-1, 0], [-1, 1], [1, 0], [1, 1]]
    : [[0, -1], [0, 1], [-1, -1], [-1, 0], [1, -1], [1, 0]];
  const out: Array<[number, number]> = [];
  for (const [dr, dc] of deltas) {
    const nr = row + dr;
    const nc = col + dc;
    if (nr >= 0 && nr < BUBBLE_ROWS && nc >= 0 && nc < rowCols(nr, parityOffset)) {
      out.push([nr, nc]);
    }
  }
  return out;
}

export function findColorCluster(
  grid: BubbleGrid,
  startR: number,
  startC: number,
  parityOffset: number,
): Array<[number, number]> {
  const color = grid[startR]?.[startC];
  if (color === null || color === undefined) return [];
  const visited = new Set<string>([`${startR},${startC}`]);
  const queue: Array<[number, number]> = [[startR, startC]];
  const out: Array<[number, number]> = [];
  while (queue.length > 0) {
    const [r, c] = queue.shift()!;
    out.push([r, c]);
    for (const [nr, nc] of getBubbleNeighbors(r, c, parityOffset)) {
      const k = `${nr},${nc}`;
      if (!visited.has(k) && grid[nr]?.[nc] === color) {
        visited.add(k);
        queue.push([nr, nc]);
      }
    }
  }
  return out;
}

export function findFloatingBubbles(grid: BubbleGrid, parityOffset: number): Array<[number, number]> {
  const anchored = new Set<string>();
  const queue: Array<[number, number]> = [];
  for (let c = 0; c < (grid[0]?.length ?? 0); c++) {
    if (grid[0][c] !== null) {
      const k = `0,${c}`;
      anchored.add(k);
      queue.push([0, c]);
    }
  }
  while (queue.length > 0) {
    const [r, c] = queue.shift()!;
    for (const [nr, nc] of getBubbleNeighbors(r, c, parityOffset)) {
      const k = `${nr},${nc}`;
      if (!anchored.has(k) && grid[nr]?.[nc] !== null && grid[nr]?.[nc] !== undefined) {
        anchored.add(k);
        queue.push([nr, nc]);
      }
    }
  }
  const floating: Array<[number, number]> = [];
  for (let r = 0; r < grid.length; r++) {
    for (let c = 0; c < grid[r].length; c++) {
      if (grid[r][c] !== null && !anchored.has(`${r},${c}`)) {
        floating.push([r, c]);
      }
    }
  }
  return floating;
}

export function castAimRay(
  grid: BubbleGrid,
  angleDeg: number,
  parityOffset: number,
): { path: Array<{ x: number; y: number }>; snap: { row: number; col: number } } {
  const clamped = Math.max(-76, Math.min(76, angleDeg));
  const rad = (clamped * Math.PI) / 180;
  let vx = Math.sin(rad);
  const vy = -Math.cos(rad);
  let x = LAUNCHER_X;
  let y = LAUNCHER_Y;
  const step = 6;
  const path: Array<{ x: number; y: number }> = [{ x, y }];
  let hit = false;

  for (let i = 0; i < 200; i++) {
    x += vx * step;
    y += vy * step;
    if (x <= BUBBLE_RADIUS) {
      x = BUBBLE_RADIUS + (BUBBLE_RADIUS - x);
      vx = -vx;
      path.push({ x, y });
    } else if (x >= ARENA_WIDTH - BUBBLE_RADIUS) {
      x = ARENA_WIDTH - BUBBLE_RADIUS - (x - (ARENA_WIDTH - BUBBLE_RADIUS));
      vx = -vx;
      path.push({ x, y });
    }
    if (y <= BUBBLE_RADIUS) {
      y = BUBBLE_RADIUS;
      hit = true;
      break;
    }
    for (let r = 0; r < grid.length; r++) {
      for (let c = 0; c < grid[r].length; c++) {
        if (grid[r][c] === null) continue;
        const bc = bubbleCenter(r, c, parityOffset);
        const dx = x - bc.x;
        const dy = y - bc.y;
        if (dx * dx + dy * dy <= (BUBBLE_RADIUS * 1.88) ** 2) {
          hit = true;
          break;
        }
      }
      if (hit) break;
    }
    if (hit) break;
  }

  path.push({ x, y });

  // Snap to nearest empty hex cell
  let bestRow = 0;
  let bestCol = 0;
  let bestDist = Infinity;
  for (let r = 0; r < BUBBLE_ROWS; r++) {
    const cols = rowCols(r, parityOffset);
    for (let c = 0; c < cols; c++) {
      if (grid[r]?.[c] !== null) continue;
      const bc = bubbleCenter(r, c, parityOffset);
      const d = (x - bc.x) ** 2 + (y - bc.y) ** 2;
      if (d < bestDist) {
        bestDist = d;
        bestRow = r;
        bestCol = c;
      }
    }
  }
  return { path, snap: { row: bestRow, col: bestCol } };
}

export function resolveBubbleShot(
  grid: BubbleGrid,
  snap: { row: number; col: number },
  color: BubbleColor,
  parityOffset: number,
): { grid: BubbleGrid; popped: number; dropped: number } {
  const next = grid.map((r) => r.slice());
  if (!next[snap.row] || snap.col < 0 || snap.col >= next[snap.row].length) {
    return { grid: next, popped: 0, dropped: 0 };
  }
  next[snap.row][snap.col] = color;
  const cluster = findColorCluster(next, snap.row, snap.col, parityOffset);
  let popped = 0;
  let dropped = 0;
  if (cluster.length >= 3) {
    for (const [r, c] of cluster) {
      next[r][c] = null;
      popped += 1;
    }
    const floating = findFloatingBubbles(next, parityOffset);
    for (const [r, c] of floating) {
      next[r][c] = null;
      dropped += 1;
    }
  }
  return { grid: next, popped, dropped };
}

export function getActiveColors(grid: BubbleGrid, fallbackCount: number): BubbleColor[] {
  const set = new Set<BubbleColor>();
  for (const r of grid) for (const c of r) if (c !== null) set.add(c);
  if (set.size === 0) return Array.from({ length: fallbackCount }, (_, i) => i as BubbleColor);
  return Array.from(set);
}

export function pushCeilingRow(
  grid: BubbleGrid,
  nextParityOffset: number,
  colorCount: number,
  rng: () => number = Math.random,
): { grid: BubbleGrid; overflow: boolean } {
  const cols = rowCols(0, nextParityOffset);
  const topRow: Array<BubbleColor | null> = Array.from(
    { length: cols },
    () => Math.floor(rng() * colorCount) as BubbleColor,
  );
  const overflow = grid[BUBBLE_ROWS - 1].some((c) => c !== null);
  const next = [topRow, ...grid.slice(0, BUBBLE_ROWS - 1)];
  return { grid: next, overflow };
}

export function isBubbleBoardClear(grid: BubbleGrid): boolean {
  return grid.every((r) => r.every((c) => c === null));
}

export function isBubbleDangerLineHit(grid: BubbleGrid): boolean {
  return grid[BUBBLE_ROWS - 1].some((c) => c !== null);
}

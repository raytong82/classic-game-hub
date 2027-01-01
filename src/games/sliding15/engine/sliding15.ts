import { createSeededRng } from '../../../platform/rng';

export type SlidingSize = 3 | 4 | 5;

export function createSolvedSliding(size: SlidingSize): number[] {
  const total = size * size;
  const arr: number[] = [];
  for (let i = 1; i < total; i++) arr.push(i);
  arr.push(0);
  return arr;
}

export function isSlidingSolved(board: number[]): boolean {
  const n = board.length;
  for (let i = 0; i < n - 1; i++) {
    if (board[i] !== i + 1) return false;
  }
  return board[n - 1] === 0;
}

export function countCorrectTiles(board: number[]): number {
  let c = 0;
  for (let i = 0; i < board.length - 1; i++) {
    if (board[i] === i + 1) c++;
  }
  return c;
}

export function createShuffledSliding(size: SlidingSize, seed?: number): number[] {
  const rng = seed !== undefined ? createSeededRng(seed) : Math.random;
  const board = createSolvedSliding(size);
  let blank = board.length - 1;
  let prevBlank = -1;
  const steps = size * size * 16;

  for (let s = 0; s < steps; s++) {
    const br = Math.floor(blank / size);
    const bc = blank % size;
    const neighbors: number[] = [];
    if (br > 0) neighbors.push((br - 1) * size + bc);
    if (br < size - 1) neighbors.push((br + 1) * size + bc);
    if (bc > 0) neighbors.push(br * size + (bc - 1));
    if (bc < size - 1) neighbors.push(br * size + (bc + 1));
    const filtered = neighbors.filter((n) => n !== prevBlank);
    const pick = filtered[Math.floor(rng() * filtered.length)] ?? neighbors[0];
    board[blank] = board[pick];
    board[pick] = 0;
    prevBlank = blank;
    blank = pick;
  }

  if (isSlidingSolved(board)) {
    // Perform 2 valid swaps from blank to guarantee non-solved
    const br = Math.floor(blank / size);
    const bc = blank % size;
    const n1 = br > 0 ? (br - 1) * size + bc : (br + 1) * size + bc;
    board[blank] = board[n1];
    board[n1] = 0;
  }
  return board;
}

/**
 * Slides the tile at `tileIdx` (and any intervening tiles in the same row or column) toward the blank (0).
 * Returns the updated board or null if `tileIdx` is not in the blank's row/col or is the blank itself.
 */
export function slideTileAt(board: number[], size: SlidingSize, tileIdx: number): number[] | null {
  if (tileIdx < 0 || tileIdx >= board.length || board[tileIdx] === 0) return null;
  const blank = board.indexOf(0);
  if (blank === -1) return null;
  const tr = Math.floor(tileIdx / size);
  const tc = tileIdx % size;
  const br = Math.floor(blank / size);
  const bc = blank % size;
  if (tr !== br && tc !== bc) return null;

  const next = board.slice();
  if (tr === br) {
    const dir = tc > bc ? 1 : -1;
    for (let c = bc; c !== tc; c += dir) {
      next[br * size + c] = next[br * size + (c + dir)];
    }
    next[tileIdx] = 0;
  } else {
    const dir = tr > br ? 1 : -1;
    for (let r = br; r !== tr; r += dir) {
      next[r * size + bc] = next[(r + dir) * size + bc];
    }
    next[tileIdx] = 0;
  }
  return next;
}

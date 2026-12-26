export type MineDifficulty = 'easy' | 'normal' | 'hard';

export interface MineConfig {
  id: MineDifficulty;
  rows: number;
  cols: number;
  mines: number;
  hints: number;
}

export const MINE_CONFIGS: Record<MineDifficulty, MineConfig> = {
  easy: { id: 'easy', rows: 9, cols: 9, mines: 10, hints: 3 },
  normal: { id: 'normal', rows: 12, cols: 12, mines: 22, hints: 3 },
  hard: { id: 'hard', rows: 16, cols: 16, mines: 40, hints: 2 },
};

export interface MineCell {
  r: number;
  c: number;
  isMine: boolean;
  adjacent: number;
  revealed: boolean;
  flagged: boolean;
  exploded?: boolean;
}

export type MineBoard = MineCell[][];

const DIRS: ReadonlyArray<readonly [number, number]> = [
  [-1, -1], [-1, 0], [-1, 1],
  [0, -1],           [0, 1],
  [1, -1],  [1, 0],  [1, 1],
];

export function createEmptyMineBoard(rows: number, cols: number): MineBoard {
  return Array.from({ length: rows }, (_, r) =>
    Array.from({ length: cols }, (_, c): MineCell => ({
      r,
      c,
      isMine: false,
      adjacent: 0,
      revealed: false,
      flagged: false,
    })),
  );
}

export function cloneMineBoard(board: MineBoard): MineBoard {
  return board.map((row) => row.map((cell) => ({ ...cell })));
}

function inBounds(board: MineBoard, r: number, c: number): boolean {
  return r >= 0 && r < board.length && c >= 0 && c < board[0].length;
}

export function placeMinesSafe(
  board: MineBoard,
  mineCount: number,
  safeR: number,
  safeC: number,
  rng: () => number = Math.random,
): MineBoard {
  const rows = board.length;
  const cols = board[0].length;
  const next = cloneMineBoard(board);

  const candidates: Array<{ r: number; c: number }> = [];
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      if (Math.abs(r - safeR) <= 1 && Math.abs(c - safeC) <= 1) continue;
      candidates.push({ r, c });
    }
  }

  // Fallback if board is tiny
  const pool =
    candidates.length >= mineCount
      ? candidates
      : next.flatMap((row) =>
          row.filter((cell) => !(cell.r === safeR && cell.c === safeC)).map((cell) => ({ r: cell.r, c: cell.c })),
        );

  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    const tmp = pool[i];
    pool[i] = pool[j];
    pool[j] = tmp;
  }

  const chosen = pool.slice(0, Math.min(mineCount, pool.length));
  for (const pos of chosen) {
    next[pos.r][pos.c].isMine = true;
  }

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      if (next[r][c].isMine) continue;
      let count = 0;
      for (const [dr, dc] of DIRS) {
        const nr = r + dr;
        const nc = c + dc;
        if (inBounds(next, nr, nc) && next[nr][nc].isMine) count++;
      }
      next[r][c].adjacent = count;
    }
  }

  return next;
}

export interface RevealOutcome {
  board: MineBoard;
  hitMine: boolean;
  revealedCount: number;
}

export function revealCell(board: MineBoard, startR: number, startC: number): RevealOutcome {
  if (!inBounds(board, startR, startC)) {
    return { board, hitMine: false, revealedCount: 0 };
  }
  const target = board[startR][startC];
  if (target.revealed || target.flagged) {
    return { board, hitMine: false, revealedCount: 0 };
  }

  const next = cloneMineBoard(board);
  if (next[startR][startC].isMine) {
    next[startR][startC].revealed = true;
    next[startR][startC].exploded = true;
    return { board: next, hitMine: true, revealedCount: 1 };
  }

  let revealedCount = 0;
  const queue: Array<[number, number]> = [[startR, startC]];
  next[startR][startC].revealed = true;
  revealedCount++;

  while (queue.length > 0) {
    const [r, c] = queue.shift()!;
    if (next[r][c].adjacent !== 0) continue;

    for (const [dr, dc] of DIRS) {
      const nr = r + dr;
      const nc = c + dc;
      if (!inBounds(next, nr, nc)) continue;
      const neighbor = next[nr][nc];
      if (neighbor.revealed || neighbor.flagged || neighbor.isMine) continue;
      neighbor.revealed = true;
      revealedCount++;
      if (neighbor.adjacent === 0) {
        queue.push([nr, nc]);
      }
    }
  }

  return { board: next, hitMine: false, revealedCount };
}

export function chordReveal(board: MineBoard, r: number, c: number): RevealOutcome {
  if (!inBounds(board, r, c)) return { board, hitMine: false, revealedCount: 0 };
  const center = board[r][c];
  if (!center.revealed || center.adjacent <= 0) {
    return { board, hitMine: false, revealedCount: 0 };
  }

  let flagCount = 0;
  for (const [dr, dc] of DIRS) {
    const nr = r + dr;
    const nc = c + dc;
    if (inBounds(board, nr, nc) && board[nr][nc].flagged) flagCount++;
  }
  if (flagCount !== center.adjacent) {
    return { board, hitMine: false, revealedCount: 0 };
  }

  let cur = board;
  let totalRevealed = 0;
  let hitMine = false;
  for (const [dr, dc] of DIRS) {
    const nr = r + dr;
    const nc = c + dc;
    if (!inBounds(cur, nr, nc)) continue;
    const n = cur[nr][nc];
    if (n.revealed || n.flagged) continue;
    const res = revealCell(cur, nr, nc);
    cur = res.board;
    totalRevealed += res.revealedCount;
    if (res.hitMine) hitMine = true;
  }

  return { board: cur, hitMine, revealedCount: totalRevealed };
}

export function toggleFlag(board: MineBoard, r: number, c: number): MineBoard {
  if (!inBounds(board, r, c) || board[r][c].revealed) return board;
  const next = cloneMineBoard(board);
  next[r][c].flagged = !next[r][c].flagged;
  return next;
}

export function revealAllMines(board: MineBoard): MineBoard {
  const next = cloneMineBoard(board);
  for (const row of next) {
    for (const cell of row) {
      if (cell.isMine) cell.revealed = true;
    }
  }
  return next;
}

export function countFlags(board: MineBoard): number {
  let total = 0;
  for (const row of board) {
    for (const cell of row) {
      if (cell.flagged) total++;
    }
  }
  return total;
}

export function checkMineWin(board: MineBoard): boolean {
  for (const row of board) {
    for (const cell of row) {
      if (!cell.isMine && !cell.revealed) return false;
    }
  }
  return true;
}

/**
 * Finds a guaranteed safe cell to reveal as a hint, preferring frontier cells next to numbers.
 */
export function findSafeHintCell(board: MineBoard): { r: number; c: number } | null {
  let fallback: { r: number; c: number } | null = null;
  for (let r = 0; r < board.length; r++) {
    for (let c = 0; c < board[r].length; c++) {
      const cell = board[r][c];
      if (cell.revealed || cell.isMine || cell.flagged) continue;
      if (!fallback) fallback = { r, c };
      const isFrontier = DIRS.some(([dr, dc]) => {
        const nr = r + dr;
        const nc = c + dc;
        return inBounds(board, nr, nc) && board[nr][nc].revealed && board[nr][nc].adjacent > 0;
      });
      if (isFrontier) return { r, c };
    }
  }
  return fallback;
}

export type MineFlagsPreset = 'compact' | 'classic';

export interface MineFlagsConfig {
  id: MineFlagsPreset;
  rows: number;
  cols: number;
  mines: number;
  target: number;
}

export const MINE_FLAGS_CONFIGS: Record<MineFlagsPreset, MineFlagsConfig> = {
  compact: { id: 'compact', rows: 10, cols: 10, mines: 19, target: 10 },
  classic: { id: 'classic', rows: 16, cols: 16, mines: 51, target: 26 },
};

export type MineFlagsCellState = 'hidden' | 'safe' | 'mine1' | 'mine2';

export interface MineFlagsCell {
  r: number;
  c: number;
  isMine: boolean;
  adjacent: number;
  state: MineFlagsCellState;
}

export type MineFlagsBoard = MineFlagsCell[][];

const DIRS: ReadonlyArray<readonly [number, number]> = [
  [-1, -1], [-1, 0], [-1, 1],
  [0, -1],           [0, 1],
  [1, -1],  [1, 0],  [1, 1],
];

/**
 * Deterministic Mulberry32 PRNG kept local so the offline engine stays decoupled from online modules.
 */
export function createMineFlagsRng(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function inBounds(board: MineFlagsBoard, r: number, c: number): boolean {
  return r >= 0 && r < board.length && c >= 0 && c < board[0].length;
}

export function createMineFlagsBoard(preset: MineFlagsPreset, seed: number): MineFlagsBoard {
  const cfg = MINE_FLAGS_CONFIGS[preset];
  const rng = createMineFlagsRng(seed);
  const board: MineFlagsBoard = Array.from({ length: cfg.rows }, (_, r) =>
    Array.from({ length: cfg.cols }, (_, c): MineFlagsCell => ({
      r,
      c,
      isMine: false,
      adjacent: 0,
      state: 'hidden',
    })),
  );

  const pool: Array<{ r: number; c: number }> = [];
  for (let r = 0; r < cfg.rows; r++) {
    for (let c = 0; c < cfg.cols; c++) {
      pool.push({ r, c });
    }
  }

  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    const tmp = pool[i];
    pool[i] = pool[j];
    pool[j] = tmp;
  }

  const chosen = pool.slice(0, Math.min(cfg.mines, pool.length));
  for (const pos of chosen) {
    board[pos.r][pos.c].isMine = true;
  }

  for (let r = 0; r < cfg.rows; r++) {
    for (let c = 0; c < cfg.cols; c++) {
      if (board[r][c].isMine) continue;
      let count = 0;
      for (const [dr, dc] of DIRS) {
        const nr = r + dr;
        const nc = c + dc;
        if (inBounds(board, nr, nc) && board[nr][nc].isMine) count++;
      }
      board[r][c].adjacent = count;
    }
  }

  return board;
}

export function cloneMineFlagsBoard(board: MineFlagsBoard): MineFlagsBoard {
  return board.map((row) => row.map((cell) => ({ ...cell })));
}

export interface MineFlagsClickOutcome {
  board: MineFlagsBoard;
  valid: boolean;
  hitMine: boolean;
  revealedCount: number;
}

export function applyMineFlagsClick(
  board: MineFlagsBoard,
  r: number,
  c: number,
  actor: 1 | 2,
): MineFlagsClickOutcome {
  if (!inBounds(board, r, c)) {
    return { board, valid: false, hitMine: false, revealedCount: 0 };
  }
  const target = board[r][c];
  if (target.state !== 'hidden') {
    return { board, valid: false, hitMine: false, revealedCount: 0 };
  }

  const next = cloneMineFlagsBoard(board);
  if (next[r][c].isMine) {
    next[r][c].state = actor === 1 ? 'mine1' : 'mine2';
    return { board: next, valid: true, hitMine: true, revealedCount: 1 };
  }

  let revealedCount = 0;
  const queue: Array<[number, number]> = [[r, c]];
  next[r][c].state = 'safe';
  revealedCount++;

  while (queue.length > 0) {
    const [cr, cc] = queue.shift()!;
    if (next[cr][cc].adjacent !== 0) continue;

    for (const [dr, dc] of DIRS) {
      const nr = cr + dr;
      const nc = cc + dc;
      if (!inBounds(next, nr, nc)) continue;
      const neighbor = next[nr][nc];
      if (neighbor.state !== 'hidden' || neighbor.isMine) continue;
      neighbor.state = 'safe';
      revealedCount++;
      if (neighbor.adjacent === 0) {
        queue.push([nr, nc]);
      }
    }
  }

  return { board: next, valid: true, hitMine: false, revealedCount };
}

export function emptyMineFlagsMask(preset: MineFlagsPreset): string {
  const cfg = MINE_FLAGS_CONFIGS[preset];
  return '0'.repeat(cfg.rows * cfg.cols);
}

export function encodeMineFlagsMask(board: MineFlagsBoard): string {
  let out = '';
  for (const row of board) {
    for (const cell of row) {
      if (cell.state === 'mine1') out += '1';
      else if (cell.state === 'mine2') out += '2';
      else if (cell.state === 'safe') out += '3';
      else out += '0';
    }
  }
  return out;
}

export function applyMineFlagsMask(baseBoard: MineFlagsBoard, mask: string): MineFlagsBoard {
  const next = cloneMineFlagsBoard(baseBoard);
  const cols = next[0]?.length ?? 0;
  for (let r = 0; r < next.length; r++) {
    for (let c = 0; c < cols; c++) {
      const ch = mask[r * cols + c];
      if (ch === '1') next[r][c].state = 'mine1';
      else if (ch === '2') next[r][c].state = 'mine2';
      else if (ch === '3') next[r][c].state = 'safe';
      else next[r][c].state = 'hidden';
    }
  }
  return next;
}

export function countMineFlagsScores(board: MineFlagsBoard): {
  p1: number;
  p2: number;
  minesLeft: number;
} {
  let p1 = 0;
  let p2 = 0;
  let minesLeft = 0;
  for (const row of board) {
    for (const cell of row) {
      if (cell.state === 'mine1') p1++;
      else if (cell.state === 'mine2') p2++;
      else if (cell.isMine) minesLeft++;
    }
  }
  return { p1, p2, minesLeft };
}

export interface MineFlagsReplayMove {
  row: number;
  col: number;
  hitMine: boolean;
  playerId: string;
}

export interface MineFlagsReplayResult {
  valid: boolean;
  board: MineFlagsBoard;
  mask: string;
  p1Score: number;
  p2Score: number;
}

export function replayMineFlagsMoves(
  preset: MineFlagsPreset,
  seed: number,
  moves: MineFlagsReplayMove[],
  p1Id: string,
  p2Id: string,
): MineFlagsReplayResult {
  let board = createMineFlagsBoard(preset, seed);
  let expectedActor: 1 | 2 = 1;
  let p1Score = 0;
  let p2Score = 0;

  for (const move of moves) {
    const expectedUid = expectedActor === 1 ? p1Id : p2Id;
    if (move.playerId !== expectedUid) {
      return { valid: false, board, mask: encodeMineFlagsMask(board), p1Score, p2Score };
    }
    const outcome = applyMineFlagsClick(board, move.row, move.col, expectedActor);
    if (!outcome.valid || outcome.hitMine !== move.hitMine) {
      return { valid: false, board, mask: encodeMineFlagsMask(board), p1Score, p2Score };
    }
    board = outcome.board;
    if (outcome.hitMine) {
      if (expectedActor === 1) p1Score++;
      else p2Score++;
      // Bonus turn: actor stays the same
    } else {
      expectedActor = expectedActor === 1 ? 2 : 1;
    }
  }

  return {
    valid: true,
    board,
    mask: encodeMineFlagsMask(board),
    p1Score,
    p2Score,
  };
}

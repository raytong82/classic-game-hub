export const C4_ROWS = 6;
export const C4_COLS = 7;

export type C4Disc = 0 | 1 | 2;
export type C4Difficulty = 'easy' | 'normal' | 'hard';
export type C4Board = C4Disc[][];

export interface C4WinResult {
  winner: 1 | 2 | 'draw';
  line: Array<{ r: number; c: number }>;
}

export function createC4Board(): C4Board {
  return Array.from({ length: C4_ROWS }, () => Array<C4Disc>(C4_COLS).fill(0));
}

export function encodeC4Board(board: C4Board): string {
  let out = '';
  for (let r = 0; r < C4_ROWS; r++) {
    for (let c = 0; c < C4_COLS; c++) {
      out += String(board[r]?.[c] ?? 0);
    }
  }
  return out;
}

export function decodeC4Board(flat: string): C4Board {
  const board = createC4Board();
  for (let r = 0; r < C4_ROWS; r++) {
    for (let c = 0; c < C4_COLS; c++) {
      const ch = flat[r * C4_COLS + c];
      board[r][c] = ch === '1' ? 1 : ch === '2' ? 2 : 0;
    }
  }
  return board;
}

export function getDropRow(board: C4Board, col: number): number {
  if (!Number.isInteger(col) || col < 0 || col >= C4_COLS) return -1;
  for (let r = C4_ROWS - 1; r >= 0; r--) {
    if (board[r][col] === 0) return r;
  }
  return -1;
}

export function getValidC4Columns(board: C4Board): number[] {
  const cols: number[] = [];
  for (let c = 0; c < C4_COLS; c++) {
    if (board[0][c] === 0) cols.push(c);
  }
  return cols;
}

export function applyC4Move(
  board: C4Board,
  col: number,
  disc: 1 | 2,
): { board: C4Board; row: number } | null {
  const row = getDropRow(board, col);
  if (row === -1) return null;
  const next = board.map((r) => r.slice());
  next[row][col] = disc;
  return { board: next, row };
}

const DIRS: Array<[number, number]> = [
  [0, 1],
  [1, 0],
  [1, 1],
  [1, -1],
];

export function checkC4Winner(board: C4Board): C4WinResult | null {
  for (let r = 0; r < C4_ROWS; r++) {
    for (let c = 0; c < C4_COLS; c++) {
      const disc = board[r][c];
      if (disc === 0) continue;
      for (const [dr, dc] of DIRS) {
        const line: Array<{ r: number; c: number }> = [{ r, c }];
        for (let k = 1; k < 4; k++) {
          const nr = r + dr * k;
          const nc = c + dc * k;
          if (nr < 0 || nr >= C4_ROWS || nc < 0 || nc >= C4_COLS) break;
          if (board[nr][nc] !== disc) break;
          line.push({ r: nr, c: nc });
        }
        if (line.length === 4) {
          return { winner: disc, line };
        }
      }
    }
  }
  if (getValidC4Columns(board).length === 0) {
    return { winner: 'draw', line: [] };
  }
  return null;
}

function evaluateWindow(windowCells: C4Disc[], me: 1 | 2): number {
  const opp: 1 | 2 = me === 1 ? 2 : 1;
  let myCount = 0;
  let oppCount = 0;
  let emptyCount = 0;
  for (const v of windowCells) {
    if (v === me) myCount++;
    else if (v === opp) oppCount++;
    else emptyCount++;
  }
  if (myCount === 4) return 10000;
  if (oppCount === 4) return -10000;
  if (myCount === 3 && emptyCount === 1) return 55;
  if (myCount === 2 && emptyCount === 2) return 10;
  if (oppCount === 3 && emptyCount === 1) return -80;
  if (oppCount === 2 && emptyCount === 2) return -12;
  return 0;
}

function evaluateC4Board(board: C4Board, me: 1 | 2): number {
  let score = 0;
  const centerCol = Math.floor(C4_COLS / 2);
  for (let r = 0; r < C4_ROWS; r++) {
    if (board[r][centerCol] === me) score += 6;
  }
  for (let r = 0; r < C4_ROWS; r++) {
    for (let c = 0; c <= C4_COLS - 4; c++) {
      score += evaluateWindow([board[r][c], board[r][c + 1], board[r][c + 2], board[r][c + 3]], me);
    }
  }
  for (let c = 0; c < C4_COLS; c++) {
    for (let r = 0; r <= C4_ROWS - 4; r++) {
      score += evaluateWindow([board[r][c], board[r + 1][c], board[r + 2][c], board[r + 3][c]], me);
    }
  }
  for (let r = 0; r <= C4_ROWS - 4; r++) {
    for (let c = 0; c <= C4_COLS - 4; c++) {
      score += evaluateWindow(
        [board[r][c], board[r + 1][c + 1], board[r + 2][c + 2], board[r + 3][c + 3]],
        me,
      );
      score += evaluateWindow(
        [board[r + 3][c], board[r + 2][c + 1], board[r + 1][c + 2], board[r][c + 3]],
        me,
      );
    }
  }
  return score;
}

const COL_ORDER = [3, 2, 4, 1, 5, 0, 6];

function minimax(
  board: C4Board,
  depth: number,
  alpha: number,
  beta: number,
  maximizing: boolean,
  aiDisc: 1 | 2,
): number {
  const win = checkC4Winner(board);
  if (win) {
    if (win.winner === 'draw') return 0;
    return win.winner === aiDisc ? 100000 + depth : -100000 - depth;
  }
  if (depth === 0) return evaluateC4Board(board, aiDisc);

  const actor: 1 | 2 = maximizing ? aiDisc : aiDisc === 1 ? 2 : 1;
  let best = maximizing ? -Infinity : Infinity;

  for (const col of COL_ORDER) {
    const moved = applyC4Move(board, col, actor);
    if (!moved) continue;
    const val = minimax(moved.board, depth - 1, alpha, beta, !maximizing, aiDisc);
    if (maximizing) {
      if (val > best) best = val;
      if (best > alpha) alpha = best;
    } else {
      if (val < best) best = val;
      if (best < beta) beta = best;
    }
    if (alpha >= beta) break;
  }
  return best;
}

export function chooseC4AiMove(
  board: C4Board,
  aiDisc: 1 | 2,
  difficulty: C4Difficulty,
  rng: () => number = Math.random,
): number | null {
  const valid = getValidC4Columns(board);
  if (valid.length === 0) return null;

  // Immediate win or block check on all levels >= normal
  if (difficulty !== 'easy') {
    const opp: 1 | 2 = aiDisc === 1 ? 2 : 1;
    for (const col of COL_ORDER) {
      const moved = applyC4Move(board, col, aiDisc);
      if (moved && checkC4Winner(moved.board)?.winner === aiDisc) return col;
    }
    for (const col of COL_ORDER) {
      const moved = applyC4Move(board, col, opp);
      if (moved && checkC4Winner(moved.board)?.winner === opp) return col;
    }
  } else if (rng() < 0.45) {
    return valid[Math.floor(rng() * valid.length)];
  }

  const depth = difficulty === 'easy' ? 2 : difficulty === 'normal' ? 3 : 5;
  let bestCol = valid[0];
  let bestScore = -Infinity;
  for (const col of COL_ORDER) {
    const moved = applyC4Move(board, col, aiDisc);
    if (!moved) continue;
    const score = minimax(moved.board, depth - 1, -Infinity, Infinity, false, aiDisc);
    if (score > bestScore) {
      bestScore = score;
      bestCol = col;
    }
  }
  return bestCol;
}

export interface C4ReplayMove {
  turnIndex: number;
  payload: string;
  stateAfter: string;
  playerId: string;
}

export function replayConnect4Moves(
  moves: C4ReplayMove[],
  p1Id: string,
  p2Id: string,
): { valid: boolean; board: C4Board; winner: 1 | 2 | 'draw' | null } {
  let board = createC4Board();
  for (let i = 0; i < moves.length; i++) {
    const m = moves[i];
    if (!m || m.turnIndex !== i) return { valid: false, board, winner: null };
    const expectedUid = i % 2 === 0 ? p1Id : p2Id;
    if (m.playerId !== expectedUid) return { valid: false, board, winner: null };
    const col = Number(m.payload);
    if (!Number.isInteger(col) || col < 0 || col >= C4_COLS) {
      return { valid: false, board, winner: null };
    }
    if (checkC4Winner(board) !== null) return { valid: false, board, winner: null };
    const disc: 1 | 2 = i % 2 === 0 ? 1 : 2;
    const moved = applyC4Move(board, col, disc);
    if (!moved) return { valid: false, board, winner: null };
    board = moved.board;
    if (encodeC4Board(board) !== m.stateAfter) {
      return { valid: false, board, winner: null };
    }
  }
  const win = checkC4Winner(board);
  return { valid: true, board, winner: win ? win.winner : null };
}

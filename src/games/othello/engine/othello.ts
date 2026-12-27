export const OTHELLO_SIZE = 8;

export type Disc = 1 | 2; // 1 = Black, 2 = White
export type OthelloCell = 0 | Disc;
export type OthelloBoard = OthelloCell[][];
export type OthelloDifficulty = 'easy' | 'normal' | 'hard';
export type OthelloMode = 'ai' | 'local2p';

export interface OthelloPos {
  r: number;
  c: number;
}

const DIRS: ReadonlyArray<readonly [number, number]> = [
  [-1, -1], [-1, 0], [-1, 1],
  [0, -1],           [0, 1],
  [1, -1],  [1, 0],  [1, 1],
];

const WEIGHTS: number[][] = [
  [100, -22, 12,  6,  6, 12, -22, 100],
  [-22, -45, -2, -2, -2, -2, -45, -22],
  [ 12,  -2,  6,  2,  2,  6,  -2,  12],
  [  6,  -2,  2,  1,  1,  2,  -2,   6],
  [  6,  -2,  2,  1,  1,  2,  -2,   6],
  [ 12,  -2,  6,  2,  2,  6,  -2,  12],
  [-22, -45, -2, -2, -2, -2, -45, -22],
  [100, -22, 12,  6,  6, 12, -22, 100],
];

export function createInitialOthelloBoard(): OthelloBoard {
  const board: OthelloBoard = Array.from({ length: OTHELLO_SIZE }, () =>
    Array<OthelloCell>(OTHELLO_SIZE).fill(0),
  );
  board[3][3] = 2;
  board[3][4] = 1;
  board[4][3] = 1;
  board[4][4] = 2;
  return board;
}

export function cloneOthelloBoard(board: OthelloBoard): OthelloBoard {
  return board.map((row) => row.slice());
}

function opponent(player: Disc): Disc {
  return player === 1 ? 2 : 1;
}

function inBounds(r: number, c: number): boolean {
  return r >= 0 && r < OTHELLO_SIZE && c >= 0 && c < OTHELLO_SIZE;
}

export function getFlipsForMove(board: OthelloBoard, r: number, c: number, player: Disc): OthelloPos[] {
  if (!inBounds(r, c) || board[r][c] !== 0) return [];
  const opp = opponent(player);
  const allFlips: OthelloPos[] = [];

  for (const [dr, dc] of DIRS) {
    const line: OthelloPos[] = [];
    let nr = r + dr;
    let nc = c + dc;
    while (inBounds(nr, nc) && board[nr][nc] === opp) {
      line.push({ r: nr, c: nc });
      nr += dr;
      nc += dc;
    }
    if (line.length > 0 && inBounds(nr, nc) && board[nr][nc] === player) {
      allFlips.push(...line);
    }
  }
  return allFlips;
}

export function getValidOthelloMoves(board: OthelloBoard, player: Disc): OthelloPos[] {
  const moves: OthelloPos[] = [];
  for (let r = 0; r < OTHELLO_SIZE; r++) {
    for (let c = 0; c < OTHELLO_SIZE; c++) {
      if (getFlipsForMove(board, r, c, player).length > 0) {
        moves.push({ r, c });
      }
    }
  }
  return moves;
}

export function applyOthelloMove(
  board: OthelloBoard,
  r: number,
  c: number,
  player: Disc,
): { board: OthelloBoard; flipped: OthelloPos[] } | null {
  const flipped = getFlipsForMove(board, r, c, player);
  if (flipped.length === 0) return null;
  const next = cloneOthelloBoard(board);
  next[r][c] = player;
  for (const pos of flipped) {
    next[pos.r][pos.c] = player;
  }
  return { board: next, flipped };
}

export function countDiscs(board: OthelloBoard): { black: number; white: number; empty: number } {
  let black = 0;
  let white = 0;
  let empty = 0;
  for (const row of board) {
    for (const cell of row) {
      if (cell === 1) black++;
      else if (cell === 2) white++;
      else empty++;
    }
  }
  return { black, white, empty };
}

export function isOthelloGameOver(board: OthelloBoard): boolean {
  return (
    getValidOthelloMoves(board, 1).length === 0 &&
    getValidOthelloMoves(board, 2).length === 0
  );
}

function evaluateBoard(board: OthelloBoard, player: Disc): number {
  const opp = opponent(player);
  let posScore = 0;
  const counts = countDiscs(board);
  for (let r = 0; r < OTHELLO_SIZE; r++) {
    for (let c = 0; c < OTHELLO_SIZE; c++) {
      if (board[r][c] === player) posScore += WEIGHTS[r][c];
      else if (board[r][c] === opp) posScore -= WEIGHTS[r][c];
    }
  }
  const myMob = getValidOthelloMoves(board, player).length;
  const oppMob = getValidOthelloMoves(board, opp).length;
  const endgameFactor = counts.empty <= 14 ? 8 : 0.4;
  const myDiscs = player === 1 ? counts.black : counts.white;
  const oppDiscs = player === 1 ? counts.white : counts.black;
  return posScore + (myMob - oppMob) * 6 + (myDiscs - oppDiscs) * endgameFactor;
}

function alphaBeta(
  board: OthelloBoard,
  depth: number,
  alpha: number,
  beta: number,
  toMove: Disc,
  maximizingFor: Disc,
): number {
  if (depth === 0 || isOthelloGameOver(board)) {
    return evaluateBoard(board, maximizingFor);
  }
  const moves = getValidOthelloMoves(board, toMove);
  if (moves.length === 0) {
    return alphaBeta(board, depth - 1, alpha, beta, opponent(toMove), maximizingFor);
  }

  const isMax = toMove === maximizingFor;
  let value = isMax ? -Infinity : Infinity;
  for (const m of moves) {
    const res = applyOthelloMove(board, m.r, m.c, toMove)!;
    const score = alphaBeta(res.board, depth - 1, alpha, beta, opponent(toMove), maximizingFor);
    if (isMax) {
      if (score > value) value = score;
      if (value > alpha) alpha = value;
    } else {
      if (score < value) value = score;
      if (value < beta) beta = value;
    }
    if (beta <= alpha) break;
  }
  return value;
}

export function findBestOthelloMove(
  board: OthelloBoard,
  player: Disc,
  difficulty: OthelloDifficulty,
  rng: () => number = Math.random,
): OthelloPos | null {
  const moves = getValidOthelloMoves(board, player);
  if (moves.length === 0) return null;

  if (difficulty === 'easy') {
    const weighted = moves.map((m) => ({
      m,
      s: getFlipsForMove(board, m.r, m.c, player).length + rng() * 6,
    }));
    weighted.sort((a, b) => b.s - a.s);
    return weighted[0].m;
  }

  if (difficulty === 'normal') {
    let best = moves[0];
    let bestScore = -Infinity;
    for (const m of moves) {
      const res = applyOthelloMove(board, m.r, m.c, player)!;
      const score = evaluateBoard(res.board, player);
      if (score > bestScore) {
        bestScore = score;
        best = m;
      }
    }
    return best;
  }

  // Hard: depth-3 alpha-beta search
  let best = moves[0];
  let bestScore = -Infinity;
  for (const m of moves) {
    const res = applyOthelloMove(board, m.r, m.c, player)!;
    const score = alphaBeta(res.board, 2, -Infinity, Infinity, opponent(player), player);
    if (score > bestScore) {
      bestScore = score;
      best = m;
    }
  }
  return best;
}

import { createSeededRng } from '../../../platform/rng';

export const TETRIS_COLS = 10;
export const TETRIS_ROWS = 20;

export type TetrisDifficulty = 'easy' | 'normal' | 'hard';
export type PieceType = 1 | 2 | 3 | 4 | 5 | 6 | 7; // I, O, T, S, Z, J, L

export const PIECE_COLORS: Record<PieceType, { fill: string; border: string; light: string }> = {
  1: { fill: '#06b6d4', border: '#0e7490', light: '#67e8f9' }, // I - cyan
  2: { fill: '#eab308', border: '#a16207', light: '#fef08a' }, // O - yellow
  3: { fill: '#9333ea', border: '#581c87', light: '#d8b4fe' }, // T - purple
  4: { fill: '#22c55e', border: '#15803d', light: '#86efac' }, // S - green
  5: { fill: '#ef4444', border: '#b91c1c', light: '#fca5a5' }, // Z - red
  6: { fill: '#2563eb', border: '#1e3a8a', light: '#93c5fd' }, // J - blue
  7: { fill: '#f97316', border: '#9a3412', light: '#fdba74' }, // L - orange
};

export const TETRIS_GRAVITY_MS: Record<TetrisDifficulty, number> = {
  easy: 850,
  normal: 600,
  hard: 380,
};

// Standard SRS rotation matrices (4x4 for I/O, 3x3 for T/S/Z/J/L) represented as [row, col] offsets
export const PIECE_SHAPES: Record<PieceType, Array<Array<[number, number]>>> = {
  1: [
    // I
    [[1, 0], [1, 1], [1, 2], [1, 3]],
    [[0, 2], [1, 2], [2, 2], [3, 2]],
    [[2, 0], [2, 1], [2, 2], [2, 3]],
    [[0, 1], [1, 1], [2, 1], [3, 1]],
  ],
  2: [
    // O
    [[0, 1], [0, 2], [1, 1], [1, 2]],
    [[0, 1], [0, 2], [1, 1], [1, 2]],
    [[0, 1], [0, 2], [1, 1], [1, 2]],
    [[0, 1], [0, 2], [1, 1], [1, 2]],
  ],
  3: [
    // T
    [[0, 1], [1, 0], [1, 1], [1, 2]],
    [[0, 1], [1, 1], [1, 2], [2, 1]],
    [[1, 0], [1, 1], [1, 2], [2, 1]],
    [[0, 1], [1, 0], [1, 1], [2, 1]],
  ],
  4: [
    // S
    [[0, 1], [0, 2], [1, 0], [1, 1]],
    [[0, 1], [1, 1], [1, 2], [2, 2]],
    [[1, 1], [1, 2], [2, 0], [2, 1]],
    [[0, 0], [1, 0], [1, 1], [2, 1]],
  ],
  5: [
    // Z
    [[0, 0], [0, 1], [1, 1], [1, 2]],
    [[0, 2], [1, 1], [1, 2], [2, 1]],
    [[1, 0], [1, 1], [2, 1], [2, 2]],
    [[0, 1], [1, 0], [1, 1], [2, 0]],
  ],
  6: [
    // J
    [[0, 0], [1, 0], [1, 1], [1, 2]],
    [[0, 1], [0, 2], [1, 1], [2, 1]],
    [[1, 0], [1, 1], [1, 2], [2, 2]],
    [[0, 1], [1, 1], [2, 0], [2, 1]],
  ],
  7: [
    // L
    [[0, 2], [1, 0], [1, 1], [1, 2]],
    [[0, 1], [1, 1], [2, 1], [2, 2]],
    [[1, 0], [1, 1], [1, 2], [2, 0]],
    [[0, 0], [0, 1], [1, 1], [2, 1]],
  ],
};

// SRS kicks expressed as [dRow, dCol] (dRow = -dy)
const JLSTZ_KICKS: Record<string, Array<[number, number]>> = {
  '0>1': [[0, 0], [0, -1], [-1, -1], [2, 0], [2, -1]],
  '1>0': [[0, 0], [0, 1], [1, 1], [-2, 0], [-2, 1]],
  '1>2': [[0, 0], [0, 1], [1, 1], [-2, 0], [-2, 1]],
  '2>1': [[0, 0], [0, -1], [-1, -1], [2, 0], [2, -1]],
  '2>3': [[0, 0], [0, 1], [-1, 1], [2, 0], [2, 1]],
  '3>2': [[0, 0], [0, -1], [1, -1], [-2, 0], [-2, -1]],
  '3>0': [[0, 0], [0, -1], [1, -1], [-2, 0], [-2, -1]],
  '0>3': [[0, 0], [0, 1], [-1, 1], [2, 0], [2, 1]],
};

const I_KICKS: Record<string, Array<[number, number]>> = {
  '0>1': [[0, 0], [0, -2], [0, 1], [1, -2], [-2, 1]],
  '1>0': [[0, 0], [0, 2], [0, -1], [-1, 2], [2, -1]],
  '1>2': [[0, 0], [0, -1], [0, 2], [-2, -1], [1, 2]],
  '2>1': [[0, 0], [0, 1], [0, -2], [2, 1], [-1, -2]],
  '2>3': [[0, 0], [0, 2], [0, -1], [-1, 2], [2, -1]],
  '3>2': [[0, 0], [0, -2], [0, 1], [1, -2], [-2, 1]],
  '3>0': [[0, 0], [0, 1], [0, -2], [2, 1], [-1, -2]],
  '0>3': [[0, 0], [0, -1], [0, 2], [-2, -1], [1, 2]],
};

export type TetrisBoard = Array<Array<0 | PieceType>>;

export interface ActivePiece {
  type: PieceType;
  rot: number; // 0..3
  row: number;
  col: number;
}

export interface TetrisState {
  board: TetrisBoard;
  bag: PieceType[];
  current: ActivePiece;
  next: PieceType[];
  hold: PieceType | null;
  holdUsed: boolean;
  score: number;
  lines: number;
  level: number;
  combo: number;
  maxCombo: number;
  piecesLocked: number;
  gameOver: boolean;
}

export function createEmptyTetrisBoard(): TetrisBoard {
  return Array.from({ length: TETRIS_ROWS }, () => Array<0 | PieceType>(TETRIS_COLS).fill(0));
}

export function cloneTetrisBoard(board: TetrisBoard): TetrisBoard {
  return board.map((r) => r.slice());
}

export function generateBag(rng: () => number): PieceType[] {
  const bag: PieceType[] = [1, 2, 3, 4, 5, 6, 7];
  for (let i = bag.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    const tmp = bag[i];
    bag[i] = bag[j];
    bag[j] = tmp;
  }
  return bag;
}

export function spawnColForPiece(_type: PieceType): number {
  return 3;
}

export function createSpawnPiece(type: PieceType): ActivePiece {
  return { type, rot: 0, row: 0, col: spawnColForPiece(type) };
}

export function getPieceCells(type: PieceType, rot: number, row: number, col: number): Array<[number, number]> {
  const rIdx = ((rot % 4) + 4) % 4;
  return PIECE_SHAPES[type][rIdx].map(([dr, dc]) => [row + dr, col + dc]);
}

export function canPlacePiece(board: TetrisBoard, type: PieceType, rot: number, row: number, col: number): boolean {
  const cells = getPieceCells(type, rot, row, col);
  for (const [r, c] of cells) {
    if (c < 0 || c >= TETRIS_COLS || r >= TETRIS_ROWS) return false;
    if (r >= 0 && board[r][c] !== 0) return false;
  }
  return true;
}

export function tryRotatePiece(
  board: TetrisBoard,
  piece: ActivePiece,
  dir: 1 | -1,
): ActivePiece | null {
  if (piece.type === 2) return piece; // O does not rotate visibly
  const from = ((piece.rot % 4) + 4) % 4;
  const to = (from + dir + 4) % 4;
  const table = piece.type === 1 ? I_KICKS : JLSTZ_KICKS;
  const kicks = table[`${from}>${to}`] ?? [[0, 0]];
  for (const [dr, dc] of kicks) {
    const nr = piece.row + dr;
    const nc = piece.col + dc;
    if (canPlacePiece(board, piece.type, to, nr, nc)) {
      return { ...piece, rot: to, row: nr, col: nc };
    }
  }
  return null;
}

export function getGhostRow(board: TetrisBoard, piece: ActivePiece): number {
  let r = piece.row;
  while (canPlacePiece(board, piece.type, piece.rot, r + 1, piece.col)) {
    r += 1;
  }
  return r;
}

export function lockPieceAndClear(
  board: TetrisBoard,
  piece: ActivePiece,
): { board: TetrisBoard; linesCleared: number } {
  const next = cloneTetrisBoard(board);
  for (const [r, c] of getPieceCells(piece.type, piece.rot, piece.row, piece.col)) {
    if (r >= 0 && r < TETRIS_ROWS && c >= 0 && c < TETRIS_COLS) {
      next[r][c] = piece.type;
    }
  }
  const kept = next.filter((row) => row.some((cell) => cell === 0));
  const linesCleared = TETRIS_ROWS - kept.length;
  while (kept.length < TETRIS_ROWS) {
    kept.unshift(Array<0 | PieceType>(TETRIS_COLS).fill(0));
  }
  return { board: kept, linesCleared };
}

export function scoreForLines(linesCleared: number, level: number): number {
  const base = linesCleared === 1 ? 100 : linesCleared === 2 ? 300 : linesCleared === 3 ? 500 : linesCleared >= 4 ? 800 : 0;
  return base * level;
}

export function refillQueue(bag: PieceType[], next: PieceType[], rng: () => number): { bag: PieceType[]; next: PieceType[] } {
  let curBag = bag.slice();
  const curNext = next.slice();
  while (curNext.length < 5) {
    if (curBag.length === 0) curBag = generateBag(rng);
    curNext.push(curBag.shift()!);
  }
  return { bag: curBag, next: curNext };
}

export function createInitialTetrisState(rng: () => number): TetrisState {
  const r0 = refillQueue([], [], rng);
  const first = r0.next.shift()!;
  const r1 = refillQueue(r0.bag, r0.next, rng);
  const board = createEmptyTetrisBoard();
  const current = createSpawnPiece(first);
  return {
    board,
    bag: r1.bag,
    current,
    next: r1.next,
    hold: null,
    holdUsed: false,
    score: 0,
    lines: 0,
    level: 1,
    combo: 0,
    maxCombo: 0,
    piecesLocked: 0,
    gameOver: !canPlacePiece(board, current.type, current.rot, current.row, current.col),
  };
}

export function applyHold(state: TetrisState, rng: () => number): TetrisState {
  if (state.holdUsed || state.gameOver) return state;
  if (state.hold === null) {
    const popped = state.next[0];
    const r = refillQueue(state.bag, state.next.slice(1), rng);
    const current = createSpawnPiece(popped);
    return {
      ...state,
      hold: state.current.type,
      holdUsed: true,
      current,
      bag: r.bag,
      next: r.next,
      gameOver: !canPlacePiece(state.board, current.type, current.rot, current.row, current.col),
    };
  }
  const current = createSpawnPiece(state.hold);
  return {
    ...state,
    hold: state.current.type,
    holdUsed: true,
    current,
    gameOver: !canPlacePiece(state.board, current.type, current.rot, current.row, current.col),
  };
}

export function lockCurrentPiece(state: TetrisState, piece: ActivePiece, rng: () => number): TetrisState {
  const { board, linesCleared } = lockPieceAndClear(state.board, piece);
  const nextLines = state.lines + linesCleared;
  const nextLevel = 1 + Math.floor(nextLines / 10);
  const nextCombo = linesCleared > 0 ? state.combo + 1 : 0;
  const nextMaxCombo = Math.max(state.maxCombo, nextCombo);
  const delta = scoreForLines(linesCleared, state.level) + 10; // deterministic +10 lock points
  const nextType = state.next[0];
  const refilled = refillQueue(state.bag, state.next.slice(1), rng);
  const nextPiece = createSpawnPiece(nextType);
  const gameOver = !canPlacePiece(board, nextPiece.type, nextPiece.rot, nextPiece.row, nextPiece.col);
  return {
    ...state,
    board,
    bag: refilled.bag,
    next: refilled.next,
    current: nextPiece,
    holdUsed: false,
    score: state.score + delta,
    lines: nextLines,
    level: nextLevel,
    combo: nextCombo,
    maxCombo: nextMaxCombo,
    piecesLocked: state.piecesLocked + 1,
    gameOver,
  };
}

export function isPlacementReachable(
  board: TetrisBoard,
  type: PieceType,
  targetRot: number,
  targetCol: number,
  targetRow: number,
  maxStates: number = 800,
): boolean {
  const start = createSpawnPiece(type);
  if (!canPlacePiece(board, type, start.rot, start.row, start.col)) return false;
  if (!canPlacePiece(board, type, targetRot, targetRow, targetCol)) return false;
  if (canPlacePiece(board, type, targetRot, targetRow + 1, targetCol)) return false; // must be grounded

  const normTargetRot = ((targetRot % 4) + 4) % 4;
  const key = (rot: number, r: number, c: number) => `${rot},${r},${c}`;
  const visited = new Set<string>([key(start.rot, start.row, start.col)]);
  const queue: ActivePiece[] = [start];

  while (queue.length > 0 && visited.size <= maxStates) {
    const cur = queue.shift()!;
    if (cur.rot === normTargetRot && cur.row === targetRow && cur.col === targetCol) {
      return true;
    }
    const candidates: ActivePiece[] = [];
    if (canPlacePiece(board, type, cur.rot, cur.row, cur.col - 1)) {
      candidates.push({ type, rot: cur.rot, row: cur.row, col: cur.col - 1 });
    }
    if (canPlacePiece(board, type, cur.rot, cur.row, cur.col + 1)) {
      candidates.push({ type, rot: cur.rot, row: cur.row, col: cur.col + 1 });
    }
    if (canPlacePiece(board, type, cur.rot, cur.row + 1, cur.col)) {
      candidates.push({ type, rot: cur.rot, row: cur.row + 1, col: cur.col });
    }
    const cw = tryRotatePiece(board, cur, 1);
    if (cw) candidates.push(cw);
    const ccw = tryRotatePiece(board, cur, -1);
    if (ccw) candidates.push(ccw);

    for (const next of candidates) {
      const k = key(next.rot, next.row, next.col);
      if (!visited.has(k)) {
        visited.add(k);
        if (next.rot === normTargetRot && next.row === targetRow && next.col === targetCol) {
          return true;
        }
        queue.push(next);
      }
    }
  }
  return false;
}

export function formatTetrisPayload(usedHold: boolean, rot: number, col: number, row: number): string {
  return `${usedHold ? 1 : 0}:${((rot % 4) + 4) % 4}:${col}:${row}`;
}

export function parseTetrisPayload(payload: string): { usedHold: boolean; rot: number; col: number; row: number } | null {
  const parts = payload.split(':');
  if (parts.length !== 4) return null;
  const h = Number(parts[0]);
  const rot = Number(parts[1]);
  const col = Number(parts[2]);
  const row = Number(parts[3]);
  if ((h !== 0 && h !== 1) || !Number.isInteger(rot) || rot < 0 || rot > 3) return null;
  if (!Number.isInteger(col) || col < -2 || col >= TETRIS_COLS + 2) return null;
  if (!Number.isInteger(row) || row < -2 || row >= TETRIS_ROWS + 2) return null;
  return { usedHold: h === 1, rot, col, row };
}

export function replayTetrisMoves(
  seed: number,
  moves: Array<{ uid: string; moveIndex: number; payload: string }>,
  uid: string,
): { valid: boolean; score: number; moves: number; maxCombo: number; lines: number; gameOver: boolean } {
  const mine = moves.filter((m) => m.uid === uid).sort((a, b) => a.moveIndex - b.moveIndex);
  const rng = createSeededRng(seed);
  let state = createInitialTetrisState(rng);

  for (let i = 0; i < mine.length; i++) {
    const m = mine[i];
    if (m.moveIndex !== i + 1 || state.gameOver) {
      return { valid: false, score: 0, moves: 0, maxCombo: 0, lines: 0, gameOver: state.gameOver };
    }
    const parsed = parseTetrisPayload(m.payload);
    if (!parsed) {
      return { valid: false, score: 0, moves: 0, maxCombo: 0, lines: 0, gameOver: state.gameOver };
    }
    if (parsed.usedHold) {
      state = applyHold(state, rng);
      if (state.gameOver) {
        return { valid: false, score: 0, moves: 0, maxCombo: 0, lines: 0, gameOver: true };
      }
    }
    if (!isPlacementReachable(state.board, state.current.type, parsed.rot, parsed.col, parsed.row)) {
      return { valid: false, score: 0, moves: 0, maxCombo: 0, lines: 0, gameOver: state.gameOver };
    }
    state = lockCurrentPiece(
      state,
      { type: state.current.type, rot: parsed.rot, row: parsed.row, col: parsed.col },
      rng,
    );
  }

  return {
    valid: true,
    score: state.score,
    moves: mine.length,
    maxCombo: state.maxCombo,
    lines: state.lines,
    gameOver: state.gameOver,
  };
}

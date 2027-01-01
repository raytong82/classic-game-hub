export type XiangqiColor = 'r' | 'b'; // r = Red (moves first, bottom rows 5..9), b = Black (top rows 0..4)
export type XiangqiKind = 'k' | 'a' | 'e' | 'h' | 'r' | 'c' | 'p';
export type XiangqiDifficulty = 'easy' | 'normal' | 'hard';

export interface XiangqiPiece {
  color: XiangqiColor;
  kind: XiangqiKind;
}

export interface XiangqiMove {
  from: number; // 0..89 (row*9 + col, 10 rows x 9 cols)
  to: number;
}

export interface XiangqiState {
  board: (XiangqiPiece | null)[]; // length 90
  turn: XiangqiColor;
  quietTurns: number;
}

export type XiangqiWinner = XiangqiColor | 'draw' | null;

export const XIANGQI_ROWS = 10;
export const XIANGQI_COLS = 9;

const INITIAL_XQ =
  'rheakaehr' +
  '.........' +
  '.c.....c.' +
  'p.p.p.p.p' +
  '.........' +
  '.........' +
  'P.P.P.P.P' +
  '.C.....C.' +
  '.........' +
  'RHEAKAEHR';

export function createXiangqiState(): XiangqiState {
  const board: (XiangqiPiece | null)[] = Array(90).fill(null);
  for (let i = 0; i < 90; i++) {
    const ch = INITIAL_XQ[i];
    if (ch === '.') continue;
    board[i] = {
      color: ch === ch.toUpperCase() ? 'r' : 'b',
      kind: ch.toLowerCase() as XiangqiKind,
    };
  }
  return { board, turn: 'r', quietTurns: 0 };
}

export function serializeXiangqiState(s: XiangqiState): string {
  let cells = '';
  for (let i = 0; i < 90; i++) {
    const p = s.board[i];
    if (!p) cells += '.';
    else cells += p.color === 'r' ? p.kind.toUpperCase() : p.kind;
  }
  return `${cells}|${s.turn}|${s.quietTurns}`;
}

export function deserializeXiangqiState(raw: string): XiangqiState | null {
  const parts = raw.split('|');
  if (parts.length !== 3) return null;
  const [cells, turn, qStr] = parts;
  if (cells.length !== 90 || (turn !== 'r' && turn !== 'b')) return null;
  const quietTurns = Number(qStr);
  if (!Number.isInteger(quietTurns) || quietTurns < 0) return null;
  const board: (XiangqiPiece | null)[] = Array(90).fill(null);
  for (let i = 0; i < 90; i++) {
    const ch = cells[i];
    if (ch === '.') continue;
    const lower = ch.toLowerCase();
    if (!'kaehrcp'.includes(lower)) return null;
    board[i] = { color: ch === ch.toUpperCase() ? 'r' : 'b', kind: lower as XiangqiKind };
  }
  return { board, turn, quietTurns };
}

function inBoard(r: number, c: number): boolean {
  return r >= 0 && r < 10 && c >= 0 && c < 9;
}

function inPalace(r: number, c: number, color: XiangqiColor): boolean {
  if (c < 3 || c > 5) return false;
  return color === 'r' ? r >= 7 && r <= 9 : r >= 0 && r <= 2;
}

export function findXiangqiGeneral(board: (XiangqiPiece | null)[], color: XiangqiColor): number {
  for (let i = 0; i < 90; i++) {
    const p = board[i];
    if (p && p.color === color && p.kind === 'k') return i;
  }
  return -1;
}

function generalsFacing(board: (XiangqiPiece | null)[]): boolean {
  const rk = findXiangqiGeneral(board, 'r');
  const bk = findXiangqiGeneral(board, 'b');
  if (rk === -1 || bk === -1) return false;
  const rc = rk % 9;
  const bc = bk % 9;
  if (rc !== bc) return false;
  const rr = Math.floor(rk / 9);
  const br = Math.floor(bk / 9);
  for (let r = br + 1; r < rr; r++) {
    if (board[r * 9 + rc]) return false;
  }
  return true;
}

function generatePseudoMovesForColor(board: (XiangqiPiece | null)[], color: XiangqiColor): XiangqiMove[] {
  const moves: XiangqiMove[] = [];
  for (let sq = 0; sq < 90; sq++) {
    const p = board[sq];
    if (!p || p.color !== color) continue;
    const r = Math.floor(sq / 9);
    const c = sq % 9;
    const pushIfOk = (nr: number, nc: number) => {
      if (!inBoard(nr, nc)) return;
      const to = nr * 9 + nc;
      const t = board[to];
      if (!t || t.color !== color) moves.push({ from: sq, to });
    };

    if (p.kind === 'k') {
      for (const [dr, dc] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) {
        if (inPalace(r + dr, c + dc, color)) pushIfOk(r + dr, c + dc);
      }
    } else if (p.kind === 'a') {
      for (const [dr, dc] of [[-1, -1], [-1, 1], [1, -1], [1, 1]]) {
        if (inPalace(r + dr, c + dc, color)) pushIfOk(r + dr, c + dc);
      }
    } else if (p.kind === 'e') {
      for (const [dr, dc] of [[-2, -2], [-2, 2], [2, -2], [2, 2]]) {
        const nr = r + dr;
        const nc = c + dc;
        if (!inBoard(nr, nc)) continue;
        if (color === 'r' && nr < 5) continue;
        if (color === 'b' && nr > 4) continue;
        const eyeR = r + dr / 2;
        const eyeC = c + dc / 2;
        if (board[eyeR * 9 + eyeC]) continue;
        pushIfOk(nr, nc);
      }
    } else if (p.kind === 'h') {
      const steps: Array<[number, number, number, number]> = [
        [-1, 0, -2, -1], [-1, 0, -2, 1],
        [1, 0, 2, -1], [1, 0, 2, 1],
        [0, -1, -1, -2], [0, -1, 1, -2],
        [0, 1, -1, 2], [0, 1, 1, 2],
      ];
      for (const [lr, lc, dr, dc] of steps) {
        const legR = r + lr;
        const legC = c + lc;
        if (!inBoard(legR, legC) || board[legR * 9 + legC]) continue;
        pushIfOk(r + dr, c + dc);
      }
    } else if (p.kind === 'r') {
      for (const [dr, dc] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) {
        let nr = r + dr;
        let nc = c + dc;
        while (inBoard(nr, nc)) {
          const to = nr * 9 + nc;
          const t = board[to];
          if (!t) {
            moves.push({ from: sq, to });
          } else {
            if (t.color !== color) moves.push({ from: sq, to });
            break;
          }
          nr += dr;
          nc += dc;
        }
      }
    } else if (p.kind === 'c') {
      for (const [dr, dc] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) {
        let nr = r + dr;
        let nc = c + dc;
        let jumped = false;
        while (inBoard(nr, nc)) {
          const to = nr * 9 + nc;
          const t = board[to];
          if (!jumped) {
            if (!t) moves.push({ from: sq, to });
            else jumped = true;
          } else if (t) {
            if (t.color !== color) moves.push({ from: sq, to });
            break;
          }
          nr += dr;
          nc += dc;
        }
      }
    } else if (p.kind === 'p') {
      const forward = color === 'r' ? -1 : 1;
      pushIfOk(r + forward, c);
      const crossedRiver = color === 'r' ? r <= 4 : r >= 5;
      if (crossedRiver) {
        pushIfOk(r, c - 1);
        pushIfOk(r, c + 1);
      }
    }
  }
  return moves;
}

export function isXiangqiInCheck(board: (XiangqiPiece | null)[], color: XiangqiColor): boolean {
  if (generalsFacing(board)) return true;
  const kSq = findXiangqiGeneral(board, color);
  if (kSq === -1) return true;
  const opp: XiangqiColor = color === 'r' ? 'b' : 'r';
  const oppMoves = generatePseudoMovesForColor(board, opp);
  return oppMoves.some((m) => m.to === kSq);
}

function applyUncheckedXq(state: XiangqiState, move: XiangqiMove): XiangqiState {
  const board = state.board.slice();
  const captured = board[move.to] !== null;
  board[move.to] = board[move.from];
  board[move.from] = null;
  return {
    board,
    turn: state.turn === 'r' ? 'b' : 'r',
    quietTurns: captured ? 0 : state.quietTurns + 1,
  };
}

export function getLegalXiangqiMoves(state: XiangqiState): XiangqiMove[] {
  const pseudo = generatePseudoMovesForColor(state.board, state.turn);
  return pseudo.filter((m) => {
    const next = applyUncheckedXq(state, m);
    return !isXiangqiInCheck(next.board, state.turn);
  });
}

export function applyXiangqiMove(state: XiangqiState, move: XiangqiMove): XiangqiState | null {
  const legal = getLegalXiangqiMoves(state);
  if (!legal.some((m) => m.from === move.from && m.to === move.to)) return null;
  return applyUncheckedXq(state, move);
}

export function getXiangqiWinner(state: XiangqiState): XiangqiWinner {
  if (state.quietTurns >= 100) return 'draw';
  const legal = getLegalXiangqiMoves(state);
  if (legal.length === 0) {
    // In Xiangqi, both checkmate AND stalemate lose for the player with no legal moves!
    return state.turn === 'r' ? 'b' : 'r';
  }
  return null;
}

export function encodeXiangqiMove(move: XiangqiMove): string {
  return `${move.from}-${move.to}`;
}

export function decodeXiangqiMove(payload: string): XiangqiMove | null {
  const parts = payload.split('-');
  if (parts.length !== 2) return null;
  const from = Number(parts[0]);
  const to = Number(parts[1]);
  if (!Number.isInteger(from) || !Number.isInteger(to) || from < 0 || from > 89 || to < 0 || to > 89) return null;
  return { from, to };
}

const XQ_VAL: Record<XiangqiKind, number> = {
  k: 10000,
  r: 900,
  c: 450,
  h: 400,
  e: 200,
  a: 200,
  p: 100,
};

function evaluateXiangqi(state: XiangqiState): number {
  let score = 0;
  for (let i = 0; i < 90; i++) {
    const p = state.board[i];
    if (!p) continue;
    const r = Math.floor(i / 9);
    let val = XQ_VAL[p.kind];
    if (p.kind === 'p') {
      const crossed = p.color === 'r' ? r <= 4 : r >= 5;
      if (crossed) val += 100;
    }
    score += p.color === 'r' ? val : -val;
  }
  return score;
}

function minimaxXq(state: XiangqiState, depth: number, alpha: number, beta: number, max: boolean): number {
  const win = getXiangqiWinner(state);
  if (win === 'r') return 100000 + depth;
  if (win === 'b') return -100000 - depth;
  if (win === 'draw') return 0;
  if (depth === 0) return evaluateXiangqi(state);

  const moves = getLegalXiangqiMoves(state);
  moves.sort((a, b) => (state.board[b.to] ? 1 : 0) - (state.board[a.to] ? 1 : 0));

  if (max) {
    let best = -Infinity;
    for (const m of moves) {
      best = Math.max(best, minimaxXq(applyUncheckedXq(state, m), depth - 1, alpha, beta, false));
      alpha = Math.max(alpha, best);
      if (beta <= alpha) break;
    }
    return best;
  }
  let best = Infinity;
  for (const m of moves) {
    best = Math.min(best, minimaxXq(applyUncheckedXq(state, m), depth - 1, alpha, beta, true));
    beta = Math.min(beta, best);
    if (beta <= alpha) break;
  }
  return best;
}

export function chooseXiangqiAiMove(state: XiangqiState, difficulty: XiangqiDifficulty): XiangqiMove | null {
  const moves = getLegalXiangqiMoves(state);
  if (moves.length === 0) return null;
  if (difficulty === 'easy') {
    const caps = moves.filter((m) => Boolean(state.board[m.to]));
    if (caps.length > 0 && Math.random() < 0.55) return caps[Math.floor(Math.random() * caps.length)];
    return moves[Math.floor(Math.random() * moves.length)];
  }
  const depth = difficulty === 'normal' ? 2 : 3;
  const max = state.turn === 'r';
  let bestMove = moves[0];
  let bestVal = max ? -Infinity : Infinity;
  for (const m of moves) {
    const val = minimaxXq(applyUncheckedXq(state, m), depth - 1, -Infinity, Infinity, !max);
    if (max ? val > bestVal : val < bestVal) {
      bestVal = val;
      bestMove = m;
    }
  }
  return bestMove;
}

export const XIANGQI_LABELS: Record<XiangqiColor, Record<XiangqiKind, string>> = {
  r: { k: '帥', a: '仕', e: '相', h: '傌', r: '俥', c: '炮', p: '兵' },
  b: { k: '將', a: '士', e: '象', h: '馬', r: '車', c: '包', p: '卒' },
};

export type ChessColor = 'w' | 'b';
export type ChessPieceKind = 'p' | 'n' | 'b' | 'r' | 'q' | 'k';
export type ChessDifficulty = 'easy' | 'normal' | 'hard';

export interface ChessPiece {
  color: ChessColor;
  kind: ChessPieceKind;
}

export interface ChessMove {
  from: number; // 0..63 (row*8 + col, row 0 = rank 8 black back rank)
  to: number;
  promo?: 'q' | 'r' | 'b' | 'n';
}

export interface ChessState {
  board: (ChessPiece | null)[]; // length 64
  turn: ChessColor;
  castling: string; // subset of 'KQkq' or '-'
  ep: number; // en passant target square 0..63 or -1
  halfmove: number;
  fullmove: number;
}

export type ChessWinner = ChessColor | 'draw' | null;

const INITIAL_BOARD_STR = 'rnbqkbnrpppppppp................................PPPPPPPPRNBQKBNR';

export function createChessState(): ChessState {
  const board: (ChessPiece | null)[] = Array(64).fill(null);
  for (let i = 0; i < 64; i++) {
    const ch = INITIAL_BOARD_STR[i];
    if (ch !== '.') {
      const color: ChessColor = ch === ch.toUpperCase() ? 'w' : 'b';
      board[i] = { color, kind: ch.toLowerCase() as ChessPieceKind };
    }
  }
  return { board, turn: 'w', castling: 'KQkq', ep: -1, halfmove: 0, fullmove: 1 };
}

export function serializeChessState(s: ChessState): string {
  let cells = '';
  for (let i = 0; i < 64; i++) {
    const p = s.board[i];
    if (!p) cells += '.';
    else cells += p.color === 'w' ? p.kind.toUpperCase() : p.kind;
  }
  return `${cells}|${s.turn}|${s.castling || '-'}|${s.ep}|${s.halfmove}|${s.fullmove}`;
}

export function deserializeChessState(raw: string): ChessState | null {
  const parts = raw.split('|');
  if (parts.length !== 6) return null;
  const [cells, turn, castling, epStr, halfStr, fullStr] = parts;
  if (cells.length !== 64 || (turn !== 'w' && turn !== 'b')) return null;
  const ep = Number(epStr);
  const halfmove = Number(halfStr);
  const fullmove = Number(fullStr);
  if (!Number.isInteger(ep) || ep < -1 || ep > 63) return null;
  if (!Number.isInteger(halfmove) || halfmove < 0 || !Number.isInteger(fullmove) || fullmove < 1) return null;
  const board: (ChessPiece | null)[] = Array(64).fill(null);
  for (let i = 0; i < 64; i++) {
    const ch = cells[i];
    if (ch === '.') continue;
    const lower = ch.toLowerCase();
    if (!'pnbrqk'.includes(lower)) return null;
    board[i] = { color: ch === ch.toUpperCase() ? 'w' : 'b', kind: lower as ChessPieceKind };
  }
  return { board, turn, castling: castling === '-' ? '' : castling, ep, halfmove, fullmove };
}

function inBounds(r: number, c: number): boolean {
  return r >= 0 && r < 8 && c >= 0 && c < 8;
}

export function isSquareAttacked(board: (ChessPiece | null)[], sq: number, byColor: ChessColor): boolean {
  const r = Math.floor(sq / 8);
  const c = sq % 8;

  // Pawn attacks
  const pawnRow = byColor === 'w' ? r + 1 : r - 1;
  for (const dc of [-1, 1]) {
    if (inBounds(pawnRow, c + dc)) {
      const p = board[pawnRow * 8 + (c + dc)];
      if (p && p.color === byColor && p.kind === 'p') return true;
    }
  }

  // Knight attacks
  const kMoves = [[-2, -1], [-2, 1], [-1, -2], [-1, 2], [1, -2], [1, 2], [2, -1], [2, 1]];
  for (const [dr, dc] of kMoves) {
    if (inBounds(r + dr, c + dc)) {
      const p = board[(r + dr) * 8 + (c + dc)];
      if (p && p.color === byColor && p.kind === 'n') return true;
    }
  }

  // King attacks
  for (let dr = -1; dr <= 1; dr++) {
    for (let dc = -1; dc <= 1; dc++) {
      if (dr === 0 && dc === 0) continue;
      if (inBounds(r + dr, c + dc)) {
        const p = board[(r + dr) * 8 + (c + dc)];
        if (p && p.color === byColor && p.kind === 'k') return true;
      }
    }
  }

  // Orthogonal rays (rook/queen)
  for (const [dr, dc] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) {
    let nr = r + dr;
    let nc = c + dc;
    while (inBounds(nr, nc)) {
      const p = board[nr * 8 + nc];
      if (p) {
        if (p.color === byColor && (p.kind === 'r' || p.kind === 'q')) return true;
        break;
      }
      nr += dr;
      nc += dc;
    }
  }

  // Diagonal rays (bishop/queen)
  for (const [dr, dc] of [[-1, -1], [-1, 1], [1, -1], [1, 1]]) {
    let nr = r + dr;
    let nc = c + dc;
    while (inBounds(nr, nc)) {
      const p = board[nr * 8 + nc];
      if (p) {
        if (p.color === byColor && (p.kind === 'b' || p.kind === 'q')) return true;
        break;
      }
      nr += dr;
      nc += dc;
    }
  }
  return false;
}

export function findKingSquare(board: (ChessPiece | null)[], color: ChessColor): number {
  for (let i = 0; i < 64; i++) {
    const p = board[i];
    if (p && p.color === color && p.kind === 'k') return i;
  }
  return -1;
}

export function isInCheck(board: (ChessPiece | null)[], color: ChessColor): boolean {
  const kingSq = findKingSquare(board, color);
  if (kingSq === -1) return false;
  return isSquareAttacked(board, kingSq, color === 'w' ? 'b' : 'w');
}

function applyUnchecked(state: ChessState, move: ChessMove): ChessState {
  const board = state.board.slice();
  const piece = board[move.from]!;
  const target = board[move.to];
  const opp: ChessColor = piece.color === 'w' ? 'b' : 'w';

  board[move.from] = null;
  let newEp = -1;
  let resetHalf = piece.kind === 'p' || target !== null;

  // En passant capture
  if (piece.kind === 'p' && move.to === state.ep && !target) {
    const capSq = piece.color === 'w' ? move.to + 8 : move.to - 8;
    board[capSq] = null;
    resetHalf = true;
  }

  // Double pawn push sets ep
  if (piece.kind === 'p' && Math.abs(move.to - move.from) === 16) {
    newEp = (move.from + move.to) / 2;
  }

  // Castling rook move
  if (piece.kind === 'k' && Math.abs(move.to - move.from) === 2) {
    if (move.to === 62) { board[63] = null; board[61] = { color: 'w', kind: 'r' }; }
    else if (move.to === 58) { board[56] = null; board[59] = { color: 'w', kind: 'r' }; }
    else if (move.to === 6) { board[7] = null; board[5] = { color: 'b', kind: 'r' }; }
    else if (move.to === 2) { board[0] = null; board[3] = { color: 'b', kind: 'r' }; }
  }

  const toRow = Math.floor(move.to / 8);
  const promotedKind: ChessPieceKind =
    piece.kind === 'p' && (toRow === 0 || toRow === 7) ? (move.promo ?? 'q') : piece.kind;
  board[move.to] = { color: piece.color, kind: promotedKind };

  let castling = state.castling;
  if (piece.kind === 'k') {
    castling = piece.color === 'w' ? castling.replace(/[KQ]/g, '') : castling.replace(/[kq]/g, '');
  }
  if (move.from === 63 || move.to === 63) castling = castling.replace('K', '');
  if (move.from === 56 || move.to === 56) castling = castling.replace('Q', '');
  if (move.from === 7 || move.to === 7) castling = castling.replace('k', '');
  if (move.from === 0 || move.to === 0) castling = castling.replace('q', '');

  return {
    board,
    turn: opp,
    castling,
    ep: newEp,
    halfmove: resetHalf ? 0 : state.halfmove + 1,
    fullmove: piece.color === 'b' ? state.fullmove + 1 : state.fullmove,
  };
}

export function getLegalChessMoves(state: ChessState): ChessMove[] {
  const { board, turn, castling, ep } = state;
  const opp: ChessColor = turn === 'w' ? 'b' : 'w';
  const pseudo: ChessMove[] = [];

  for (let sq = 0; sq < 64; sq++) {
    const p = board[sq];
    if (!p || p.color !== turn) continue;
    const r = Math.floor(sq / 8);
    const c = sq % 8;

    if (p.kind === 'p') {
      const dir = turn === 'w' ? -1 : 1;
      const startRow = turn === 'w' ? 6 : 1;
      const promoRow = turn === 'w' ? 0 : 7;
      const pushR = r + dir;
      if (inBounds(pushR, c) && !board[pushR * 8 + c]) {
        const to = pushR * 8 + c;
        if (pushR === promoRow) {
          for (const promo of ['q', 'r', 'b', 'n'] as const) pseudo.push({ from: sq, to, promo });
        } else {
          pseudo.push({ from: sq, to });
          const dblR = r + dir * 2;
          if (r === startRow && !board[dblR * 8 + c]) {
            pseudo.push({ from: sq, to: dblR * 8 + c });
          }
        }
      }
      for (const dc of [-1, 1]) {
        const nr = r + dir;
        const nc = c + dc;
        if (!inBounds(nr, nc)) continue;
        const to = nr * 8 + nc;
        const target = board[to];
        if ((target && target.color === opp) || to === ep) {
          if (nr === promoRow) {
            for (const promo of ['q', 'r', 'b', 'n'] as const) pseudo.push({ from: sq, to, promo });
          } else {
            pseudo.push({ from: sq, to });
          }
        }
      }
    } else if (p.kind === 'n') {
      for (const [dr, dc] of [[-2, -1], [-2, 1], [-1, -2], [-1, 2], [1, -2], [1, 2], [2, -1], [2, 1]]) {
        if (!inBounds(r + dr, c + dc)) continue;
        const to = (r + dr) * 8 + (c + dc);
        if (!board[to] || board[to]!.color === opp) pseudo.push({ from: sq, to });
      }
    } else if (p.kind === 'k') {
      for (let dr = -1; dr <= 1; dr++) {
        for (let dc = -1; dc <= 1; dc++) {
          if (dr === 0 && dc === 0) continue;
          if (!inBounds(r + dr, c + dc)) continue;
          const to = (r + dr) * 8 + (c + dc);
          if (!board[to] || board[to]!.color === opp) pseudo.push({ from: sq, to });
        }
      }
      // Castling
      if (!isInCheck(board, turn)) {
        if (turn === 'w' && sq === 60) {
          if (castling.includes('K') && !board[61] && !board[62] && !isSquareAttacked(board, 61, 'b') && !isSquareAttacked(board, 62, 'b')) {
            pseudo.push({ from: 60, to: 62 });
          }
          if (castling.includes('Q') && !board[59] && !board[58] && !board[57] && !isSquareAttacked(board, 59, 'b') && !isSquareAttacked(board, 58, 'b')) {
            pseudo.push({ from: 60, to: 58 });
          }
        } else if (turn === 'b' && sq === 4) {
          if (castling.includes('k') && !board[5] && !board[6] && !isSquareAttacked(board, 5, 'w') && !isSquareAttacked(board, 6, 'w')) {
            pseudo.push({ from: 4, to: 6 });
          }
          if (castling.includes('q') && !board[3] && !board[2] && !board[1] && !isSquareAttacked(board, 3, 'w') && !isSquareAttacked(board, 2, 'w')) {
            pseudo.push({ from: 4, to: 2 });
          }
        }
      }
    } else {
      const dirs: number[][] = [];
      if (p.kind === 'r' || p.kind === 'q') dirs.push([-1, 0], [1, 0], [0, -1], [0, 1]);
      if (p.kind === 'b' || p.kind === 'q') dirs.push([-1, -1], [-1, 1], [1, -1], [1, 1]);
      for (const [dr, dc] of dirs) {
        let nr = r + dr;
        let nc = c + dc;
        while (inBounds(nr, nc)) {
          const to = nr * 8 + nc;
          const t = board[to];
          if (!t) {
            pseudo.push({ from: sq, to });
          } else {
            if (t.color === opp) pseudo.push({ from: sq, to });
            break;
          }
          nr += dr;
          nc += dc;
        }
      }
    }
  }

  return pseudo.filter((m) => {
    const next = applyUnchecked(state, m);
    return !isInCheck(next.board, turn);
  });
}

export function applyChessMove(state: ChessState, move: ChessMove): ChessState | null {
  const legal = getLegalChessMoves(state);
  const found = legal.find(
    (m) => m.from === move.from && m.to === move.to && (m.promo ?? 'q') === (move.promo ?? 'q'),
  );
  if (!found) return null;
  return applyUnchecked(state, found);
}

function hasInsufficientMaterial(board: (ChessPiece | null)[]): boolean {
  const minors: ChessPiece[] = [];
  for (const p of board) {
    if (!p || p.kind === 'k') continue;
    if (p.kind === 'p' || p.kind === 'r' || p.kind === 'q') return false;
    minors.push(p);
  }
  return minors.length <= 1;
}

export function getChessWinner(state: ChessState): ChessWinner {
  if (state.halfmove >= 100 || hasInsufficientMaterial(state.board)) return 'draw';
  const legal = getLegalChessMoves(state);
  if (legal.length > 0) return null;
  if (isInCheck(state.board, state.turn)) return state.turn === 'w' ? 'b' : 'w';
  return 'draw';
}

export function encodeChessMove(move: ChessMove): string {
  return `${move.from}-${move.to}${move.promo ? `-${move.promo}` : ''}`;
}

export function decodeChessMove(payload: string): ChessMove | null {
  const parts = payload.split('-');
  if (parts.length < 2 || parts.length > 3) return null;
  const from = Number(parts[0]);
  const to = Number(parts[1]);
  if (!Number.isInteger(from) || !Number.isInteger(to) || from < 0 || from > 63 || to < 0 || to > 63) return null;
  const promo = parts[2] as 'q' | 'r' | 'b' | 'n' | undefined;
  if (promo && !['q', 'r', 'b', 'n'].includes(promo)) return null;
  return promo ? { from, to, promo } : { from, to };
}

const PIECE_VAL: Record<ChessPieceKind, number> = {
  p: 100,
  n: 320,
  b: 330,
  r: 500,
  q: 900,
  k: 20000,
};

function evaluateChessBoard(state: ChessState): number {
  let score = 0;
  for (let i = 0; i < 64; i++) {
    const p = state.board[i];
    if (!p) continue;
    const r = Math.floor(i / 8);
    const c = i % 8;
    const centerBonus = (3.5 - Math.abs(3.5 - r)) * 4 + (3.5 - Math.abs(3.5 - c)) * 4;
    const val = PIECE_VAL[p.kind] + (p.kind === 'k' ? 0 : centerBonus);
    score += p.color === 'w' ? val : -val;
  }
  return score;
}

function minimaxChess(
  state: ChessState,
  depth: number,
  alpha: number,
  beta: number,
  maximizing: boolean,
): number {
  const win = getChessWinner(state);
  if (win === 'w') return 100000 + depth;
  if (win === 'b') return -100000 - depth;
  if (win === 'draw') return 0;
  if (depth === 0) return evaluateChessBoard(state);

  const moves = getLegalChessMoves(state);
  // Order captures first for faster alpha-beta cutoffs
  moves.sort((a, b) => (state.board[b.to] ? 1 : 0) - (state.board[a.to] ? 1 : 0));

  if (maximizing) {
    let best = -Infinity;
    for (const m of moves) {
      const next = applyUnchecked(state, m);
      best = Math.max(best, minimaxChess(next, depth - 1, alpha, beta, false));
      alpha = Math.max(alpha, best);
      if (beta <= alpha) break;
    }
    return best;
  } else {
    let best = Infinity;
    for (const m of moves) {
      const next = applyUnchecked(state, m);
      best = Math.min(best, minimaxChess(next, depth - 1, alpha, beta, true));
      beta = Math.min(beta, best);
      if (beta <= alpha) break;
    }
    return best;
  }
}

export function chooseChessAiMove(state: ChessState, difficulty: ChessDifficulty): ChessMove | null {
  const moves = getLegalChessMoves(state);
  if (moves.length === 0) return null;
  if (difficulty === 'easy') {
    const captures = moves.filter((m) => Boolean(state.board[m.to]));
    if (captures.length > 0 && Math.random() < 0.6) {
      return captures[Math.floor(Math.random() * captures.length)];
    }
    return moves[Math.floor(Math.random() * moves.length)];
  }
  const depth = difficulty === 'normal' ? 2 : 3;
  const maximizing = state.turn === 'w';
  let bestMove = moves[0];
  let bestVal = maximizing ? -Infinity : Infinity;
  for (const m of moves) {
    const next = applyUnchecked(state, m);
    const val = minimaxChess(next, depth - 1, -Infinity, Infinity, !maximizing);
    if (maximizing ? val > bestVal : val < bestVal) {
      bestVal = val;
      bestMove = m;
    }
  }
  return bestMove;
}

export const CHESS_GLYPHS: Record<ChessColor, Record<ChessPieceKind, string>> = {
  w: { k: '♔', q: '♕', r: '♖', b: '♗', n: '♘', p: '♙' },
  b: { k: '♚', q: '♛', r: '♜', b: '♝', n: '♞', p: '♟' },
};

export type CheckersPlayer = 1 | 2; // 1 = Red (moves up), 2 = Black (moves down)
export type CheckersCell = 0 | 1 | 2 | 3 | 4; // 1=r, 2=b, 3=R king, 4=B king
export type CheckersDifficulty = 'easy' | 'normal' | 'hard';

export interface CheckersPos {
  r: number;
  c: number;
}

export interface CheckersTurn {
  path: CheckersPos[]; // [start, step1, step2, ...]
  captures: CheckersPos[];
}

export interface CheckersState {
  board: CheckersCell[][]; // 8x8
  quietTurns: number; // draw at 40 quiet turns
}

export const CHECKERS_SIZE = 8;

export function ownerOf(cell: CheckersCell): 0 | CheckersPlayer {
  if (cell === 1 || cell === 3) return 1;
  if (cell === 2 || cell === 4) return 2;
  return 0;
}

export function isKing(cell: CheckersCell): boolean {
  return cell === 3 || cell === 4;
}

export function createCheckersState(): CheckersState {
  const board: CheckersCell[][] = Array.from({ length: 8 }, () => Array<CheckersCell>(8).fill(0));
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      if ((r + c) % 2 === 1) {
        if (r < 3) board[r][c] = 2;
        else if (r > 4) board[r][c] = 1;
      }
    }
  }
  return { board, quietTurns: 0 };
}

export function encodeCheckersState(state: CheckersState): string {
  return `${state.board.map((row) => row.join('')).join('')}|${state.quietTurns}`;
}

export function decodeCheckersState(raw: string): CheckersState {
  const [flat = '', qStr = '0'] = raw.split('|');
  const board: CheckersCell[][] = Array.from({ length: 8 }, (_, r) =>
    Array.from({ length: 8 }, (_, c): CheckersCell => {
      const ch = flat[r * 8 + c];
      return ch === '1' ? 1 : ch === '2' ? 2 : ch === '3' ? 3 : ch === '4' ? 4 : 0;
    }),
  );
  return { board, quietTurns: Math.max(0, Number(qStr) || 0) };
}

function moveDirs(cell: CheckersCell): Array<[number, number]> {
  if (cell === 3 || cell === 4) return [[-1, -1], [-1, 1], [1, -1], [1, 1]];
  if (cell === 1) return [[-1, -1], [-1, 1]];
  if (cell === 2) return [[1, -1], [1, 1]];
  return [];
}

function findCapturesFrom(
  board: CheckersCell[][],
  r: number,
  c: number,
  cell: CheckersCell,
  player: CheckersPlayer,
  pathSoFar: CheckersPos[],
  capturedSoFar: CheckersPos[],
): CheckersTurn[] {
  const results: CheckersTurn[] = [];
  for (const [dr, dc] of moveDirs(cell)) {
    const mr = r + dr;
    const mc = c + dc;
    const lr = r + dr * 2;
    const lc = c + dc * 2;
    if (lr < 0 || lr >= 8 || lc < 0 || lc >= 8) continue;
    const midOwner = ownerOf(board[mr][mc]);
    if (midOwner === 0 || midOwner === player || board[lr][lc] !== 0) continue;

    const cloned = board.map((row) => row.slice());
    cloned[r][c] = 0;
    cloned[mr][mc] = 0;
    let landed = cell;
    const promoted = (player === 1 && lr === 0 && cell === 1) || (player === 2 && lr === 7 && cell === 2);
    if (promoted) landed = player === 1 ? 3 : 4;
    cloned[lr][lc] = landed;

    const nextPath = [...pathSoFar, { r: lr, c: lc }];
    const nextCap = [...capturedSoFar, { r: mr, c: mc }];

    // Official rule: promotion ends the multi-jump turn immediately
    const further = promoted ? [] : findCapturesFrom(cloned, lr, lc, landed, player, nextPath, nextCap);
    if (further.length > 0) {
      results.push(...further);
    } else {
      results.push({ path: nextPath, captures: nextCap });
    }
  }
  return results;
}

export function getLegalCheckersTurns(state: CheckersState, player: CheckersPlayer): CheckersTurn[] {
  const captures: CheckersTurn[] = [];
  const simples: CheckersTurn[] = [];
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const cell = state.board[r][c];
      if (ownerOf(cell) !== player) continue;
      const caps = findCapturesFrom(state.board, r, c, cell, player, [{ r, c }], []);
      if (caps.length > 0) {
        captures.push(...caps);
      } else {
        for (const [dr, dc] of moveDirs(cell)) {
          const nr = r + dr;
          const nc = c + dc;
          if (nr < 0 || nr >= 8 || nc < 0 || nc >= 8) continue;
          if (state.board[nr][nc] === 0) {
            simples.push({ path: [{ r, c }, { r: nr, c: nc }], captures: [] });
          }
        }
      }
    }
  }
  return captures.length > 0 ? captures : simples;
}

export function applyCheckersTurn(
  state: CheckersState,
  turn: CheckersTurn,
  player: CheckersPlayer,
): CheckersState | null {
  const legal = getLegalCheckersTurns(state, player);
  const key = formatCheckersTurn(turn);
  const matched = legal.find((t) => formatCheckersTurn(t) === key);
  if (!matched) return null;

  const board = state.board.map((row) => row.slice());
  const start = matched.path[0];
  const end = matched.path[matched.path.length - 1];
  let piece = board[start.r][start.c];
  board[start.r][start.c] = 0;
  for (const cap of matched.captures) board[cap.r][cap.c] = 0;
  const promoted = (player === 1 && end.r === 0 && piece === 1) || (player === 2 && end.r === 7 && piece === 2);
  if (promoted) piece = player === 1 ? 3 : 4;
  board[end.r][end.c] = piece;
  const isQuiet = matched.captures.length === 0 && !isKing(state.board[start.r][start.c]) && !promoted
    ? false
    : matched.captures.length === 0;
  return { board, quietTurns: isQuiet ? state.quietTurns + 1 : 0 };
}

export function checkCheckersWinner(
  state: CheckersState,
  nextToMove: CheckersPlayer,
): 1 | 2 | 'draw' | null {
  if (state.quietTurns >= 40) return 'draw';
  const nextMoves = getLegalCheckersTurns(state, nextToMove);
  if (nextMoves.length === 0) {
    return nextToMove === 1 ? 2 : 1;
  }
  return null;
}

function evaluateCheckers(state: CheckersState, ai: CheckersPlayer): number {
  let score = 0;
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const cell = state.board[r][c];
      const o = ownerOf(cell);
      if (o === 0) continue;
      const base = isKing(cell) ? 35 : 15;
      const advance = isKing(cell) ? 0 : o === 1 ? (7 - r) * 1.5 : r * 1.5;
      const center = c >= 2 && c <= 5 && r >= 2 && r <= 5 ? 2 : 0;
      const val = base + advance + center;
      score += o === ai ? val : -val;
    }
  }
  return score;
}

function minimaxCheckers(
  state: CheckersState,
  depth: number,
  alpha: number,
  beta: number,
  turn: CheckersPlayer,
  ai: CheckersPlayer,
): number {
  const win = checkCheckersWinner(state, turn);
  if (win) {
    if (win === 'draw') return 0;
    return win === ai ? 10000 + depth : -10000 - depth;
  }
  if (depth === 0) return evaluateCheckers(state, ai);

  const turns = getLegalCheckersTurns(state, turn);
  const maximizing = turn === ai;
  const nextTurn: CheckersPlayer = turn === 1 ? 2 : 1;
  let best = maximizing ? -Infinity : Infinity;
  for (const t of turns) {
    const next = applyCheckersTurn(state, t, turn);
    if (!next) continue;
    const val = minimaxCheckers(next, depth - 1, alpha, beta, nextTurn, ai);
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

export function chooseCheckersAiTurn(
  state: CheckersState,
  ai: CheckersPlayer,
  difficulty: CheckersDifficulty,
  rng: () => number = Math.random,
): CheckersTurn | null {
  const turns = getLegalCheckersTurns(state, ai);
  if (turns.length === 0) return null;
  if (turns.length === 1) return turns[0];
  if (difficulty === 'easy' && rng() < 0.65) {
    return turns[Math.floor(rng() * turns.length)];
  }
  const depth = difficulty === 'easy' ? 2 : difficulty === 'normal' ? 3 : 5;
  const opp: CheckersPlayer = ai === 1 ? 2 : 1;
  let best = turns[0];
  let bestScore = -Infinity;
  for (const t of turns) {
    const next = applyCheckersTurn(state, t, ai);
    if (!next) continue;
    const score = minimaxCheckers(next, depth - 1, -Infinity, Infinity, opp, ai);
    if (score > bestScore) {
      bestScore = score;
      best = t;
    }
  }
  return best;
}

export function formatCheckersTurn(turn: CheckersTurn): string {
  return turn.path.map((p) => `${p.r}${p.c}`).join('-');
}

export function parseCheckersTurn(payload: string): CheckersTurn | null {
  const segs = payload.split('-');
  if (segs.length < 2) return null;
  const path: CheckersPos[] = [];
  for (const s of segs) {
    if (s.length !== 2) return null;
    const r = Number(s[0]);
    const c = Number(s[1]);
    if (!Number.isInteger(r) || !Number.isInteger(c) || r < 0 || r > 7 || c < 0 || c > 7) return null;
    path.push({ r, c });
  }
  return { path, captures: [] };
}

export function replayCheckersMoves(
  moves: Array<{ turnIndex: number; payload: string; stateAfter: string; playerId: string }>,
  p1Id: string,
  p2Id: string,
): { valid: boolean; state: CheckersState; winner: 1 | 2 | 'draw' | null } {
  let state = createCheckersState();
  for (let i = 0; i < moves.length; i++) {
    const m = moves[i];
    if (!m || m.turnIndex !== i) return { valid: false, state, winner: null };
    const player: CheckersPlayer = i % 2 === 0 ? 1 : 2;
    const expectedUid = player === 1 ? p1Id : p2Id;
    if (m.playerId !== expectedUid) return { valid: false, state, winner: null };
    if (checkCheckersWinner(state, player) !== null) return { valid: false, state, winner: null };
    const parsed = parseCheckersTurn(m.payload);
    if (!parsed) return { valid: false, state, winner: null };
    const next = applyCheckersTurn(state, parsed, player);
    if (!next) return { valid: false, state, winner: null };
    state = next;
    if (encodeCheckersState(state) !== m.stateAfter) {
      return { valid: false, state, winner: null };
    }
  }
  const nextToMove: CheckersPlayer = moves.length % 2 === 0 ? 1 : 2;
  return { valid: true, state, winner: checkCheckersWinner(state, nextToMove) };
}

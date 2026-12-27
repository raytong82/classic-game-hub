export type TttVariant = 'classic' | 'infinity';
export type TttDifficulty = 'easy' | 'normal' | 'hard';
export type TttMark = 0 | 1 | 2; // 1 = X, 2 = O

export interface TttState {
  variant: TttVariant;
  cells: TttMark[]; // length 9
  xQueue: number[]; // FIFO order of X cell indices (max 3 in infinity)
  oQueue: number[]; // FIFO order of O cell indices (max 3 in infinity)
}

export interface TttWinResult {
  winner: 1 | 2 | 'draw';
  line: number[];
}

const WIN_LINES = [
  [0, 1, 2],
  [3, 4, 5],
  [6, 7, 8],
  [0, 3, 6],
  [1, 4, 7],
  [2, 5, 8],
  [0, 4, 8],
  [2, 4, 6],
];

export function createTttState(variant: TttVariant): TttState {
  return {
    variant,
    cells: Array<TttMark>(9).fill(0),
    xQueue: [],
    oQueue: [],
  };
}

export function encodeTttState(state: TttState): string {
  const c = state.cells.join('');
  return `${c}|${state.xQueue.join('')}|${state.oQueue.join('')}`;
}

export function decodeTttState(raw: string, variant: TttVariant): TttState {
  const [cellStr = '000000000', xStr = '', oStr = ''] = raw.split('|');
  const cells = Array.from({ length: 9 }, (_, i): TttMark => {
    const ch = cellStr[i];
    return ch === '1' ? 1 : ch === '2' ? 2 : 0;
  });
  const xQueue = xStr
    .split('')
    .map(Number)
    .filter((n) => Number.isInteger(n) && n >= 0 && n <= 8);
  const oQueue = oStr
    .split('')
    .map(Number)
    .filter((n) => Number.isInteger(n) && n >= 0 && n <= 8);
  return { variant, cells, xQueue, oQueue };
}

export function getExpiringCell(state: TttState, turn: 1 | 2): number | null {
  if (state.variant !== 'infinity') return null;
  const q = turn === 1 ? state.xQueue : state.oQueue;
  return q.length >= 3 ? q[0] : null;
}

export function applyTttMove(state: TttState, idx: number, player: 1 | 2): TttState | null {
  if (!Number.isInteger(idx) || idx < 0 || idx > 8) return null;
  if (state.cells[idx] !== 0) return null;

  const cells = state.cells.slice();
  const xQueue = state.xQueue.slice();
  const oQueue = state.oQueue.slice();
  const queue = player === 1 ? xQueue : oQueue;

  if (state.variant === 'infinity' && queue.length >= 3) {
    const removed = queue.shift()!;
    cells[removed] = 0;
  }
  cells[idx] = player;
  queue.push(idx);

  return { variant: state.variant, cells, xQueue, oQueue };
}

export function checkTttWinner(state: TttState): TttWinResult | null {
  for (const line of WIN_LINES) {
    const [a, b, c] = line;
    const v = state.cells[a];
    if (v !== 0 && v === state.cells[b] && v === state.cells[c]) {
      return { winner: v, line };
    }
  }
  if (state.variant === 'classic' && state.cells.every((v) => v !== 0)) {
    return { winner: 'draw', line: [] };
  }
  return null;
}

function scoreInfinityPosition(state: TttState, ai: 1 | 2): number {
  const opp: 1 | 2 = ai === 1 ? 2 : 1;
  let score = 0;
  for (const [a, b, c] of WIN_LINES) {
    const vals = [state.cells[a], state.cells[b], state.cells[c]];
    const aiC = vals.filter((v) => v === ai).length;
    const oppC = vals.filter((v) => v === opp).length;
    if (aiC === 2 && oppC === 0) score += 20;
    else if (oppC === 2 && aiC === 0) score -= 24;
  }
  if (state.cells[4] === ai) score += 6;
  else if (state.cells[4] === opp) score -= 6;
  return score;
}

function minimaxTtt(
  state: TttState,
  depth: number,
  maxDepth: number,
  alpha: number,
  beta: number,
  turn: 1 | 2,
  ai: 1 | 2,
): number {
  const win = checkTttWinner(state);
  if (win) {
    if (win.winner === 'draw') return 0;
    return win.winner === ai ? 1000 - depth : depth - 1000;
  }
  if (depth >= maxDepth) return scoreInfinityPosition(state, ai);

  const maximizing = turn === ai;
  let best = maximizing ? -Infinity : Infinity;
  const nextTurn: 1 | 2 = turn === 1 ? 2 : 1;

  for (let i = 0; i < 9; i++) {
    const next = applyTttMove(state, i, turn);
    if (!next) continue;
    const val = minimaxTtt(next, depth + 1, maxDepth, alpha, beta, nextTurn, ai);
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

export function chooseTttAiMove(
  state: TttState,
  ai: 1 | 2,
  difficulty: TttDifficulty,
  rng: () => number = Math.random,
): number | null {
  const legal = state.cells.map((v, i) => (v === 0 ? i : -1)).filter((i) => i >= 0);
  if (legal.length === 0) return null;
  if (difficulty === 'easy' && rng() < 0.6) {
    return legal[Math.floor(rng() * legal.length)];
  }
  if (difficulty === 'normal' && rng() < 0.25) {
    return legal[Math.floor(rng() * legal.length)];
  }
  const maxDepth = state.variant === 'classic' ? 9 : difficulty === 'hard' ? 6 : 4;
  let bestIdx = legal[0];
  let bestScore = -Infinity;
  const opp: 1 | 2 = ai === 1 ? 2 : 1;
  for (const idx of legal) {
    const next = applyTttMove(state, idx, ai);
    if (!next) continue;
    const val = minimaxTtt(next, 1, maxDepth, -Infinity, Infinity, opp, ai);
    if (val > bestScore) {
      bestScore = val;
      bestIdx = idx;
    }
  }
  return bestIdx;
}

export interface TttReplayMove {
  turnIndex: number;
  payload: string;
  stateAfter: string;
  playerId: string;
}

export function replayTttMoves(
  variant: TttVariant,
  moves: TttReplayMove[],
  p1Id: string,
  p2Id: string,
): { valid: boolean; state: TttState; winner: 1 | 2 | 'draw' | null } {
  let state = createTttState(variant);
  for (let i = 0; i < moves.length; i++) {
    const m = moves[i];
    if (!m || m.turnIndex !== i) return { valid: false, state, winner: null };
    const expectedUid = i % 2 === 0 ? p1Id : p2Id;
    if (m.playerId !== expectedUid) return { valid: false, state, winner: null };
    if (checkTttWinner(state) !== null) return { valid: false, state, winner: null };
    const idx = Number(m.payload);
    const next = applyTttMove(state, idx, i % 2 === 0 ? 1 : 2);
    if (!next) return { valid: false, state, winner: null };
    state = next;
    if (encodeTttState(state) !== m.stateAfter) {
      return { valid: false, state, winner: null };
    }
  }
  const win = checkTttWinner(state);
  return { valid: true, state, winner: win ? win.winner : null };
}

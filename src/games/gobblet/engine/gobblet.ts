export type GobbletPlayer = 1 | 2;
export type GobbletSize = 1 | 2 | 3; // 1=Small, 2=Medium, 3=Large
export type GobbletDifficulty = 'easy' | 'normal' | 'hard';

export interface GobbletPiece {
  player: GobbletPlayer;
  size: GobbletSize;
}

export interface GobbletState {
  // 9 cells, each is a stack of pieces (last = visible top)
  cells: GobbletPiece[][];
  reserves: Record<GobbletPlayer, Record<GobbletSize, number>>;
}

export interface GobbletMove {
  source: 'reserve' | number; // cell index 0..8 when moving on board
  size: GobbletSize;
  target: number; // 0..8
}

export interface GobbletWinResult {
  winner: GobbletPlayer;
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

export function createGobbletState(): GobbletState {
  return {
    cells: Array.from({ length: 9 }, () => []),
    reserves: {
      1: { 1: 2, 2: 2, 3: 2 },
      2: { 1: 2, 2: 2, 3: 2 },
    },
  };
}

export function cloneGobbletState(s: GobbletState): GobbletState {
  return {
    cells: s.cells.map((st) => st.map((p) => ({ ...p }))),
    reserves: {
      1: { ...s.reserves[1] },
      2: { ...s.reserves[2] },
    },
  };
}

export function encodeGobbletState(s: GobbletState): string {
  const cellPart = s.cells
    .map((st) => st.map((p) => `${p.player}${p.size}`).join(''))
    .join(',');
  const r1 = `${s.reserves[1][1]}${s.reserves[1][2]}${s.reserves[1][3]}`;
  const r2 = `${s.reserves[2][1]}${s.reserves[2][2]}${s.reserves[2][3]}`;
  return `${cellPart}|${r1}|${r2}`;
}

export function decodeGobbletState(raw: string): GobbletState {
  const [cellPart = '', r1 = '222', r2 = '222'] = raw.split('|');
  const stacks = cellPart.split(',');
  const cells: GobbletPiece[][] = Array.from({ length: 9 }, (_, i) => {
    const str = stacks[i] ?? '';
    const st: GobbletPiece[] = [];
    for (let k = 0; k + 1 < str.length; k += 2) {
      const p = str[k] === '1' ? 1 : str[k] === '2' ? 2 : 0;
      const sz = Number(str[k + 1]);
      if (p !== 0 && (sz === 1 || sz === 2 || sz === 3)) {
        st.push({ player: p as GobbletPlayer, size: sz });
      }
    }
    return st;
  });
  return {
    cells,
    reserves: {
      1: { 1: Number(r1[0] ?? 2), 2: Number(r1[1] ?? 2), 3: Number(r1[2] ?? 2) },
      2: { 1: Number(r2[0] ?? 2), 2: Number(r2[1] ?? 2), 3: Number(r2[2] ?? 2) },
    },
  };
}

export function getTopPiece(state: GobbletState, idx: number): GobbletPiece | null {
  const st = state.cells[idx];
  return st && st.length > 0 ? st[st.length - 1] : null;
}

/**
 * Checks winner after a move by `lastMover`.
 * Official Gobblet rule: if lifting a piece uncovers a winning line for the opponent
 * AND moving it simultaneously completes a line for the mover, the opponent wins!
 */
export function checkGobbletWinner(
  state: GobbletState,
  lastMover?: GobbletPlayer,
): GobbletWinResult | null {
  const winners: GobbletWinResult[] = [];
  for (const line of WIN_LINES) {
    const a = getTopPiece(state, line[0]);
    const b = getTopPiece(state, line[1]);
    const c = getTopPiece(state, line[2]);
    if (a && b && c && a.player === b.player && b.player === c.player) {
      winners.push({ winner: a.player, line });
    }
  }
  if (winners.length === 0) return null;
  if (lastMover) {
    const oppWin = winners.find((w) => w.winner !== lastMover);
    if (oppWin) return oppWin;
  }
  return winners[0];
}

export function applyGobbletMove(
  state: GobbletState,
  move: GobbletMove,
  player: GobbletPlayer,
): GobbletState | null {
  if (!Number.isInteger(move.target) || move.target < 0 || move.target > 8) return null;
  const targetTop = getTopPiece(state, move.target);
  if (targetTop && targetTop.size >= move.size) return null;

  const next = cloneGobbletState(state);
  if (move.source === 'reserve') {
    if (next.reserves[player][move.size] <= 0) return null;
    next.reserves[player][move.size] -= 1;
    next.cells[move.target].push({ player, size: move.size });
    return next;
  }

  if (!Number.isInteger(move.source) || move.source < 0 || move.source > 8 || move.source === move.target) {
    return null;
  }
  const srcTop = getTopPiece(next, move.source);
  if (!srcTop || srcTop.player !== player || srcTop.size !== move.size) return null;
  next.cells[move.source].pop();
  next.cells[move.target].push({ player, size: move.size });
  return next;
}

export function getLegalGobbletMoves(state: GobbletState, player: GobbletPlayer): GobbletMove[] {
  const moves: GobbletMove[] = [];
  for (const size of [1, 2, 3] as GobbletSize[]) {
    if (state.reserves[player][size] > 0) {
      for (let t = 0; t < 9; t++) {
        const top = getTopPiece(state, t);
        if (!top || top.size < size) {
          moves.push({ source: 'reserve', size, target: t });
        }
      }
    }
  }
  for (let s = 0; s < 9; s++) {
    const srcTop = getTopPiece(state, s);
    if (!srcTop || srcTop.player !== player) continue;
    for (let t = 0; t < 9; t++) {
      if (s === t) continue;
      const top = getTopPiece(state, t);
      if (!top || top.size < srcTop.size) {
        moves.push({ source: s, size: srcTop.size, target: t });
      }
    }
  }
  return moves;
}

function evaluateGobblet(state: GobbletState, ai: GobbletPlayer): number {
  const opp: GobbletPlayer = ai === 1 ? 2 : 1;
  let score = 0;
  for (const line of WIN_LINES) {
    const tops = line.map((idx) => getTopPiece(state, idx));
    const aiC = tops.filter((p) => p?.player === ai).length;
    const oppC = tops.filter((p) => p?.player === opp).length;
    if (aiC === 2 && oppC === 0) score += 40;
    else if (oppC === 2 && aiC === 0) score -= 48;
    else if (aiC === 1 && oppC === 0) score += 6;
    else if (oppC === 1 && aiC === 0) score -= 6;
  }
  const center = getTopPiece(state, 4);
  if (center?.player === ai) score += center.size * 5;
  else if (center?.player === opp) score -= center.size * 5;
  return score;
}

function minimaxGobblet(
  state: GobbletState,
  depth: number,
  alpha: number,
  beta: number,
  turn: GobbletPlayer,
  ai: GobbletPlayer,
  lastMover: GobbletPlayer,
): number {
  const win = checkGobbletWinner(state, lastMover);
  if (win) {
    return win.winner === ai ? 10000 + depth : -10000 - depth;
  }
  if (depth === 0) return evaluateGobblet(state, ai);

  const moves = getLegalGobbletMoves(state, turn);
  if (moves.length === 0) return evaluateGobblet(state, ai);
  const maximizing = turn === ai;
  const nextTurn: GobbletPlayer = turn === 1 ? 2 : 1;
  let best = maximizing ? -Infinity : Infinity;

  for (const move of moves) {
    const next = applyGobbletMove(state, move, turn);
    if (!next) continue;
    const val = minimaxGobblet(next, depth - 1, alpha, beta, nextTurn, ai, turn);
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

export function chooseGobbletAiMove(
  state: GobbletState,
  ai: GobbletPlayer,
  difficulty: GobbletDifficulty,
  rng: () => number = Math.random,
): GobbletMove | null {
  const moves = getLegalGobbletMoves(state, ai);
  if (moves.length === 0) return null;
  if (difficulty === 'easy' && rng() < 0.65) {
    return moves[Math.floor(rng() * moves.length)];
  }
  const depth = difficulty === 'easy' ? 1 : difficulty === 'normal' ? 2 : 3;
  const opp: GobbletPlayer = ai === 1 ? 2 : 1;
  let bestMove = moves[0];
  let bestScore = -Infinity;
  for (const move of moves) {
    const next = applyGobbletMove(state, move, ai);
    if (!next) continue;
    const score = minimaxGobblet(next, depth - 1, -Infinity, Infinity, opp, ai, ai);
    if (score > bestScore) {
      bestScore = score;
      bestMove = move;
    }
  }
  return bestMove;
}

export function formatGobbletMove(move: GobbletMove): string {
  return `${move.source === 'reserve' ? 'R' : move.source}:${move.size}:${move.target}`;
}

export function parseGobbletMove(payload: string): GobbletMove | null {
  const parts = payload.split(':');
  if (parts.length !== 3) return null;
  const source: 'reserve' | number = parts[0] === 'R' ? 'reserve' : Number(parts[0]);
  const size = Number(parts[1]);
  const target = Number(parts[2]);
  if (source !== 'reserve' && (!Number.isInteger(source) || source < 0 || source > 8)) return null;
  if (size !== 1 && size !== 2 && size !== 3) return null;
  if (!Number.isInteger(target) || target < 0 || target > 8) return null;
  return { source, size, target };
}

export function replayGobbletMoves(
  moves: Array<{ turnIndex: number; payload: string; stateAfter: string; playerId: string }>,
  p1Id: string,
  p2Id: string,
): { valid: boolean; state: GobbletState; winner: GobbletPlayer | null } {
  let state = createGobbletState();
  let lastMover: GobbletPlayer | undefined;
  for (let i = 0; i < moves.length; i++) {
    const m = moves[i];
    if (!m || m.turnIndex !== i) return { valid: false, state, winner: null };
    const expectedUid = i % 2 === 0 ? p1Id : p2Id;
    if (m.playerId !== expectedUid) return { valid: false, state, winner: null };
    if (lastMover && checkGobbletWinner(state, lastMover)) return { valid: false, state, winner: null };
    const parsed = parseGobbletMove(m.payload);
    if (!parsed) return { valid: false, state, winner: null };
    const player: GobbletPlayer = i % 2 === 0 ? 1 : 2;
    const next = applyGobbletMove(state, parsed, player);
    if (!next) return { valid: false, state, winner: null };
    state = next;
    lastMover = player;
    if (encodeGobbletState(state) !== m.stateAfter) {
      return { valid: false, state, winner: null };
    }
  }
  const win = lastMover ? checkGobbletWinner(state, lastMover) : null;
  return { valid: true, state, winner: win ? win.winner : null };
}

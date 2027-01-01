export type CcPlayer = 1 | 2;
export type CcDifficulty = 'easy' | 'normal' | 'hard';

export interface CcHole {
  idx: number;
  q: number; // cube x
  r: number; // cube z (vertical axis: -8 = top tip, +8 = bottom tip)
  s: number; // cube y = -q - r
  px: number; // normalized SVG x
  py: number; // normalized SVG y
}

export interface CcMove {
  from: number;
  to: number;
}

export interface CcState {
  board: (0 | 1 | 2)[]; // length 121
  turn: CcPlayer;
}

const HEX_DIRS: Array<[number, number]> = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
  [1, -1],
  [-1, 1],
];

function buildStarHoles(): { holes: CcHole[]; keyToIdx: Map<string, number> } {
  const holes: CcHole[] = [];
  const keyToIdx = new Map<string, number>();
  for (let r = -8; r <= 8; r++) {
    for (let q = -8; q <= 8; q++) {
      const s = -q - r;
      const inQ = Math.abs(q) <= 4;
      const inR = Math.abs(r) <= 4;
      const inS = Math.abs(s) <= 4;
      const countIn = (inQ ? 1 : 0) + (inR ? 1 : 0) + (inS ? 1 : 0);
      if (countIn >= 2 && Math.max(Math.abs(q), Math.abs(r), Math.abs(s)) <= 8) {
        const idx = holes.length;
        const px = (q + r * 0.5) * 26;
        const py = r * 22.5;
        holes.push({ idx, q, r, s, px, py });
        keyToIdx.set(`${q},${r}`, idx);
      }
    }
  }
  return { holes, keyToIdx };
}

const STAR = buildStarHoles();
export const CC_HOLES: CcHole[] = STAR.holes;
const CC_KEY_TO_IDX: Map<string, number> = STAR.keyToIdx;

export const P1_HOME_INDICES = CC_HOLES.filter((h) => h.r > 4).map((h) => h.idx); // bottom tip (10)
export const P2_HOME_INDICES = CC_HOLES.filter((h) => h.r < -4).map((h) => h.idx); // top tip (10)

export function createCcState(): CcState {
  const board: (0 | 1 | 2)[] = Array(CC_HOLES.length).fill(0);
  for (const idx of P1_HOME_INDICES) board[idx] = 1;
  for (const idx of P2_HOME_INDICES) board[idx] = 2;
  return { board, turn: 1 };
}

export function serializeCcState(s: CcState): string {
  return `${s.board.join('')}|${s.turn}`;
}

export function deserializeCcState(raw: string): CcState | null {
  const parts = raw.split('|');
  if (parts.length !== 2) return null;
  const [cells, turnStr] = parts;
  if (cells.length !== 121 || (turnStr !== '1' && turnStr !== '2')) return null;
  const board: (0 | 1 | 2)[] = [];
  for (let i = 0; i < 121; i++) {
    const ch = cells[i];
    if (ch !== '0' && ch !== '1' && ch !== '2') return null;
    board.push(Number(ch) as 0 | 1 | 2);
  }
  return { board, turn: Number(turnStr) as CcPlayer };
}

export function getCcLegalTargetsFrom(state: CcState, from: number): number[] {
  if (from < 0 || from >= 121 || state.board[from] !== state.turn) return [];
  const targets = new Set<number>();
  const start = CC_HOLES[from];

  // 1. Single-step adjacent moves
  for (const [dq, dr] of HEX_DIRS) {
    const nIdx = CC_KEY_TO_IDX.get(`${start.q + dq},${start.r + dr}`);
    if (nIdx !== undefined && state.board[nIdx] === 0) targets.add(nIdx);
  }

  // 2. BFS multi-hop chain jumps
  const visited = new Set<number>([from]);
  const queue: number[] = [from];
  while (queue.length > 0) {
    const curIdx = queue.shift()!;
    const cur = CC_HOLES[curIdx];
    for (const [dq, dr] of HEX_DIRS) {
      const midIdx = CC_KEY_TO_IDX.get(`${cur.q + dq},${cur.r + dr}`);
      if (midIdx === undefined || state.board[midIdx] === 0) continue;
      const landIdx = CC_KEY_TO_IDX.get(`${cur.q + dq * 2},${cur.r + dr * 2}`);
      if (landIdx !== undefined && state.board[landIdx] === 0 && !visited.has(landIdx)) {
        visited.add(landIdx);
        targets.add(landIdx);
        queue.push(landIdx);
      }
    }
  }
  return Array.from(targets);
}

export function applyCcMove(state: CcState, move: CcMove): CcState | null {
  const targets = getCcLegalTargetsFrom(state, move.from);
  if (!targets.includes(move.to)) return null;
  const board = state.board.slice();
  board[move.to] = state.turn;
  board[move.from] = 0;
  return { board, turn: state.turn === 1 ? 2 : 1 };
}

export function getCcWinner(state: CcState): CcPlayer | null {
  if (P2_HOME_INDICES.every((idx) => state.board[idx] === 1)) return 1;
  if (P1_HOME_INDICES.every((idx) => state.board[idx] === 2)) return 2;
  return null;
}

export function encodeCcMove(m: CcMove): string {
  return `${m.from}-${m.to}`;
}

export function decodeCcMove(payload: string): CcMove | null {
  const parts = payload.split('-');
  if (parts.length !== 2) return null;
  const from = Number(parts[0]);
  const to = Number(parts[1]);
  if (!Number.isInteger(from) || !Number.isInteger(to) || from < 0 || from >= 121 || to < 0 || to >= 121) return null;
  return { from, to };
}

export function chooseCcAiMove(state: CcState, difficulty: CcDifficulty): CcMove | null {
  const candidates: Array<{ move: CcMove; gain: number }> = [];
  const dir = state.turn === 1 ? -1 : 1; // P1 moves toward r=-8, P2 moves toward r=+8
  for (let i = 0; i < 121; i++) {
    if (state.board[i] !== state.turn) continue;
    const fromH = CC_HOLES[i];
    const targets = getCcLegalTargetsFrom(state, i);
    for (const to of targets) {
      const toH = CC_HOLES[to];
      const forwardGain = (toH.r - fromH.r) * dir * 10;
      const centerBonus = (Math.abs(fromH.px) - Math.abs(toH.px)) * 0.12;
      // Encourage leaving own home and entering goal
      const backPenalty = (state.turn === 1 ? fromH.r : -fromH.r) * 0.6;
      candidates.push({ move: { from: i, to }, gain: forwardGain + centerBonus + backPenalty });
    }
  }
  if (candidates.length === 0) return null;
  candidates.sort((a, b) => b.gain - a.gain);
  if (difficulty === 'easy') {
    const pool = candidates.slice(0, Math.min(8, candidates.length));
    return pool[Math.floor(Math.random() * pool.length)].move;
  }
  if (difficulty === 'normal') {
    const pool = candidates.slice(0, Math.min(3, candidates.length));
    return pool[Math.floor(Math.random() * pool.length)].move;
  }
  return candidates[0].move;
}

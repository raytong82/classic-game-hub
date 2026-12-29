import { createSeededRng } from '../../../platform/rng';

export const BANQI_ROWS = 8; // portrait 4 cols x 8 rows (landscape rotates visually to 8x4)
export const BANQI_COLS = 4;
export const BANQI_CELLS = 32;

export type BanqiColor = 'R' | 'B';
export type BanqiRankKey = 'G' | 'A' | 'E' | 'R' | 'H' | 'C' | 'S';
export type BanqiPlayer = 1 | 2;
export type BanqiDifficulty = 'easy' | 'normal' | 'hard';

export interface BanqiPiece {
  color: BanqiColor;
  kind: BanqiRankKey;
}

export interface BanqiCell {
  piece: BanqiPiece | null;
  revealed: boolean;
}

export interface BanqiState {
  cells: BanqiCell[]; // length 32
  firstColor: 0 | 1 | 2; // 0 undecided, 1 => P1 is Red, 2 => P1 is Black
  quietCount: number; // non-flip, non-capture half-moves; 50 => draw
}

const RANK_VAL: Record<BanqiRankKey, number> = {
  G: 7, // 將/帥
  A: 6, // 士/仕
  E: 5, // 象/相
  R: 4, // 車/俥
  H: 3, // 馬/傌
  C: 2, // 炮/砲
  S: 1, // 兵/卒
};

export function pieceLabel(piece: BanqiPiece, zh: boolean): string {
  if (zh) {
    if (piece.color === 'R') {
      return piece.kind === 'G' ? '帥' : piece.kind === 'A' ? '仕' : piece.kind === 'E' ? '相' : piece.kind === 'R' ? '俥' : piece.kind === 'H' ? '傌' : piece.kind === 'C' ? '炮' : '兵';
    }
    return piece.kind === 'G' ? '將' : piece.kind === 'A' ? '士' : piece.kind === 'E' ? '象' : piece.kind === 'R' ? '車' : piece.kind === 'H' ? '馬' : piece.kind === 'C' ? '包' : '卒';
  }
  return piece.kind === 'G' ? 'GEN' : piece.kind === 'A' ? 'ADV' : piece.kind === 'E' ? 'ELE' : piece.kind === 'R' ? 'ROK' : piece.kind === 'H' ? 'HRS' : piece.kind === 'C' ? 'CAN' : 'SOL';
}

export function buildBanqiDeck(seed: number): BanqiPiece[] {
  const counts: Array<[BanqiRankKey, number]> = [
    ['G', 1], ['A', 2], ['E', 2], ['R', 2], ['H', 2], ['C', 2], ['S', 5],
  ];
  const deck: BanqiPiece[] = [];
  for (const color of ['R', 'B'] as BanqiColor[]) {
    for (const [kind, n] of counts) {
      for (let i = 0; i < n; i++) deck.push({ color, kind });
    }
  }
  const rng = createSeededRng(seed);
  for (let i = deck.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    const tmp = deck[i];
    deck[i] = deck[j];
    deck[j] = tmp;
  }
  return deck;
}

export function createBanqiState(seed: number): BanqiState {
  const deck = buildBanqiDeck(seed);
  return {
    cells: deck.map((piece) => ({ piece, revealed: false })),
    firstColor: 0,
    quietCount: 0,
  };
}

export function initialBanqiStateString(): string {
  return `${'H'.repeat(64)}|0|0`;
}

export function encodeBanqiState(state: BanqiState): string {
  let flat = '';
  for (const c of state.cells) {
    if (!c.piece) flat += '..';
    else if (!c.revealed) flat += 'HH';
    else flat += `${c.piece.color}${c.piece.kind}`;
  }
  return `${flat}|${state.firstColor}|${state.quietCount}`;
}

export function decodeBanqiState(raw: string, seed: number): BanqiState {
  const parts = raw.split('|');
  if (parts.length !== 3 || parts[0].length !== 64) {
    return createBanqiState(seed);
  }
  const deck = buildBanqiDeck(seed);
  const firstColorNum = Number(parts[1]);
  const firstColor: 0 | 1 | 2 = firstColorNum === 1 ? 1 : firstColorNum === 2 ? 2 : 0;
  const quietCount = Math.max(0, Number(parts[2]) || 0);
  const cells: BanqiCell[] = [];
  for (let i = 0; i < 32; i++) {
    const tok = parts[0].slice(i * 2, i * 2 + 2);
    if (tok === '..') {
      cells.push({ piece: null, revealed: true });
    } else if (tok === 'HH') {
      cells.push({ piece: deck[i], revealed: false });
    } else {
      const color: BanqiColor = tok[0] === 'R' ? 'R' : 'B';
      const kind = (['G', 'A', 'E', 'R', 'H', 'C', 'S'].includes(tok[1]) ? tok[1] : 'S') as BanqiRankKey;
      cells.push({ piece: { color, kind }, revealed: true });
    }
  }
  return { cells, firstColor, quietCount };
}

export function playerColor(state: BanqiState, player: BanqiPlayer): BanqiColor | null {
  if (state.firstColor === 0) return null;
  if (state.firstColor === 1) return player === 1 ? 'R' : 'B';
  return player === 1 ? 'B' : 'R';
}

export function canNormalCapture(attacker: BanqiPiece, defender: BanqiPiece): boolean {
  if (attacker.color === defender.color) return false;
  if (attacker.kind === 'C') return false; // Cannon must jump
  if (attacker.kind === 'S') return defender.kind === 'S' || defender.kind === 'G';
  if (attacker.kind === 'G') return defender.kind !== 'S';
  return RANK_VAL[attacker.kind] >= RANK_VAL[defender.kind];
}

function posOf(idx: number): [number, number] {
  return [Math.floor(idx / BANQI_COLS), idx % BANQI_COLS];
}

function idxOf(r: number, c: number): number {
  return r * BANQI_COLS + c;
}

export type BanqiAction =
  | { type: 'flip'; idx: number }
  | { type: 'move'; from: number; to: number };

export function formatBanqiAction(action: BanqiAction): string {
  return action.type === 'flip' ? `flip:${action.idx}` : `move:${action.from}:${action.to}`;
}

export function parseBanqiAction(payload: string): BanqiAction | null {
  const parts = payload.split(':');
  if (parts[0] === 'flip' && parts.length === 2) {
    const idx = Number(parts[1]);
    if (Number.isInteger(idx) && idx >= 0 && idx < 32) return { type: 'flip', idx };
  }
  if (parts[0] === 'move' && parts.length === 3) {
    const from = Number(parts[1]);
    const to = Number(parts[2]);
    if (Number.isInteger(from) && Number.isInteger(to) && from >= 0 && from < 32 && to >= 0 && to < 32 && from !== to) {
      return { type: 'move', from, to };
    }
  }
  return null;
}

export function getLegalTargetsFrom(state: BanqiState, from: number, color: BanqiColor): number[] {
  const cell = state.cells[from];
  if (!cell.piece || !cell.revealed || cell.piece.color !== color) return [];
  const [r, c] = posOf(from);
  const targets: number[] = [];
  const dirs = [[-1, 0], [1, 0], [0, -1], [0, 1]];

  for (const [dr, dc] of dirs) {
    const nr = r + dr;
    const nc = c + dc;
    if (nr < 0 || nr >= BANQI_ROWS || nc < 0 || nc >= BANQI_COLS) continue;
    const adj = idxOf(nr, nc);
    const adjCell = state.cells[adj];
    if (!adjCell.piece) {
      targets.push(adj);
    } else if (cell.piece.kind !== 'C' && adjCell.revealed && canNormalCapture(cell.piece, adjCell.piece)) {
      targets.push(adj);
    }
  }

  // Cannon capture: jump exactly 1 piece orthogonally onto a revealed enemy
  if (cell.piece.kind === 'C') {
    for (const [dr, dc] of dirs) {
      let jumped = false;
      let nr = r + dr;
      let nc = c + dc;
      while (nr >= 0 && nr < BANQI_ROWS && nc >= 0 && nc < BANQI_COLS) {
        const curIdx = idxOf(nr, nc);
        const curCell = state.cells[curIdx];
        if (!jumped) {
          if (curCell.piece) jumped = true;
        } else if (curCell.piece) {
          if (curCell.revealed && curCell.piece.color !== color) {
            targets.push(curIdx);
          }
          break;
        }
        nr += dr;
        nc += dc;
      }
    }
  }
  return targets;
}

export function getLegalBanqiActions(state: BanqiState, player: BanqiPlayer): BanqiAction[] {
  const actions: BanqiAction[] = [];
  for (let i = 0; i < 32; i++) {
    if (state.cells[i].piece && !state.cells[i].revealed) {
      actions.push({ type: 'flip', idx: i });
    }
  }
  const col = playerColor(state, player);
  if (col) {
    for (let i = 0; i < 32; i++) {
      for (const to of getLegalTargetsFrom(state, i, col)) {
        actions.push({ type: 'move', from: i, to });
      }
    }
  }
  return actions;
}

export function applyBanqiAction(
  state: BanqiState,
  action: BanqiAction,
  player: BanqiPlayer,
): BanqiState | null {
  const cells = state.cells.map((c) => ({ piece: c.piece, revealed: c.revealed }));
  if (action.type === 'flip') {
    const target = cells[action.idx];
    if (!target || !target.piece || target.revealed) return null;
    target.revealed = true;
    let firstColor = state.firstColor;
    if (firstColor === 0) {
      firstColor = target.piece.color === 'R' ? (player === 1 ? 1 : 2) : (player === 1 ? 2 : 1);
    }
    return { cells, firstColor, quietCount: 0 };
  }

  const col = playerColor(state, player);
  if (!col) return null;
  const targets = getLegalTargetsFrom(state, action.from, col);
  if (!targets.includes(action.to)) return null;
  const isCapture = cells[action.to].piece !== null;
  cells[action.to] = { piece: cells[action.from].piece, revealed: true };
  cells[action.from] = { piece: null, revealed: true };
  return {
    cells,
    firstColor: state.firstColor,
    quietCount: isCapture ? 0 : state.quietCount + 1,
  };
}

export function countBanqiPieces(state: BanqiState): { R: number; B: number; hidden: number } {
  let R = 0;
  let B = 0;
  let hidden = 0;
  for (const c of state.cells) {
    if (!c.piece) continue;
    if (!c.revealed) hidden += 1;
    if (c.piece.color === 'R') R += 1;
    else B += 1;
  }
  return { R, B, hidden };
}

export function checkBanqiWinner(state: BanqiState, nextPlayer: BanqiPlayer): BanqiPlayer | 'draw' | null {
  if (state.firstColor === 0) return null;
  if (state.quietCount >= 50) return 'draw';
  const counts = countBanqiPieces(state);
  const p1Col = playerColor(state, 1)!;
  const p1Left = p1Col === 'R' ? counts.R : counts.B;
  const p2Left = p1Col === 'R' ? counts.B : counts.R;
  if (p1Left === 0) return 2;
  if (p2Left === 0) return 1;
  const legal = getLegalBanqiActions(state, nextPlayer);
  if (legal.length === 0) {
    return nextPlayer === 1 ? 2 : 1;
  }
  return null;
}

export function chooseBanqiAiAction(
  state: BanqiState,
  player: BanqiPlayer,
  difficulty: BanqiDifficulty,
  rng: () => number = Math.random,
): BanqiAction | null {
  const actions = getLegalBanqiActions(state, player);
  if (actions.length === 0) return null;
  if (difficulty === 'easy') {
    return actions[Math.floor(rng() * actions.length)];
  }
  const col = playerColor(state, player);
  let bestScore = -999;
  let bestList: BanqiAction[] = [];
  for (const act of actions) {
    let sc = rng() * 0.5;
    if (act.type === 'move') {
      const target = state.cells[act.to].piece;
      const src = state.cells[act.from].piece!;
      if (target) {
        sc += 20 + RANK_VAL[target.kind] * 6;
        if (target.kind === 'G' && src.kind === 'S') sc += 30;
      } else {
        sc += 1;
        // Hard mode checks immediate recapture safety
        if (difficulty === 'hard' && col) {
          const next = applyBanqiAction(state, act, player);
          if (next) {
            const oppCol: BanqiColor = col === 'R' ? 'B' : 'R';
            const danger = Array.from({ length: 32 }, (_, i) => i).some((idx) =>
              getLegalTargetsFrom(next, idx, oppCol).includes(act.to),
            );
            if (danger) sc -= RANK_VAL[src.kind] * 5;
          }
        }
      }
    } else {
      sc += 8;
    }
    if (sc > bestScore + 0.01) {
      bestScore = sc;
      bestList = [act];
    } else if (Math.abs(sc - bestScore) <= 0.01) {
      bestList.push(act);
    }
  }
  return bestList[Math.floor(rng() * bestList.length)] ?? actions[0];
}

export function replayBanqiMoves(
  seed: number,
  moves: Array<{ turnIndex: number; playerId: string; payload: string; stateAfter: string }>,
  p1Id: string,
  p2Id: string,
): { valid: boolean; state: BanqiState; winner: BanqiPlayer | 'draw' | null } {
  const sorted = moves.slice().sort((a, b) => a.turnIndex - b.turnIndex);
  let state = createBanqiState(seed);
  for (let i = 0; i < sorted.length; i++) {
    const m = sorted[i];
    const player: BanqiPlayer = i % 2 === 0 ? 1 : 2;
    const expectedUid = player === 1 ? p1Id : p2Id;
    if (m.turnIndex !== i || m.playerId !== expectedUid) {
      return { valid: false, state, winner: null };
    }
    const action = parseBanqiAction(m.payload);
    if (!action) return { valid: false, state, winner: null };
    const next = applyBanqiAction(state, action, player);
    if (!next || encodeBanqiState(next) !== m.stateAfter) {
      return { valid: false, state, winner: null };
    }
    state = next;
  }
  const nextPlayer: BanqiPlayer = sorted.length % 2 === 0 ? 1 : 2;
  return { valid: true, state, winner: checkBanqiWinner(state, nextPlayer) };
}

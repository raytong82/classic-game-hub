export type DotsBoxesVariant = '4x4' | '5x5';
export type DotsBoxesDifficulty = 'easy' | 'normal' | 'hard';
export type EdgeKind = 'h' | 'v';
export type PlayerId = 1 | 2;

export interface DotsEdge {
  kind: EdgeKind;
  r: number;
  c: number;
}

export interface DotsBoxesState {
  size: number; // number of boxes per side (4 or 5)
  h: Array<0 | PlayerId>; // (size + 1) * size
  v: Array<0 | PlayerId>; // size * (size + 1)
  boxes: Array<0 | PlayerId>; // size * size
}

export function variantSize(variant: DotsBoxesVariant): number {
  return variant === '5x5' ? 5 : 4;
}

export function createDotsBoxesState(variant: DotsBoxesVariant): DotsBoxesState {
  const size = variantSize(variant);
  return {
    size,
    h: Array<0 | PlayerId>((size + 1) * size).fill(0),
    v: Array<0 | PlayerId>(size * (size + 1)).fill(0),
    boxes: Array<0 | PlayerId>(size * size).fill(0),
  };
}

export function encodeDotsBoxesState(state: DotsBoxesState): string {
  return `${state.h.join('')}|${state.v.join('')}|${state.boxes.join('')}`;
}

export function decodeDotsBoxesState(raw: string, variant: DotsBoxesVariant): DotsBoxesState {
  const size = variantSize(variant);
  const parts = raw.split('|');
  const hLen = (size + 1) * size;
  const vLen = size * (size + 1);
  const bLen = size * size;
  if (parts.length !== 3 || parts[0].length !== hLen || parts[1].length !== vLen || parts[2].length !== bLen) {
    return createDotsBoxesState(variant);
  }
  const parse = (s: string) =>
    s.split('').map((ch): 0 | PlayerId => (ch === '1' ? 1 : ch === '2' ? 2 : 0));
  return { size, h: parse(parts[0]), v: parse(parts[1]), boxes: parse(parts[2]) };
}

export function cloneDotsBoxesState(state: DotsBoxesState): DotsBoxesState {
  return { size: state.size, h: state.h.slice(), v: state.v.slice(), boxes: state.boxes.slice() };
}

export function countDotsScores(state: DotsBoxesState): { p1: number; p2: number } {
  let p1 = 0;
  let p2 = 0;
  for (const b of state.boxes) {
    if (b === 1) p1 += 1;
    else if (b === 2) p2 += 1;
  }
  return { p1, p2 };
}

export function isDotsBoxesFinished(state: DotsBoxesState): boolean {
  return state.boxes.every((b) => b !== 0);
}

export function getDotsBoxesWinner(state: DotsBoxesState): PlayerId | 'draw' | null {
  if (!isDotsBoxesFinished(state)) return null;
  const { p1, p2 } = countDotsScores(state);
  if (p1 === p2) return 'draw';
  return p1 > p2 ? 1 : 2;
}

export function getEdgeValue(state: DotsBoxesState, edge: DotsEdge): 0 | PlayerId | -1 {
  const s = state.size;
  if (edge.kind === 'h') {
    if (edge.r < 0 || edge.r > s || edge.c < 0 || edge.c >= s) return -1;
    return state.h[edge.r * s + edge.c];
  }
  if (edge.r < 0 || edge.r >= s || edge.c < 0 || edge.c > s) return -1;
  return state.v[edge.r * (s + 1) + edge.c];
}

function isBoxComplete(h: Array<0 | PlayerId>, v: Array<0 | PlayerId>, s: number, br: number, bc: number): boolean {
  return (
    h[br * s + bc] !== 0 &&
    h[(br + 1) * s + bc] !== 0 &&
    v[br * (s + 1) + bc] !== 0 &&
    v[br * (s + 1) + (bc + 1)] !== 0
  );
}

export function boxEdgeCount(state: DotsBoxesState, br: number, bc: number): number {
  const s = state.size;
  let n = 0;
  if (state.h[br * s + bc] !== 0) n += 1;
  if (state.h[(br + 1) * s + bc] !== 0) n += 1;
  if (state.v[br * (s + 1) + bc] !== 0) n += 1;
  if (state.v[br * (s + 1) + (bc + 1)] !== 0) n += 1;
  return n;
}

export function applyDotsEdge(
  state: DotsBoxesState,
  edge: DotsEdge,
  player: PlayerId,
): { state: DotsBoxesState; completed: number } | null {
  if (getEdgeValue(state, edge) !== 0) return null;
  const next = cloneDotsBoxesState(state);
  const s = next.size;
  if (edge.kind === 'h') {
    next.h[edge.r * s + edge.c] = player;
  } else {
    next.v[edge.r * (s + 1) + edge.c] = player;
  }
  let completed = 0;
  const checkBox = (br: number, bc: number) => {
    if (br < 0 || br >= s || bc < 0 || bc >= s) return;
    const idx = br * s + bc;
    if (next.boxes[idx] === 0 && isBoxComplete(next.h, next.v, s, br, bc)) {
      next.boxes[idx] = player;
      completed += 1;
    }
  };
  if (edge.kind === 'h') {
    checkBox(edge.r - 1, edge.c);
    checkBox(edge.r, edge.c);
  } else {
    checkBox(edge.r, edge.c - 1);
    checkBox(edge.r, edge.c);
  }
  return { state: next, completed };
}

export function getAvailableEdges(state: DotsBoxesState): DotsEdge[] {
  const s = state.size;
  const edges: DotsEdge[] = [];
  for (let r = 0; r <= s; r++) {
    for (let c = 0; c < s; c++) {
      if (state.h[r * s + c] === 0) edges.push({ kind: 'h', r, c });
    }
  }
  for (let r = 0; r < s; r++) {
    for (let c = 0; c <= s; c++) {
      if (state.v[r * (s + 1) + c] === 0) edges.push({ kind: 'v', r, c });
    }
  }
  return edges;
}

export function formatDotsChain(chain: DotsEdge[]): string {
  return chain.map((e) => `${e.kind}:${e.r}:${e.c}`).join(';');
}

export function parseDotsChain(payload: string): DotsEdge[] | null {
  if (!payload.trim()) return null;
  const parts = payload.split(';');
  const out: DotsEdge[] = [];
  for (const p of parts) {
    const seg = p.split(':');
    if (seg.length !== 3) return null;
    if (seg[0] !== 'h' && seg[0] !== 'v') return null;
    const r = Number(seg[1]);
    const c = Number(seg[2]);
    if (!Number.isInteger(r) || !Number.isInteger(c)) return null;
    out.push({ kind: seg[0], r, c });
  }
  return out;
}

export function applyDotsChain(
  state: DotsBoxesState,
  chain: DotsEdge[],
  player: PlayerId,
): DotsBoxesState | null {
  if (chain.length === 0) return null;
  let cur = state;
  for (let i = 0; i < chain.length; i++) {
    const res = applyDotsEdge(cur, chain[i], player);
    if (!res) return null;
    cur = res.state;
    const isLast = i === chain.length - 1;
    if (!isLast && res.completed === 0) return null; // cannot keep going after non-scoring edge
    if (isLast && res.completed > 0 && !isDotsBoxesFinished(cur)) return null; // must continue chain
  }
  return cur;
}

function estimateChainGift(state: DotsBoxesState, edge: DotsEdge): number {
  const res = applyDotsEdge(state, edge, 1);
  if (!res) return 99;
  const next = res.state;
  const s = next.size;
  let count = 0;
  const visited = new Set<number>();
  const queue: number[] = [];
  for (let i = 0; i < s * s; i++) {
    if (next.boxes[i] === 0 && boxEdgeCount(next, Math.floor(i / s), i % s) === 3) {
      visited.add(i);
      queue.push(i);
    }
  }
  while (queue.length > 0) {
    const idx = queue.shift()!;
    count += 1;
    const br = Math.floor(idx / s);
    const bc = idx % s;
    const adj: Array<[number, number, DotsEdge]> = [
      [br - 1, bc, { kind: 'h', r: br, c: bc }],
      [br + 1, bc, { kind: 'h', r: br + 1, c: bc }],
      [br, bc - 1, { kind: 'v', r: br, c: bc }],
      [br, bc + 1, { kind: 'v', r: br, c: bc + 1 }],
    ];
    for (const [nr, nc, e] of adj) {
      if (nr < 0 || nr >= s || nc < 0 || nc >= s) continue;
      const nIdx = nr * s + nc;
      if (visited.has(nIdx) || next.boxes[nIdx] !== 0) continue;
      if (getEdgeValue(next, e) === 0 && boxEdgeCount(next, nr, nc) === 2) {
        visited.add(nIdx);
        queue.push(nIdx);
      }
    }
  }
  return count;
}

export function chooseDotsAiEdge(
  state: DotsBoxesState,
  difficulty: DotsBoxesDifficulty,
  rng: () => number = Math.random,
): DotsEdge | null {
  const edges = getAvailableEdges(state);
  if (edges.length === 0) return null;
  if (difficulty === 'easy') {
    return edges[Math.floor(rng() * edges.length)];
  }
  // Complete any available 3-sided box first
  const scoring = edges.filter((e) => (applyDotsEdge(state, e, 2)?.completed ?? 0) > 0);
  if (scoring.length > 0) {
    scoring.sort((a, b) => (applyDotsEdge(state, b, 2)?.completed ?? 0) - (applyDotsEdge(state, a, 2)?.completed ?? 0));
    return scoring[0];
  }
  // Avoid gifting a 3rd edge
  const safe = edges.filter((e) => {
    const res = applyDotsEdge(state, e, 2);
    if (!res) return false;
    const s = res.state.size;
    for (let r = 0; r < s; r++) {
      for (let c = 0; c < s; c++) {
        if (res.state.boxes[r * s + c] === 0 && boxEdgeCount(res.state, r, c) === 3) return false;
      }
    }
    return true;
  });
  if (safe.length > 0) {
    return safe[Math.floor(rng() * safe.length)];
  }
  if (difficulty === 'normal') {
    return edges[Math.floor(rng() * edges.length)];
  }
  // Hard: pick edge that sacrifices smallest chain
  let best = edges[0];
  let bestGift = Infinity;
  for (const e of edges) {
    const g = estimateChainGift(state, e);
    if (g < bestGift) {
      bestGift = g;
      best = e;
    }
  }
  return best;
}

export function replayDotsBoxesMoves(
  variant: DotsBoxesVariant,
  moves: Array<{ turnIndex: number; playerId: string; payload: string; stateAfter: string }>,
  p1Id: string,
  p2Id: string,
): { valid: boolean; state: DotsBoxesState; winner: PlayerId | 'draw' | null } {
  const sorted = moves.slice().sort((a, b) => a.turnIndex - b.turnIndex);
  let state = createDotsBoxesState(variant);
  for (let i = 0; i < sorted.length; i++) {
    const m = sorted[i];
    const player: PlayerId = i % 2 === 0 ? 1 : 2;
    const expectedUid = player === 1 ? p1Id : p2Id;
    if (m.turnIndex !== i || m.playerId !== expectedUid) {
      return { valid: false, state, winner: null };
    }
    const chain = parseDotsChain(m.payload);
    if (!chain) return { valid: false, state, winner: null };
    const next = applyDotsChain(state, chain, player);
    if (!next || encodeDotsBoxesState(next) !== m.stateAfter) {
      return { valid: false, state, winner: null };
    }
    state = next;
  }
  return { valid: true, state, winner: getDotsBoxesWinner(state) };
}

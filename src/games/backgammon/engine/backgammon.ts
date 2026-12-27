import { deriveStepRng } from '../../../platform/rng';

export type BgPlayer = 1 | 2; // 1 = White moves 23 -> 0; 2 = Dark moves 0 -> 23
export type BgDifficulty = 'easy' | 'normal' | 'hard';

export interface BgStep {
  from: number; // -1 = bar, 0..23 = point index
  to: number; // 0..23 = point index, 24 = bear off
  die: number;
}

export interface BgState {
  // positive count = P1, negative count = P2
  points: number[]; // length 24
  bar1: number;
  bar2: number;
  off1: number;
  off2: number;
}

export function createBgState(): BgState {
  const points = Array<number>(24).fill(0);
  // Standard Backgammon setup (P1 moves 23 -> 0, P2 moves 0 -> 23)
  points[23] = 2;
  points[12] = 5;
  points[7] = 3;
  points[5] = 5;

  points[0] = -2;
  points[11] = -5;
  points[16] = -3;
  points[18] = -5;

  return { points, bar1: 0, bar2: 0, off1: 0, off2: 0 };
}

export function cloneBgState(s: BgState): BgState {
  return { points: s.points.slice(), bar1: s.bar1, bar2: s.bar2, off1: s.off1, off2: s.off2 };
}

export function encodeBgState(s: BgState): string {
  return `${s.points.join(',')}|${s.bar1},${s.bar2},${s.off1},${s.off2}`;
}

export function decodeBgState(raw: string): BgState {
  const [pts = '', meta = '0,0,0,0'] = raw.split('|');
  const parsed = pts.split(',').map((x) => Number(x) || 0);
  const points = Array.from({ length: 24 }, (_, i) => parsed[i] ?? 0);
  const [bar1 = 0, bar2 = 0, off1 = 0, off2 = 0] = meta.split(',').map((x) => Number(x) || 0);
  return { points, bar1, bar2, off1, off2 };
}

export function deriveBackgammonDice(seed: number, turnCount: number): number[] {
  const rng = deriveStepRng(seed, turnCount, 777);
  const d1 = Math.floor(rng() * 6) + 1;
  const d2 = Math.floor(rng() * 6) + 1;
  return d1 === d2 ? [d1, d1, d1, d1] : [d1, d2];
}

export function allInHome(state: BgState, player: BgPlayer): boolean {
  if (player === 1) {
    if (state.bar1 > 0) return false;
    for (let i = 6; i < 24; i++) if (state.points[i] > 0) return false;
    return true;
  }
  if (state.bar2 > 0) return false;
  for (let i = 0; i < 18; i++) if (state.points[i] < 0) return false;
  return true;
}

function getSingleStepTargets(state: BgState, player: BgPlayer, die: number): BgStep[] {
  const steps: BgStep[] = [];
  const bar = player === 1 ? state.bar1 : state.bar2;
  if (bar > 0) {
    const dest = player === 1 ? 24 - die : die - 1;
    const occ = state.points[dest];
    const blocked = player === 1 ? occ <= -2 : occ >= 2;
    if (!blocked) steps.push({ from: -1, to: dest, die });
    return steps;
  }

  const canBearOff = allInHome(state, player);
  for (let i = 0; i < 24; i++) {
    const occ = state.points[i];
    if (player === 1 && occ <= 0) continue;
    if (player === 2 && occ >= 0) continue;

    const target = player === 1 ? i - die : i + die;
    if (player === 1) {
      if (target >= 0) {
        if (state.points[target] > -2) steps.push({ from: i, to: target, die });
      } else if (canBearOff) {
        // Exact off or highest occupied point if die exceeds
        const hasHigher = state.points.slice(i + 1, 6).some((v) => v > 0);
        if (target === -1 || !hasHigher) steps.push({ from: i, to: 24, die });
      }
    } else {
      if (target <= 23) {
        if (state.points[target] < 2) steps.push({ from: i, to: target, die });
      } else if (canBearOff) {
        const hasHigher = state.points.slice(18, i).some((v) => v < 0);
        if (target === 24 || !hasHigher) steps.push({ from: i, to: 24, die });
      }
    }
  }
  return steps;
}

export function applyBgStep(state: BgState, step: BgStep, player: BgPlayer): BgState | null {
  const legal = getSingleStepTargets(state, player, step.die);
  if (!legal.some((s) => s.from === step.from && s.to === step.to)) return null;

  const next = cloneBgState(state);
  if (step.from === -1) {
    if (player === 1) next.bar1 -= 1;
    else next.bar2 -= 1;
  } else {
    next.points[step.from] += player === 1 ? -1 : 1;
  }

  if (step.to === 24) {
    if (player === 1) next.off1 += 1;
    else next.off2 += 1;
    return next;
  }

  // Hit blot if opponent has exactly 1 checker
  if (player === 1) {
    if (next.points[step.to] === -1) {
      next.points[step.to] = 1;
      next.bar2 += 1;
    } else {
      next.points[step.to] += 1;
    }
  } else {
    if (next.points[step.to] === 1) {
      next.points[step.to] = -1;
      next.bar1 += 1;
    } else {
      next.points[step.to] -= 1;
    }
  }
  return next;
}

export function checkBgWinner(state: BgState): BgPlayer | null {
  if (state.off1 >= 15) return 1;
  if (state.off2 >= 15) return 2;
  return null;
}

function collectTurnSequences(
  state: BgState,
  remainingDice: number[],
  player: BgPlayer,
  acc: BgStep[],
  out: BgStep[][],
  seenStates: Set<string>,
) {
  if (remainingDice.length === 0 || checkBgWinner(state) !== null) {
    out.push(acc);
    return;
  }
  const uniqueDice = Array.from(new Set(remainingDice));
  let movedAny = false;
  for (const die of uniqueDice) {
    const idx = remainingDice.indexOf(die);
    const nextDice = remainingDice.slice();
    nextDice.splice(idx, 1);
    const candidates = getSingleStepTargets(state, player, die);
    for (const step of candidates) {
      const next = applyBgStep(state, step, player);
      if (!next) continue;
      movedAny = true;
      const sig = `${encodeBgState(next)}#${nextDice.slice().sort().join('')}`;
      if (out.length < 180 && !seenStates.has(sig)) {
        seenStates.add(sig);
        collectTurnSequences(next, nextDice, player, [...acc, step], out, seenStates);
      }
    }
  }
  if (!movedAny) out.push(acc);
}

/**
 * Returns legal complete turn sequences obeying max-dice and higher-die rules.
 */
export function getLegalBgTurns(state: BgState, dice: number[], player: BgPlayer): BgStep[][] {
  const all: BgStep[][] = [];
  collectTurnSequences(state, dice, player, [], all, new Set());
  if (all.length === 0) return [[]];
  const maxLen = Math.max(...all.map((s) => s.length));
  const longest = all.filter((s) => s.length === maxLen);
  if (maxLen === 1 && dice.length === 2 && dice[0] !== dice[1]) {
    const maxDie = Math.max(dice[0], dice[1]);
    const withHigh = longest.filter((s) => s[0].die === maxDie);
    if (withHigh.length > 0) return withHigh;
  }
  return longest;
}

function evaluateBg(state: BgState, ai: BgPlayer): number {
  let score = 0;
  for (let i = 0; i < 24; i++) {
    const v = state.points[i];
    if (v > 0) {
      const dist = i + 1;
      const val = -dist * v + (v === 1 ? -14 : 5);
      score += ai === 1 ? val : -val;
    } else if (v < 0) {
      const n = -v;
      const dist = 24 - i;
      const val = -dist * n + (n === 1 ? -14 : 5);
      score += ai === 2 ? val : -val;
    }
  }
  score += ai === 1 ? state.off1 * 45 - state.bar1 * 35 + state.bar2 * 25 : state.off2 * 45 - state.bar2 * 35 + state.bar1 * 25;
  return score;
}

export function chooseBgAiTurn(
  state: BgState,
  dice: number[],
  ai: BgPlayer,
  difficulty: BgDifficulty,
  rng: () => number = Math.random,
): BgStep[] {
  const turns = getLegalBgTurns(state, dice, ai);
  if (turns.length <= 1) return turns[0] ?? [];
  if (difficulty === 'easy' && rng() < 0.65) {
    return turns[Math.floor(rng() * turns.length)];
  }
  let best = turns[0];
  let bestScore = -Infinity;
  for (const seq of turns) {
    let cur = state;
    for (const st of seq) cur = applyBgStep(cur, st, ai) ?? cur;
    const sc = evaluateBg(cur, ai) + (difficulty === 'normal' ? rng() * 6 : 0);
    if (sc > bestScore) {
      bestScore = sc;
      best = seq;
    }
  }
  return best;
}

export function formatBgSteps(steps: BgStep[]): string {
  if (steps.length === 0) return 'PASS';
  return steps.map((s) => `${s.from}:${s.to}:${s.die}`).join(';');
}

export function parseBgSteps(payload: string): BgStep[] | null {
  if (payload === 'PASS') return [];
  const parts = payload.split(';');
  const steps: BgStep[] = [];
  for (const p of parts) {
    const [f, t, d] = p.split(':').map(Number);
    if (!Number.isInteger(f) || !Number.isInteger(t) || !Number.isInteger(d)) return null;
    if (f < -1 || f > 23 || t < 0 || t > 24 || d < 1 || d > 6) return null;
    steps.push({ from: f, to: t, die: d });
  }
  return steps;
}

export function replayBackgammonMoves(
  seed: number,
  moves: Array<{ turnIndex: number; payload: string; stateAfter: string; playerId: string }>,
  p1Id: string,
  p2Id: string,
): { valid: boolean; state: BgState; winner: BgPlayer | null } {
  let state = createBgState();
  for (let i = 0; i < moves.length; i++) {
    const m = moves[i];
    if (!m || m.turnIndex !== i) return { valid: false, state, winner: null };
    const player: BgPlayer = i % 2 === 0 ? 1 : 2;
    const expectedUid = player === 1 ? p1Id : p2Id;
    if (m.playerId !== expectedUid) return { valid: false, state, winner: null };
    if (checkBgWinner(state) !== null) return { valid: false, state, winner: null };

    const steps = parseBgSteps(m.payload);
    if (!steps) return { valid: false, state, winner: null };
    const dice = deriveBackgammonDice(seed, i);
    const legalTurns = getLegalBgTurns(state, dice, player);
    const sig = formatBgSteps(steps);
    if (!legalTurns.some((t) => formatBgSteps(t) === sig)) {
      return { valid: false, state, winner: null };
    }
    let next = state;
    for (const st of steps) {
      const applied = applyBgStep(next, st, player);
      if (!applied) return { valid: false, state, winner: null };
      next = applied;
    }
    state = next;
    if (encodeBgState(state) !== m.stateAfter) {
      return { valid: false, state, winner: null };
    }
  }
  return { valid: true, state, winner: checkBgWinner(state) };
}

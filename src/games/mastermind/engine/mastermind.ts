import { createSeededRng } from '../../../platform/rng';

export type MastermindDifficulty = 'easy' | 'normal' | 'hard';

export interface MastermindConfig {
  pegs: number;
  colors: number;
  allowDuplicates: boolean;
  maxTurns: number;
}

export const MASTERMIND_CONFIGS: Record<MastermindDifficulty, MastermindConfig> = {
  easy: { pegs: 4, colors: 6, allowDuplicates: false, maxTurns: 10 },
  normal: { pegs: 4, colors: 6, allowDuplicates: true, maxTurns: 10 },
  hard: { pegs: 5, colors: 8, allowDuplicates: true, maxTurns: 12 },
};

export interface PegVisual {
  fill: string;
  stroke: string;
  symbol: string;
  name: { zhTW: string; en: string };
}

export const MASTERMIND_PEGS: PegVisual[] = [
  { fill: '#ef4444', stroke: '#991b1b', symbol: '●', name: { zhTW: '紅', en: 'Red' } },
  { fill: '#2563eb', stroke: '#1e3a8a', symbol: '▲', name: { zhTW: '藍', en: 'Blue' } },
  { fill: '#16a34a', stroke: '#14532d', symbol: '■', name: { zhTW: '綠', en: 'Green' } },
  { fill: '#eab308', stroke: '#854d0e', symbol: '◆', name: { zhTW: '黃', en: 'Yellow' } },
  { fill: '#9333ea', stroke: '#581c87', symbol: '★', name: { zhTW: '紫', en: 'Purple' } },
  { fill: '#f97316', stroke: '#9a3412', symbol: '✚', name: { zhTW: '橘', en: 'Orange' } },
  { fill: '#06b6d4', stroke: '#155e75', symbol: '▼', name: { zhTW: '青', en: 'Cyan' } },
  { fill: '#ec4899', stroke: '#9d174d', symbol: '⬟', name: { zhTW: '粉', en: 'Pink' } },
];

export interface MastermindFeedback {
  blacks: number; // exact match (color + position)
  whites: number; // color match in wrong position
}

export function generateMastermindSecret(
  difficulty: MastermindDifficulty,
  rng: () => number = Math.random,
): number[] {
  const cfg = MASTERMIND_CONFIGS[difficulty];
  if (!cfg.allowDuplicates) {
    const pool = Array.from({ length: cfg.colors }, (_, i) => i);
    for (let i = pool.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      const tmp = pool[i];
      pool[i] = pool[j];
      pool[j] = tmp;
    }
    return pool.slice(0, cfg.pegs);
  }
  return Array.from({ length: cfg.pegs }, () => Math.floor(rng() * cfg.colors));
}

export function scoreMastermindGuess(secret: number[], guess: number[]): MastermindFeedback {
  let blacks = 0;
  const sCounts = new Array<number>(10).fill(0);
  const gCounts = new Array<number>(10).fill(0);
  for (let i = 0; i < secret.length; i++) {
    if (guess[i] === secret[i]) {
      blacks += 1;
    } else {
      sCounts[secret[i]] = (sCounts[secret[i]] ?? 0) + 1;
      gCounts[guess[i]] = (gCounts[guess[i]] ?? 0) + 1;
    }
  }
  let whites = 0;
  for (let c = 0; c < 10; c++) {
    whites += Math.min(sCounts[c], gCounts[c]);
  }
  return { blacks, whites };
}

export function parseMastermindPayload(payload: string, cfg: MastermindConfig): number[] | null {
  if (payload.length !== cfg.pegs) return null;
  const arr: number[] = [];
  for (const ch of payload) {
    const n = Number(ch);
    if (!Number.isInteger(n) || n < 0 || n >= cfg.colors) return null;
    arr.push(n);
  }
  if (!cfg.allowDuplicates && new Set(arr).size !== arr.length) return null;
  return arr;
}

export function roundSecretForRace(seed: number, difficulty: MastermindDifficulty, round: number): number[] {
  const mixed = ((seed ^ Math.imul(round + 1, 2654435761)) >>> 0) || 1;
  return generateMastermindSecret(difficulty, createSeededRng(mixed));
}

export function replayMastermindMoves(
  seed: number,
  difficulty: MastermindDifficulty,
  moves: Array<{ uid: string; moveIndex: number; payload: string }>,
  uid: string,
): { valid: boolean; score: number; moves: number; maxCombo: number; roundsSolved: number } {
  const cfg = MASTERMIND_CONFIGS[difficulty];
  const mine = moves.filter((m) => m.uid === uid).sort((a, b) => a.moveIndex - b.moveIndex);
  let round = 0;
  let turnsInRound = 0;
  let secret = roundSecretForRace(seed, difficulty, round);
  let score = 0;
  let roundsSolved = 0;

  for (let i = 0; i < mine.length; i++) {
    const m = mine[i];
    if (m.moveIndex !== i + 1) {
      return { valid: false, score: 0, moves: 0, maxCombo: 0, roundsSolved: 0 };
    }
    const guess = parseMastermindPayload(m.payload, cfg);
    if (!guess) {
      return { valid: false, score: 0, moves: 0, maxCombo: 0, roundsSolved: 0 };
    }
    turnsInRound += 1;
    const fb = scoreMastermindGuess(secret, guess);
    if (fb.blacks === cfg.pegs) {
      roundsSolved += 1;
      score += 1000 + (cfg.maxTurns - turnsInRound) * 120;
      round += 1;
      turnsInRound = 0;
      secret = roundSecretForRace(seed, difficulty, round);
    } else if (turnsInRound >= cfg.maxTurns) {
      round += 1;
      turnsInRound = 0;
      secret = roundSecretForRace(seed, difficulty, round);
    } else {
      // small partial feedback progress bonus for live leaderboard movement
      score += fb.blacks * 25 + fb.whites * 10;
    }
  }

  return {
    valid: true,
    score,
    moves: mine.length,
    maxCombo: roundsSolved,
    roundsSolved,
  };
}

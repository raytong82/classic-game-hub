import { createSeededRng } from '../../../platform/rng';

export type YahtzeeCategory =
  | 'ones'
  | 'twos'
  | 'threes'
  | 'fours'
  | 'fives'
  | 'sixes'
  | 'threeKind'
  | 'fourKind'
  | 'fullHouse'
  | 'smallStraight'
  | 'largeStraight'
  | 'yahtzee'
  | 'chance';

export const YAHTZEE_CATEGORIES: YahtzeeCategory[] = [
  'ones',
  'twos',
  'threes',
  'fours',
  'fives',
  'sixes',
  'threeKind',
  'fourKind',
  'fullHouse',
  'smallStraight',
  'largeStraight',
  'yahtzee',
  'chance',
];

export const YAHTZEE_LABELS: Record<YahtzeeCategory, { zhTW: string; en: string }> = {
  ones: { zhTW: '一點', en: 'Ones' },
  twos: { zhTW: '二點', en: 'Twos' },
  threes: { zhTW: '三點', en: 'Threes' },
  fours: { zhTW: '四點', en: 'Fours' },
  fives: { zhTW: '五點', en: 'Fives' },
  sixes: { zhTW: '六點', en: 'Sixes' },
  threeKind: { zhTW: '三條', en: '3 of a Kind' },
  fourKind: { zhTW: '鐵支', en: '4 of a Kind' },
  fullHouse: { zhTW: '葫蘆', en: 'Full House' },
  smallStraight: { zhTW: '小順', en: 'Sm. Straight' },
  largeStraight: { zhTW: '大順', en: 'Lg. Straight' },
  yahtzee: { zhTW: '快艇', en: 'Yahtzee' },
  chance: { zhTW: '機會', en: 'Chance' },
};

export type YahtzeeScorecard = Partial<Record<YahtzeeCategory, number>>;

export interface Yahtzee2PState {
  p1: YahtzeeScorecard;
  p2: YahtzeeScorecard;
  turnCount: number; // 0..26 (even = p1, odd = p2)
}

export function scoreYahtzeeCategory(dice: number[], cat: YahtzeeCategory): number {
  const counts = [0, 0, 0, 0, 0, 0, 0];
  let sum = 0;
  for (const d of dice) {
    if (d >= 1 && d <= 6) {
      counts[d]++;
      sum += d;
    }
  }
  switch (cat) {
    case 'ones': return counts[1] * 1;
    case 'twos': return counts[2] * 2;
    case 'threes': return counts[3] * 3;
    case 'fours': return counts[4] * 4;
    case 'fives': return counts[5] * 5;
    case 'sixes': return counts[6] * 6;
    case 'threeKind': return counts.some((c) => c >= 3) ? sum : 0;
    case 'fourKind': return counts.some((c) => c >= 4) ? sum : 0;
    case 'fullHouse': {
      const has3 = counts.some((c) => c === 3);
      const has2 = counts.some((c) => c === 2);
      const has5 = counts.some((c) => c === 5);
      return (has3 && has2) || has5 ? 25 : 0;
    }
    case 'smallStraight': {
      const s = counts.slice(1).map((c) => (c > 0 ? '1' : '0')).join('');
      return s.includes('1111') ? 30 : 0;
    }
    case 'largeStraight': {
      const s = counts.slice(1).map((c) => (c > 0 ? '1' : '0')).join('');
      return s === '111110' || s === '011111' ? 40 : 0;
    }
    case 'yahtzee': return counts.some((c) => c === 5) ? 50 : 0;
    case 'chance': return sum;
  }
}

export function getYahtzeeTotals(card: YahtzeeScorecard): { upper: number; bonus: number; total: number } {
  const upperCats: YahtzeeCategory[] = ['ones', 'twos', 'threes', 'fours', 'fives', 'sixes'];
  const upper = upperCats.reduce((acc, c) => acc + (card[c] ?? 0), 0);
  const bonus = upper >= 63 ? 35 : 0;
  const lower = YAHTZEE_CATEGORIES.slice(6).reduce((acc, c) => acc + (card[c] ?? 0), 0);
  return { upper, bonus, total: upper + bonus + lower };
}

export function rollYahtzeeDiceSeeded(
  seed: number,
  turnIndex: number,
  rollIndex: number, // 0, 1, or 2
  prevDice: number[],
  heldMask: number, // bit i = 1 means keep prevDice[i]
): number[] {
  const rng = createSeededRng(((seed ^ ((turnIndex + 1) * 2654435761) ^ ((rollIndex + 1) * 2246822519)) >>> 0) || 1);
  const next: number[] = [];
  for (let i = 0; i < 5; i++) {
    if (rollIndex > 0 && ((heldMask >> i) & 1) === 1 && prevDice[i] >= 1 && prevDice[i] <= 6) {
      next.push(prevDice[i]);
    } else {
      next.push(Math.floor(rng() * 6) + 1);
    }
  }
  return next;
}

export function createYahtzee2PState(): Yahtzee2PState {
  return { p1: {}, p2: {}, turnCount: 0 };
}

function serializeCard(card: YahtzeeScorecard): string {
  return YAHTZEE_CATEGORIES.map((c) => (card[c] === undefined ? '-' : String(card[c]))).join(',');
}

function deserializeCard(raw: string): YahtzeeScorecard | null {
  const parts = raw.split(',');
  if (parts.length !== 13) return null;
  const card: YahtzeeScorecard = {};
  for (let i = 0; i < 13; i++) {
    if (parts[i] === '-') continue;
    const v = Number(parts[i]);
    if (!Number.isInteger(v) || v < 0 || v > 50) return null;
    card[YAHTZEE_CATEGORIES[i]] = v;
  }
  return card;
}

export function serializeYahtzee2PState(s: Yahtzee2PState): string {
  return `${serializeCard(s.p1)}|${serializeCard(s.p2)}|${s.turnCount}`;
}

export function deserializeYahtzee2PState(raw: string): Yahtzee2PState | null {
  const parts = raw.split('|');
  if (parts.length !== 3) return null;
  const p1 = deserializeCard(parts[0]);
  const p2 = deserializeCard(parts[1]);
  const turnCount = Number(parts[2]);
  if (!p1 || !p2 || !Number.isInteger(turnCount) || turnCount < 0 || turnCount > 26) return null;
  return { p1, p2, turnCount };
}

export interface YahtzeeTurnAction {
  hold1: number; // -1 if stopped after roll 1, else 0..31
  hold2: number; // -1 if stopped after roll 2, else 0..31
  catIdx: number; // 0..12
}

export function encodeYahtzeeAction(a: YahtzeeTurnAction): string {
  return `${a.hold1},${a.hold2},${a.catIdx}`;
}

export function decodeYahtzeeAction(payload: string): YahtzeeTurnAction | null {
  const parts = payload.split(',');
  if (parts.length !== 3) return null;
  const hold1 = Number(parts[0]);
  const hold2 = Number(parts[1]);
  const catIdx = Number(parts[2]);
  if (!Number.isInteger(hold1) || hold1 < -1 || hold1 > 31) return null;
  if (!Number.isInteger(hold2) || hold2 < -1 || hold2 > 31) return null;
  if (hold1 === -1 && hold2 !== -1) return null;
  if (!Number.isInteger(catIdx) || catIdx < 0 || catIdx > 12) return null;
  return { hold1, hold2, catIdx };
}

export function applyYahtzee2PTurn(
  state: Yahtzee2PState,
  seed: number,
  action: YahtzeeTurnAction,
): Yahtzee2PState | null {
  if (state.turnCount >= 26) return null;
  const side = state.turnCount % 2 === 0 ? 'p1' : 'p2';
  const cat = YAHTZEE_CATEGORIES[action.catIdx];
  if (!cat || state[side][cat] !== undefined) return null;

  let dice = rollYahtzeeDiceSeeded(seed, state.turnCount, 0, [], 0);
  if (action.hold1 >= 0) {
    dice = rollYahtzeeDiceSeeded(seed, state.turnCount, 1, dice, action.hold1);
    if (action.hold2 >= 0) {
      dice = rollYahtzeeDiceSeeded(seed, state.turnCount, 2, dice, action.hold2);
    }
  }
  const pts = scoreYahtzeeCategory(dice, cat);
  const nextCard: YahtzeeScorecard = { ...state[side], [cat]: pts };
  return {
    p1: side === 'p1' ? nextCard : state.p1,
    p2: side === 'p2' ? nextCard : state.p2,
    turnCount: state.turnCount + 1,
  };
}

export function getYahtzee2PWinner(state: Yahtzee2PState): 'p1' | 'p2' | 'draw' | null {
  if (state.turnCount < 26) return null;
  const t1 = getYahtzeeTotals(state.p1).total;
  const t2 = getYahtzeeTotals(state.p2).total;
  return t1 === t2 ? 'draw' : t1 > t2 ? 'p1' : 'p2';
}

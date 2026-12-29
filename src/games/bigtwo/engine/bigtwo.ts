import { createStandardDeck, shuffleCards, type PlayingCardData, type Suit } from '../../../platform/cards/deck';

export type BigTwoDifficulty = 'easy' | 'normal';
export type ComboType = 'single' | 'pair' | 'triple' | 'straight' | 'flush' | 'fullhouse' | 'fourkind' | 'straightflush';

export interface BigTwoCombo {
  type: ComboType;
  cards: PlayingCardData[];
  strength: number; // comparable ONLY within same length (and 5-card hierarchy)
}

const SUIT_ORDER: Record<Suit, number> = { diamonds: 0, clubs: 1, hearts: 2, spades: 3 };

// Big Two rank order: 3=0, 4=1, ..., K=10, A=11, 2=12
export function btRankValue(rank: number): number {
  if (rank === 1) return 11;
  if (rank === 2) return 12;
  return rank - 3;
}

export function btSuitValue(suit: Suit): number {
  return SUIT_ORDER[suit];
}

export function btCardPower(card: PlayingCardData): number {
  return btRankValue(card.rank) * 4 + btSuitValue(card.suit);
}

export function isThreeOfDiamonds(card: PlayingCardData): boolean {
  return card.rank === 3 && card.suit === 'diamonds';
}

export function sortHandByRank(cards: PlayingCardData[]): PlayingCardData[] {
  return cards.slice().sort((a, b) => btCardPower(a) - btCardPower(b));
}

export function sortHandBySuit(cards: PlayingCardData[]): PlayingCardData[] {
  return cards.slice().sort((a, b) => {
    const s = btSuitValue(a.suit) - btSuitValue(b.suit);
    return s !== 0 ? s : btRankValue(a.rank) - btRankValue(b.rank);
  });
}

function straightInfo(cards: PlayingCardData[]): { valid: boolean; keyCard: PlayingCardData; order: number } {
  const ranks = cards.map((c) => c.rank).sort((a, b) => a - b);
  const sig = ranks.join(',');
  // Special Big Two straights: A-2-3-4-5 and 2-3-4-5-6
  if (sig === '1,2,3,4,5') {
    const two = cards.find((c) => c.rank === 2)!;
    return { valid: true, keyCard: two, order: 1 };
  }
  if (sig === '2,3,4,5,6') {
    const two = cards.find((c) => c.rank === 2)!;
    return { valid: true, keyCard: two, order: 2 };
  }
  // Standard ascending straights 3-4-5-6-7 .. 9-10-J-Q-K
  let consec = true;
  for (let i = 1; i < 5; i++) {
    if (ranks[i] !== ranks[i - 1] + 1) consec = false;
  }
  if (consec && ranks[0] >= 3) {
    const high = cards.slice().sort((a, b) => btCardPower(a) - btCardPower(b))[4];
    return { valid: true, keyCard: high, order: 0 };
  }
  // 10-J-Q-K-A
  if (sig === '1,10,11,12,13') {
    const ace = cards.find((c) => c.rank === 1)!;
    return { valid: true, keyCard: ace, order: 0 };
  }
  return { valid: false, keyCard: cards[0], order: 0 };
}

export function classifyBigTwoCombo(cards: PlayingCardData[]): BigTwoCombo | null {
  const sorted = sortHandByRank(cards);
  const n = sorted.length;
  if (n === 1) {
    return { type: 'single', cards: sorted, strength: btCardPower(sorted[0]) };
  }
  if (n === 2) {
    if (sorted[0].rank !== sorted[1].rank) return null;
    return { type: 'pair', cards: sorted, strength: btCardPower(sorted[1]) };
  }
  if (n === 3) {
    if (sorted[0].rank !== sorted[1].rank || sorted[1].rank !== sorted[2].rank) return null;
    return { type: 'triple', cards: sorted, strength: btCardPower(sorted[2]) };
  }
  if (n === 5) {
    const counts = new Map<number, PlayingCardData[]>();
    for (const c of sorted) {
      const list = counts.get(c.rank) ?? [];
      list.push(c);
      counts.set(c.rank, list);
    }
    const groups = Array.from(counts.values()).sort((a, b) => b.length - a.length);
    const isFlush = sorted.every((c) => c.suit === sorted[0].suit);
    const st = straightInfo(sorted);

    if (st.valid && isFlush) {
      return { type: 'straightflush', cards: sorted, strength: 5_000_000 + st.order * 1000 + btCardPower(st.keyCard) };
    }
    if (groups[0].length === 4) {
      return { type: 'fourkind', cards: sorted, strength: 4_000_000 + btRankValue(groups[0][0].rank) * 100 };
    }
    if (groups[0].length === 3 && groups[1]?.length === 2) {
      return { type: 'fullhouse', cards: sorted, strength: 3_000_000 + btRankValue(groups[0][0].rank) * 100 };
    }
    if (isFlush) {
      return { type: 'flush', cards: sorted, strength: 2_000_000 + btSuitValue(sorted[4].suit) * 100 + btCardPower(sorted[4]) };
    }
    if (st.valid) {
      return { type: 'straight', cards: sorted, strength: 1_000_000 + st.order * 1000 + btCardPower(st.keyCard) };
    }
  }
  return null;
}

export function canBeatBigTwoCombo(
  candidate: BigTwoCombo,
  target: BigTwoCombo | null,
  mustInclude3D: boolean,
): boolean {
  if (mustInclude3D && !candidate.cards.some(isThreeOfDiamonds)) {
    return false;
  }
  if (!target) return true;
  if (candidate.cards.length !== target.cards.length) return false;
  return candidate.strength > target.strength;
}

export function dealBigTwoHands(rng: () => number = Math.random): {
  hands: PlayingCardData[][];
  startingSeat: number;
} {
  const deck = shuffleCards(createStandardDeck(0, true), rng);
  const hands: PlayingCardData[][] = [[], [], [], []];
  for (let i = 0; i < 52; i++) {
    hands[i % 4].push(deck[i]);
  }
  let startingSeat = 0;
  for (let seat = 0; seat < 4; seat++) {
    hands[seat] = sortHandByRank(hands[seat]);
    if (hands[seat].some(isThreeOfDiamonds)) startingSeat = seat;
  }
  return { hands, startingSeat };
}

export function generateValidCombos(
  hand: PlayingCardData[],
  target: BigTwoCombo | null,
  mustInclude3D: boolean,
): BigTwoCombo[] {
  const sorted = sortHandByRank(hand);
  const out: BigTwoCombo[] = [];
  const tryPush = (cards: PlayingCardData[]) => {
    const combo = classifyBigTwoCombo(cards);
    if (combo && canBeatBigTwoCombo(combo, target, mustInclude3D)) {
      out.push(combo);
    }
  };

  if (!target || target.cards.length === 1) {
    for (const c of sorted) tryPush([c]);
  }
  if (!target || target.cards.length === 2) {
    for (let i = 0; i < sorted.length; i++) {
      for (let j = i + 1; j < sorted.length; j++) {
        if (sorted[i].rank === sorted[j].rank) tryPush([sorted[i], sorted[j]]);
      }
    }
  }
  if (!target || target.cards.length === 3) {
    const byRank = new Map<number, PlayingCardData[]>();
    for (const c of sorted) {
      const l = byRank.get(c.rank) ?? [];
      l.push(c);
      byRank.set(c.rank, l);
    }
    for (const l of byRank.values()) {
      if (l.length >= 3) tryPush(l.slice(0, 3));
    }
  }
  if (!target || target.cards.length === 5) {
    // Full houses, quads, flushes, straights
    const byRank = new Map<number, PlayingCardData[]>();
    const bySuit = new Map<Suit, PlayingCardData[]>();
    for (const c of sorted) {
      const rl = byRank.get(c.rank) ?? []; rl.push(c); byRank.set(c.rank, rl);
      const sl = bySuit.get(c.suit) ?? []; sl.push(c); bySuit.set(c.suit, sl);
    }
    const trips = Array.from(byRank.values()).filter((l) => l.length >= 3);
    const pairs = Array.from(byRank.values()).filter((l) => l.length >= 2);
    for (const t of trips) {
      for (const p of pairs) {
        if (t[0].rank !== p[0].rank) tryPush([...t.slice(0, 3), ...p.slice(0, 2)]);
      }
    }
    for (const q of byRank.values()) {
      if (q.length === 4) {
        const kicker = sorted.find((c) => c.rank !== q[0].rank);
        if (kicker) tryPush([...q, kicker]);
      }
    }
    for (const fl of bySuit.values()) {
      if (fl.length >= 5) tryPush(fl.slice(0, 5));
      if (fl.length >= 6) tryPush(fl.slice(fl.length - 5));
    }
    // Check straights using 1 card per rank
    const uniqueRanks = Array.from(byRank.keys());
    if (uniqueRanks.length >= 5) {
      const rankOrders = [
        [3, 4, 5, 6, 7], [4, 5, 6, 7, 8], [5, 6, 7, 8, 9], [6, 7, 8, 9, 10],
        [7, 8, 9, 10, 11], [8, 9, 10, 11, 12], [9, 10, 11, 12, 13], [10, 11, 12, 13, 1],
        [1, 2, 3, 4, 5], [2, 3, 4, 5, 6],
      ];
      for (const seq of rankOrders) {
        if (seq.every((r) => byRank.has(r))) {
          const pick = seq.map((r) => {
            const list = byRank.get(r)!;
            if (mustInclude3D && r === 3) return list.find(isThreeOfDiamonds) ?? list[0];
            return list[0];
          });
          tryPush(pick);
        }
      }
    }
  }
  out.sort((a, b) => a.strength - b.strength);
  return out;
}

export function chooseBigTwoAiMove(
  hand: PlayingCardData[],
  target: BigTwoCombo | null,
  mustInclude3D: boolean,
  difficulty: BigTwoDifficulty,
): BigTwoCombo | null {
  const valid = generateValidCombos(hand, target, mustInclude3D);
  if (valid.length === 0) return null;
  if (!target) {
    // Prefer largest combo first on free lead to shed cards quickly
    const five = valid.filter((v) => v.cards.length === 5);
    if (five.length > 0 && difficulty === 'normal') return five[0];
    const pairs = valid.filter((v) => v.cards.length === 2);
    if (pairs.length > 0) return pairs[0];
    return valid[0];
  }
  if (difficulty === 'easy') {
    return valid[0];
  }
  // Normal: avoid breaking pairs/2s unless winning or necessary
  const nonTwo = valid.find((v) => !v.cards.some((c) => c.rank === 2) || hand.length <= 2);
  return nonTwo ?? valid[0];
}

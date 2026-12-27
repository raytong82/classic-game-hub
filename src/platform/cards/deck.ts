export type Suit = 'spades' | 'hearts' | 'diamonds' | 'clubs';
export type Rank = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12 | 13;

export const ALL_SUITS: Suit[] = ['spades', 'hearts', 'diamonds', 'clubs'];
export const ALL_RANKS: Rank[] = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13];

export interface PlayingCardData {
  id: string;
  suit: Suit;
  rank: Rank;
  faceUp: boolean;
}

export function isRedSuit(suit: Suit): boolean {
  return suit === 'hearts' || suit === 'diamonds';
}

export function suitSymbol(suit: Suit): string {
  if (suit === 'spades') return '♠';
  if (suit === 'hearts') return '♥';
  if (suit === 'diamonds') return '♦';
  return '♣';
}

export function suitName(suit: Suit, zh: boolean): string {
  if (suit === 'spades') return zh ? '黑桃' : 'Spades';
  if (suit === 'hearts') return zh ? '紅心' : 'Hearts';
  if (suit === 'diamonds') return zh ? '方塊' : 'Diamonds';
  return zh ? '梅花' : 'Clubs';
}

export function rankLabel(rank: Rank): string {
  if (rank === 1) return 'A';
  if (rank === 11) return 'J';
  if (rank === 12) return 'Q';
  if (rank === 13) return 'K';
  return String(rank);
}

export function createSeededCardRng(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function createStandardDeck(deckIndex: number = 0, faceUp: boolean = false): PlayingCardData[] {
  const deck: PlayingCardData[] = [];
  for (const suit of ALL_SUITS) {
    for (const rank of ALL_RANKS) {
      deck.push({
        id: `d${deckIndex}-${suit}-${rank}`,
        suit,
        rank,
        faceUp,
      });
    }
  }
  return deck;
}

export function createSuitRun(suit: Suit, deckIndex: number, faceUp: boolean = false): PlayingCardData[] {
  return ALL_RANKS.map((rank) => ({
    id: `d${deckIndex}-${suit}-${rank}`,
    suit,
    rank,
    faceUp,
  }));
}

export function shuffleCards<T>(cards: T[], rng: () => number = Math.random): T[] {
  const copy = cards.slice();
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    const tmp = copy[i];
    copy[i] = copy[j];
    copy[j] = tmp;
  }
  return copy;
}

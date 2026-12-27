import { createStandardDeck, shuffleCards, type PlayingCardData, type Rank, type Suit } from '../../../platform/cards/deck';

export type Seat = 0 | 1 | 2 | 3; // 0 = South (Player), 1 = West, 2 = North, 3 = East
export type PassDirection = 'left' | 'right' | 'across' | 'none';
export type HeartsDifficulty = 'easy' | 'normal';
export type HeartsTargetScore = 50 | 100;

export interface TrickPlay {
  seat: Seat;
  card: PlayingCardData;
}

export interface TrickResult {
  winner: Seat;
  points: number;
  containsHeart: boolean;
  containsQueenSpades: boolean;
}

export interface RoundScoreResult {
  deltas: [number, number, number, number];
  moonShooter: Seat | null;
}

export const ALL_SEATS: Seat[] = [0, 1, 2, 3];

const SUIT_ORDER: Record<Suit, number> = {
  clubs: 0,
  diamonds: 1,
  spades: 2,
  hearts: 3,
};

export function heartsRankValue(rank: Rank): number {
  return rank === 1 ? 14 : rank;
}

export function isTwoOfClubs(card: PlayingCardData): boolean {
  return card.suit === 'clubs' && card.rank === 2;
}

export function isQueenOfSpades(card: PlayingCardData): boolean {
  return card.suit === 'spades' && card.rank === 12;
}

export function cardPenaltyPoints(card: PlayingCardData): number {
  if (card.suit === 'hearts') return 1;
  if (isQueenOfSpades(card)) return 13;
  return 0;
}

export function sortHeartsHand(hand: PlayingCardData[]): PlayingCardData[] {
  return hand.slice().sort((a, b) => {
    const suitDiff = SUIT_ORDER[a.suit] - SUIT_ORDER[b.suit];
    if (suitDiff !== 0) return suitDiff;
    return heartsRankValue(a.rank) - heartsRankValue(b.rank);
  });
}

export function getPassDirection(round: number): PassDirection {
  const dirs: PassDirection[] = ['left', 'right', 'across', 'none'];
  const idx = Math.max(0, round - 1) % 4;
  return dirs[idx];
}

export function passTargetSeat(from: Seat, dir: PassDirection): Seat {
  if (dir === 'left') return ((from + 1) % 4) as Seat;
  if (dir === 'right') return ((from + 3) % 4) as Seat;
  if (dir === 'across') return ((from + 2) % 4) as Seat;
  return from;
}

export function dealHeartsHands(rng: () => number = Math.random): PlayingCardData[][] {
  const deck = shuffleCards(createStandardDeck(0, true), rng);
  const hands: PlayingCardData[][] = [[], [], [], []];
  for (let i = 0; i < deck.length; i++) {
    hands[i % 4].push(deck[i]);
  }
  return hands.map(sortHeartsHand);
}

export function findTwoOfClubsOwner(hands: PlayingCardData[][]): Seat {
  for (let s = 0; s < 4; s++) {
    if (hands[s].some(isTwoOfClubs)) return s as Seat;
  }
  return 0;
}

export function selectAiPassCards(
  hand: PlayingCardData[],
  difficulty: HeartsDifficulty = 'normal',
  rng: () => number = Math.random,
): PlayingCardData[] {
  if (hand.length <= 3) return hand.slice();

  if (difficulty === 'easy') {
    const scored = hand.map((card) => ({
      card,
      score:
        (isQueenOfSpades(card) ? 20 : 0) +
        heartsRankValue(card.rank) +
        rng() * 14,
    }));
    scored.sort((a, b) => b.score - a.score);
    return scored.slice(0, 3).map((x) => x.card);
  }

  const suitCounts: Record<Suit, number> = { clubs: 0, diamonds: 0, spades: 0, hearts: 0 };
  for (const c of hand) suitCounts[c.suit] += 1;

  const scored = hand.map((card) => {
    const val = heartsRankValue(card.rank);
    let score = 0;
    if (isQueenOfSpades(card)) score += 100;
    else if (card.suit === 'spades' && val >= 13) score += 72 + val;
    else if (card.suit === 'hearts') score += 35 + val * 2.2;
    else if (suitCounts[card.suit] <= 3 && !isTwoOfClubs(card)) {
      // Passing from short non-heart/spade suits helps create voids
      score += 22 + val * 1.4 + (3 - suitCounts[card.suit]) * 10;
    } else {
      score += val;
    }
    if (isTwoOfClubs(card)) score -= 18;
    return { card, score };
  });

  scored.sort((a, b) => b.score - a.score);
  return scored.slice(0, 3).map((x) => x.card);
}

export function applyPassCards(
  hands: PlayingCardData[][],
  selections: Record<Seat, string[]>,
  dir: PassDirection,
): { hands: PlayingCardData[][]; receivedBySeat: Record<Seat, PlayingCardData[]> } {
  const receivedBySeat: Record<Seat, PlayingCardData[]> = { 0: [], 1: [], 2: [], 3: [] };
  if (dir === 'none') {
    return { hands: hands.map(sortHeartsHand), receivedBySeat };
  }

  const remaining: PlayingCardData[][] = [[], [], [], []];
  for (const seat of ALL_SEATS) {
    const selectedSet = new Set(selections[seat] ?? []);
    const target = passTargetSeat(seat, dir);
    for (const card of hands[seat]) {
      if (selectedSet.has(card.id)) {
        receivedBySeat[target].push(card);
      } else {
        remaining[seat].push(card);
      }
    }
  }

  const nextHands = ALL_SEATS.map((seat) => sortHeartsHand([...remaining[seat], ...receivedBySeat[seat]]));
  return { hands: nextHands, receivedBySeat };
}

export function getLegalHeartsPlays(
  hand: PlayingCardData[],
  trick: TrickPlay[],
  heartsBroken: boolean,
  isFirstTrick: boolean,
): PlayingCardData[] {
  if (hand.length === 0) return [];

  if (trick.length === 0) {
    if (isFirstTrick) {
      const twoC = hand.filter(isTwoOfClubs);
      if (twoC.length > 0) return twoC;
    }
    if (!heartsBroken) {
      const nonHearts = hand.filter((c) => c.suit !== 'hearts');
      if (nonHearts.length > 0) return nonHearts;
    }
    return hand.slice();
  }

  const leadSuit = trick[0].card.suit;
  const matchingSuit = hand.filter((c) => c.suit === leadSuit);
  if (matchingSuit.length > 0) return matchingSuit;

  if (isFirstTrick) {
    const safeCards = hand.filter((c) => cardPenaltyPoints(c) === 0);
    if (safeCards.length > 0) return safeCards;
  }

  return hand.slice();
}

export function evaluateTrick(trick: TrickPlay[]): TrickResult {
  if (trick.length === 0) {
    throw new Error('Cannot evaluate empty trick');
  }
  const leadSuit = trick[0].card.suit;
  let winner = trick[0].seat;
  let bestVal = heartsRankValue(trick[0].card.rank);
  let points = 0;
  let containsHeart = false;
  let containsQueenSpades = false;

  for (const play of trick) {
    points += cardPenaltyPoints(play.card);
    if (play.card.suit === 'hearts') containsHeart = true;
    if (isQueenOfSpades(play.card)) containsQueenSpades = true;
    if (play.card.suit === leadSuit) {
      const val = heartsRankValue(play.card.rank);
      if (val > bestVal) {
        bestVal = val;
        winner = play.seat;
      }
    }
  }

  return { winner, points, containsHeart, containsQueenSpades };
}

export function chooseAiHeartsPlay(
  hand: PlayingCardData[],
  trick: TrickPlay[],
  heartsBroken: boolean,
  isFirstTrick: boolean,
  difficulty: HeartsDifficulty = 'normal',
  rng: () => number = Math.random,
): PlayingCardData {
  const legal = getLegalHeartsPlays(hand, trick, heartsBroken, isFirstTrick);
  if (legal.length === 1) return legal[0];

  if (difficulty === 'easy') {
    const idx = Math.floor(rng() * legal.length);
    return legal[idx];
  }

  // Leading a trick
  if (trick.length === 0) {
    const nonSpadeDanger = legal.filter(
      (c) => !(c.suit === 'spades' && heartsRankValue(c.rank) >= 12),
    );
    const pool = nonSpadeDanger.length > 0 ? nonSpadeDanger : legal;
    const sorted = pool.slice().sort((a, b) => heartsRankValue(a.rank) - heartsRankValue(b.rank));
    return sorted[0];
  }

  const leadSuit = trick[0].card.suit;
  const currentHighVal = Math.max(
    ...trick.filter((p) => p.card.suit === leadSuit).map((p) => heartsRankValue(p.card.rank)),
  );
  const trickPenalty = trick.reduce((sum, p) => sum + cardPenaltyPoints(p.card), 0);
  const followingSuit = legal[0].suit === leadSuit;

  if (followingSuit) {
    const under = legal
      .filter((c) => heartsRankValue(c.rank) < currentHighVal)
      .sort((a, b) => heartsRankValue(b.rank) - heartsRankValue(a.rank));
    const over = legal
      .filter((c) => heartsRankValue(c.rank) > currentHighVal)
      .sort((a, b) => heartsRankValue(a.rank) - heartsRankValue(b.rank));

    // Try to play the highest card that still stays under the current winning card
    if (under.length > 0) {
      // Avoid dumping Q♠ unless necessary; actually dumping Q♠ safely under A♠/K♠ is great!
      const qs = under.find(isQueenOfSpades);
      if (qs) return qs;
      return under[0];
    }

    // Forced to win: if trick has penalty or we're last seat safely with 0 pts, play smartly
    if (trickPenalty === 0 && trick.length === 3) {
      const safeHigh = over.filter((c) => !isQueenOfSpades(c));
      if (safeHigh.length > 0) return safeHigh[safeHigh.length - 1];
    }

    // Otherwise shed the smallest winning card (avoiding Q♠ if alternatives exist)
    const noQs = over.filter((c) => !isQueenOfSpades(c));
    return noQs.length > 0 ? noQs[0] : over[0];
  }

  // Void in lead suit — dump the scariest cards first
  const qs = legal.find(isQueenOfSpades);
  if (qs) return qs;

  const highSpades = legal
    .filter((c) => c.suit === 'spades' && heartsRankValue(c.rank) >= 13)
    .sort((a, b) => heartsRankValue(b.rank) - heartsRankValue(a.rank));
  if (highSpades.length > 0) return highSpades[0];

  const hearts = legal
    .filter((c) => c.suit === 'hearts')
    .sort((a, b) => heartsRankValue(b.rank) - heartsRankValue(a.rank));
  if (hearts.length > 0) return hearts[0];

  return legal.slice().sort((a, b) => heartsRankValue(b.rank) - heartsRankValue(a.rank))[0];
}

export function scoreHeartsRound(roundPoints: [number, number, number, number]): RoundScoreResult {
  const shooterIdx = roundPoints.findIndex((pts) => pts === 26);
  if (shooterIdx !== -1) {
    const deltas: [number, number, number, number] = [26, 26, 26, 26];
    deltas[shooterIdx] = 0;
    return { deltas, moonShooter: shooterIdx as Seat };
  }
  return { deltas: [roundPoints[0], roundPoints[1], roundPoints[2], roundPoints[3]], moonShooter: null };
}

export function findHeartsWinner(totalScores: [number, number, number, number]): Seat {
  let minScore = totalScores[0];
  let winner: Seat = 0;
  for (const s of ALL_SEATS) {
    if (totalScores[s] < minScore) {
      minScore = totalScores[s];
      winner = s;
    }
  }
  return winner;
}

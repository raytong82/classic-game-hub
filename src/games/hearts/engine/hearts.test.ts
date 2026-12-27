import { describe, expect, it } from 'vitest';
import { createSeededCardRng, type PlayingCardData } from '../../../platform/cards/deck';
import {
  applyPassCards,
  dealHeartsHands,
  evaluateTrick,
  findTwoOfClubsOwner,
  getLegalHeartsPlays,
  getPassDirection,
  scoreHeartsRound,
} from './hearts';

const c = (suit: PlayingCardData['suit'], rank: PlayingCardData['rank']): PlayingCardData => ({
  id: `${suit}-${rank}`,
  suit,
  rank,
  faceUp: true,
});

describe('hearts engine', () => {
  it('deals 4 hands of 13 unique cards and cycles pass directions', () => {
    const hands = dealHeartsHands(createSeededCardRng(2026));
    expect(hands.map((h) => h.length)).toEqual([13, 13, 13, 13]);
    const unique = new Set(hands.flat().map((card) => card.id));
    expect(unique.size).toBe(52);
    expect([1, 2, 3, 4, 5].map(getPassDirection)).toEqual(['left', 'right', 'across', 'none', 'left']);

    const owner = findTwoOfClubsOwner(hands);
    expect(hands[owner].some((card) => card.suit === 'clubs' && card.rank === 2)).toBe(true);
  });

  it('passes 3 cards cleanly according to pass direction', () => {
    const hands = [
      [c('clubs', 2), c('clubs', 3), c('clubs', 4), c('spades', 12)],
      [c('diamonds', 2), c('diamonds', 3), c('diamonds', 4), c('hearts', 5)],
      [c('spades', 2), c('spades', 3), c('spades', 4), c('hearts', 6)],
      [c('hearts', 2), c('hearts', 3), c('hearts', 4), c('hearts', 7)],
    ];
    const { hands: after, receivedBySeat } = applyPassCards(
      hands,
      {
        0: ['clubs-2', 'clubs-3', 'clubs-4'],
        1: ['diamonds-2', 'diamonds-3', 'diamonds-4'],
        2: ['spades-2', 'spades-3', 'spades-4'],
        3: ['hearts-2', 'hearts-3', 'hearts-4'],
      },
      'left',
    );
    expect(receivedBySeat[1].map((x) => x.id)).toEqual(['clubs-2', 'clubs-3', 'clubs-4']);
    expect(after[0].length).toBe(4);
    expect(after[1].some((x) => x.id === 'clubs-2')).toBe(true);
  });

  it('enforces first-trick 2♣ lead, following suit, hearts-broken, and trick 1 no-penalty rules', () => {
    const firstHand = [c('clubs', 2), c('hearts', 10), c('spades', 12)];
    expect(getLegalHeartsPlays(firstHand, [], false, true).map((x) => x.id)).toEqual(['clubs-2']);

    // Void in clubs on trick 1 -> cannot dump hearts or Q♠ if safe card exists
    const voidHand = [c('diamonds', 9), c('hearts', 1), c('spades', 12)];
    expect(
      getLegalHeartsPlays(voidHand, [{ seat: 1, card: c('clubs', 2) }], false, true).map((x) => x.id),
    ).toEqual(['diamonds-9']);

    // Cannot lead hearts before hearts broken when holding non-hearts
    const midHand = [c('hearts', 3), c('spades', 4)];
    expect(getLegalHeartsPlays(midHand, [], false, false).map((x) => x.id)).toEqual(['spades-4']);
    expect(getLegalHeartsPlays(midHand, [], true, false).length).toBe(2);
  });

  it('evaluates trick winner with Ace high and handles Shoot the Moon scoring', () => {
    const res = evaluateTrick([
      { seat: 0, card: c('spades', 10) },
      { seat: 1, card: c('spades', 1) }, // Ace high
      { seat: 2, card: c('spades', 12) }, // Q♠ = 13 pts
      { seat: 3, card: c('hearts', 1) }, // off-suit heart = 1 pt
    ]);
    expect(res.winner).toBe(1);
    expect(res.points).toBe(14);
    expect(res.containsQueenSpades).toBe(true);
    expect(res.containsHeart).toBe(true);

    expect(scoreHeartsRound([0, 26, 0, 0])).toEqual({
      deltas: [26, 0, 26, 26],
      moonShooter: 1,
    });
    expect(scoreHeartsRound([13, 5, 4, 4])).toEqual({
      deltas: [13, 5, 4, 4],
      moonShooter: null,
    });
  });
});

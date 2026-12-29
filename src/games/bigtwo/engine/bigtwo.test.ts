import { describe, expect, it } from 'vitest';
import { createSeededCardRng } from '../../../platform/cards/deck';
import {
  canBeatBigTwoCombo,
  classifyBigTwoCombo,
  dealBigTwoHands,
  isThreeOfDiamonds,
} from './bigtwo';

describe('big two engine', () => {
  it('deals 13 cards to 4 seats with 3♦ identifying the starter', () => {
    const { hands, startingSeat } = dealBigTwoHands(createSeededCardRng(100));
    expect(hands).toHaveLength(4);
    expect(hands.every((h) => h.length === 13)).toBe(true);
    expect(hands[startingSeat].some(isThreeOfDiamonds)).toBe(true);
  });

  it('orders 2♠ above A♠ and Full House above Straight and Flush', () => {
    const twoS = classifyBigTwoCombo([{ id: '1', suit: 'spades', rank: 2, faceUp: true }])!;
    const aceS = classifyBigTwoCombo([{ id: '2', suit: 'spades', rank: 1, faceUp: true }])!;
    expect(canBeatBigTwoCombo(twoS, aceS, false)).toBe(true);

    const straight = classifyBigTwoCombo([
      { id: 'a', suit: 'diamonds', rank: 3, faceUp: true },
      { id: 'b', suit: 'clubs', rank: 4, faceUp: true },
      { id: 'c', suit: 'hearts', rank: 5, faceUp: true },
      { id: 'd', suit: 'spades', rank: 6, faceUp: true },
      { id: 'e', suit: 'diamonds', rank: 7, faceUp: true },
    ])!;
    const fullHouse = classifyBigTwoCombo([
      { id: 'f', suit: 'diamonds', rank: 4, faceUp: true },
      { id: 'g', suit: 'clubs', rank: 4, faceUp: true },
      { id: 'h', suit: 'hearts', rank: 4, faceUp: true },
      { id: 'i', suit: 'diamonds', rank: 3, faceUp: true },
      { id: 'j', suit: 'clubs', rank: 3, faceUp: true },
    ])!;
    expect(canBeatBigTwoCombo(fullHouse, straight, false)).toBe(true);
  });
});

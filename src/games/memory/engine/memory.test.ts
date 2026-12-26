import { describe, expect, it } from 'vitest';
import { calculateStars, createMemoryDeck, findMemoryHintPair, MEMORY_CONFIGS } from './memory';

describe('memory engine', () => {
  it('creates balanced decks with exact pairs for each difficulty', () => {
    for (const diff of ['easy', 'normal', 'hard'] as const) {
      const cfg = MEMORY_CONFIGS[diff];
      const deck = createMemoryDeck(diff, 'animals');
      expect(deck.length).toBe(cfg.pairs * 2);

      const counts = new Map<string, number>();
      for (const card of deck) counts.set(card.iconId, (counts.get(card.iconId) ?? 0) + 1);
      expect(counts.size).toBe(cfg.pairs);
      for (const count of counts.values()) expect(count).toBe(2);
    }
  });

  it('calculates stars and finds matching hint pair', () => {
    expect(calculateStars(8, 8)).toBe(3);
    expect(calculateStars(16, 8)).toBe(2);
    expect(calculateStars(25, 8)).toBe(1);

    const deck = createMemoryDeck('easy', 'classic');
    const hint = findMemoryHintPair(deck, deck[0].uid);
    expect(hint).not.toBeNull();
    const a = deck.find((c) => c.uid === hint![0]);
    const b = deck.find((c) => c.uid === hint![1]);
    expect(a?.iconId).toBe(b?.iconId);
    expect(a?.uid).not.toBe(b?.uid);
  });
});

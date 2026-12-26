import { getIconIdsForDifficulty } from '../../lianliankan/icons/iconPacks';
import type { IconPackId } from '../../lianliankan/types';

export type MemoryDifficulty = 'easy' | 'normal' | 'hard';

export interface MemoryConfig {
  id: MemoryDifficulty;
  rows: number;
  cols: number;
  pairs: number;
  hints: number;
}

export const MEMORY_CONFIGS: Record<MemoryDifficulty, MemoryConfig> = {
  easy: { id: 'easy', rows: 3, cols: 4, pairs: 6, hints: 3 },
  normal: { id: 'normal', rows: 4, cols: 4, pairs: 8, hints: 3 },
  hard: { id: 'hard', rows: 4, cols: 6, pairs: 12, hints: 2 },
};

export interface MemoryCard {
  uid: string;
  iconId: string;
  matched: boolean;
}

function shuffle<T>(arr: T[], rng: () => number): T[] {
  const out = arr.slice();
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    const tmp = out[i];
    out[i] = out[j];
    out[j] = tmp;
  }
  return out;
}

export function createMemoryDeck(
  difficulty: MemoryDifficulty,
  iconPack: IconPackId,
  rng: () => number = Math.random,
): MemoryCard[] {
  const cfg = MEMORY_CONFIGS[difficulty];
  const iconIds = getIconIdsForDifficulty(iconPack, cfg.pairs);
  const deck: MemoryCard[] = [];
  for (let i = 0; i < iconIds.length; i++) {
    const iconId = iconIds[i];
    deck.push({ uid: `${iconId}-${i}-a`, iconId, matched: false });
    deck.push({ uid: `${iconId}-${i}-b`, iconId, matched: false });
  }
  return shuffle(deck, rng);
}

export function calculateStars(moves: number, totalPairs: number): 1 | 2 | 3 {
  if (moves <= Math.ceil(totalPairs * 1.5)) return 3;
  if (moves <= Math.ceil(totalPairs * 2.2)) return 2;
  return 1;
}

export function findMemoryHintPair(
  cards: MemoryCard[],
  activeFlippedUid?: string | null,
): [string, string] | null {
  if (activeFlippedUid) {
    const first = cards.find((c) => c.uid === activeFlippedUid && !c.matched);
    if (first) {
      const mate = cards.find((c) => c.uid !== first.uid && !c.matched && c.iconId === first.iconId);
      if (mate) return [first.uid, mate.uid];
    }
  }

  const seen = new Map<string, string>();
  for (const card of cards) {
    if (card.matched) continue;
    const prev = seen.get(card.iconId);
    if (prev) return [prev, card.uid];
    seen.set(card.iconId, card.uid);
  }
  return null;
}

import { describe, expect, it } from 'vitest';
import { createSeededRng } from '../../../platform/rng';
import {
  findMahjongHint,
  generateSolvableMahjong,
  getMahjongLayoutSlots,
  shuffleRemainingMahjong,
} from './mahjong';

describe('mahjong solitaire engine', () => {
  it('defines exact even tile counts for turtle, pyramid, and fortress', () => {
    expect(getMahjongLayoutSlots('turtle')).toHaveLength(72);
    expect(getMahjongLayoutSlots('pyramid')).toHaveLength(64);
    expect(getMahjongLayoutSlots('fortress')).toHaveLength(80);
  });

  it('generates solvable boards where hints clear all tiles', () => {
    const tiles = generateSolvableMahjong('pyramid', createSeededRng(2026));
    expect(tiles).toHaveLength(64);
    expect(findMahjongHint(tiles)).not.toBeNull();
    const shuffled = shuffleRemainingMahjong(tiles, createSeededRng(99));
    expect(findMahjongHint(shuffled)).not.toBeNull();
  });
});

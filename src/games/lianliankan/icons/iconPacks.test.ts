import { describe, expect, it } from 'vitest';
import { ICON_PACKS, resolveIconDef } from './iconPacks';

describe('icon packs', () => {
  it('contains 3 packs with 20 unique bilingual icons, frames, and corner marks each', () => {
    const packIds = Object.keys(ICON_PACKS) as (keyof typeof ICON_PACKS)[];
    expect(packIds).toEqual(['classic', 'animals', 'symbols']);

    const globalIds = new Set<string>();
    for (const packId of packIds) {
      const icons = ICON_PACKS[packId];
      expect(icons.length).toBe(20);
      const tuples = new Set<string>();
      for (const icon of icons) {
        expect(globalIds.has(icon.id)).toBe(false);
        globalIds.add(icon.id);
        expect(icon.name.zhTW.length).toBeGreaterThan(0);
        expect(icon.name.en.length).toBeGreaterThan(0);
        expect(icon.tileBg).toMatch(/^#/);
        expect(icon.tileBorder).toMatch(/^#/);
        expect(icon.frameAccent).toMatch(/^#/);
        expect(['dot', 'diamond', 'tri', 'bar']).toContain(icon.cornerMark);
        const tuple = `${icon.tileBg}|${icon.tileBorder}|${icon.cornerMark}`;
        expect(tuples.has(tuple)).toBe(false);
        tuples.add(tuple);
      }
    }
  });

  it('maps cross-pack icons by slot index for seamless mid-game theme switching', () => {
    const resolved = resolveIconDef(ICON_PACKS.classic[0].id, 'animals');
    expect(resolved.id).toBe(ICON_PACKS.animals[0].id);

    const resolvedSymbol = resolveIconDef(ICON_PACKS.animals[5].id, 'symbols');
    expect(resolvedSymbol.id).toBe(ICON_PACKS.symbols[5].id);
  });
});

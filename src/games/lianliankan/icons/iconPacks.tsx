import type { IconPackId } from '../types';
import { ANIMAL_ICONS } from './packAnimals';
import { CLASSIC_ICONS } from './packClassic';
import { SYMBOL_ICONS } from './packSymbols';
import type { TileIconDef } from './types';

export type { TileIconDef } from './types';

export const ICON_PACKS: Record<IconPackId, TileIconDef[]> = {
  classic: CLASSIC_ICONS,
  animals: ANIMAL_ICONS,
  symbols: SYMBOL_ICONS,
};

const ALL_ICON_MAP = new Map<string, TileIconDef>();
for (const pack of Object.values(ICON_PACKS)) {
  for (const icon of pack) {
    ALL_ICON_MAP.set(icon.id, icon);
  }
}

export function getPackIcons(packId: IconPackId): TileIconDef[] {
  return ICON_PACKS[packId];
}

export function getIconIdsForDifficulty(packId: IconPackId, iconCount: number): string[] {
  return ICON_PACKS[packId].slice(0, iconCount).map((icon) => icon.id);
}

/**
 * Resolves an icon definition even across pack switches by matching the icon slot index
 * inside its origin pack so live boards can switch themes mid-game seamlessly!
 */
export function resolveIconDef(iconId: string, activePack: IconPackId): TileIconDef {
  const packList = ICON_PACKS[activePack];
  const direct = packList.find((icon) => icon.id === iconId);
  if (direct) return direct;

  // Map cross-pack by index so switching icon pack mid-game immediately re-skins all tiles
  for (const candidatePack of Object.values(ICON_PACKS)) {
    const idx = candidatePack.findIndex((icon) => icon.id === iconId);
    if (idx !== -1) {
      return packList[idx % packList.length];
    }
  }

  return ALL_ICON_MAP.get(iconId) ?? packList[0];
}

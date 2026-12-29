export type MahjongLayoutId = 'turtle' | 'pyramid' | 'fortress';

export interface MahjongSlot {
  id: number;
  x: number; // half-grid col (tile spans x..x+2)
  y: number; // half-grid row (tile spans y..y+2)
  z: number; // layer
}

export interface MahjongTile extends MahjongSlot {
  faceId: number; // 0..39
  removed: boolean;
}

export const MAHJONG_LAYOUT_NAMES: Record<MahjongLayoutId, { zhTW: string; en: string }> = {
  turtle: { zhTW: '經典龜甲 (72)', en: 'Turtle (72)' },
  pyramid: { zhTW: '金字塔 (64)', en: 'Pyramid (64)' },
  fortress: { zhTW: '堡壘高臺 (80)', en: 'Fortress (80)' },
};

function makeSlots(coords: Array<[number, number, number]>): MahjongSlot[] {
  return coords.map(([x, y, z], id) => ({ id, x, y, z }));
}

export function getMahjongLayoutSlots(layout: MahjongLayoutId): MahjongSlot[] {
  const c: Array<[number, number, number]> = [];
  if (layout === 'turtle') {
    // 8x6 base (48) + 6x3 inner layer (18) + 2x2 crown (4) + 2 side wings (2) = 72
    for (let r = 0; r < 6; r++) for (let col = 0; col < 8; col++) c.push([col * 2, r * 2, 0]);
    for (let r = 0; r < 3; r++) for (let col = 0; col < 6; col++) c.push([2 + col * 2, 3 + r * 2, 1]);
    for (let r = 0; r < 2; r++) for (let col = 0; col < 2; col++) c.push([6 + col * 2, 4 + r * 2, 2]);
    c.push([-2, 5, 0], [16, 5, 0]);
    return makeSlots(c);
  }
  if (layout === 'pyramid') {
    // 6x6 (36) + 4x4 (16) + 2x4? wait: 6x6=36, 4x4=16, 2x4=8, 2x2=4 => 64
    for (let r = 0; r < 6; r++) for (let col = 0; col < 6; col++) c.push([col * 2, r * 2, 0]);
    for (let r = 0; r < 4; r++) for (let col = 0; col < 4; col++) c.push([2 + col * 2, 2 + r * 2, 1]);
    for (let r = 0; r < 2; r++) for (let col = 0; col < 4; col++) c.push([2 + col * 2, 4 + r * 2, 2]);
    for (let r = 0; r < 2; r++) for (let col = 0; col < 2; col++) c.push([4 + col * 2, 4 + r * 2, 3]);
    return makeSlots(c);
  }
  // fortress: 10x6 outer base (60) - 4 corners? No: 8x6 (48) + 4 corners*2 (8) = 56? Let's make exact 80!
  // Base: 10x5 (50) + Layer1: 6x4 (24) + Layer2: 3x2 (6) = 80
  for (let r = 0; r < 5; r++) for (let col = 0; col < 10; col++) c.push([col * 2, r * 2, 0]);
  for (let r = 0; r < 4; r++) for (let col = 0; col < 6; col++) c.push([4 + col * 2, 1 + r * 2, 1]);
  for (let r = 0; r < 2; r++) for (let col = 0; col < 3; col++) c.push([7 + col * 2, 3 + r * 2, 2]);
  return makeSlots(c);
}

function overlaps2D(a: MahjongSlot, b: MahjongSlot): boolean {
  return Math.abs(a.x - b.x) < 2 && Math.abs(a.y - b.y) < 2;
}

export function isMahjongTileFree(tiles: MahjongTile[], idx: number): boolean {
  const t = tiles[idx];
  if (!t || t.removed) return false;
  let blockedLeft = false;
  let blockedRight = false;
  for (const o of tiles) {
    if (o.removed || o.id === t.id) continue;
    if (o.z > t.z && overlaps2D(t, o)) return false;
    if (o.z === t.z && Math.abs(o.y - t.y) < 2) {
      if (o.x === t.x - 2) blockedLeft = true;
      if (o.x === t.x + 2) blockedRight = true;
    }
  }
  return !(blockedLeft && blockedRight);
}

export function getFreeMahjongIndices(tiles: MahjongTile[]): number[] {
  const out: number[] = [];
  for (let i = 0; i < tiles.length; i++) {
    if (isMahjongTileFree(tiles, i)) out.push(i);
  }
  return out;
}

export function findMahjongHint(tiles: MahjongTile[]): [number, number] | null {
  const free = getFreeMahjongIndices(tiles);
  for (let i = 0; i < free.length; i++) {
    for (let j = i + 1; j < free.length; j++) {
      if (tiles[free[i]].faceId === tiles[free[j]].faceId) {
        return [free[i], free[j]];
      }
    }
  }
  return null;
}

export function generateSolvableMahjong(
  layout: MahjongLayoutId,
  rng: () => number = Math.random,
): MahjongTile[] {
  const slots = getMahjongLayoutSlots(layout);
  const pairCount = slots.length / 2;
  const facePool: number[] = [];
  const types = Array.from({ length: 42 }, (_, i) => i);
  for (let i = types.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    const tmp = types[i];
    types[i] = types[j];
    types[j] = tmp;
  }
  for (let i = 0; i < pairCount; i++) {
    facePool.push(types[i % types.length]);
  }

  // Reverse construction: peel 2 free slots at a time from full layout
  const sim: MahjongTile[] = slots.map((s) => ({ ...s, faceId: -1, removed: false }));
  const assignedFaces = new Array<number>(slots.length).fill(0);

  for (let step = 0; step < pairCount; step++) {
    let free = getFreeMahjongIndices(sim);
    if (free.length < 2) {
      free = sim.map((t, idx) => (t.removed ? -1 : idx)).filter((i) => i >= 0);
    }
    const i1 = Math.floor(rng() * free.length);
    const a = free.splice(i1, 1)[0];
    const i2 = Math.floor(rng() * free.length);
    const b = free[i2];
    sim[a].removed = true;
    sim[b].removed = true;
    assignedFaces[a] = facePool[step];
    assignedFaces[b] = facePool[step];
  }

  return slots.map((s, idx) => ({ ...s, faceId: assignedFaces[idx], removed: false }));
}

export function shuffleRemainingMahjong(
  tiles: MahjongTile[],
  rng: () => number = Math.random,
): MahjongTile[] {
  const active = tiles.map((t, idx) => ({ t, idx })).filter((x) => !x.t.removed);
  const faces = active.map((x) => x.t.faceId);
  for (let i = faces.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    const tmp = faces[i];
    faces[i] = faces[j];
    faces[j] = tmp;
  }
  const next = tiles.map((t) => ({ ...t }));
  active.forEach((x, k) => {
    next[x.idx].faceId = faces[k];
  });
  // Guarantee at least one free matching pair if possible
  if (!findMahjongHint(next) && active.length >= 2) {
    const free = getFreeMahjongIndices(next);
    if (free.length >= 2) {
      const targetFace = next[free[0]].faceId;
      const partner = active.find((x) => x.idx !== free[0] && next[x.idx].faceId === targetFace);
      if (partner) {
        const swapFace = next[free[1]].faceId;
        next[free[1]].faceId = targetFace;
        next[partner.idx].faceId = swapFace;
      }
    }
  }
  return next;
}

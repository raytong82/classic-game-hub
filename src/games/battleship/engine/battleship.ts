export const BS_SIZE = 10;
export const BS_TOTAL_SHIP_CELLS = 17;

export interface ShipSpec {
  id: 'carrier' | 'battleship' | 'cruiser' | 'submarine' | 'destroyer';
  length: number;
  label: { zhTW: string; en: string };
}

export const FLEET_SPECS: ShipSpec[] = [
  { id: 'carrier', length: 5, label: { zhTW: '航空母艦', en: 'Carrier' } },
  { id: 'battleship', length: 4, label: { zhTW: '戰艦', en: 'Battleship' } },
  { id: 'cruiser', length: 3, label: { zhTW: '巡洋艦', en: 'Cruiser' } },
  { id: 'submarine', length: 3, label: { zhTW: '潛水艇', en: 'Submarine' } },
  { id: 'destroyer', length: 2, label: { zhTW: '驅逐艦', en: 'Destroyer' } },
];

export interface PlacedShip {
  id: ShipSpec['id'];
  r: number;
  c: number;
  horizontal: boolean;
}

export function shipCells(ship: PlacedShip): Array<{ r: number; c: number }> {
  const spec = FLEET_SPECS.find((s) => s.id === ship.id);
  if (!spec) return [];
  return Array.from({ length: spec.length }, (_, i) => ({
    r: ship.horizontal ? ship.r : ship.r + i,
    c: ship.horizontal ? ship.c + i : ship.c,
  }));
}

export function validateFleet(fleet: PlacedShip[]): boolean {
  if (fleet.length !== FLEET_SPECS.length) return false;
  const seenIds = new Set<string>();
  const occupied = new Set<string>();
  for (const ship of fleet) {
    if (seenIds.has(ship.id)) return false;
    seenIds.add(ship.id);
    const cells = shipCells(ship);
    if (cells.length === 0) return false;
    for (const { r, c } of cells) {
      if (!Number.isInteger(r) || !Number.isInteger(c) || r < 0 || r >= BS_SIZE || c < 0 || c >= BS_SIZE) {
        return false;
      }
      const key = `${r},${c}`;
      if (occupied.has(key)) return false;
      occupied.add(key);
    }
  }
  return occupied.size === BS_TOTAL_SHIP_CELLS;
}

export function randomFleet(rng: () => number = Math.random): PlacedShip[] {
  const fleet: PlacedShip[] = [];
  const occupied = new Set<string>();
  for (const spec of FLEET_SPECS) {
    let placed = false;
    for (let attempt = 0; attempt < 200 && !placed; attempt++) {
      const horizontal = rng() < 0.5;
      const r = Math.floor(rng() * (horizontal ? BS_SIZE : BS_SIZE - spec.length + 1));
      const c = Math.floor(rng() * (horizontal ? BS_SIZE - spec.length + 1 : BS_SIZE));
      const candidate: PlacedShip = { id: spec.id, r, c, horizontal };
      const cells = shipCells(candidate);
      if (cells.every((p) => !occupied.has(`${p.r},${p.c}`))) {
        fleet.push(candidate);
        for (const p of cells) occupied.add(`${p.r},${p.c}`);
        placed = true;
      }
    }
    if (!placed) throw new Error('Failed to place random fleet');
  }
  return fleet;
}

export function evaluateShot(
  fleet: PlacedShip[],
  shotGrid: string,
  row: number,
  col: number,
): { hit: boolean; sunkShip: string } {
  for (const ship of fleet) {
    const cells = shipCells(ship);
    if (cells.some((p) => p.r === row && p.c === col)) {
      const sunk = cells.every((p) => (p.r === row && p.c === col) || shotGrid[p.r * BS_SIZE + p.c] === '2');
      return { hit: true, sunkShip: sunk ? ship.id : '' };
    }
  }
  return { hit: false, sunkShip: '' };
}

export function generateFleetSalt(): string {
  const bytes = new Uint8Array(12);
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < bytes.length; i++) bytes[i] = Math.floor(Math.random() * 256);
  }
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

export async function hashFleetCommit(fleet: PlacedShip[], salt: string): Promise<string> {
  const payload = JSON.stringify({ fleet, salt });
  const encoded = new TextEncoder().encode(payload);
  const digest = await crypto.subtle.digest('SHA-256', encoded);
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join('');
}

export interface BattleshipTranscriptShot {
  turnIndex: number;
  shooterId: string;
  defenderId: string;
  row: number;
  col: number;
  hit: boolean;
  sunkShip: string;
}

export async function verifyBattleshipTranscript(params: {
  p1Id: string;
  p2Id: string;
  p1Commit: string;
  p2Commit: string;
  p1Reveal: string;
  p2Reveal: string;
  shots: BattleshipTranscriptShot[];
}): Promise<{ valid: boolean; reason?: string; winnerId: string }> {
  try {
    const r1 = JSON.parse(params.p1Reveal) as { fleet: PlacedShip[]; salt: string };
    const r2 = JSON.parse(params.p2Reveal) as { fleet: PlacedShip[]; salt: string };
    if (!validateFleet(r1.fleet) || !validateFleet(r2.fleet)) {
      return { valid: false, reason: 'invalid_fleet', winnerId: '' };
    }
    const h1 = await hashFleetCommit(r1.fleet, r1.salt);
    const h2 = await hashFleetCommit(r2.fleet, r2.salt);
    if (h1 !== params.p1Commit || h2 !== params.p2Commit) {
      return { valid: false, reason: 'commit_mismatch', winnerId: '' };
    }

    let p1Grid = '0'.repeat(100);
    let p2Grid = '0'.repeat(100);
    let p1Hits = 0;
    let p2Hits = 0;
    for (let i = 0; i < params.shots.length; i++) {
      const sh = params.shots[i];
      if (!sh || sh.turnIndex !== i) return { valid: false, reason: 'shot_index', winnerId: '' };
      const isP1Shot = sh.shooterId === params.p1Id;
      const defFleet = isP1Shot ? r2.fleet : r1.fleet;
      const curGrid = isP1Shot ? p1Grid : p2Grid;
      const idx = sh.row * 10 + sh.col;
      if (idx < 0 || idx >= 100 || curGrid[idx] !== '0') {
        return { valid: false, reason: 'duplicate_shot', winnerId: '' };
      }
      const ev = evaluateShot(defFleet, curGrid, sh.row, sh.col);
      if (ev.hit !== sh.hit || ev.sunkShip !== sh.sunkShip) {
        return { valid: false, reason: 'lie_detected', winnerId: '' };
      }
      const nextGrid = curGrid.slice(0, idx) + (ev.hit ? '2' : '1') + curGrid.slice(idx + 1);
      if (isP1Shot) {
        p1Grid = nextGrid;
        if (ev.hit) p1Hits += 1;
      } else {
        p2Grid = nextGrid;
        if (ev.hit) p2Hits += 1;
      }
    }
    if (p1Hits >= BS_TOTAL_SHIP_CELLS) return { valid: true, winnerId: params.p1Id };
    if (p2Hits >= BS_TOTAL_SHIP_CELLS) return { valid: true, winnerId: params.p2Id };
    return { valid: false, reason: 'incomplete', winnerId: '' };
  } catch {
    return { valid: false, reason: 'parse_error', winnerId: '' };
  }
}

export function chooseBattleshipAiShot(
  aiGrid: string,
  difficulty: 'easy' | 'normal' | 'hard',
  rng: () => number = Math.random,
): { r: number; c: number } {
  const unknown: Array<{ r: number; c: number }> = [];
  const targets: Array<{ r: number; c: number }> = [];

  for (let r = 0; r < BS_SIZE; r++) {
    for (let c = 0; c < BS_SIZE; c++) {
      if (aiGrid[r * BS_SIZE + c] !== '0') continue;
      unknown.push({ r, c });
      // Adjacent to a hit cell
      if (
        (r > 0 && aiGrid[(r - 1) * BS_SIZE + c] === '2') ||
        (r < 9 && aiGrid[(r + 1) * BS_SIZE + c] === '2') ||
        (c > 0 && aiGrid[r * BS_SIZE + (c - 1)] === '2') ||
        (c < 9 && aiGrid[r * BS_SIZE + (c + 1)] === '2')
      ) {
        targets.push({ r, c });
      }
    }
  }
  if (difficulty !== 'easy' && targets.length > 0) {
    return targets[Math.floor(rng() * targets.length)];
  }
  if (difficulty === 'hard') {
    const parity = unknown.filter((p) => (p.r + p.c) % 2 === 0);
    if (parity.length > 0) return parity[Math.floor(rng() * parity.length)];
  }
  return unknown[Math.floor(rng() * unknown.length)] ?? { r: 0, c: 0 };
}

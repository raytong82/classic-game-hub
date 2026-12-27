import { createSeededRng } from '../../../platform/rng';

export type HexicDifficulty = 'easy' | 'normal' | 'hard';

export interface HexicConfig {
  id: HexicDifficulty;
  rows: number;
  cols: number;
  colors: number;
  soloMoves: number;
  duelTurns: number;
}

export const HEXIC_CONFIGS: Record<HexicDifficulty, HexicConfig> = {
  easy: { id: 'easy', rows: 7, cols: 7, colors: 5, soloMoves: 25, duelTurns: 15 },
  normal: { id: 'normal', rows: 7, cols: 7, colors: 6, soloMoves: 25, duelTurns: 15 },
  hard: { id: 'hard', rows: 7, cols: 7, colors: 7, soloMoves: 22, duelTurns: 15 },
};

export interface HexGem {
  color: number; // 0..colors-1
  star: boolean; // Star bonus gem created by a 6-ring flower match
}

export type HexBoard = HexGem[][];

export interface HexPos {
  r: number;
  c: number;
}

/**
 * Odd-q vertical offset hex grid vertices.
 * For each (r, c), its 6 pixel-space corners (flat-top hexes, radius R) share vertices
 * with adjacent hexes. We enumerate every internal vertex touching exactly 3 cells
 * (a "triad" cluster) so rotating CW/CCW permutes those 3 gems cleanly!
 */
export interface HexTriad {
  id: number;
  cells: [HexPos, HexPos, HexPos]; // ordered clockwise around the shared vertex
  x: number; // normalized center X (for radius = 1)
  y: number; // normalized center Y (for radius = 1)
}

export const HEX_R = 1;
const SQRT3 = Math.sqrt(3);

export function hexCenter(r: number, c: number, radius: number = HEX_R): { x: number; y: number } {
  const x = c * 1.5 * radius;
  const y = (r + (c % 2 === 1 ? 0.5 : 0)) * SQRT3 * radius;
  return { x, y };
}

export function hexNeighbors(r: number, c: number, rows: number, cols: number): HexPos[] {
  const even = c % 2 === 0;
  const offsets: Array<[number, number]> = even
    ? [
        [-1, 0],
        [-1, 1],
        [0, 1],
        [1, 0],
        [0, -1],
        [-1, -1],
      ]
    : [
        [-1, 0],
        [0, 1],
        [1, 1],
        [1, 0],
        [1, -1],
        [0, -1],
      ];
  const out: HexPos[] = [];
  for (const [dr, dc] of offsets) {
    const nr = r + dr;
    const nc = c + dc;
    if (nr >= 0 && nr < rows && nc >= 0 && nc < cols) out.push({ r: nr, c: nc });
  }
  return out;
}

export function getTriadVertices(rows: number, cols: number): HexTriad[] {
  const bucket = new Map<string, { x: number; y: number; cells: HexPos[] }>();
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const center = hexCenter(r, c, 1);
      for (let i = 0; i < 6; i++) {
        const angle = (Math.PI / 3) * i; // flat-top hex vertices
        const vx = center.x + Math.cos(angle);
        const vy = center.y + Math.sin(angle);
        const key = `${Math.round(vx * 100)},${Math.round(vy * 100)}`;
        let entry = bucket.get(key);
        if (!entry) {
          entry = { x: vx, y: vy, cells: [] };
          bucket.set(key, entry);
        }
        entry.cells.push({ r, c });
      }
    }
  }

  const triads: HexTriad[] = [];
  const sortedEntries = Array.from(bucket.values())
    .filter((e) => e.cells.length === 3)
    .sort((a, b) => (Math.abs(a.y - b.y) > 0.05 ? a.y - b.y : a.x - b.x));

  for (const entry of sortedEntries) {
    const ordered = [...entry.cells].sort((a, b) => {
      const ca = hexCenter(a.r, a.c, 1);
      const cb = hexCenter(b.r, b.c, 1);
      return Math.atan2(ca.y - entry.y, ca.x - entry.x) - Math.atan2(cb.y - entry.y, cb.x - entry.x);
    }) as [HexPos, HexPos, HexPos];
    triads.push({
      id: triads.length,
      cells: ordered,
      x: entry.x,
      y: entry.y,
    });
  }
  return triads;
}

export function cloneHexBoard(board: HexBoard): HexBoard {
  return board.map((row) => row.map((cell) => ({ ...cell })));
}

export function rotateTriad(
  board: HexBoard,
  triad: HexTriad,
  dir: 'cw' | 'ccw',
): HexBoard {
  const next = cloneHexBoard(board);
  const [a, b, c] = triad.cells;
  const va = board[a.r][a.c];
  const vb = board[b.r][b.c];
  const vc = board[c.r][c.c];
  if (dir === 'cw') {
    // a -> b, b -> c, c -> a
    next[b.r][b.c] = { ...va };
    next[c.r][c.c] = { ...vb };
    next[a.r][a.c] = { ...vc };
  } else {
    // a -> c, c -> b, b -> a
    next[c.r][c.c] = { ...va };
    next[b.r][b.c] = { ...vc };
    next[a.r][a.c] = { ...vb };
  }
  return next;
}

export interface HexMatchResult {
  clearedKeys: Set<string>;
  starSpawns: HexPos[];
  starRingCount: number;
}

export function findHexMatches(board: HexBoard): HexMatchResult {
  const rows = board.length;
  const cols = board[0]?.length ?? 0;
  const triads = getTriadVertices(rows, cols);
  const clearedKeys = new Set<string>();
  const starSpawns: HexPos[] = [];
  let starRingCount = 0;

  // 1. Triangle cluster matches (all 3 hexes around any triad share same color)
  for (const t of triads) {
    const [a, b, c] = t.cells;
    const ca = board[a.r][a.c].color;
    if (board[b.r][b.c].color === ca && board[c.r][c.c].color === ca) {
      clearedKeys.add(`${a.r},${a.c}`);
      clearedKeys.add(`${b.r},${b.c}`);
      clearedKeys.add(`${c.r},${c.c}`);
    }
  }

  // 2. 6-ring flower matches (all 6 neighbors of an interior hex share same color)
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const nb = hexNeighbors(r, c, rows, cols);
      if (nb.length !== 6) continue;
      const ringColor = board[nb[0].r][nb[0].c].color;
      if (nb.every((p) => board[p.r][p.c].color === ringColor)) {
        starRingCount += 1;
        starSpawns.push({ r, c });
        for (const p of nb) clearedKeys.add(`${p.r},${p.c}`);
      }
    }
  }

  // 3. Star bonus triangle (3 Star gems in a triad trigger massive clear)
  for (const t of triads) {
    const [a, b, c] = t.cells;
    if (board[a.r][a.c].star && board[b.r][b.c].star && board[c.r][c.c].star) {
      clearedKeys.add(`${a.r},${a.c}`);
      clearedKeys.add(`${b.r},${b.c}`);
      clearedKeys.add(`${c.r},${c.c}`);
      // Splash clear neighbors of center
      for (const p of t.cells) {
        for (const nb of hexNeighbors(p.r, p.c, rows, cols)) {
          clearedKeys.add(`${nb.r},${nb.c}`);
        }
      }
    }
  }

  return { clearedKeys, starSpawns, starRingCount };
}

export function createHexBoard(
  rows: number,
  cols: number,
  colors: number,
  rng: () => number = Math.random,
): HexBoard {
  const board: HexBoard = Array.from({ length: rows }, () =>
    Array.from({ length: cols }, () => ({ color: 0, star: false })),
  );
  const triads = getTriadVertices(rows, cols);

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const pick = Math.floor(rng() * colors);
      board[r][c] = { color: pick, star: false };
    }
  }

  // Eliminate initial triangle clusters cleanly
  for (let pass = 0; pass < 12; pass++) {
    let fixed = false;
    for (const t of triads) {
      const [a, b, c] = t.cells;
      if (
        board[a.r][a.c].color === board[b.r][b.c].color &&
        board[a.r][a.c].color === board[c.r][c.c].color
      ) {
        board[c.r][c.c] = { color: (board[c.r][c.c].color + 1) % colors, star: false };
        fixed = true;
      }
    }
    if (!fixed) break;
  }

  // Ensure at least one valid move exists
  if (!findHexHint(board)) {
    const t = triads[Math.floor(triads.length / 2)];
    if (t) {
      const targetColor = board[t.cells[0].r][t.cells[0].c].color;
      board[t.cells[1].r][t.cells[1].c] = { color: targetColor, star: false };
      const nb = hexNeighbors(t.cells[2].r, t.cells[2].c, rows, cols).find(
        (p) => !t.cells.some((tc) => tc.r === p.r && tc.c === p.c),
      );
      if (nb) {
        board[nb.r][nb.c] = { color: targetColor, star: false };
      }
    }
  }

  return board;
}

export interface HexMoveResolution {
  board: HexBoard;
  scoreDelta: number;
  clearedTotal: number;
  cascades: number;
  starsCreated: number;
  valid: boolean;
}

function collapseAndRefillHex(
  board: HexBoard,
  clearedKeys: Set<string>,
  starSpawns: HexPos[],
  colors: number,
  rng: () => number,
): HexBoard {
  const rows = board.length;
  const cols = board[0]?.length ?? 0;
  const starSet = new Set(starSpawns.map((p) => `${p.r},${p.c}`));
  const next: HexBoard = Array.from({ length: rows }, () =>
    Array.from({ length: cols }, () => ({ color: 0, star: false })),
  );

  for (let c = 0; c < cols; c++) {
    const survivors: HexGem[] = [];
    for (let r = rows - 1; r >= 0; r--) {
      const key = `${r},${c}`;
      if (starSet.has(key)) {
        survivors.push({ color: board[r][c].color, star: true });
      } else if (!clearedKeys.has(key)) {
        survivors.push({ ...board[r][c] });
      }
    }
    let writeR = rows - 1;
    for (const gem of survivors) {
      next[writeR][c] = gem;
      writeR -= 1;
    }
    while (writeR >= 0) {
      next[writeR][c] = { color: Math.floor(rng() * colors), star: false };
      writeR -= 1;
    }
  }
  return next;
}

/**
 * Applies a triad rotation (dir) and resolves all cascades deterministically.
 * If the rotation produces no match, returns valid=false with the original board untouched.
 */
export function applyHexRotation(
  board: HexBoard,
  triad: HexTriad,
  dir: 'cw' | 'ccw',
  colors: number,
  rng: () => number = Math.random,
): HexMoveResolution {
  let working = rotateTriad(board, triad, dir);
  let match = findHexMatches(working);
  if (match.clearedKeys.size === 0) {
    return {
      board,
      scoreDelta: 0,
      clearedTotal: 0,
      cascades: 0,
      starsCreated: 0,
      valid: false,
    };
  }

  let scoreDelta = 0;
  let clearedTotal = 0;
  let cascades = 0;
  let starsCreated = 0;

  while (match.clearedKeys.size > 0 && cascades < 20) {
    cascades += 1;
    const count = match.clearedKeys.size;
    clearedTotal += count;
    starsCreated += match.starRingCount;
    const mult = 1 + (cascades - 1) * 0.5;
    scoreDelta += Math.round(count * 50 * mult + match.starRingCount * 400);
    working = collapseAndRefillHex(working, match.clearedKeys, match.starSpawns, colors, rng);
    match = findHexMatches(working);
  }

  return { board: working, scoreDelta, clearedTotal, cascades, starsCreated, valid: true };
}

export function findHexHint(board: HexBoard): { triadId: number; dir: 'cw' | 'ccw' } | null {
  const rows = board.length;
  const cols = board[0]?.length ?? 0;
  const triads = getTriadVertices(rows, cols);
  for (const t of triads) {
    for (const dir of ['cw', 'ccw'] as const) {
      const test = rotateTriad(board, t, dir);
      if (findHexMatches(test).clearedKeys.size > 0) {
        return { triadId: t.id, dir };
      }
    }
  }
  return null;
}

export function shuffleHexBoard(
  rows: number,
  cols: number,
  colors: number,
  rng: () => number = Math.random,
): HexBoard {
  return createHexBoard(rows, cols, colors, rng);
}

/**
 * Deterministic replay verifier for Online 2P Hexic 120s Seeded Race.
 * Move payload format: "<triadId>:cw" or "<triadId>:ccw".
 */
export function replayHexicMoves(params: {
  difficulty: HexicDifficulty;
  seed: number;
  moves: Array<{ moveIndex: number; payload: string }>;
}): { valid: boolean; score: number; maxCombo: number; reason?: string } {
  const cfg = HEXIC_CONFIGS[params.difficulty];
  if (!cfg) return { valid: false, score: 0, maxCombo: 0, reason: 'bad_difficulty' };
  const rng = createSeededRng(params.seed);
  const triads = getTriadVertices(cfg.rows, cfg.cols);
  let board = createHexBoard(cfg.rows, cfg.cols, cfg.colors, rng);

  const sorted = [...params.moves].sort((a, b) => a.moveIndex - b.moveIndex);
  let score = 0;
  let maxCombo = 0;

  for (let i = 0; i < sorted.length; i++) {
    const mv = sorted[i];
    if (!mv || mv.moveIndex !== i + 1) {
      return { valid: false, score: 0, maxCombo: 0, reason: 'move_index_gap' };
    }
    const parts = mv.payload.split(':');
    if (parts.length !== 2 || parts[0] === '') {
      return { valid: false, score: 0, maxCombo: 0, reason: 'bad_payload' };
    }
    const triadId = Number(parts[0]);
    const dir = parts[1];
    if (!Number.isInteger(triadId) || triadId < 0 || triadId >= triads.length) {
      return { valid: false, score: 0, maxCombo: 0, reason: 'bad_triad' };
    }
    if (dir !== 'cw' && dir !== 'ccw') {
      return { valid: false, score: 0, maxCombo: 0, reason: 'bad_dir' };
    }

    const res = applyHexRotation(board, triads[triadId], dir, cfg.colors, rng);
    if (!res.valid) {
      return { valid: false, score: 0, maxCombo: 0, reason: 'invalid_rotation' };
    }
    board = res.board;
    score += res.scoreDelta;
    if (res.cascades > maxCombo) maxCombo = res.cascades;

    // Mirror client auto-shuffle when deadlocked
    if (!findHexHint(board)) {
      board = createHexBoard(cfg.rows, cfg.cols, cfg.colors, rng);
    }
  }

  return { valid: true, score, maxCombo };
}

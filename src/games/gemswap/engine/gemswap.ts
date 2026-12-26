export type GemDifficulty = 'easy' | 'normal' | 'hard';
export type GemSpecial = 'normal' | 'row' | 'col' | 'rainbow';

export interface GemConfig {
  id: GemDifficulty;
  size: number;
  gemCount: number;
  moves: number;
  targetScore: number;
  shuffles: number;
}

export const GEM_CONFIGS: Record<GemDifficulty, GemConfig> = {
  easy: { id: 'easy', size: 8, gemCount: 6, moves: 25, targetScore: 2000, shuffles: 3 },
  normal: { id: 'normal', size: 8, gemCount: 7, moves: 25, targetScore: 3500, shuffles: 2 },
  hard: { id: 'hard', size: 8, gemCount: 8, moves: 22, targetScore: 5000, shuffles: 2 },
};

export interface GemCell {
  uid: string;
  color: number; // 0..gemCount-1
  special: GemSpecial;
}

export type GemBoard = GemCell[][];

export interface GemPos {
  r: number;
  c: number;
}

export interface MatchRun {
  cells: GemPos[];
  color: number;
  orientation: 'h' | 'v';
}

let uidSeq = 0;
function makeGem(color: number, special: GemSpecial = 'normal'): GemCell {
  uidSeq += 1;
  return { uid: `g-${uidSeq}`, color, special };
}

function cloneBoard(board: GemBoard): GemBoard {
  return board.map((row) => row.map((cell) => ({ ...cell })));
}

export function findMatchRuns(board: GemBoard): MatchRun[] {
  const n = board.length;
  const runs: MatchRun[] = [];

  // Horizontal runs
  for (let r = 0; r < n; r++) {
    let c = 0;
    while (c < n) {
      const color = board[r][c].color;
      if (board[r][c].special === 'rainbow') {
        c++;
        continue;
      }
      let end = c + 1;
      while (
        end < n &&
        board[r][end].special !== 'rainbow' &&
        board[r][end].color === color
      ) {
        end++;
      }
      if (end - c >= 3) {
        const cells: GemPos[] = [];
        for (let k = c; k < end; k++) cells.push({ r, c: k });
        runs.push({ cells, color, orientation: 'h' });
      }
      c = end;
    }
  }

  // Vertical runs
  for (let c = 0; c < n; c++) {
    let r = 0;
    while (r < n) {
      const color = board[r][c].color;
      if (board[r][c].special === 'rainbow') {
        r++;
        continue;
      }
      let end = r + 1;
      while (
        end < n &&
        board[end][c].special !== 'rainbow' &&
        board[end][c].color === color
      ) {
        end++;
      }
      if (end - r >= 3) {
        const cells: GemPos[] = [];
        for (let k = r; k < end; k++) cells.push({ r: k, c });
        runs.push({ cells, color, orientation: 'v' });
      }
      r = end;
    }
  }

  return runs;
}

export function isAdjacent(a: GemPos, b: GemPos): boolean {
  return Math.abs(a.r - b.r) + Math.abs(a.c - b.c) === 1;
}

export function canSwapMatch(board: GemBoard, a: GemPos, b: GemPos): boolean {
  if (!isAdjacent(a, b)) return false;
  const n = board.length;
  if (a.r < 0 || a.r >= n || a.c < 0 || a.c >= n) return false;
  if (b.r < 0 || b.r >= n || b.c < 0 || b.c >= n) return false;

  if (board[a.r][a.c].special === 'rainbow' || board[b.r][b.c].special === 'rainbow') {
    return true;
  }

  const test = cloneBoard(board);
  const tmp = test[a.r][a.c];
  test[a.r][a.c] = test[b.r][b.c];
  test[b.r][b.c] = tmp;
  return findMatchRuns(test).length > 0;
}

export function findBestSwapHint(board: GemBoard): [GemPos, GemPos] | null {
  const n = board.length;
  let best: [GemPos, GemPos] | null = null;
  let bestScore = -1;

  const tryPair = (a: GemPos, b: GemPos) => {
    if (board[a.r][a.c].special === 'rainbow' || board[b.r][b.c].special === 'rainbow') {
      if (bestScore < 100) {
        best = [a, b];
        bestScore = 100;
      }
      return;
    }
    const test = cloneBoard(board);
    const tmp = test[a.r][a.c];
    test[a.r][a.c] = test[b.r][b.c];
    test[b.r][b.c] = tmp;
    const runs = findMatchRuns(test);
    if (runs.length === 0) return;
    const score = runs.reduce((acc, run) => acc + run.cells.length, 0);
    if (score > bestScore) {
      bestScore = score;
      best = [a, b];
    }
  };

  for (let r = 0; r < n; r++) {
    for (let c = 0; c < n; c++) {
      if (c + 1 < n) tryPair({ r, c }, { r, c: c + 1 });
      if (r + 1 < n) tryPair({ r, c }, { r: r + 1, c });
    }
  }
  return best;
}

export function createGemBoard(
  size: number,
  gemCount: number,
  rng: () => number = Math.random,
): GemBoard {
  for (let attempt = 0; attempt < 25; attempt++) {
    const board: GemBoard = [];
    for (let r = 0; r < size; r++) {
      const row: GemCell[] = [];
      for (let c = 0; c < size; c++) {
        let color = Math.floor(rng() * gemCount);
        let guard = 0;
        while (
          guard < 20 &&
          ((c >= 2 && row[c - 1].color === color && row[c - 2].color === color) ||
            (r >= 2 && board[r - 1][c].color === color && board[r - 2][c].color === color))
        ) {
          color = (color + 1) % gemCount;
          guard++;
        }
        row.push(makeGem(color));
      }
      board.push(row);
    }
    if (findBestSwapHint(board)) return board;
  }

  // Constructive fallback guarantees a valid swap
  const board = Array.from({ length: size }, (_, r) =>
    Array.from({ length: size }, (_, c) => makeGem((r * 2 + c) % gemCount)),
  );
  if (size >= 4 && gemCount >= 2) {
    board[0][0] = makeGem(0);
    board[0][1] = makeGem(0);
    board[1][2] = makeGem(0);
    board[0][2] = makeGem(1);
  }
  return board;
}

export function shuffleGemBoard(
  board: GemBoard,
  gemCount: number,
  rng: () => number = Math.random,
): GemBoard {
  const n = board.length;
  const fresh = createGemBoard(n, gemCount, rng);
  return fresh;
}

export interface ResolveStepResult {
  board: GemBoard;
  clearedCount: number;
  scoreDelta: number;
  hasMoreMatches: boolean;
  specialsCreated: number;
}

function expandSpecialClears(board: GemBoard, toClear: Set<string>): void {
  const n = board.length;
  const queue = Array.from(toClear);
  const processed = new Set<string>();

  while (queue.length > 0) {
    const key = queue.shift()!;
    if (processed.has(key)) continue;
    processed.add(key);

    const [r, c] = key.split(',').map(Number);
    const cell = board[r][c];
    if (cell.special === 'row') {
      for (let cc = 0; cc < n; cc++) {
        const nk = `${r},${cc}`;
        if (!toClear.has(nk)) {
          toClear.add(nk);
          queue.push(nk);
        }
      }
    } else if (cell.special === 'col') {
      for (let rr = 0; rr < n; rr++) {
        const nk = `${rr},${c}`;
        if (!toClear.has(nk)) {
          toClear.add(nk);
          queue.push(nk);
        }
      }
    }
  }
}

function collapseAndRefill(
  board: GemBoard,
  toClear: Set<string>,
  spawnSpecials: Map<string, { color: number; special: GemSpecial }>,
  gemCount: number,
  rng: () => number,
): GemBoard {
  const n = board.length;
  const next: (GemCell | null)[][] = Array.from({ length: n }, () => Array<GemCell | null>(n).fill(null));

  for (let c = 0; c < n; c++) {
    const survivors: GemCell[] = [];
    for (let r = n - 1; r >= 0; r--) {
      const key = `${r},${c}`;
      const spawned = spawnSpecials.get(key);
      if (spawned) {
        survivors.push(makeGem(spawned.color, spawned.special));
      } else if (!toClear.has(key)) {
        survivors.push(board[r][c]);
      }
    }
    let writeR = n - 1;
    for (const gem of survivors) {
      next[writeR][c] = gem;
      writeR--;
    }
    while (writeR >= 0) {
      next[writeR][c] = makeGem(Math.floor(rng() * gemCount));
      writeR--;
    }
  }

  return next as GemBoard;
}

export function resolveCascadeStep(
  board: GemBoard,
  gemCount: number,
  combo: number,
  anchorPos?: GemPos,
  rng: () => number = Math.random,
): ResolveStepResult {
  const runs = findMatchRuns(board);
  if (runs.length === 0) {
    return { board, clearedCount: 0, scoreDelta: 0, hasMoreMatches: false, specialsCreated: 0 };
  }

  const toClear = new Set<string>();
  const spawnSpecials = new Map<string, { color: number; special: GemSpecial }>();
  const cellHits = new Map<string, number>();

  for (const run of runs) {
    for (const p of run.cells) {
      const k = `${p.r},${p.c}`;
      toClear.add(k);
      cellHits.set(k, (cellHits.get(k) ?? 0) + 1);
    }
  }

  // Detect 5-in-a-row / T-L intersection (rainbow) or 4-in-a-row (row/col blaster)
  for (const run of runs) {
    const anchorKey = anchorPos && run.cells.some((p) => p.r === anchorPos.r && p.c === anchorPos.c)
      ? `${anchorPos.r},${anchorPos.c}`
      : `${run.cells[Math.floor(run.cells.length / 2)].r},${run.cells[Math.floor(run.cells.length / 2)].c}`;

    const hasCross = run.cells.some((p) => (cellHits.get(`${p.r},${p.c}`) ?? 0) >= 2);
    if (run.cells.length >= 5 || hasCross) {
      spawnSpecials.set(anchorKey, { color: run.color, special: 'rainbow' });
    } else if (run.cells.length === 4) {
      spawnSpecials.set(anchorKey, {
        color: run.color,
        special: run.orientation === 'h' ? 'row' : 'col',
      });
    }
  }

  expandSpecialClears(board, toClear);

  const clearedCount = toClear.size;
  const comboMult = 1 + Math.max(0, combo - 1) * 0.5;
  const scoreDelta = Math.round(clearedCount * 40 * comboMult + spawnSpecials.size * 100);
  const nextBoard = collapseAndRefill(board, toClear, spawnSpecials, gemCount, rng);

  return {
    board: nextBoard,
    clearedCount,
    scoreDelta,
    hasMoreMatches: findMatchRuns(nextBoard).length > 0,
    specialsCreated: spawnSpecials.size,
  };
}

export function applySwapAndResolveOnce(
  board: GemBoard,
  a: GemPos,
  b: GemPos,
  gemCount: number,
  rng: () => number = Math.random,
): ResolveStepResult | null {
  if (!canSwapMatch(board, a, b)) return null;

  const swapped = cloneBoard(board);
  const tmp = swapped[a.r][a.c];
  swapped[a.r][a.c] = swapped[b.r][b.c];
  swapped[b.r][b.c] = tmp;

  // Rainbow bomb special activation
  const ga = swapped[a.r][a.c];
  const gb = swapped[b.r][b.c];
  if (ga.special === 'rainbow' || gb.special === 'rainbow') {
    const n = swapped.length;
    const toClear = new Set<string>([`${a.r},${a.c}`, `${b.r},${b.c}`]);
    const targetColor = ga.special === 'rainbow' ? gb.color : ga.color;
    const bothRainbow = ga.special === 'rainbow' && gb.special === 'rainbow';

    for (let r = 0; r < n; r++) {
      for (let c = 0; c < n; c++) {
        if (bothRainbow || swapped[r][c].color === targetColor) {
          toClear.add(`${r},${c}`);
        }
      }
    }
    expandSpecialClears(swapped, toClear);
    const nextBoard = collapseAndRefill(swapped, toClear, new Map(), gemCount, rng);
    return {
      board: nextBoard,
      clearedCount: toClear.size,
      scoreDelta: toClear.size * 60 + 200,
      hasMoreMatches: findMatchRuns(nextBoard).length > 0,
      specialsCreated: 0,
    };
  }

  return resolveCascadeStep(swapped, gemCount, 1, b, rng);
}

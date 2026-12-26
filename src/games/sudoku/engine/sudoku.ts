export type SudokuDifficulty = 'easy' | 'normal' | 'hard';
export type SudokuGrid = number[][]; // 9x9, 0 = empty

export interface SudokuConfig {
  id: SudokuDifficulty;
  clues: number;
  hints: number;
}

export const SUDOKU_CONFIGS: Record<SudokuDifficulty, SudokuConfig> = {
  easy: { id: 'easy', clues: 40, hints: 5 },
  normal: { id: 'normal', clues: 32, hints: 3 },
  hard: { id: 'hard', clues: 27, hints: 2 },
};

export interface SudokuPuzzle {
  puzzle: SudokuGrid;
  solution: SudokuGrid;
}

export function cloneSudokuGrid(grid: SudokuGrid): SudokuGrid {
  return grid.map((row) => row.slice());
}

function shuffle<T>(items: T[], rng: () => number): T[] {
  const arr = items.slice();
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    const tmp = arr[i];
    arr[i] = arr[j];
    arr[j] = tmp;
  }
  return arr;
}

function getCandidates(grid: SudokuGrid, r: number, c: number): number[] {
  const used = new Uint8Array(10);
  for (let i = 0; i < 9; i++) {
    used[grid[r][i]] = 1;
    used[grid[i][c]] = 1;
  }
  const br = Math.floor(r / 3) * 3;
  const bc = Math.floor(c / 3) * 3;
  for (let dr = 0; dr < 3; dr++) {
    for (let dc = 0; dc < 3; dc++) {
      used[grid[br + dr][bc + dc]] = 1;
    }
  }
  const out: number[] = [];
  for (let d = 1; d <= 9; d++) {
    if (!used[d]) out.push(d);
  }
  return out;
}

/**
 * Generates a complete valid 9x9 Sudoku solution grid using randomized backtracking.
 */
export function generateSolvedGrid(rng: () => number = Math.random): SudokuGrid {
  const grid: SudokuGrid = Array.from({ length: 9 }, () => Array<number>(9).fill(0));

  const fill = (idx: number): boolean => {
    if (idx === 81) return true;
    const r = Math.floor(idx / 9);
    const c = idx % 9;
    const digits = shuffle(getCandidates(grid, r, c), rng);
    for (const d of digits) {
      grid[r][c] = d;
      if (fill(idx + 1)) return true;
      grid[r][c] = 0;
    }
    return false;
  };

  fill(0);
  return grid;
}

/**
 * Counts solutions up to `limit` using Minimum Remaining Values (MRV) heuristic.
 */
export function countSolutions(
  initial: SudokuGrid,
  limit: number = 2,
  maxNodes: number = 8000,
): number {
  const grid = cloneSudokuGrid(initial);
  let count = 0;
  let nodes = 0;

  const solve = (): boolean => {
    if (count >= limit || nodes > maxNodes) return true;
    nodes++;

    let bestR = -1;
    let bestC = -1;
    let bestCands: number[] | null = null;

    for (let r = 0; r < 9; r++) {
      for (let c = 0; c < 9; c++) {
        if (grid[r][c] !== 0) continue;
        const cands = getCandidates(grid, r, c);
        if (cands.length === 0) return false;
        if (!bestCands || cands.length < bestCands.length) {
          bestR = r;
          bestC = c;
          bestCands = cands;
          if (cands.length === 1) break;
        }
      }
      if (bestCands && bestCands.length === 1) break;
    }

    if (bestR === -1 || !bestCands) {
      count++;
      return count >= limit;
    }

    for (const d of bestCands) {
      grid[bestR][bestC] = d;
      solve();
      grid[bestR][bestC] = 0;
      if (count >= limit || nodes > maxNodes) return true;
    }
    return false;
  };

  solve();
  return count;
}

/**
 * Generates a Sudoku puzzle guaranteed to have a unique solution (`countSolutions === 1`).
 */
export function generateSudokuPuzzle(
  difficulty: SudokuDifficulty,
  rng: () => number = Math.random,
): SudokuPuzzle {
  const targetClues = SUDOKU_CONFIGS[difficulty].clues;
  const solution = generateSolvedGrid(rng);
  const puzzle = cloneSudokuGrid(solution);

  const positions = shuffle(
    Array.from({ length: 81 }, (_, i) => [Math.floor(i / 9), i % 9] as [number, number]),
    rng,
  );

  let clues = 81;
  for (const [r, c] of positions) {
    if (clues <= targetClues) break;
    const backup = puzzle[r][c];
    puzzle[r][c] = 0;

    // Ensure unique solution after removing clue
    if (countSolutions(puzzle, 2) !== 1) {
      puzzle[r][c] = backup;
    } else {
      clues--;
    }
  }

  return { puzzle, solution };
}

/**
 * Finds all cell coordinates `"r,c"` that violate Sudoku row, column, or 3x3 box rules.
 */
export function findConflicts(grid: SudokuGrid): Set<string> {
  const conflicts = new Set<string>();

  const markDuplicates = (cells: Array<[number, number]>) => {
    const byVal = new Map<number, Array<[number, number]>>();
    for (const [r, c] of cells) {
      const v = grid[r][c];
      if (v === 0) continue;
      const list = byVal.get(v);
      if (list) list.push([r, c]);
      else byVal.set(v, [[r, c]]);
    }
    for (const list of byVal.values()) {
      if (list.length > 1) {
        for (const [r, c] of list) conflicts.add(`${r},${c}`);
      }
    }
  };

  for (let i = 0; i < 9; i++) {
    markDuplicates(Array.from({ length: 9 }, (_, c) => [i, c]));
    markDuplicates(Array.from({ length: 9 }, (_, r) => [r, i]));
  }
  for (let br = 0; br < 9; br += 3) {
    for (let bc = 0; bc < 9; bc += 3) {
      const box: Array<[number, number]> = [];
      for (let dr = 0; dr < 3; dr++) {
        for (let dc = 0; dc < 3; dc++) box.push([br + dr, bc + dc]);
      }
      markDuplicates(box);
    }
  }
  return conflicts;
}

export function isSudokuSolved(grid: SudokuGrid, solution: SudokuGrid): boolean {
  for (let r = 0; r < 9; r++) {
    for (let c = 0; c < 9; c++) {
      if (grid[r][c] !== solution[r][c]) return false;
    }
  }
  return true;
}

export function findSudokuHintCell(
  grid: SudokuGrid,
  solution: SudokuGrid,
  selected?: { r: number; c: number } | null,
): { r: number; c: number; value: number } | null {
  if (selected && grid[selected.r][selected.c] !== solution[selected.r][selected.c]) {
    return {
      r: selected.r,
      c: selected.c,
      value: solution[selected.r][selected.c],
    };
  }

  let best: { r: number; c: number; count: number } | null = null;
  for (let r = 0; r < 9; r++) {
    for (let c = 0; c < 9; c++) {
      if (grid[r][c] !== 0) continue;
      const count = getCandidates(grid, r, c).length;
      if (!best || count < best.count) {
        best = { r, c, count };
      }
    }
  }
  if (!best) return null;
  return { r: best.r, c: best.c, value: solution[best.r][best.c] };
}

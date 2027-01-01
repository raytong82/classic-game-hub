export type NonogramSize = 5 | 10;
export type CellMark = 0 | 1 | 2; // 0 = empty, 1 = filled, 2 = crossed (X)

export interface NonogramPuzzle {
  id: string;
  size: NonogramSize;
  nameZh: string;
  nameEn: string;
  solution: number[][]; // 0 or 1
  rowClues: number[][];
  colClues: number[][];
}

export function computeLineClues(line: number[]): number[] {
  const out: number[] = [];
  let run = 0;
  for (const v of line) {
    if (v === 1) run++;
    else if (run > 0) {
      out.push(run);
      run = 0;
    }
  }
  if (run > 0) out.push(run);
  return out.length > 0 ? out : [0];
}

function buildPuzzle(id: string, nameZh: string, nameEn: string, rows: string[]): NonogramPuzzle {
  const size = rows.length as NonogramSize;
  const solution = rows.map((r) => r.split('').map((ch) => (ch === '#' ? 1 : 0)));
  const rowClues = solution.map((r) => computeLineClues(r));
  const colClues = Array.from({ length: size }, (_, c) =>
    computeLineClues(solution.map((r) => r[c])),
  );
  return { id, size, nameZh, nameEn, solution, rowClues, colClues };
}

export const NONOGRAM_PUZZLES_5: NonogramPuzzle[] = [
  buildPuzzle('heart5', '愛心', 'Heart', [
    '.#.#.',
    '#####',
    '#####',
    '.###.',
    '..#..',
  ]),
  buildPuzzle('smile5', '笑臉', 'Smile', [
    '.#.#.',
    '.#.#.',
    '.....',
    '#...#',
    '.###.',
  ]),
  buildPuzzle('house5', '小屋', 'House', [
    '..#..',
    '.###.',
    '#####',
    '.#.#.',
    '.###.',
  ]),
  buildPuzzle('arrow5', '箭頭', 'Arrow', [
    '..#..',
    '.###.',
    '#####',
    '..#..',
    '..#..',
  ]),
];

export const NONOGRAM_PUZZLES_10: NonogramPuzzle[] = [
  buildPuzzle('cat10', '小貓咪', 'Cat', [
    '.#......#.',
    '.##....##.',
    '.########.',
    '###.##.###',
    '##########',
    '####..####',
    '.########.',
    '..######..',
    '.###..###.',
    '.##....##.',
  ]),
  buildPuzzle('rocket10', '火箭', 'Rocket', [
    '....##....',
    '...####...',
    '..######..',
    '..##..##..',
    '..######..',
    '..######..',
    '.########.',
    '##.####.##',
    '#..####..#',
    '...#..#...',
  ]),
  buildPuzzle('anchor10', '船錨', 'Anchor', [
    '....##....',
    '...#..#...',
    '....##....',
    '.########.',
    '....##....',
    '....##....',
    '#...##...#',
    '##..##..##',
    '.########.',
    '..######..',
  ]),
];

export function generateRandomNonogram(size: NonogramSize): NonogramPuzzle {
  const solution: number[][] = Array.from({ length: size }, () =>
    Array.from({ length: size }, () => (Math.random() < 0.56 ? 1 : 0)),
  );
  // Ensure every row/col has at least one filled cell
  for (let i = 0; i < size; i++) {
    if (solution[i].every((v) => v === 0)) solution[i][Math.floor(Math.random() * size)] = 1;
    if (solution.every((r) => r[i] === 0)) solution[Math.floor(Math.random() * size)][i] = 1;
  }
  const rowClues = solution.map((r) => computeLineClues(r));
  const colClues = Array.from({ length: size }, (_, c) =>
    computeLineClues(solution.map((r) => r[c])),
  );
  return {
    id: `rand-${size}-${Date.now()}`,
    size,
    nameZh: `隨機 ${size}×${size}`,
    nameEn: `Random ${size}×${size}`,
    solution,
    rowClues,
    colClues,
  };
}

export function isLineSatisfied(marks: CellMark[], clue: number[]): boolean {
  const actual = computeLineClues(marks.map((m) => (m === 1 ? 1 : 0)));
  if (actual.length !== clue.length) return false;
  return actual.every((v, i) => v === clue[i]);
}

export function isNonogramSolved(grid: CellMark[][], puzzle: NonogramPuzzle): boolean {
  for (let r = 0; r < puzzle.size; r++) {
    if (!isLineSatisfied(grid[r], puzzle.rowClues[r])) return false;
  }
  for (let c = 0; c < puzzle.size; c++) {
    if (!isLineSatisfied(grid.map((row) => row[c]), puzzle.colClues[c])) return false;
  }
  return true;
}

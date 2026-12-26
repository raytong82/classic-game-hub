import { describe, expect, it } from 'vitest';
import {
  countSolutions,
  findConflicts,
  findSudokuHintCell,
  generateSolvedGrid,
  generateSudokuPuzzle,
  isSudokuSolved,
} from './sudoku';

describe('sudoku engine', () => {
  it('generates valid conflict-free 9x9 solved grids', () => {
    const solved = generateSolvedGrid();
    expect(findConflicts(solved).size).toBe(0);
    expect(solved.flat().every((v) => v >= 1 && v <= 9)).toBe(true);
  });

  it('generates unique-solution puzzles across difficulties', () => {
    for (const diff of ['easy', 'normal', 'hard'] as const) {
      const { puzzle, solution } = generateSudokuPuzzle(diff);
      expect(countSolutions(puzzle, 2)).toBe(1);
      expect(isSudokuSolved(solution, solution)).toBe(true);
      expect(isSudokuSolved(puzzle, solution)).toBe(false);

      const hint = findSudokuHintCell(puzzle, solution);
      expect(hint).not.toBeNull();
      expect(solution[hint!.r][hint!.c]).toBe(hint!.value);
    }
  });

  it('detects row, column, and box conflicts', () => {
    const grid = Array.from({ length: 9 }, () => Array<number>(9).fill(0));
    grid[0][0] = 5;
    grid[0][4] = 5;
    const conflicts = findConflicts(grid);
    expect(conflicts.has('0,0')).toBe(true);
    expect(conflicts.has('0,4')).toBe(true);
  });
});

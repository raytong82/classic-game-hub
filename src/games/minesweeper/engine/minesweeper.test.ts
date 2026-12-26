import { describe, expect, it } from 'vitest';
import {
  checkMineWin,
  chordReveal,
  createEmptyMineBoard,
  findSafeHintCell,
  placeMinesSafe,
  revealCell,
  toggleFlag,
} from './minesweeper';

describe('minesweeper engine', () => {
  it('guarantees safe 3x3 zone around first click and exact mine count', () => {
    const empty = createEmptyMineBoard(9, 9);
    const board = placeMinesSafe(empty, 10, 4, 4);
    let mines = 0;
    for (let r = 0; r < 9; r++) {
      for (let c = 0; c < 9; c++) {
        if (board[r][c].isMine) {
          mines++;
          expect(Math.abs(r - 4) > 1 || Math.abs(c - 4) > 1).toBe(true);
        }
      }
    }
    expect(mines).toBe(10);
  });

  it('flood-fills empty regions, toggles flags, chords, hints, and detects win', () => {
    const empty = createEmptyMineBoard(4, 4);
    empty[0][3].isMine = true;
    // Update adjacent manually
    empty[0][2].adjacent = 1;
    empty[1][2].adjacent = 1;
    empty[1][3].adjacent = 1;

    const first = revealCell(empty, 3, 0);
    expect(first.hitMine).toBe(false);
    expect(first.revealedCount).toBe(15);
    expect(checkMineWin(first.board)).toBe(true);

    const flagged = toggleFlag(empty, 0, 3);
    expect(flagged[0][3].flagged).toBe(true);

    const safe = findSafeHintCell(empty);
    expect(safe).not.toBeNull();
    expect(empty[safe!.r][safe!.c].isMine).toBe(false);

    // Chord test
    const revNum = revealCell(flagged, 1, 2).board;
    const chord = chordReveal(revNum, 1, 2);
    expect(chord.hitMine).toBe(false);
    expect(chord.revealedCount).toBeGreaterThan(0);
  });
});

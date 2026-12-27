import { describe, expect, it } from 'vitest';
import {
  applyOthelloMove,
  countDiscs,
  createInitialOthelloBoard,
  findBestOthelloMove,
  getFlipsForMove,
  getValidOthelloMoves,
  isOthelloGameOver,
  OTHELLO_SIZE,
  type OthelloBoard,
} from './othello';

describe('othello engine', () => {
  it('sets up standard initial board with 4 legal black moves', () => {
    const board = createInitialOthelloBoard();
    expect(countDiscs(board)).toEqual({ black: 2, white: 2, empty: 60 });
    const moves = getValidOthelloMoves(board, 1);
    expect(moves.length).toBe(4);
    expect(moves).toEqual(
      expect.arrayContaining([
        { r: 2, c: 3 },
        { r: 3, c: 2 },
        { r: 4, c: 5 },
        { r: 5, c: 4 },
      ]),
    );
  });

  it('flips bracketed opponent discs and rejects illegal moves', () => {
    const board = createInitialOthelloBoard();
    expect(getFlipsForMove(board, 0, 0, 1)).toEqual([]);
    expect(applyOthelloMove(board, 0, 0, 1)).toBeNull();

    const res = applyOthelloMove(board, 2, 3, 1);
    expect(res).not.toBeNull();
    expect(res!.flipped).toEqual([{ r: 3, c: 3 }]);
    expect(countDiscs(res!.board)).toEqual({ black: 4, white: 1, empty: 59 });
  });

  it('chooses a corner move on normal/hard AI when available and detects game over', () => {
    const board: OthelloBoard = Array.from({ length: OTHELLO_SIZE }, () =>
      Array<0 | 1 | 2>(OTHELLO_SIZE).fill(0),
    );
    board[0][1] = 2;
    board[0][2] = 1;
    board[1][0] = 2;
    board[2][0] = 2;
    const hardMove = findBestOthelloMove(board, 1, 'hard', () => 0.1);
    expect(hardMove).toEqual({ r: 0, c: 0 });

    const fullBlack: OthelloBoard = Array.from({ length: OTHELLO_SIZE }, () =>
      Array<0 | 1 | 2>(OTHELLO_SIZE).fill(1),
    );
    expect(isOthelloGameOver(fullBlack)).toBe(true);
  });
});

import { describe, expect, it } from 'vitest';
import { checkWinner, createEmptyBoard, findBestMove } from './gomoku';

describe('gomoku engine', () => {
  it('detects horizontal, vertical, and diagonal 5-in-a-row wins', () => {
    const h = createEmptyBoard();
    for (let c = 2; c < 7; c++) h[5][c] = 1;
    expect(checkWinner(h)?.winner).toBe(1);
    expect(checkWinner(h)?.line.length).toBe(5);

    const v = createEmptyBoard();
    for (let r = 3; r < 8; r++) v[r][4] = 2;
    expect(checkWinner(v)?.winner).toBe(2);

    const d = createEmptyBoard();
    for (let k = 0; k < 5; k++) d[2 + k][2 + k] = 1;
    expect(checkWinner(d)?.winner).toBe(1);

    const ad = createEmptyBoard();
    for (let k = 0; k < 5; k++) ad[2 + k][8 - k] = 2;
    expect(checkWinner(ad)?.winner).toBe(2);
  });

  it('detects draw on a full board without 5-in-a-row', () => {
    const board = createEmptyBoard(5);
    // Pattern guaranteeing no 5-in-a-row on 5x5
    const pattern = [
      [1, 1, 2, 1, 1],
      [2, 2, 1, 2, 2],
      [1, 2, 1, 2, 1],
      [2, 1, 2, 1, 2],
      [1, 1, 2, 2, 1],
    ];
    for (let r = 0; r < 5; r++) {
      for (let c = 0; c < 5; c++) board[r][c] = pattern[r][c] as 1 | 2;
    }
    expect(checkWinner(board)?.winner).toBe('draw');
  });

  it('AI takes immediate winning move and blocks opponent immediate win', () => {
    const winBoard = createEmptyBoard();
    for (let c = 3; c < 7; c++) winBoard[7][c] = 2;
    const winMove = findBestMove(winBoard, 2, 'normal');
    expect(winMove.r).toBe(7);
    expect(winMove.c === 2 || winMove.c === 7).toBe(true);

    const blockBoard = createEmptyBoard();
    for (let c = 3; c < 7; c++) blockBoard[7][c] = 1;
    const blockMove = findBestMove(blockBoard, 2, 'hard');
    expect(blockMove.r).toBe(7);
    expect(blockMove.c === 2 || blockMove.c === 7).toBe(true);
  });
});

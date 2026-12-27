import { describe, expect, it } from 'vitest';
import { createEmptyBoard } from '../../games/gomoku/engine/gomoku';
import { createInitialOthelloBoard } from '../../games/othello/engine/othello';
import {
  applyMemoryMaskMatch,
  decodeGomokuBoard,
  decodeOthelloBoard,
  emptyGomokuBoardFlat,
  emptyMemoryMask,
  encodeGomokuBoard,
  encodeOthelloBoard,
  generateRoomCode,
  initialOthelloBoardFlat,
  isValidRoomCode,
  normalizeRoomCode,
  sanitizeNickname,
} from './roomCode';

describe('online roomCode & serialization helpers', () => {
  it('generates valid 6-char room codes excluding ambiguous chars', () => {
    for (let i = 0; i < 20; i++) {
      const code = generateRoomCode();
      expect(code.length).toBe(6);
      expect(isValidRoomCode(code)).toBe(true);
      expect(code).not.toMatch(/[0O1I]/);
    }
  });

  it('normalizes and validates room codes', () => {
    expect(normalizeRoomCode(' ab-3k 9q ')).toBe('AB3K9Q');
    expect(isValidRoomCode('AB3K9Q')).toBe(true);
    expect(isValidRoomCode('AB3K9')).toBe(false);
    expect(isValidRoomCode('AB01OQ')).toBe(false);
  });

  it('sanitizes nicknames cleanly with fallback and length cap', () => {
    expect(sanitizeNickname('   Ray   Tong  ', '玩家')).toBe('Ray Tong');
    expect(sanitizeNickname('   ', '房主')).toBe('房主');
    expect(sanitizeNickname('A'.repeat(50), 'Player').length).toBe(32);
  });

  it('round-trips 15x15 Gomoku board serialization', () => {
    const empty = emptyGomokuBoardFlat();
    expect(empty.length).toBe(225);
    expect(empty).toMatch(/^0{225}$/);

    const board = createEmptyBoard();
    board[0][0] = 1;
    board[7][7] = 2;
    board[14][14] = 1;
    const flat = encodeGomokuBoard(board);
    expect(flat.length).toBe(225);
    expect(flat[0]).toBe('1');
    expect(flat[7 * 15 + 7]).toBe('2');
    expect(flat[224]).toBe('1');

    expect(decodeGomokuBoard(flat)).toEqual(board);
  });

  it('round-trips 8x8 Othello initial board serialization', () => {
    const initial = createInitialOthelloBoard();
    const flat = initialOthelloBoardFlat();
    expect(flat.length).toBe(64);
    expect(flat).toBe(encodeOthelloBoard(initial));
    expect(decodeOthelloBoard(flat)).toEqual(initial);
    expect(flat[3 * 8 + 3]).toBe('2');
    expect(flat[3 * 8 + 4]).toBe('1');
    expect(flat[4 * 8 + 3]).toBe('1');
    expect(flat[4 * 8 + 4]).toBe('2');
  });

  it('creates empty Memory masks and splices matched pairs cleanly', () => {
    expect(emptyMemoryMask('easy')).toBe('0'.repeat(12));
    expect(emptyMemoryMask('normal')).toBe('0'.repeat(16));
    expect(emptyMemoryMask('hard')).toBe('0'.repeat(24));

    const start = emptyMemoryMask('easy');
    const afterP1 = applyMemoryMaskMatch(start, 2, 9, '1');
    expect(afterP1.length).toBe(12);
    expect(afterP1[2]).toBe('1');
    expect(afterP1[9]).toBe('1');
    expect(afterP1[0]).toBe('0');

    const afterP2 = applyMemoryMaskMatch(afterP1, 0, 11, '2');
    expect(afterP2[0]).toBe('2');
    expect(afterP2[11]).toBe('2');
    expect(afterP2[2]).toBe('1');
  });
});

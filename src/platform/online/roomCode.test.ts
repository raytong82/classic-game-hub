import { describe, expect, it } from 'vitest';
import { createEmptyBoard } from '../../games/gomoku/engine/gomoku';
import {
  decodeGomokuBoard,
  emptyGomokuBoardFlat,
  encodeGomokuBoard,
  generateRoomCode,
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
});

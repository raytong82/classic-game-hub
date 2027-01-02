import { beforeEach, describe, expect, it } from 'vitest';
import {
  clearSavedSession,
  hasSavedSession,
  listSavedGameIds,
  readSavedSession,
  writeSavedSession,
} from './sessionSave';

describe('sessionSave storage', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it('writes, reads, lists, and clears per-game saved progress', () => {
    expect(hasSavedSession('chess')).toBe(false);
    expect(readSavedSession('chess')).toBeNull();

    writeSavedSession('chess', { moves: 12, fen: 'test' });
    expect(hasSavedSession('chess')).toBe(true);
    expect(readSavedSession<{ moves: number; fen: string }>('chess')).toEqual({
      moves: 12,
      fen: 'test',
    });

    writeSavedSession('sudoku', { elapsed: 45 });
    const saved = listSavedGameIds();
    expect(saved.has('chess')).toBe(true);
    expect(saved.has('sudoku')).toBe(true);

    clearSavedSession('chess');
    expect(hasSavedSession('chess')).toBe(false);
    expect(readSavedSession('chess')).toBeNull();
    expect(listSavedGameIds().has('chess')).toBe(false);
    expect(listSavedGameIds().has('sudoku')).toBe(true);
  });
});

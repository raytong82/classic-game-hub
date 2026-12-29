import { describe, expect, it } from 'vitest';
import { createSeededRng } from '../../../platform/rng';
import {
  TETRIS_COLS,
  TETRIS_ROWS,
  applyHold,
  createInitialTetrisState,
  formatTetrisPayload,
  getGhostRow,
  isPlacementReachable,
  lockCurrentPiece,
  replayTetrisMoves,
} from './tetris';

describe('tetris engine', () => {
  it('spawns deterministic 7-bag sequences from seed', () => {
    const a = createInitialTetrisState(createSeededRng(42));
    const b = createInitialTetrisState(createSeededRng(42));
    expect(a.current.type).toBe(b.current.type);
    expect(a.next).toEqual(b.next);
    expect(a.board).toHaveLength(TETRIS_ROWS);
    expect(a.board[0]).toHaveLength(TETRIS_COLS);
  });

  it('supports hold once per lock and replays legal moves deterministically', () => {
    const seed = 1337;
    const rng = createSeededRng(seed);
    let state = createInitialTetrisState(rng);
    const moveLogs: Array<{ uid: string; moveIndex: number; payload: string }> = [];

    for (let i = 0; i < 4; i++) {
      let usedHold = false;
      if (i === 0) {
        state = applyHold(state, rng);
        usedHold = true;
      }
      const row = getGhostRow(state.board, state.current);
      expect(isPlacementReachable(state.board, state.current.type, state.current.rot, state.current.col, row)).toBe(true);
      moveLogs.push({
        uid: 'u1',
        moveIndex: i + 1,
        payload: formatTetrisPayload(usedHold, state.current.rot, state.current.col, row),
      });
      state = lockCurrentPiece(state, { ...state.current, row }, rng);
    }

    const res = replayTetrisMoves(seed, moveLogs, 'u1');
    expect(res.valid).toBe(true);
    expect(res.moves).toBe(4);
    expect(res.score).toBe(state.score);
  });

  it('rejects floating or unreachable placements during replay', () => {
    const bad = replayTetrisMoves(99, [{ uid: 'u1', moveIndex: 1, payload: '0:0:3:5' }], 'u1');
    expect(bad.valid).toBe(false);
  });
});

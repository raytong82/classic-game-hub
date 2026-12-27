import { describe, expect, it } from 'vitest';
import {
  applyCheckersTurn,
  createCheckersState,
  encodeCheckersState,
  formatCheckersTurn,
  getLegalCheckersTurns,
  replayCheckersMoves,
} from './checkers';

describe('checkers engine (西洋跳棋)', () => {
  it('generates 7 opening moves for Red (P1)', () => {
    const s = createCheckersState();
    expect(getLegalCheckersTurns(s, 1).length).toBe(7);
  });

  it('enforces mandatory multi-jump captures and promotes kings', () => {
    const board = Array.from({ length: 8 }, () => Array<0 | 1 | 2 | 3 | 4>(8).fill(0));
    board[5][2] = 1;
    board[4][3] = 2;
    board[2][5] = 2;
    const state = { board, quietTurns: 0 };

    const turns = getLegalCheckersTurns(state, 1);
    expect(turns.length).toBe(1);
    expect(turns[0].path).toEqual([{ r: 5, c: 2 }, { r: 3, c: 4 }, { r: 1, c: 6 }]);
    expect(turns[0].captures.length).toBe(2);

    const after = applyCheckersTurn(state, turns[0], 1)!;
    expect(after.board[4][3]).toBe(0);
    expect(after.board[2][5]).toBe(0);
    expect(after.board[1][6]).toBe(1);

    // Promote to king on row 0
    const next = applyCheckersTurn(after, { path: [{ r: 1, c: 6 }, { r: 0, c: 7 }], captures: [] }, 1)!;
    expect(next.board[0][7]).toBe(3);
  });

  it('replays legal turns accurately and rejects tampered states', () => {
    let s = createCheckersState();
    const first = getLegalCheckersTurns(s, 1)[0];
    s = applyCheckersTurn(s, first, 1)!;
    const second = getLegalCheckersTurns(s, 2)[0];
    s = applyCheckersTurn(s, second, 2)!;

    const moves = [
      { turnIndex: 0, payload: formatCheckersTurn(first), stateAfter: encodeCheckersState(applyCheckersTurn(createCheckersState(), first, 1)!), playerId: 'p1' },
      { turnIndex: 1, payload: formatCheckersTurn(second), stateAfter: encodeCheckersState(s), playerId: 'p2' },
    ];
    expect(replayCheckersMoves(moves, 'p1', 'p2').valid).toBe(true);
    expect(replayCheckersMoves(moves.map((m, i) => (i === 1 ? { ...m, payload: '00-11' } : m)), 'p1', 'p2').valid).toBe(false);
  });
});

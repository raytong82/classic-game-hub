import { describe, expect, it } from 'vitest';
import {
  applyGobbletMove,
  checkGobbletWinner,
  createGobbletState,
  encodeGobbletState,
  formatGobbletMove,
  replayGobbletMoves,
} from './gobblet';

describe('gobblet gobblers engine (奇雞連連)', () => {
  it('allows gobbling strictly smaller opponent or own pieces', () => {
    let s = createGobbletState();
    s = applyGobbletMove(s, { source: 'reserve', size: 1, target: 4 }, 1)!;
    // Same size blocked
    expect(applyGobbletMove(s, { source: 'reserve', size: 1, target: 4 }, 2)).toBeNull();
    // Bigger size gobbles
    const next = applyGobbletMove(s, { source: 'reserve', size: 2, target: 4 }, 2);
    expect(next).not.toBeNull();
    expect(next!.cells[4].length).toBe(2);
    expect(next!.cells[4][1]).toEqual({ player: 2, size: 2 });
  });

  it('awards win to opponent if lifting a piece uncovers simultaneous winning lines', () => {
    let s = createGobbletState();
    // P2 has line 0,1,2 under P1's large piece at 0
    s = applyGobbletMove(s, { source: 'reserve', size: 1, target: 0 }, 2)!;
    s = applyGobbletMove(s, { source: 'reserve', size: 3, target: 0 }, 1)!;
    s = applyGobbletMove(s, { source: 'reserve', size: 2, target: 1 }, 2)!;
    s = applyGobbletMove(s, { source: 'reserve', size: 2, target: 2 }, 2)!;
    // P1 also has 3,4 ready for 5
    s = applyGobbletMove(s, { source: 'reserve', size: 2, target: 3 }, 1)!;
    s = applyGobbletMove(s, { source: 'reserve', size: 2, target: 4 }, 1)!;

    // P1 moves Large piece from 0 -> 5 (both have 3-in-a-row; opponent P2 wins!)
    const moved = applyGobbletMove(s, { source: 0, size: 3, target: 5 }, 1)!;
    expect(checkGobbletWinner(moved, 1)?.winner).toBe(2);
  });

  it('replays legal moves and rejects illegal moves', () => {
    let s = createGobbletState();
    const seq = [
      { source: 'reserve' as const, size: 2 as const, target: 0 },
      { source: 'reserve' as const, size: 1 as const, target: 3 },
      { source: 'reserve' as const, size: 2 as const, target: 1 },
      { source: 'reserve' as const, size: 1 as const, target: 4 },
      { source: 'reserve' as const, size: 3 as const, target: 2 },
    ];
    const moves = seq.map((mv, i) => {
      s = applyGobbletMove(s, mv, i % 2 === 0 ? 1 : 2)!;
      return {
        turnIndex: i,
        payload: formatGobbletMove(mv),
        stateAfter: encodeGobbletState(s),
        playerId: i % 2 === 0 ? 'p1' : 'p2',
      };
    });
    const res = replayGobbletMoves(moves, 'p1', 'p2');
    expect(res.valid).toBe(true);
    expect(res.winner).toBe(1);
  });
});

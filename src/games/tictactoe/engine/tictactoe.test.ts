import { describe, expect, it } from 'vitest';
import {
  applyTttMove,
  checkTttWinner,
  chooseTttAiMove,
  createTttState,
  encodeTttState,
  getExpiringCell,
  replayTttMoves,
} from './tictactoe';

describe('tictactoe engine (classic & infinity)', () => {
  it('detects classic win and draw', () => {
    let s = createTttState('classic');
    for (const [idx, p] of [[0, 1], [3, 2], [1, 1], [4, 2], [2, 1]] as const) {
      s = applyTttMove(s, idx, p)!;
    }
    expect(checkTttWinner(s)?.winner).toBe(1);

    // Classic draw: XOX / XOO / OXX
    s = createTttState('classic');
    const seq: Array<[number, 1 | 2]> = [
      [0, 1], [1, 2], [2, 1],
      [4, 2], [3, 1], [6, 2],
      [5, 1], [8, 2], [7, 1],
    ];
    for (const [idx, p] of seq) s = applyTttMove(s, idx, p)!;
    expect(checkTttWinner(s)?.winner).toBe('draw');
  });

  it('expires oldest piece on 4th placement in infinity mode and highlights expiring cell', () => {
    let s = createTttState('infinity');
    s = applyTttMove(s, 0, 1)!;
    s = applyTttMove(s, 4, 2)!;
    s = applyTttMove(s, 1, 1)!;
    s = applyTttMove(s, 5, 2)!;
    s = applyTttMove(s, 8, 1)!;
    expect(getExpiringCell(s, 1)).toBe(0);
    s = applyTttMove(s, 6, 2)!;
    expect(getExpiringCell(s, 2)).toBe(4);

    // Placing X at 2 removes X at 0 (so no win on 0-1-2)
    s = applyTttMove(s, 2, 1)!;
    expect(s.cells[0]).toBe(0);
    expect(s.cells[2]).toBe(1);
    expect(s.xQueue).toEqual([1, 8, 2]);
    expect(checkTttWinner(s)).toBeNull();
  });

  it('replays infinity moves deterministically and blocks immediate threats with AI', () => {
    let s = createTttState('infinity');
    const seq = [0, 4, 1, 5, 8, 6, 2];
    const moves = seq.map((idx, i) => {
      s = applyTttMove(s, idx, i % 2 === 0 ? 1 : 2)!;
      return {
        turnIndex: i,
        payload: String(idx),
        stateAfter: encodeTttState(s),
        playerId: i % 2 === 0 ? 'p1' : 'p2',
      };
    });
    expect(replayTttMoves('infinity', moves, 'p1', 'p2').valid).toBe(true);
    expect(replayTttMoves('classic', moves, 'p1', 'p2').valid).toBe(false);

    // Classic Hard AI blocks threat
    let c = createTttState('classic');
    c = applyTttMove(c, 0, 1)!;
    c = applyTttMove(c, 4, 2)!;
    c = applyTttMove(c, 1, 1)!;
    expect(chooseTttAiMove(c, 2, 'hard')).toBe(2);
  });
});

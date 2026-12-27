import { describe, expect, it } from 'vitest';
import {
  applyBgStep,
  createBgState,
  deriveBackgammonDice,
  encodeBgState,
  formatBgSteps,
  getLegalBgTurns,
  replayBackgammonMoves,
} from './backgammon';

describe('backgammon engine (西洋雙陸棋)', () => {
  it('initializes standard 15-checker setup per player and deterministic dice', () => {
    const s = createBgState();
    const p1Total = s.points.filter((v) => v > 0).reduce((a, b) => a + b, 0);
    const p2Total = s.points.filter((v) => v < 0).reduce((a, b) => a - b, 0);
    expect(p1Total).toBe(15);
    expect(p2Total).toBe(15);

    const dA = deriveBackgammonDice(12345, 0);
    const dB = deriveBackgammonDice(12345, 0);
    expect(dA).toEqual(dB);
    expect([2, 4]).toContain(dA.length);
  });

  it('hits opponent blot and sends to bar', () => {
    const s = createBgState();
    s.points = Array(24).fill(0);
    s.points[5] = 1;
    s.points[3] = -1;
    const after = applyBgStep(s, { from: 5, to: 3, die: 2 }, 1)!;
    expect(after.points[3]).toBe(1);
    expect(after.bar2).toBe(1);
  });

  it('replays deterministic seeded turns and rejects tampered dice moves', () => {
    const seed = 99999;
    const s0 = createBgState();
    const dice0 = deriveBackgammonDice(seed, 0);
    const chosen0 = getLegalBgTurns(s0, dice0, 1)[0];
    let s1 = s0;
    for (const st of chosen0) s1 = applyBgStep(s1, st, 1)!;

    const moves = [
      { turnIndex: 0, payload: formatBgSteps(chosen0), stateAfter: encodeBgState(s1), playerId: 'p1' },
    ];
    expect(replayBackgammonMoves(seed, moves, 'p1', 'p2').valid).toBe(true);
    expect(replayBackgammonMoves(seed + 1, moves, 'p1', 'p2').valid).toBe(false);
  });
});

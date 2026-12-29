import { describe, expect, it } from 'vitest';
import {
  applyDotsChain,
  applyDotsEdge,
  chooseDotsAiEdge,
  createDotsBoxesState,
  encodeDotsBoxesState,
  formatDotsChain,
  replayDotsBoxesMoves,
} from './dotsboxes';

describe('dots & boxes engine', () => {
  it('encodes canonical empty states for 4x4 and 5x5', () => {
    expect(encodeDotsBoxesState(createDotsBoxesState('4x4'))).toBe(`${'0'.repeat(20)}|${'0'.repeat(20)}|${'0'.repeat(16)}`);
    expect(encodeDotsBoxesState(createDotsBoxesState('5x5'))).toBe(`${'0'.repeat(30)}|${'0'.repeat(30)}|${'0'.repeat(25)}`);
  });

  it('requires completing turn chains and replays valid turn logs', () => {
    const s0 = createDotsBoxesState('4x4');
    const e1 = { kind: 'h' as const, r: 0, c: 0 };
    const e2 = { kind: 'h' as const, r: 1, c: 0 };
    const e3 = { kind: 'v' as const, r: 0, c: 0 };
    const s1 = applyDotsEdge(s0, e1, 1)!.state;
    const s2 = applyDotsEdge(s1, e2, 2)!.state;
    const s3 = applyDotsEdge(s2, e3, 1)!.state;

    // P2 closes box (0,0) and then draws non-scoring edge (0,1)
    const chain = [
      { kind: 'v' as const, r: 0, c: 1 },
      { kind: 'h' as const, r: 0, c: 1 },
    ];
    const s4 = applyDotsChain(s3, chain, 2);
    expect(s4).not.toBeNull();
    expect(s4!.boxes[0]).toBe(2);

    const replay = replayDotsBoxesMoves(
      '4x4',
      [
        { turnIndex: 0, playerId: 'p1', payload: formatDotsChain([e1]), stateAfter: encodeDotsBoxesState(s1) },
        { turnIndex: 1, playerId: 'p2', payload: formatDotsChain([e2]), stateAfter: encodeDotsBoxesState(s2) },
        { turnIndex: 2, playerId: 'p1', payload: formatDotsChain([e3]), stateAfter: encodeDotsBoxesState(s3) },
        { turnIndex: 3, playerId: 'p2', payload: formatDotsChain(chain), stateAfter: encodeDotsBoxesState(s4!) },
      ],
      'p1',
      'p2',
    );
    expect(replay.valid).toBe(true);
    expect(replay.state.boxes[0]).toBe(2);
  });

  it('AI takes an immediately available closing edge', () => {
    let s = createDotsBoxesState('4x4');
    s = applyDotsEdge(s, { kind: 'h', r: 0, c: 0 }, 1)!.state;
    s = applyDotsEdge(s, { kind: 'h', r: 1, c: 0 }, 1)!.state;
    s = applyDotsEdge(s, { kind: 'v', r: 0, c: 0 }, 1)!.state;
    const pick = chooseDotsAiEdge(s, 'normal');
    expect(pick).toEqual({ kind: 'v', r: 0, c: 1 });
  });
});

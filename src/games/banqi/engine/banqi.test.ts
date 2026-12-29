import { describe, expect, it } from 'vitest';
import {
  applyBanqiAction,
  canNormalCapture,
  createBanqiState,
  encodeBanqiState,
  getLegalTargetsFrom,
  initialBanqiStateString,
  replayBanqiMoves,
} from './banqi';

describe('banqi engine', () => {
  it('starts fully hidden with canonical string and enforces Soldier > General', () => {
    const s = createBanqiState(123);
    expect(encodeBanqiState(s)).toBe(initialBanqiStateString());
    expect(canNormalCapture({ color: 'R', kind: 'S' }, { color: 'B', kind: 'G' })).toBe(true);
    expect(canNormalCapture({ color: 'R', kind: 'G' }, { color: 'B', kind: 'S' })).toBe(false);
    expect(canNormalCapture({ color: 'R', kind: 'S' }, { color: 'B', kind: 'S' })).toBe(true);
    expect(canNormalCapture({ color: 'R', kind: 'R' }, { color: 'B', kind: 'H' })).toBe(true);
  });

  it('allows cannon to jump exactly one screen piece onto an enemy', () => {
    const s = createBanqiState(77);
    s.firstColor = 1;
    for (const c of s.cells) { c.piece = null; c.revealed = true; }
    s.cells[0] = { piece: { color: 'R', kind: 'C' }, revealed: true };
    s.cells[1] = { piece: { color: 'R', kind: 'S' }, revealed: false }; // screen
    s.cells[2] = { piece: { color: 'B', kind: 'G' }, revealed: true }; // valid target
    const targets = getLegalTargetsFrom(s, 0, 'R');
    expect(targets).toContain(2);
    expect(targets).not.toContain(1);
  });

  it('replays flip moves deterministically', () => {
    const seed = 42;
    const s0 = createBanqiState(seed);
    const s1 = applyBanqiAction(s0, { type: 'flip', idx: 0 }, 1)!;
    const s2 = applyBanqiAction(s1, { type: 'flip', idx: 1 }, 2)!;
    const res = replayBanqiMoves(
      seed,
      [
        { turnIndex: 0, playerId: 'p1', payload: 'flip:0', stateAfter: encodeBanqiState(s1) },
        { turnIndex: 1, playerId: 'p2', payload: 'flip:1', stateAfter: encodeBanqiState(s2) },
      ],
      'p1',
      'p2',
    );
    expect(res.valid).toBe(true);
    expect(res.state.firstColor).toBe(s2.firstColor);
  });
});

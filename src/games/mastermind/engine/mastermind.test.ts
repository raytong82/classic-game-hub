import { describe, expect, it } from 'vitest';
import {
  generateMastermindSecret,
  replayMastermindMoves,
  roundSecretForRace,
  scoreMastermindGuess,
} from './mastermind';

describe('mastermind engine', () => {
  it('scores blacks and whites accurately with duplicate colors', () => {
    expect(scoreMastermindGuess([0, 0, 1, 2], [0, 1, 0, 3])).toEqual({ blacks: 1, whites: 2 });
    expect(scoreMastermindGuess([1, 2, 3, 4], [1, 2, 3, 4])).toEqual({ blacks: 4, whites: 0 });
    expect(scoreMastermindGuess([0, 1, 2, 3], [4, 4, 4, 4])).toEqual({ blacks: 0, whites: 0 });
  });

  it('generates unique colors on easy and replays seeded race rounds', () => {
    const easy = generateMastermindSecret('easy');
    expect(new Set(easy).size).toBe(4);
    const s0 = roundSecretForRace(555, 'normal', 0);
    const res = replayMastermindMoves(
      555,
      'normal',
      [{ uid: 'u1', moveIndex: 1, payload: s0.join('') }],
      'u1',
    );
    expect(res.valid).toBe(true);
    expect(res.roundsSolved).toBe(1);
    expect(res.score).toBe(1000 + 9 * 120);
  });
});

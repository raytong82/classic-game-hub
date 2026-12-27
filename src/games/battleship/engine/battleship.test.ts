import { describe, expect, it } from 'vitest';
import {
  evaluateShot,
  hashFleetCommit,
  randomFleet,
  shipCells,
  validateFleet,
  verifyBattleshipTranscript,
  type BattleshipTranscriptShot,
} from './battleship';

describe('battleship engine (海戰棋)', () => {
  it('generates valid non-overlapping 17-cell fleets', () => {
    const f = randomFleet();
    expect(validateFleet(f)).toBe(true);
    const bad = f.slice(0, 4);
    expect(validateFleet(bad)).toBe(false);
  });

  it('verifies SHA-256 commit-reveal transcripts and catches lies', async () => {
    const f1 = randomFleet();
    const f2 = randomFleet();
    const s1 = 'salt_one_1234';
    const s2 = 'salt_two_5678';
    const c1 = await hashFleetCommit(f1, s1);
    const c2 = await hashFleetCommit(f2, s2);

    // P1 sinks all of P2's ships truthfully
    const f2Cells = f2.flatMap((sh) => shipCells(sh));
    let p1Grid = '0'.repeat(100);
    const shots: BattleshipTranscriptShot[] = f2Cells.map((p, i) => {
      const ev = evaluateShot(f2, p1Grid, p.r, p.c);
      p1Grid = p1Grid.slice(0, p.r * 10 + p.c) + '2' + p1Grid.slice(p.r * 10 + p.c + 1);
      return { turnIndex: i, shooterId: 'p1', defenderId: 'p2', row: p.r, col: p.c, hit: ev.hit, sunkShip: ev.sunkShip };
    });

    const ok = await verifyBattleshipTranscript({
      p1Id: 'p1',
      p2Id: 'p2',
      p1Commit: c1,
      p2Commit: c2,
      p1Reveal: JSON.stringify({ fleet: f1, salt: s1 }),
      p2Reveal: JSON.stringify({ fleet: f2, salt: s2 }),
      shots,
    });
    expect(ok.valid).toBe(true);
    expect(ok.winnerId).toBe('p1');

    // Tampered shot report detected as lie
    const lied = await verifyBattleshipTranscript({
      p1Id: 'p1',
      p2Id: 'p2',
      p1Commit: c1,
      p2Commit: c2,
      p1Reveal: JSON.stringify({ fleet: f1, salt: s1 }),
      p2Reveal: JSON.stringify({ fleet: f2, salt: s2 }),
      shots: shots.map((sh, i) => (i === 0 ? { ...sh, hit: false } : sh)),
    });
    expect(lied.valid).toBe(false);
    expect(lied.reason).toBe('lie_detected');
  });
});

import { describe, expect, it } from 'vitest';
import { createSeededRng } from '../../../platform/rng';
import {
  HEXIC_CONFIGS,
  applyHexRotation,
  createHexBoard,
  findHexHint,
  findHexMatches,
  getTriadVertices,
  replayHexicMoves,
  rotateTriad,
} from './hexic';

describe('hexic engine', () => {
  it('enumerates internal triad vertices with exactly 3 cells each', () => {
    const triads = getTriadVertices(7, 7);
    expect(triads.length).toBeGreaterThan(30);
    for (const t of triads) {
      expect(t.cells).toHaveLength(3);
      const unique = new Set(t.cells.map((p) => `${p.r},${p.c}`));
      expect(unique.size).toBe(3);
    }
  });

  it('generates clean initial boards with zero pre-existing matches and at least one hint', () => {
    const rng = createSeededRng(123456);
    const cfg = HEXIC_CONFIGS.normal;
    const board = createHexBoard(cfg.rows, cfg.cols, cfg.colors, rng);
    expect(findHexMatches(board).clearedKeys.size).toBe(0);
    expect(findHexHint(board)).not.toBeNull();
  });

  it('rotates a triad CW and CCW symmetrically (cw then ccw restores board)', () => {
    const rng = createSeededRng(42);
    const board = createHexBoard(7, 7, 6, rng);
    const triad = getTriadVertices(7, 7)[5];
    const cw = rotateTriad(board, triad, 'cw');
    const restored = rotateTriad(cw, triad, 'ccw');
    expect(restored).toEqual(board);
  });

  it('replays a valid seeded move sequence identically to live play', () => {
    const seed = 987654;
    const cfg = HEXIC_CONFIGS.easy;
    const rng = createSeededRng(seed);
    let board = createHexBoard(cfg.rows, cfg.cols, cfg.colors, rng);
    const triads = getTriadVertices(cfg.rows, cfg.cols);

    const moves: Array<{ moveIndex: number; payload: string }> = [];
    let expectedScore = 0;

    for (let i = 1; i <= 5; i++) {
      const hint = findHexHint(board);
      expect(hint).not.toBeNull();
      if (!hint) break;
      const res = applyHexRotation(board, triads[hint.triadId], hint.dir, cfg.colors, rng);
      expect(res.valid).toBe(true);
      board = res.board;
      expectedScore += res.scoreDelta;
      moves.push({ moveIndex: i, payload: `${hint.triadId}:${hint.dir}` });
      if (!findHexHint(board)) {
        board = createHexBoard(cfg.rows, cfg.cols, cfg.colors, rng);
      }
    }

    const replay = replayHexicMoves({ difficulty: 'easy', seed, moves });
    expect(replay.valid).toBe(true);
    expect(replay.score).toBe(expectedScore);
    expect(replay.score).toBeGreaterThan(0);

    // Tampered move index fails
    const bad = replayHexicMoves({
      difficulty: 'easy',
      seed,
      moves: [{ moveIndex: 2, payload: moves[0].payload }],
    });
    expect(bad.valid).toBe(false);
  });
});

import { describe, expect, it } from 'vitest';
import { createSeededRng } from '../../../platform/rng';
import {
  GEM_CONFIGS,
  applySwapAndResolveOnce,
  createGemBoard,
  findBestSwapHint,
  findMatchRuns,
  replayGemSwapMoves,
  resolveCascadeStep,
  shuffleGemBoard,
  type GemBoard,
} from './gemswap';

function makeBoard(colors: number[][]): GemBoard {
  let id = 0;
  return colors.map((row) =>
    row.map((color) => ({ uid: `t-${id++}`, color, special: 'normal' as const })),
  );
}

describe('gemswap engine', () => {
  it('generates boards with no initial matches and at least one valid swap', () => {
    const board = createGemBoard(8, 6);
    expect(findMatchRuns(board).length).toBe(0);
    expect(findBestSwapHint(board)).not.toBeNull();
  });

  it('creates row blaster on 4-match and rainbow bomb on 5-match', () => {
    const four = makeBoard([
      [0, 0, 0, 0, 1],
      [2, 3, 4, 5, 2],
      [3, 4, 5, 1, 3],
      [4, 5, 1, 2, 4],
      [5, 1, 2, 3, 5],
    ]);
    const res4 = resolveCascadeStep(four, 6, 1, { r: 0, c: 2 });
    expect(res4.specialsCreated).toBe(1);
    expect(res4.clearedCells.length).toBeGreaterThanOrEqual(4);
    expect(res4.spawnedKeys.length).toBeGreaterThanOrEqual(1);
    const hasRowSpecial = res4.board.flat().some((g) => g.special === 'row');
    expect(hasRowSpecial).toBe(true);

    const five = makeBoard([
      [1, 1, 1, 1, 1],
      [2, 3, 4, 5, 0],
      [3, 4, 5, 0, 2],
      [4, 5, 0, 2, 3],
      [5, 0, 2, 3, 4],
    ]);
    const res5 = resolveCascadeStep(five, 6, 1, { r: 0, c: 2 });
    expect(res5.board.flat().some((g) => g.special === 'rainbow')).toBe(true);
    expect(res5.clearedCells.length).toBe(5);
  });

  it('triggers laserRows and rainbowTargets FX metadata on special activations', () => {
    const rowBlast = makeBoard([
      [0, 0, 0, 1],
      [2, 3, 4, 5],
      [3, 4, 5, 1],
      [4, 5, 1, 2],
    ]);
    rowBlast[0][1].special = 'row';
    const laserRes = resolveCascadeStep(rowBlast, 6, 1);
    expect(laserRes.laserRows).toEqual([0]);
    expect(laserRes.clearedCount).toBe(4);

    const rainbowBoard = makeBoard([
      [2, 1, 2, 3],
      [3, 2, 4, 5],
      [4, 5, 1, 2],
      [5, 3, 4, 1],
    ]);
    rainbowBoard[0][1].special = 'rainbow';
    const rbRes = applySwapAndResolveOnce(rainbowBoard, { r: 0, c: 1 }, { r: 0, c: 0 }, 6);
    expect(rbRes).not.toBeNull();
    expect(rbRes!.rainbowOrigin).toBeDefined();
    expect(rbRes!.rainbowTargets.length).toBeGreaterThanOrEqual(2);
  });

  it('executes valid swap and rejects non-matching swap', () => {
    const board = makeBoard([
      [0, 0, 1, 0],
      [2, 3, 0, 4],
      [3, 4, 5, 1],
      [4, 5, 2, 3],
    ]);
    const ok = applySwapAndResolveOnce(board, { r: 0, c: 2 }, { r: 1, c: 2 }, 6);
    expect(ok).not.toBeNull();
    expect(ok!.clearedCount).toBeGreaterThanOrEqual(3);
    expect(ok!.clearedCells.length).toBe(ok!.clearedCount);

    const bad = applySwapAndResolveOnce(board, { r: 3, c: 0 }, { r: 3, c: 1 }, 6);
    expect(bad).toBeNull();
  });

  it('replays a seeded move log deterministically and rejects bad swaps', () => {
    const seed = 20261227;
    const cfg = GEM_CONFIGS.normal;
    const rng = createSeededRng(seed);
    let board = createGemBoard(cfg.size, cfg.gemCount, rng);

    const moves: Array<{ moveIndex: number; payload: string }> = [];
    let expectedScore = 0;

    for (let i = 1; i <= 4; i++) {
      const pair = findBestSwapHint(board);
      expect(pair).not.toBeNull();
      if (!pair) break;
      const [a, b] = pair;
      const first = applySwapAndResolveOnce(board, a, b, cfg.gemCount, rng);
      expect(first).not.toBeNull();
      board = first!.board;
      expectedScore += first!.scoreDelta;
      let combo = 1;
      let more = first!.hasMoreMatches;
      while (more) {
        combo += 1;
        const step = resolveCascadeStep(board, cfg.gemCount, combo, undefined, rng);
        if (step.clearedCount === 0) break;
        board = step.board;
        expectedScore += step.scoreDelta;
        more = step.hasMoreMatches;
      }
      if (!findBestSwapHint(board)) {
        board = shuffleGemBoard(board, cfg.gemCount, rng);
      }
      moves.push({ moveIndex: i, payload: `${a.r},${a.c},${b.r},${b.c}` });
    }

    const replay = replayGemSwapMoves({ difficulty: 'normal', seed, moves });
    expect(replay.valid).toBe(true);
    expect(replay.score).toBe(expectedScore);
    expect(replay.score).toBeGreaterThan(0);

    const bad = replayGemSwapMoves({
      difficulty: 'normal',
      seed,
      moves: [{ moveIndex: 1, payload: '0,0,7,7' }],
    });
    expect(bad.valid).toBe(false);
  });
});


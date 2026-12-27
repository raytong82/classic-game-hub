import { describe, expect, it } from 'vitest';
import {
  applyMineFlagsClick,
  applyMineFlagsMask,
  countMineFlagsScores,
  createMineFlagsBoard,
  emptyMineFlagsMask,
  encodeMineFlagsMask,
  MINE_FLAGS_CONFIGS,
  replayMineFlagsMoves,
  type MineFlagsReplayMove,
} from './mineFlags';

describe('Minesweeper Flags pure engine', () => {
  it('generates deterministic boards with exact mine counts for compact and classic presets', () => {
    const a = createMineFlagsBoard('compact', 123456);
    const b = createMineFlagsBoard('compact', 123456);
    const c = createMineFlagsBoard('classic', 98765);

    expect(a.length).toBe(10);
    expect(a[0].length).toBe(10);
    expect(countMineFlagsScores(a).minesLeft).toBe(MINE_FLAGS_CONFIGS.compact.mines);
    expect(encodeMineFlagsMask(a)).toBe(emptyMineFlagsMask('compact'));

    const minesA = a.flat().filter((cell) => cell.isMine).map((cell) => `${cell.r},${cell.c}`);
    const minesB = b.flat().filter((cell) => cell.isMine).map((cell) => `${cell.r},${cell.c}`);
    expect(minesA).toEqual(minesB);

    expect(c.length).toBe(16);
    expect(c[0].length).toBe(16);
    expect(countMineFlagsScores(c).minesLeft).toBe(MINE_FLAGS_CONFIGS.classic.mines);
  });

  it('awards +1 and marks mine owner on mine hit; flood-fills safe zeros without revealing mines', () => {
    const base = createMineFlagsBoard('compact', 42);
    const mineCell = base.flat().find((cell) => cell.isMine)!;
    const zeroCell = base.flat().find((cell) => !cell.isMine && cell.adjacent === 0)!;

    const afterMine1 = applyMineFlagsClick(base, mineCell.r, mineCell.c, 1);
    expect(afterMine1.valid).toBe(true);
    expect(afterMine1.hitMine).toBe(true);
    expect(afterMine1.board[mineCell.r][mineCell.c].state).toBe('mine1');
    expect(countMineFlagsScores(afterMine1.board).p1).toBe(1);
    expect(countMineFlagsScores(afterMine1.board).minesLeft).toBe(MINE_FLAGS_CONFIGS.compact.mines - 1);

    // Repeating same cell is invalid
    const repeat = applyMineFlagsClick(afterMine1.board, mineCell.r, mineCell.c, 2);
    expect(repeat.valid).toBe(false);

    // Safe zero cell flood-fills
    const afterSafe = applyMineFlagsClick(afterMine1.board, zeroCell.r, zeroCell.c, 2);
    expect(afterSafe.valid).toBe(true);
    expect(afterSafe.hitMine).toBe(false);
    expect(afterSafe.revealedCount).toBeGreaterThan(1);
    expect(afterSafe.board[zeroCell.r][zeroCell.c].state).toBe('safe');
    // No mines accidentally revealed
    const revealedMines = afterSafe.board.flat().filter((cell) => cell.isMine && cell.state === 'safe');
    expect(revealedMines.length).toBe(0);
  });

  it('round-trips board masks cleanly', () => {
    const base = createMineFlagsBoard('compact', 777);
    const mineA = base.flat().find((cell) => cell.isMine)!;
    const mineB = base.flat().find((cell) => cell.isMine && (cell.r !== mineA.r || cell.c !== mineA.c))!;
    const safe = base.flat().find((cell) => !cell.isMine)!;

    let board = applyMineFlagsClick(base, mineA.r, mineA.c, 1).board;
    board = applyMineFlagsClick(board, mineB.r, mineB.c, 2).board;
    board = applyMineFlagsClick(board, safe.r, safe.c, 1).board;

    const mask = encodeMineFlagsMask(board);
    const restored = applyMineFlagsMask(base, mask);
    expect(encodeMineFlagsMask(restored)).toBe(mask);
    expect(countMineFlagsScores(restored)).toEqual(countMineFlagsScores(board));
  });

  it('validates authentic move replays and rejects tampered hitMine flags or wrong turns', () => {
    const seed = 2026;
    const base = createMineFlagsBoard('compact', seed);
    const mines = base.flat().filter((cell) => cell.isMine);
    const safes = base.flat().filter((cell) => !cell.isMine);

    const moves: MineFlagsReplayMove[] = [
      // p1 hits mine -> bonus turn
      { row: mines[0].r, col: mines[0].c, hitMine: true, playerId: 'p1' },
      // p1 hits safe -> switches to p2
      { row: safes[0].r, col: safes[0].c, hitMine: false, playerId: 'p1' },
      // p2 hits mine -> +1 for p2
      { row: mines[1].r, col: mines[1].c, hitMine: true, playerId: 'p2' },
    ];

    const validRes = replayMineFlagsMoves('compact', seed, moves, 'p1', 'p2');
    expect(validRes.valid).toBe(true);
    expect(validRes.p1Score).toBe(1);
    expect(validRes.p2Score).toBe(1);

    // Tampered hitMine claim
    const tampered = [
      { row: safes[0].r, col: safes[0].c, hitMine: true, playerId: 'p1' },
    ];
    expect(replayMineFlagsMoves('compact', seed, tampered, 'p1', 'p2').valid).toBe(false);

    // Wrong turn order (p2 before p1)
    const wrongTurn = [
      { row: mines[0].r, col: mines[0].c, hitMine: true, playerId: 'p2' },
    ];
    expect(replayMineFlagsMoves('compact', seed, wrongTurn, 'p1', 'p2').valid).toBe(false);
  });
});

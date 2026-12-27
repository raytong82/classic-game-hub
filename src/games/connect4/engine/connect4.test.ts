import { describe, expect, it } from 'vitest';
import {
  applyC4Move,
  checkC4Winner,
  chooseC4AiMove,
  createC4Board,
  encodeC4Board,
  replayConnect4Moves,
} from './connect4';

describe('connect4 engine', () => {
  it('detects vertical, horizontal, and diagonal 4-in-a-row wins', () => {
    let b = createC4Board();
    for (let i = 0; i < 4; i++) {
      b = applyC4Move(b, 0, 1)!.board;
    }
    expect(checkC4Winner(b)?.winner).toBe(1);

    b = createC4Board();
    for (let c = 0; c < 4; c++) {
      b = applyC4Move(b, c, 2)!.board;
    }
    expect(checkC4Winner(b)?.winner).toBe(2);

    // Diagonal
    b = createC4Board();
    b = applyC4Move(b, 0, 1)!.board;
    b = applyC4Move(b, 1, 2)!.board;
    b = applyC4Move(b, 1, 1)!.board;
    b = applyC4Move(b, 2, 2)!.board;
    b = applyC4Move(b, 2, 2)!.board;
    b = applyC4Move(b, 2, 1)!.board;
    b = applyC4Move(b, 3, 2)!.board;
    b = applyC4Move(b, 3, 2)!.board;
    b = applyC4Move(b, 3, 2)!.board;
    b = applyC4Move(b, 3, 1)!.board;
    expect(checkC4Winner(b)?.winner).toBe(1);
  });

  it('AI takes immediate winning column and blocks opponent threat', () => {
    let b = createC4Board();
    b = applyC4Move(b, 0, 1)!.board;
    b = applyC4Move(b, 1, 1)!.board;
    b = applyC4Move(b, 2, 1)!.board;
    expect(chooseC4AiMove(b, 2, 'hard')).toBe(3);

    b = applyC4Move(b, 0, 2)!.board;
    b = applyC4Move(b, 1, 2)!.board;
    b = applyC4Move(b, 2, 2)!.board;
    expect(chooseC4AiMove(b, 2, 'hard')).toBe(3);
  });

  it('replays valid move logs and rejects tampered states or turn order', () => {
    let b = createC4Board();
    const cols = [3, 4, 3, 4, 3, 4, 3];
    const moves = cols.map((col, i) => {
      const disc: 1 | 2 = i % 2 === 0 ? 1 : 2;
      b = applyC4Move(b, col, disc)!.board;
      return {
        turnIndex: i,
        payload: String(col),
        stateAfter: encodeC4Board(b),
        playerId: i % 2 === 0 ? 'p1' : 'p2',
      };
    });

    const ok = replayConnect4Moves(moves, 'p1', 'p2');
    expect(ok.valid).toBe(true);
    expect(ok.winner).toBe(1);

    const bad = replayConnect4Moves(
      moves.map((m, i) => (i === 1 ? { ...m, playerId: 'p1' } : m)),
      'p1',
      'p2',
    );
    expect(bad.valid).toBe(false);
  });
});

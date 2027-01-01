import { describe, expect, it } from 'vitest';
import { GAME_REGISTRY, getGameById, getGameByPath } from './registry';

describe('game hub registry', () => {
  it('registers all 34 classic playable games with unique routes, IDs, and filter tags', () => {
    expect(GAME_REGISTRY.length).toBe(34);
    const ids = new Set(GAME_REGISTRY.map((g) => g.id));
    const routes = new Set(GAME_REGISTRY.map((g) => g.route));
    expect(ids.size).toBe(34);
    expect(routes.size).toBe(34);

    expect(Array.from(ids)).toEqual([
      'lianliankan',
      'gomoku',
      'othello',
      'checkers',
      'connect4',
      'tictactoe',
      'gobblet',
      'backgammon',
      'battleship',
      'hexic',
      'memory',
      'minesweeper',
      'solitaire',
      'freecell',
      'spider',
      'hearts',
      'game2048',
      'gemswap',
      'sudoku',
      'tetris',
      'dotsboxes',
      'banqi',
      'mahjong',
      'bigtwo',
      'bubbleshooter',
      'mastermind',
      'chess',
      'xiangqi',
      'yahtzee',
      'chinesecheckers',
      'sliding15',
      'snake',
      'nonogram',
      'breakout',
    ]);

    const windowsIds = GAME_REGISTRY.filter((g) => g.windowsClassic).map((g) => g.id);
    expect(windowsIds).toEqual(['minesweeper', 'solitaire', 'freecell', 'spider', 'hearts', 'mahjong']);

    const msnIds = GAME_REGISTRY.filter((g) => g.msnClassic).map((g) => g.id);
    expect(msnIds).toHaveLength(12);
    expect(msnIds).toEqual([
      'othello',
      'checkers',
      'connect4',
      'tictactoe',
      'backgammon',
      'battleship',
      'hexic',
      'minesweeper',
      'solitaire',
      'gemswap',
      'dotsboxes',
      'bubbleshooter',
    ]);

    const twoPlayerIds = GAME_REGISTRY.filter((g) => g.twoPlayer).map((g) => g.id);
    expect(twoPlayerIds).toHaveLength(24);
    expect(GAME_REGISTRY.filter((g) => g.msnClassic && g.twoPlayer)).toHaveLength(10);
    expect(GAME_REGISTRY.filter((g) => g.windowsClassic && g.twoPlayer)).toHaveLength(2);

    for (const game of GAME_REGISTRY) {
      expect(game.status).toBe('playable');
      expect(game.title.zhTW.length).toBeGreaterThan(0);
      expect(game.title.en.length).toBeGreaterThan(0);
      expect(game.route.startsWith('/games/')).toBe(true);
    }
  });

  it('resolves games by ID and normalized path', () => {
    expect(getGameById('lianliankan')?.id).toBe('lianliankan');
    expect(getGameById('checkers')?.id).toBe('checkers');
    expect(getGameById('gobblet')?.id).toBe('gobblet');
    expect(getGameById('hexic')?.id).toBe('hexic');
    expect(getGameById('tetris')?.id).toBe('tetris');
    expect(getGameById('dotsboxes')?.id).toBe('dotsboxes');
    expect(getGameById('banqi')?.id).toBe('banqi');
    expect(getGameById('mahjong')?.id).toBe('mahjong');
    expect(getGameById('bigtwo')?.id).toBe('bigtwo');
    expect(getGameById('bubbleshooter')?.id).toBe('bubbleshooter');
    expect(getGameById('mastermind')?.id).toBe('mastermind');
    expect(getGameById('chess')?.id).toBe('chess');
    expect(getGameById('xiangqi')?.id).toBe('xiangqi');
    expect(getGameById('yahtzee')?.id).toBe('yahtzee');
    expect(getGameById('chinesecheckers')?.id).toBe('chinesecheckers');
    expect(getGameById('sliding15')?.id).toBe('sliding15');
    expect(getGameById('snake')?.id).toBe('snake');
    expect(getGameById('nonogram')?.id).toBe('nonogram');
    expect(getGameById('breakout')?.id).toBe('breakout');
    expect(getGameByPath('/games/battleship')?.id).toBe('battleship');
    expect(getGameByPath('/games/backgammon/')?.id).toBe('backgammon');
    expect(getGameByPath('/games/mahjong/')?.id).toBe('mahjong');
    expect(getGameByPath('/games/chess/')?.id).toBe('chess');
    expect(getGameByPath('/games/xiangqi')?.id).toBe('xiangqi');
    expect(getGameByPath('/games/nonogram/')?.id).toBe('nonogram');
    expect(getGameByPath('/')).toBeUndefined();
    expect(getGameById('unknown')).toBeUndefined();
  });
});

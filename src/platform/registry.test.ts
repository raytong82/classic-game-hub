import { describe, expect, it } from 'vitest';
import { GAME_REGISTRY, getGameById, getGameByPath } from './registry';

describe('game hub registry', () => {
  it('registers all 19 classic playable games with unique routes, IDs, and filter tags', () => {
    expect(GAME_REGISTRY.length).toBe(19);
    const ids = new Set(GAME_REGISTRY.map((g) => g.id));
    const routes = new Set(GAME_REGISTRY.map((g) => g.route));
    expect(ids.size).toBe(19);
    expect(routes.size).toBe(19);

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
    ]);

    const windowsIds = GAME_REGISTRY.filter((g) => g.windowsClassic).map((g) => g.id);
    expect(windowsIds).toEqual(['minesweeper', 'solitaire', 'freecell', 'spider', 'hearts']);

    const msnIds = GAME_REGISTRY.filter((g) => g.msnClassic).map((g) => g.id);
    expect(msnIds).toHaveLength(10);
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
    ]);

    const twoPlayerIds = GAME_REGISTRY.filter((g) => g.twoPlayer).map((g) => g.id);
    expect(twoPlayerIds).toHaveLength(13);
    expect(GAME_REGISTRY.filter((g) => g.msnClassic && g.twoPlayer)).toHaveLength(9);
    expect(GAME_REGISTRY.filter((g) => g.windowsClassic && g.twoPlayer)).toHaveLength(1);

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
    expect(getGameByPath('/games/battleship')?.id).toBe('battleship');
    expect(getGameByPath('/games/backgammon/')?.id).toBe('backgammon');
    expect(getGameByPath('/')).toBeUndefined();
    expect(getGameById('unknown')).toBeUndefined();
  });
});

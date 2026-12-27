import { describe, expect, it } from 'vitest';
import { GAME_REGISTRY, getGameById, getGameByPath } from './registry';

describe('game hub registry', () => {
  it('registers all 12 classic playable games with unique routes and IDs', () => {
    expect(GAME_REGISTRY.length).toBe(12);
    const ids = new Set(GAME_REGISTRY.map((g) => g.id));
    const routes = new Set(GAME_REGISTRY.map((g) => g.route));
    expect(ids.size).toBe(12);
    expect(routes.size).toBe(12);

    expect(Array.from(ids)).toEqual([
      'lianliankan',
      'gomoku',
      'othello',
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

    for (const game of GAME_REGISTRY) {
      expect(game.status).toBe('playable');
      expect(game.title.zhTW.length).toBeGreaterThan(0);
      expect(game.title.en.length).toBeGreaterThan(0);
      expect(game.route.startsWith('/games/')).toBe(true);
    }
  });

  it('resolves games by ID and normalized path', () => {
    expect(getGameById('lianliankan')?.id).toBe('lianliankan');
    expect(getGameById('othello')?.id).toBe('othello');
    expect(getGameById('hearts')?.id).toBe('hearts');
    expect(getGameByPath('/games/gomoku')?.id).toBe('gomoku');
    expect(getGameByPath('/games/freecell/')?.id).toBe('freecell');
    expect(getGameByPath('/')).toBeUndefined();
    expect(getGameById('unknown')).toBeUndefined();
  });
});

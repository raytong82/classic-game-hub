import { describe, expect, it } from 'vitest';
import { GAME_REGISTRY, getGameById, getGameByPath } from './registry';

describe('game hub registry', () => {
  it('registers all 7 classic playable games with unique routes and IDs', () => {
    expect(GAME_REGISTRY.length).toBe(7);
    const ids = new Set(GAME_REGISTRY.map((g) => g.id));
    const routes = new Set(GAME_REGISTRY.map((g) => g.route));
    expect(ids.size).toBe(7);
    expect(routes.size).toBe(7);

    expect(Array.from(ids)).toEqual([
      'lianliankan',
      'gomoku',
      'memory',
      'minesweeper',
      'game2048',
      'gemswap',
      'sudoku',
    ]);

    for (const game of GAME_REGISTRY) {
      expect(game.status).toBe('playable');
      expect(game.title.zhTW.length).toBeGreaterThan(0);
      expect(game.title.en.length).toBeGreaterThan(0);
      expect(game.route.startsWith('/games/')).toBe(true);
    }
  });

  it('resolves games by ID and normalized path', () => {
    expect(getGameById('lianliankan')?.id).toBe('lianliankan');
    expect(getGameById('sudoku')?.id).toBe('sudoku');
    expect(getGameByPath('/games/gomoku')?.id).toBe('gomoku');
    expect(getGameByPath('/games/game2048/')?.id).toBe('game2048');
    expect(getGameByPath('/')).toBeUndefined();
    expect(getGameById('unknown')).toBeUndefined();
  });
});

import { describe, expect, it } from 'vitest';
import { GAME_REGISTRY, getGameById, getGameByPath } from './registry';

describe('game hub registry', () => {
  it('starts with only lianliankan as a playable game with unique routes and IDs', () => {
    expect(GAME_REGISTRY.length).toBe(1);
    expect(GAME_REGISTRY[0].id).toBe('lianliankan');
    expect(GAME_REGISTRY[0].status).toBe('playable');

    const ids = new Set(GAME_REGISTRY.map((g) => g.id));
    const routes = new Set(GAME_REGISTRY.map((g) => g.route));
    expect(ids.size).toBe(GAME_REGISTRY.length);
    expect(routes.size).toBe(GAME_REGISTRY.length);
  });

  it('resolves games by ID and normalized path', () => {
    expect(getGameById('lianliankan')?.id).toBe('lianliankan');
    expect(getGameByPath('/games/lianliankan')?.id).toBe('lianliankan');
    expect(getGameByPath('/games/lianliankan/')?.id).toBe('lianliankan');
    expect(getGameByPath('/')).toBeUndefined();
    expect(getGameById('unknown')).toBeUndefined();
  });
});

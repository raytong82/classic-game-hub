import { describe, expect, it } from 'vitest';
import { getBasePrefix, stripBasePath, withBasePath } from './basePath';

describe('basePath helpers', () => {
  it('handles root base (Vercel)', () => {
    expect(getBasePrefix('/')).toBe('');
    expect(stripBasePath('/', '/')).toBe('/');
    expect(stripBasePath('/games/chess', '/')).toBe('/games/chess');
    expect(withBasePath('/', '/')).toBe('/');
    expect(withBasePath('/games/chess', '/')).toBe('/games/chess');
  });

  it('handles subpath base (GitHub Pages /classic-game-hub/)', () => {
    const base = '/classic-game-hub/';
    expect(getBasePrefix(base)).toBe('/classic-game-hub');
    expect(stripBasePath('/classic-game-hub', base)).toBe('/');
    expect(stripBasePath('/classic-game-hub/', base)).toBe('/');
    expect(stripBasePath('/classic-game-hub/games/chess', base)).toBe('/games/chess');
    expect(withBasePath('/', base)).toBe('/classic-game-hub/');
    expect(withBasePath('/games/chess', base)).toBe('/classic-game-hub/games/chess');
  });
});

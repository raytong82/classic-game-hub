import { readStorage, writeStorage } from './storage';
import type { GameId } from './types';

const PREFS_KEY = 'cgh_v1_lobby_prefs';
const MAX_RECENT = 6;

export interface LobbyPrefs {
  favorites: GameId[];
  recent: GameId[];
}

const DEFAULT_PREFS: LobbyPrefs = {
  favorites: [],
  recent: [],
};

export function readLobbyPrefs(): LobbyPrefs {
  const raw = readStorage<Partial<LobbyPrefs>>(PREFS_KEY, DEFAULT_PREFS);
  const favorites = Array.isArray(raw.favorites)
    ? raw.favorites.filter((id): id is GameId => typeof id === 'string')
    : [];
  const recent = Array.isArray(raw.recent)
    ? raw.recent.filter((id): id is GameId => typeof id === 'string').slice(0, MAX_RECENT)
    : [];
  return { favorites, recent };
}

export function toggleFavoriteGame(gameId: GameId): LobbyPrefs {
  const current = readLobbyPrefs();
  const exists = current.favorites.includes(gameId);
  const favorites = exists
    ? current.favorites.filter((id) => id !== gameId)
    : [gameId, ...current.favorites];
  const next: LobbyPrefs = { ...current, favorites };
  writeStorage(PREFS_KEY, next);
  return next;
}

export function recordRecentGame(gameId: GameId): LobbyPrefs {
  const current = readLobbyPrefs();
  const recent = [gameId, ...current.recent.filter((id) => id !== gameId)].slice(0, MAX_RECENT);
  const next: LobbyPrefs = { ...current, recent };
  writeStorage(PREFS_KEY, next);
  return next;
}

import { useEffect, useRef } from 'react';
import { readStorage, removeStorage, writeStorage } from './storage';
import type { GameId } from './types';

const SAVE_PREFIX = 'cgh_v1_save_';
const SAVE_VERSION = 1;

export interface SavedSessionEnvelope<T = unknown> {
  v: number;
  savedAt: number;
  data: T;
}

export interface ActiveGameExitHandler {
  gameId: GameId;
  canSave: () => boolean;
  save: () => void;
  clear: () => void;
}

let activeHandler: ActiveGameExitHandler | null = null;

export function getActiveGameExitHandler(): ActiveGameExitHandler | null {
  return activeHandler;
}

export function registerActiveGameExitHandler(handler: ActiveGameExitHandler | null): void {
  activeHandler = handler;
}

export function sessionSaveKey(gameId: GameId): string {
  return `${SAVE_PREFIX}${gameId}`;
}

export function readSavedSession<T>(gameId: GameId): T | null {
  const env = readStorage<SavedSessionEnvelope<T> | null>(sessionSaveKey(gameId), null);
  if (!env || typeof env !== 'object' || env.v !== SAVE_VERSION || env.data === undefined) {
    return null;
  }
  return env.data;
}

export function writeSavedSession<T>(gameId: GameId, data: T): void {
  const env: SavedSessionEnvelope<T> = {
    v: SAVE_VERSION,
    savedAt: Date.now(),
    data,
  };
  writeStorage(sessionSaveKey(gameId), env);
}

export function clearSavedSession(gameId: GameId): void {
  removeStorage(sessionSaveKey(gameId));
}

export function hasSavedSession(gameId: GameId): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return window.localStorage.getItem(sessionSaveKey(gameId)) !== null;
  } catch {
    return false;
  }
}

export function listSavedGameIds(): Set<GameId> {
  const ids = new Set<GameId>();
  if (typeof window === 'undefined') return ids;
  try {
    for (let i = 0; i < window.localStorage.length; i++) {
      const k = window.localStorage.key(i);
      if (k && k.startsWith(SAVE_PREFIX)) {
        ids.add(k.slice(SAVE_PREFIX.length) as GameId);
      }
    }
  } catch {
    // ignore storage errors
  }
  return ids;
}

/**
 * Registers the currently mounted game with the platform exit-prompt bridge.
 * When the user clicks Back to Lobby while `canSave` is true, App.tsx prompts
 * the user to either "Save & Exit" (calling `getSnapshot` -> `writeSavedSession`)
 * or "Reset & Exit" (calling `clearSavedSession`).
 */
export function useGameSessionSave<T>({
  gameId,
  canSave,
  getSnapshot,
}: {
  gameId: GameId;
  canSave: boolean;
  getSnapshot: () => T;
}): void {
  const canSaveRef = useRef(canSave);
  const getSnapshotRef = useRef(getSnapshot);
  canSaveRef.current = canSave;
  getSnapshotRef.current = getSnapshot;

  useEffect(() => {
    const handler: ActiveGameExitHandler = {
      gameId,
      canSave: () => canSaveRef.current || hasSavedSession(gameId),
      save: () => {
        try {
          writeSavedSession(gameId, getSnapshotRef.current());
        } catch {
          // ignore quota or serialization issues
        }
      },
      clear: () => {
        clearSavedSession(gameId);
      },
    };
    registerActiveGameExitHandler(handler);
    return () => {
      if (getActiveGameExitHandler() === handler) {
        registerActiveGameExitHandler(null);
      }
    };
  }, [gameId]);
}

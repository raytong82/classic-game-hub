import type { Board, GridPos, Tile } from '../types';
import { findGeometricPath, hasAnyValidMove } from './pathfinder';

/**
 * Deterministic Mulberry32 PRNG for mirrored-seed 2P matches and reproducible tests.
 */
export function createSeededRng(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function fisherYatesShuffle<T>(items: T[], rng: () => number): T[] {
  const copy = items.slice();
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    const tmp = copy[i];
    copy[i] = copy[j];
    copy[j] = tmp;
  }
  return copy;
}

function getOccupiedPositions(board: Board): GridPos[] {
  const coords: GridPos[] = [];
  for (let r = 0; r < board.length; r++) {
    for (let c = 0; c < board[r].length; c++) {
      if (board[r][c] !== null) {
        coords.push({ r, c });
      }
    }
  }
  return coords;
}

function cloneBoard(board: Board): Board {
  return board.map((row) => row.slice());
}

/**
 * Constructively resolves any deadlock by finding two occupied coordinates that can
 * geometrically connect in <= 2 turns, then swapping a matching icon into the second slot.
 */
function ensurePlayableSwap(board: Board): Board {
  if (hasAnyValidMove(board)) {
    return board;
  }

  const next = cloneBoard(board);
  const occupied = getOccupiedPositions(next);
  if (occupied.length < 2) {
    return next;
  }

  let pairA: GridPos | null = null;
  let pairB: GridPos | null = null;

  for (let i = 0; i < occupied.length; i++) {
    for (let j = i + 1; j < occupied.length; j++) {
      if (findGeometricPath(next, occupied[i], occupied[j])) {
        pairA = occupied[i];
        pairB = occupied[j];
        break;
      }
    }
    if (pairA && pairB) break;
  }

  if (!pairA || !pairB) {
    return next;
  }

  const tileA = next[pairA.r][pairA.c];
  const tileB = next[pairB.r][pairB.c];
  if (!tileA || !tileB) return next;
  if (tileA.iconId === tileB.iconId) return next;

  // Locate another tile matching tileA's iconId and swap it into pairB
  const matePos = occupied.find((pos) => {
    if (pos.r === pairA!.r && pos.c === pairA!.c) return false;
    const candidate = next[pos.r][pos.c];
    return candidate !== null && candidate.iconId === tileA.iconId;
  });

  if (matePos) {
    const mateTile = next[matePos.r][matePos.c];
    next[pairB.r][pairB.c] = mateTile;
    next[matePos.r][matePos.c] = tileB;
  }

  return next;
}

/**
 * Creates a balanced, solvable Lianliankan board with guaranteed even pairs.
 */
export function createBoard(
  rows: number,
  cols: number,
  iconIds: string[],
  rng: () => number = Math.random,
): Board {
  const totalCells = rows * cols;
  if (totalCells <= 0 || totalCells % 2 !== 0) {
    throw new Error(`Board cell count must be a positive even integer, got ${rows}x${cols}`);
  }
  if (iconIds.length === 0) {
    throw new Error('At least one iconId is required to create a board');
  }

  const totalPairs = totalCells / 2;
  const tiles: Tile[] = [];
  for (let i = 0; i < totalPairs; i++) {
    const iconId = iconIds[i % iconIds.length];
    tiles.push({ uid: `${iconId}-${i}-a`, iconId });
    tiles.push({ uid: `${iconId}-${i}-b`, iconId });
  }

  const buildFromOrder = (ordered: Tile[]): Board => {
    const board: Board = [];
    for (let r = 0; r < rows; r++) {
      board.push(ordered.slice(r * cols, (r + 1) * cols));
    }
    return board;
  };

  let board = buildFromOrder(fisherYatesShuffle(tiles, rng));
  for (let attempt = 0; attempt < 25; attempt++) {
    if (hasAnyValidMove(board)) {
      return board;
    }
    board = buildFromOrder(fisherYatesShuffle(tiles, rng));
  }

  return ensurePlayableSwap(board);
}

/**
 * Shuffles only occupied cells (preserving empty gaps) and guarantees at least one
 * valid move whenever >= 2 tiles remain.
 */
export function shuffleBoard(board: Board, rng: () => number = Math.random): Board {
  const occupied = getOccupiedPositions(board);
  if (occupied.length < 2) {
    return cloneBoard(board);
  }

  const tiles: Tile[] = occupied.map((pos) => board[pos.r][pos.c]!);

  const placeTiles = (ordered: Tile[]): Board => {
    const next = cloneBoard(board);
    for (let i = 0; i < occupied.length; i++) {
      const pos = occupied[i];
      next[pos.r][pos.c] = ordered[i];
    }
    return next;
  };

  let candidate = placeTiles(fisherYatesShuffle(tiles, rng));
  for (let attempt = 0; attempt < 30; attempt++) {
    if (hasAnyValidMove(candidate)) {
      return candidate;
    }
    candidate = placeTiles(fisherYatesShuffle(tiles, rng));
  }

  return ensurePlayableSwap(candidate);
}

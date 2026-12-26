import type { Board, GridPos, MatchPath, PaddedPos } from '../types';

function getDims(board: Board): { rows: number; cols: number } {
  const rows = board.length;
  const cols = rows > 0 ? board[0].length : 0;
  return { rows, cols };
}

function inPlayableBounds(pos: GridPos, rows: number, cols: number): boolean {
  return pos.r >= 0 && pos.r < rows && pos.c >= 0 && pos.c < cols;
}

function isEmptyPadded(board: Board, pr: number, pc: number, rows: number, cols: number): boolean {
  if (pr < 0 || pr > rows + 1 || pc < 0 || pc > cols + 1) {
    return false;
  }
  // Outer perimeter ring is always open
  if (pr === 0 || pr === rows + 1 || pc === 0 || pc === cols + 1) {
    return true;
  }
  return board[pr - 1][pc - 1] === null;
}

/**
 * Checks if a strictly horizontal or vertical segment between p1 and p2 (exclusive of endpoints)
 * is completely empty in padded coordinates.
 */
function isSegmentClear(
  board: Board,
  p1: PaddedPos,
  p2: PaddedPos,
  rows: number,
  cols: number,
): boolean {
  if (p1.r === p2.r) {
    const start = Math.min(p1.c, p2.c) + 1;
    const end = Math.max(p1.c, p2.c);
    for (let c = start; c < end; c++) {
      if (!isEmptyPadded(board, p1.r, c, rows, cols)) {
        return false;
      }
    }
    return true;
  }
  if (p1.c === p2.c) {
    const start = Math.min(p1.r, p2.r) + 1;
    const end = Math.max(p1.r, p2.r);
    for (let r = start; r < end; r++) {
      if (!isEmptyPadded(board, r, p1.c, rows, cols)) {
        return false;
      }
    }
    return true;
  }
  return false;
}

function simplifyPolyline(raw: PaddedPos[]): PaddedPos[] {
  const deduped: PaddedPos[] = [];
  for (const pt of raw) {
    const prev = deduped[deduped.length - 1];
    if (!prev || prev.r !== pt.r || prev.c !== pt.c) {
      deduped.push(pt);
    }
  }
  if (deduped.length <= 2) return deduped;

  const out: PaddedPos[] = [deduped[0]];
  for (let i = 1; i < deduped.length - 1; i++) {
    const prev = out[out.length - 1];
    const curr = deduped[i];
    const next = deduped[i + 1];
    const collinearR = prev.r === curr.r && curr.r === next.r;
    const collinearC = prev.c === curr.c && curr.c === next.c;
    if (!collinearR && !collinearC) {
      out.push(curr);
    }
  }
  out.push(deduped[deduped.length - 1]);
  return out;
}

function polylineLength(points: PaddedPos[]): number {
  let len = 0;
  for (let i = 1; i < points.length; i++) {
    len += Math.abs(points[i].r - points[i - 1].r) + Math.abs(points[i].c - points[i - 1].c);
  }
  return len;
}

function isBetterCandidate(
  turns: number,
  length: number,
  bestTurns: number,
  bestLength: number,
): boolean {
  if (turns < bestTurns) return true;
  if (turns === bestTurns && length < bestLength) return true;
  return false;
}

/**
 * Pure geometry check: returns the shortest <= 2-turn path between two playable
 * positions regardless of tile icons (used by both pathfinding and deadlock-free shuffle).
 */
export function findGeometricPath(board: Board, a: GridPos, b: GridPos): MatchPath | null {
  const { rows, cols } = getDims(board);
  if (rows === 0 || cols === 0) return null;
  if (!inPlayableBounds(a, rows, cols) || !inPlayableBounds(b, rows, cols)) return null;
  if (a.r === b.r && a.c === b.c) return null;

  const pa: PaddedPos = { r: a.r + 1, c: a.c + 1 };
  const pb: PaddedPos = { r: b.r + 1, c: b.c + 1 };

  // 0-turn straight line fast path
  if ((pa.r === pb.r || pa.c === pb.c) && isSegmentClear(board, pa, pb, rows, cols)) {
    const points = simplifyPolyline([pa, pb]);
    return {
      a,
      b,
      points,
      turns: 0,
      length: polylineLength(points),
    };
  }

  let bestPoints: PaddedPos[] | null = null;
  let bestTurns = Infinity;
  let bestLength = Infinity;

  const consider = (raw: PaddedPos[]) => {
    const points = simplifyPolyline(raw);
    const turns = Math.max(0, points.length - 2);
    if (turns > 2) return;
    const len = polylineLength(points);
    if (isBetterCandidate(turns, len, bestTurns, bestLength)) {
      bestTurns = turns;
      bestLength = len;
      bestPoints = points;
    }
  };

  // 1-turn L-shapes
  const corner1: PaddedPos = { r: pa.r, c: pb.c };
  if (
    isEmptyPadded(board, corner1.r, corner1.c, rows, cols) &&
    isSegmentClear(board, pa, corner1, rows, cols) &&
    isSegmentClear(board, corner1, pb, rows, cols)
  ) {
    consider([pa, corner1, pb]);
  }

  const corner2: PaddedPos = { r: pb.r, c: pa.c };
  if (
    isEmptyPadded(board, corner2.r, corner2.c, rows, cols) &&
    isSegmentClear(board, pa, corner2, rows, cols) &&
    isSegmentClear(board, corner2, pb, rows, cols)
  ) {
    consider([pa, corner2, pb]);
  }

  if (bestPoints && bestTurns === 1) {
    return { a, b, points: bestPoints, turns: bestTurns, length: bestLength };
  }

  // 2-turn horizontal scan across all padded rows (0..rows+1)
  for (let r = 0; r <= rows + 1; r++) {
    if (r === pa.r || r === pb.r) continue;
    const c1: PaddedPos = { r, c: pa.c };
    const c2: PaddedPos = { r, c: pb.c };
    if (
      isEmptyPadded(board, c1.r, c1.c, rows, cols) &&
      isEmptyPadded(board, c2.r, c2.c, rows, cols) &&
      isSegmentClear(board, pa, c1, rows, cols) &&
      isSegmentClear(board, c1, c2, rows, cols) &&
      isSegmentClear(board, c2, pb, rows, cols)
    ) {
      consider([pa, c1, c2, pb]);
    }
  }

  // 2-turn vertical scan across all padded columns (0..cols+1)
  for (let c = 0; c <= cols + 1; c++) {
    if (c === pa.c || c === pb.c) continue;
    const c1: PaddedPos = { r: pa.r, c };
    const c2: PaddedPos = { r: pb.r, c };
    if (
      isEmptyPadded(board, c1.r, c1.c, rows, cols) &&
      isEmptyPadded(board, c2.r, c2.c, rows, cols) &&
      isSegmentClear(board, pa, c1, rows, cols) &&
      isSegmentClear(board, c1, c2, rows, cols) &&
      isSegmentClear(board, c2, pb, rows, cols)
    ) {
      consider([pa, c1, c2, pb]);
    }
  }

  if (!bestPoints) return null;
  return { a, b, points: bestPoints, turns: bestTurns, length: bestLength };
}

/**
 * Finds the best <= 2-turn connection path between two identical tiles on the board.
 */
export function findConnectionPath(board: Board, a: GridPos, b: GridPos): MatchPath | null {
  const { rows, cols } = getDims(board);
  if (!inPlayableBounds(a, rows, cols) || !inPlayableBounds(b, rows, cols)) return null;
  if (a.r === b.r && a.c === b.c) return null;

  const tileA = board[a.r][a.c];
  const tileB = board[b.r][b.c];
  if (!tileA || !tileB) return null;
  if (tileA.iconId !== tileB.iconId) return null;

  return findGeometricPath(board, a, b);
}

/**
 * Groups occupied board positions by iconId.
 */
function groupPositionsByIcon(board: Board): Map<string, GridPos[]> {
  const groups = new Map<string, GridPos[]>();
  for (let r = 0; r < board.length; r++) {
    const row = board[r];
    for (let c = 0; c < row.length; c++) {
      const tile = row[c];
      if (!tile) continue;
      const list = groups.get(tile.iconId);
      if (list) {
        list.push({ r, c });
      } else {
        groups.set(tile.iconId, [{ r, c }]);
      }
    }
  }
  return groups;
}

/**
 * Finds the cleanest valid hint pair (fewest turns, shortest distance).
 */
export function findBestHintPair(board: Board): MatchPath | null {
  const groups = groupPositionsByIcon(board);
  let best: MatchPath | null = null;

  for (const positions of groups.values()) {
    for (let i = 0; i < positions.length; i++) {
      for (let j = i + 1; j < positions.length; j++) {
        const path = findGeometricPath(board, positions[i], positions[j]);
        if (!path) continue;
        if (
          !best ||
          isBetterCandidate(path.turns, path.length, best.turns, best.length)
        ) {
          best = path;
          if (best.turns === 0 && best.length === 1) {
            return best;
          }
        }
      }
    }
  }

  return best;
}

export function hasAnyValidMove(board: Board): boolean {
  const groups = groupPositionsByIcon(board);
  for (const positions of groups.values()) {
    for (let i = 0; i < positions.length; i++) {
      for (let j = i + 1; j < positions.length; j++) {
        if (findGeometricPath(board, positions[i], positions[j])) {
          return true;
        }
      }
    }
  }
  return false;
}

/**
 * Picks a matching pair for the Bomb item.
 * Prefers a pair that is NOT currently connectable so the bomb provides maximum value.
 */
export function findBombPair(board: Board): { a: GridPos; b: GridPos } | null {
  const groups = groupPositionsByIcon(board);
  let fallback: { a: GridPos; b: GridPos } | null = null;

  for (const positions of groups.values()) {
    for (let i = 0; i < positions.length; i++) {
      for (let j = i + 1; j < positions.length; j++) {
        const pair = { a: positions[i], b: positions[j] };
        if (!findGeometricPath(board, pair.a, pair.b)) {
          return pair;
        }
        if (!fallback) {
          fallback = pair;
        }
      }
    }
  }

  return fallback;
}

export function countRemainingTiles(board: Board): number {
  let count = 0;
  for (const row of board) {
    for (const tile of row) {
      if (tile !== null) count++;
    }
  }
  return count;
}

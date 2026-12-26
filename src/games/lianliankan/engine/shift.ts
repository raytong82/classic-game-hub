import type { Board, ShiftMode, Tile } from '../types';

/**
 * Compacts non-null tiles inside a 1D array either toward index 0 ('start') or end ('end').
 */
function compactLine(line: (Tile | null)[], align: 'start' | 'end'): (Tile | null)[] {
  const nonNull = line.filter((tile): tile is Tile => tile !== null);
  const nulls = Array<Tile | null>(line.length - nonNull.length).fill(null);
  return align === 'start' ? [...nonNull, ...nulls] : [...nulls, ...nonNull];
}

/**
 * Pure function returning a new board after applying classic QQ Lianliankan gravity/shift rules.
 */
export function applyBoardShift(board: Board, mode: ShiftMode): Board {
  const rows = board.length;
  const cols = rows > 0 ? board[0].length : 0;
  if (rows === 0 || cols === 0 || mode === 'none') {
    return board.map((row) => row.slice());
  }

  const next: Board = Array.from({ length: rows }, () => Array<Tile | null>(cols).fill(null));

  if (mode === 'left' || mode === 'right') {
    const align = mode === 'left' ? 'start' : 'end';
    for (let r = 0; r < rows; r++) {
      next[r] = compactLine(board[r], align);
    }
    return next;
  }

  if (mode === 'up' || mode === 'down') {
    const align = mode === 'up' ? 'start' : 'end';
    for (let c = 0; c < cols; c++) {
      const col = Array.from({ length: rows }, (_, r) => board[r][c]);
      const compacted = compactLine(col, align);
      for (let r = 0; r < rows; r++) {
        next[r][c] = compacted[r];
      }
    }
    return next;
  }

  if (mode === 'split-vertical') {
    // Upper half floats up, lower half falls down
    const midRow = Math.floor(rows / 2);
    for (let c = 0; c < cols; c++) {
      const top = Array.from({ length: midRow }, (_, r) => board[r][c]);
      const bottom = Array.from({ length: rows - midRow }, (_, idx) => board[midRow + idx][c]);
      const topCompacted = compactLine(top, 'start');
      const bottomCompacted = compactLine(bottom, 'end');
      for (let r = 0; r < midRow; r++) {
        next[r][c] = topCompacted[r];
      }
      for (let idx = 0; idx < bottomCompacted.length; idx++) {
        next[midRow + idx][c] = bottomCompacted[idx];
      }
    }
    return next;
  }

  // center-horizontal: left half pulls right toward center, right half pulls left toward center
  const midCol = Math.floor(cols / 2);
  for (let r = 0; r < rows; r++) {
    const left = board[r].slice(0, midCol);
    const right = board[r].slice(midCol);
    next[r] = [...compactLine(left, 'end'), ...compactLine(right, 'start')];
  }
  return next;
}

export const BOARD_SIZE = 15;

export type Stone = 1 | 2; // 1 = Black, 2 = White
export type Cell = 0 | Stone;
export type GomokuBoard = Cell[][];
export type GomokuDifficulty = 'easy' | 'normal' | 'hard';
export type GomokuMode = 'ai' | 'local2p';

export interface Pos {
  r: number;
  c: number;
}

export interface WinResult {
  winner: Stone | 'draw';
  line: Pos[];
}

const AXES: ReadonlyArray<readonly [number, number]> = [
  [0, 1],
  [1, 0],
  [1, 1],
  [1, -1],
];

export function createEmptyBoard(size: number = BOARD_SIZE): GomokuBoard {
  return Array.from({ length: size }, () => Array<Cell>(size).fill(0));
}

export function cloneBoard(board: GomokuBoard): GomokuBoard {
  return board.map((row) => row.slice());
}

function inBounds(board: GomokuBoard, r: number, c: number): boolean {
  return r >= 0 && r < board.length && c >= 0 && c < board[0].length;
}

export function checkWinner(board: GomokuBoard): WinResult | null {
  const n = board.length;
  let hasEmpty = false;

  for (let r = 0; r < n; r++) {
    for (let c = 0; c < n; c++) {
      const stone = board[r][c];
      if (stone === 0) {
        hasEmpty = true;
        continue;
      }

      for (const [dr, dc] of AXES) {
        const line: Pos[] = [{ r, c }];
        for (let k = 1; k < 5; k++) {
          const nr = r + dr * k;
          const nc = c + dc * k;
          if (!inBounds(board, nr, nc) || board[nr][nc] !== stone) break;
          line.push({ r: nr, c: nc });
        }
        if (line.length === 5) {
          return { winner: stone, line };
        }
      }
    }
  }

  return hasEmpty ? null : { winner: 'draw', line: [] };
}

function scoreRun(count: number, openEnds: number): number {
  if (count >= 5) return 1_000_000;
  if (openEnds === 0) return 0;
  if (count === 4) return openEnds === 2 ? 120_000 : 16_000;
  if (count === 3) return openEnds === 2 ? 9_000 : 1_200;
  if (count === 2) return openEnds === 2 ? 650 : 110;
  return openEnds === 2 ? 40 : 10;
}

/**
 * Evaluates tactical strength if `stone` were placed at empty cell (r, c).
 */
export function evaluatePosition(
  board: GomokuBoard,
  r: number,
  c: number,
  stone: Stone,
): number {
  if (!inBounds(board, r, c) || board[r][c] !== 0) return -1;

  let total = 0;
  let openThrees = 0;
  let closedFours = 0;

  for (const [dr, dc] of AXES) {
    let count = 1;
    let openEnds = 0;

    let nr = r + dr;
    let nc = c + dc;
    while (inBounds(board, nr, nc) && board[nr][nc] === stone) {
      count++;
      nr += dr;
      nc += dc;
    }
    if (inBounds(board, nr, nc) && board[nr][nc] === 0) openEnds++;

    nr = r - dr;
    nc = c - dc;
    while (inBounds(board, nr, nc) && board[nr][nc] === stone) {
      count++;
      nr -= dr;
      nc -= dc;
    }
    if (inBounds(board, nr, nc) && board[nr][nc] === 0) openEnds++;

    total += scoreRun(count, openEnds);
    if (count === 3 && openEnds === 2) openThrees++;
    if (count === 4 && openEnds === 1) closedFours++;
  }

  // Fork bonuses (double-three or four+three)
  if (closedFours >= 2) total += 80_000;
  if (closedFours >= 1 && openThrees >= 1) total += 55_000;
  if (openThrees >= 2) total += 28_000;

  // Mild center bias for opening balance
  const mid = (board.length - 1) / 2;
  const dist = Math.abs(r - mid) + Math.abs(c - mid);
  total += Math.max(0, 14 - dist) * 2;

  return total;
}

export function getCandidateMoves(board: GomokuBoard, radius: number = 2): Pos[] {
  const n = board.length;
  let occupiedCount = 0;
  const seen = new Set<string>();
  const candidates: Pos[] = [];

  for (let r = 0; r < n; r++) {
    for (let c = 0; c < n; c++) {
      if (board[r][c] === 0) continue;
      occupiedCount++;
      for (let dr = -radius; dr <= radius; dr++) {
        for (let dc = -radius; dc <= radius; dc++) {
          const nr = r + dr;
          const nc = c + dc;
          if (!inBounds(board, nr, nc) || board[nr][nc] !== 0) continue;
          const key = `${nr},${nc}`;
          if (!seen.has(key)) {
            seen.add(key);
            candidates.push({ r: nr, c: nc });
          }
        }
      }
    }
  }

  if (occupiedCount === 0) {
    const mid = Math.floor(n / 2);
    return [{ r: mid, c: mid }];
  }

  return candidates;
}

function otherStone(stone: Stone): Stone {
  return stone === 1 ? 2 : 1;
}

function scoreCandidates(board: GomokuBoard, stone: Stone): Array<{ pos: Pos; score: number; atk: number; def: number }> {
  const opp = otherStone(stone);
  const candidates = getCandidateMoves(board, 2);
  const scored = candidates.map((pos) => {
    const atk = evaluatePosition(board, pos.r, pos.c, stone);
    const def = evaluatePosition(board, pos.r, pos.c, opp);
    // Slightly prioritize winning attack on ties; strongly defend urgent opponent threats
    return { pos, atk, def, score: atk * 1.05 + def * 0.98 };
  });
  scored.sort((a, b) => b.score - a.score);
  return scored;
}

function quickBoardHeuristic(board: GomokuBoard, stone: Stone): number {
  const opp = otherStone(stone);
  const candidates = getCandidateMoves(board, 1);
  let bestAtk = 0;
  let bestDef = 0;
  for (const pos of candidates) {
    const a = evaluatePosition(board, pos.r, pos.c, stone);
    const d = evaluatePosition(board, pos.r, pos.c, opp);
    if (a > bestAtk) bestAtk = a;
    if (d > bestDef) bestDef = d;
  }
  return bestAtk - bestDef * 0.95;
}

export function findBestMove(
  board: GomokuBoard,
  stone: Stone,
  difficulty: GomokuDifficulty,
  rng: () => number = Math.random,
): Pos {
  const opp = otherStone(stone);
  const ranked = scoreCandidates(board, stone);
  if (ranked.length === 0) {
    const mid = Math.floor(board.length / 2);
    return { r: mid, c: mid };
  }

  // Immediate 5-in-a-row win
  const immediateWin = ranked.find((item) => item.atk >= 1_000_000);
  if (immediateWin) return immediateWin.pos;

  // Immediate 5-in-a-row block
  const immediateBlock = ranked.reduce((best, cur) => (cur.def > best.def ? cur : best), ranked[0]);
  if (immediateBlock.def >= 1_000_000) return immediateBlock.pos;

  // Open-4 win
  const openFourWin = ranked.find((item) => item.atk >= 120_000);
  if (openFourWin) return openFourWin.pos;

  if (difficulty === 'easy') {
    const topPool = ranked.slice(0, Math.min(4, ranked.length));
    // Still block open-4 most of the time so Easy feels natural
    if (immediateBlock.def >= 120_000 && rng() < 0.75) {
      return immediateBlock.pos;
    }
    const idx = Math.floor(rng() * topPool.length);
    return topPool[idx].pos;
  }

  // Open-4 block for normal & hard
  if (immediateBlock.def >= 120_000) return immediateBlock.pos;

  if (difficulty === 'normal') {
    return ranked[0].pos;
  }

  // Hard: shallow depth-2 alpha-beta over top 10 tactical candidates
  const topCandidates = ranked.slice(0, Math.min(10, ranked.length));
  let bestPos = topCandidates[0].pos;
  let bestVal = -Infinity;
  const work = cloneBoard(board);

  for (const cand of topCandidates) {
    work[cand.pos.r][cand.pos.c] = stone;
    const immediate = checkWinner(work);
    if (immediate && immediate.winner === stone) {
      work[cand.pos.r][cand.pos.c] = 0;
      return cand.pos;
    }

    const oppReplies = scoreCandidates(work, opp).slice(0, 6);
    let worstForUs = Infinity;

    for (const reply of oppReplies) {
      work[reply.pos.r][reply.pos.c] = opp;
      const oppWin = checkWinner(work);
      let val: number;
      if (oppWin && oppWin.winner === opp) {
        val = -900_000;
      } else {
        val = quickBoardHeuristic(work, stone) + cand.score * 0.08 - reply.atk * 0.12;
      }
      work[reply.pos.r][reply.pos.c] = 0;

      if (val < worstForUs) worstForUs = val;
      if (worstForUs <= bestVal) break; // alpha cut-off
    }

    work[cand.pos.r][cand.pos.c] = 0;
    const finalVal = oppReplies.length === 0 ? cand.score : worstForUs;
    if (finalVal > bestVal) {
      bestVal = finalVal;
      bestPos = cand.pos;
    }
  }

  return bestPos;
}

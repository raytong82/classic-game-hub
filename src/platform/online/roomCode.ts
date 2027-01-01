import { withBasePath } from '../basePath';
import { BOARD_SIZE, type Cell, type GomokuBoard } from '../../games/gomoku/engine/gomoku';
import { MEMORY_CONFIGS, type MemoryDifficulty } from '../../games/memory/engine/memory';
import { OTHELLO_SIZE, type OthelloBoard, type OthelloCell } from '../../games/othello/engine/othello';

export const ROOM_CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const ROOM_CODE_REGEX = /^[ABCDEFGHJKLMNPQRSTUVWXYZ2-9]{6}$/;

export function generateRoomCode(rng?: () => number): string {
  let code = '';
  if (!rng && typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    const buf = new Uint32Array(6);
    crypto.getRandomValues(buf);
    for (let i = 0; i < 6; i++) {
      code += ROOM_CODE_ALPHABET[buf[i] % ROOM_CODE_ALPHABET.length];
    }
    return code;
  }
  const source = rng ?? Math.random;
  for (let i = 0; i < 6; i++) {
    const idx = Math.floor(source() * ROOM_CODE_ALPHABET.length) % ROOM_CODE_ALPHABET.length;
    code += ROOM_CODE_ALPHABET[idx];
  }
  return code;
}

export function normalizeRoomCode(raw: string): string {
  return raw.trim().toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6);
}

export function isValidRoomCode(code: string): boolean {
  return ROOM_CODE_REGEX.test(code);
}

export function sanitizeNickname(raw: string | null | undefined, fallback: string = '玩家'): string {
  const cleaned = (raw ?? '').trim().replace(/\s+/g, ' ').slice(0, 32);
  return cleaned.length > 0 ? cleaned : fallback;
}

export function encodeGomokuBoard(board: GomokuBoard): string {
  let out = '';
  for (let r = 0; r < BOARD_SIZE; r++) {
    for (let c = 0; c < BOARD_SIZE; c++) {
      const cell = board[r]?.[c] ?? 0;
      out += cell === 1 ? '1' : cell === 2 ? '2' : '0';
    }
  }
  return out;
}

export function decodeGomokuBoard(flat: string): GomokuBoard {
  const board: GomokuBoard = [];
  for (let r = 0; r < BOARD_SIZE; r++) {
    const row: Cell[] = [];
    for (let c = 0; c < BOARD_SIZE; c++) {
      const ch = flat[r * BOARD_SIZE + c];
      row.push(ch === '1' ? 1 : ch === '2' ? 2 : 0);
    }
    board.push(row);
  }
  return board;
}

export function emptyGomokuBoardFlat(): string {
  return '0'.repeat(BOARD_SIZE * BOARD_SIZE);
}

export function initialOthelloBoardFlat(): string {
  return `${'0'.repeat(27)}21${'0'.repeat(6)}12${'0'.repeat(27)}`;
}

export function encodeOthelloBoard(board: OthelloBoard): string {
  let out = '';
  for (let r = 0; r < OTHELLO_SIZE; r++) {
    for (let c = 0; c < OTHELLO_SIZE; c++) {
      const cell = board[r]?.[c] ?? 0;
      out += cell === 1 ? '1' : cell === 2 ? '2' : '0';
    }
  }
  return out;
}

export function decodeOthelloBoard(flat: string): OthelloBoard {
  const board: OthelloBoard = [];
  for (let r = 0; r < OTHELLO_SIZE; r++) {
    const row: OthelloCell[] = [];
    for (let c = 0; c < OTHELLO_SIZE; c++) {
      const ch = flat[r * OTHELLO_SIZE + c];
      row.push(ch === '1' ? 1 : ch === '2' ? 2 : 0);
    }
    board.push(row);
  }
  return board;
}

export function emptyMemoryMask(difficulty: MemoryDifficulty): string {
  const cfg = MEMORY_CONFIGS[difficulty];
  return '0'.repeat(cfg.rows * cfg.cols);
}

export function applyMemoryMaskMatch(
  mask: string,
  cardA: number,
  cardB: number,
  ownerChar: '1' | '2',
): string {
  if (cardA < 0 || cardB <= cardA || cardB >= mask.length) return mask;
  return mask.slice(0, cardA) + ownerChar + mask.slice(cardA + 1, cardB) + ownerChar + mask.slice(cardB + 1);
}

export function readRoomCodeFromUrl(): string | null {
  if (typeof window === 'undefined') return null;
  const params = new URLSearchParams(window.location.search);
  const raw = params.get('room');
  if (!raw) return null;
  const normalized = normalizeRoomCode(raw);
  return isValidRoomCode(normalized) ? normalized : null;
}

export function clearRoomCodeFromUrl(): void {
  if (typeof window === 'undefined') return;
  const url = new URL(window.location.href);
  if (url.searchParams.has('room')) {
    url.searchParams.delete('room');
    window.history.replaceState({}, '', `${url.pathname}${url.search}${url.hash}`);
  }
}

export function buildInviteUrl(gameRoute: string, roomCode: string): string {
  const fullRoute = withBasePath(gameRoute);
  if (typeof window === 'undefined') return `${fullRoute}?room=${roomCode}`;
  return `${window.location.origin}${fullRoute}?room=${roomCode}`;
}

export function generateSeed(): number {
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    const buf = new Uint32Array(1);
    crypto.getRandomValues(buf);
    return (buf[0] % 2147483646) + 1;
  }
  return Math.floor(Math.random() * 2147483646) + 1;
}

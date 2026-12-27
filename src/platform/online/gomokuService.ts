import type { User } from 'firebase/auth';
import {
  Timestamp,
  deleteDoc,
  doc,
  getDoc,
  onSnapshot,
  serverTimestamp,
  setDoc,
  updateDoc,
  writeBatch,
  type Unsubscribe,
} from 'firebase/firestore';
import { checkWinner, type Stone } from '../../games/gomoku/engine/gomoku';
import { OperationType, db, handleFirestoreError } from './firebaseClient';
import {
  decodeGomokuBoard,
  emptyGomokuBoardFlat,
  encodeGomokuBoard,
  generateRoomCode,
  isValidRoomCode,
  normalizeRoomCode,
  sanitizeNickname,
} from './roomCode';

export type GomokuRoomStatus = 'waiting' | 'active' | 'pending_outcome' | 'completed';
export type GomokuSidePref = 'black' | 'white' | 'random';
export type GomokuEndReason = '' | 'win' | 'draw' | 'resignation' | 'disputed';

export interface GomokuRoomDoc {
  roomCode: string;
  status: GomokuRoomStatus;
  hostId: string;
  hostName: string;
  guestId: string;
  guestName: string;
  blackId: string;
  whiteId: string;
  hostSidePref: GomokuSidePref;
  turn: 'black' | 'white';
  boardFlat: string;
  lastMoveRow: number;
  lastMoveCol: number;
  moveCount: number;
  drawOfferBy: string;
  pendingClaimBy: string;
  pendingWinner: string;
  pendingEndReason: '' | 'win' | 'draw';
  winner: string;
  endReason: GomokuEndReason;
  createdAt: Timestamp | null;
  updatedAt: Timestamp | null;
}

export async function createGomokuRoom(
  user: User,
  hostSidePref: GomokuSidePref,
): Promise<string> {
  const hostName = sanitizeNickname(user.displayName, '房主');
  for (let attempt = 0; attempt < 5; attempt++) {
    const roomCode = generateRoomCode();
    const ref = doc(db, 'gomokuRooms', roomCode);
    try {
      const existing = await getDoc(ref);
      if (existing.exists()) continue;
    } catch (err) {
      const code =
        typeof err === 'object' && err !== null && 'code' in err
          ? String((err as { code?: unknown }).code)
          : '';
      if (code === 'permission-denied') continue;
      handleFirestoreError(err, OperationType.GET, `gomokuRooms/${roomCode}`);
    }
    try {
      await setDoc(ref, {
        roomCode,
        status: 'waiting',
        hostId: user.uid,
        hostName,
        guestId: '',
        guestName: '',
        blackId: '',
        whiteId: '',
        hostSidePref,
        turn: 'black',
        boardFlat: emptyGomokuBoardFlat(),
        lastMoveRow: -1,
        lastMoveCol: -1,
        moveCount: 0,
        drawOfferBy: '',
        pendingClaimBy: '',
        pendingWinner: '',
        pendingEndReason: '',
        winner: '',
        endReason: '',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      return roomCode;
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `gomokuRooms/${roomCode}`);
    }
  }
  throw new Error('Could not generate a unique room code. Please try again.');
}

export async function joinGomokuRoom(
  user: User,
  rawCode: string,
): Promise<{ ok: boolean; roomCode?: string; reason?: 'invalid' | 'not_found' | 'full' | 'own_room' }> {
  const roomCode = normalizeRoomCode(rawCode);
  if (!isValidRoomCode(roomCode)) {
    return { ok: false, reason: 'invalid' };
  }
  const ref = doc(db, 'gomokuRooms', roomCode);
  try {
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      return { ok: false, reason: 'not_found' };
    }
    const room = snap.data() as GomokuRoomDoc;
    if (room.hostId === user.uid) {
      return { ok: true, roomCode };
    }
    if (room.guestId === user.uid) {
      return { ok: true, roomCode };
    }
    if (room.status !== 'waiting' || room.guestId !== '') {
      return { ok: false, reason: 'full' };
    }

    const createdMs = room.createdAt ? room.createdAt.toMillis() : 0;
    const hostIsBlack =
      room.hostSidePref === 'black' ||
      (room.hostSidePref === 'random' && createdMs % 2 === 0);
    const blackId = hostIsBlack ? room.hostId : user.uid;
    const whiteId = hostIsBlack ? user.uid : room.hostId;

    await updateDoc(ref, {
      status: 'active',
      guestId: user.uid,
      guestName: sanitizeNickname(user.displayName, '挑戰者'),
      blackId,
      whiteId,
      updatedAt: serverTimestamp(),
    });
    return { ok: true, roomCode };
  } catch (err) {
    const code =
      typeof err === 'object' && err !== null && 'code' in err
        ? String((err as { code?: unknown }).code)
        : '';
    if (code === 'permission-denied') {
      return { ok: false, reason: 'full' };
    }
    handleFirestoreError(err, OperationType.UPDATE, `gomokuRooms/${roomCode}`);
  }
}

export async function submitGomokuMove(
  user: User,
  room: GomokuRoomDoc,
  row: number,
  col: number,
): Promise<void> {
  const board = decodeGomokuBoard(room.boardFlat);
  if (board[row]?.[col] !== 0) return;

  const stone: Stone = room.turn === 'black' ? 1 : 2;
  board[row][col] = stone;
  const boardFlat = encodeGomokuBoard(board);
  const nextTurn = room.turn === 'black' ? 'white' : 'black';
  const result = checkWinner(board);

  const roomRef = doc(db, 'gomokuRooms', room.roomCode);
  const moveRef = doc(db, 'gomokuRooms', room.roomCode, 'moves', String(room.moveCount));
  const batch = writeBatch(db);

  if (result) {
    const endReason = result.winner === 'draw' ? 'draw' : 'win';
    const pendingWinner = result.winner === 'draw' ? 'draw' : user.uid;
    batch.update(roomRef, {
      turn: nextTurn,
      boardFlat,
      lastMoveRow: row,
      lastMoveCol: col,
      moveCount: room.moveCount + 1,
      drawOfferBy: '',
      status: 'pending_outcome',
      pendingClaimBy: user.uid,
      pendingWinner,
      pendingEndReason: endReason,
      updatedAt: serverTimestamp(),
    });
  } else {
    batch.update(roomRef, {
      turn: nextTurn,
      boardFlat,
      lastMoveRow: row,
      lastMoveCol: col,
      moveCount: room.moveCount + 1,
      drawOfferBy: '',
      updatedAt: serverTimestamp(),
    });
  }

  batch.set(moveRef, {
    moveIndex: room.moveCount,
    row,
    col,
    stone,
    playerId: user.uid,
    boardFlatAfter: boardFlat,
    createdAt: serverTimestamp(),
  });

  try {
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `gomokuRooms/${room.roomCode}`);
  }
}

export async function confirmGomokuOutcome(
  roomCode: string,
  winner: string,
  endReason: 'win' | 'draw',
): Promise<void> {
  try {
    await updateDoc(doc(db, 'gomokuRooms', roomCode), {
      status: 'completed',
      winner,
      endReason,
      pendingClaimBy: '',
      pendingWinner: '',
      pendingEndReason: '',
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `gomokuRooms/${roomCode}`);
  }
}

export async function rejectGomokuOutcome(roomCode: string): Promise<void> {
  try {
    await updateDoc(doc(db, 'gomokuRooms', roomCode), {
      status: 'completed',
      winner: 'void',
      endReason: 'disputed',
      drawOfferBy: '',
      pendingClaimBy: '',
      pendingWinner: '',
      pendingEndReason: '',
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `gomokuRooms/${roomCode}`);
  }
}

export async function resignGomokuRoom(user: User, room: GomokuRoomDoc): Promise<void> {
  const opponentId = user.uid === room.hostId ? room.guestId : room.hostId;
  if (!opponentId) return;
  try {
    await updateDoc(doc(db, 'gomokuRooms', room.roomCode), {
      status: 'completed',
      winner: opponentId,
      endReason: 'resignation',
      drawOfferBy: '',
      pendingClaimBy: '',
      pendingWinner: '',
      pendingEndReason: '',
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `gomokuRooms/${room.roomCode}`);
  }
}

export async function offerGomokuDraw(user: User, roomCode: string): Promise<void> {
  try {
    await updateDoc(doc(db, 'gomokuRooms', roomCode), {
      drawOfferBy: user.uid,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `gomokuRooms/${roomCode}`);
  }
}

export async function declineGomokuDraw(roomCode: string): Promise<void> {
  try {
    await updateDoc(doc(db, 'gomokuRooms', roomCode), {
      drawOfferBy: '',
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `gomokuRooms/${roomCode}`);
  }
}

export async function acceptGomokuDraw(roomCode: string): Promise<void> {
  try {
    await updateDoc(doc(db, 'gomokuRooms', roomCode), {
      status: 'completed',
      winner: 'draw',
      endReason: 'draw',
      drawOfferBy: '',
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `gomokuRooms/${roomCode}`);
  }
}

export async function cancelWaitingGomokuRoom(roomCode: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'gomokuRooms', roomCode));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `gomokuRooms/${roomCode}`);
  }
}

export function subscribeGomokuRoom(
  roomCode: string,
  onData: (room: GomokuRoomDoc | null) => void,
  onError?: (err: unknown) => void,
): Unsubscribe {
  const path = `gomokuRooms/${roomCode}`;
  return onSnapshot(
    doc(db, 'gomokuRooms', roomCode),
    (snap) => {
      onData(snap.exists() ? (snap.data() as GomokuRoomDoc) : null);
    },
    (err) => {
      if (onError) onError(err);
      else handleFirestoreError(err, OperationType.GET, path);
    },
  );
}

import type { User } from 'firebase/auth';
import {
  Timestamp,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  onSnapshot,
  serverTimestamp,
  setDoc,
  updateDoc,
  writeBatch,
  type Unsubscribe,
} from 'firebase/firestore';
import {
  applyOthelloMove,
  countDiscs,
  isOthelloGameOver,
  type Disc,
} from '../../games/othello/engine/othello';
import { OperationType, db, handleFirestoreError } from './firebaseClient';
import {
  decodeOthelloBoard,
  encodeOthelloBoard,
  generateRoomCode,
  initialOthelloBoardFlat,
  isValidRoomCode,
  normalizeRoomCode,
  sanitizeNickname,
} from './roomCode';

export type OthelloRoomStatus = 'waiting' | 'active' | 'pending_outcome' | 'completed';
export type OthelloSidePref = 'black' | 'white' | 'random';
export type OthelloEndReason = '' | 'win' | 'draw' | 'resignation' | 'disputed';

export interface OthelloRoomDoc {
  roomCode: string;
  status: OthelloRoomStatus;
  hostId: string;
  hostName: string;
  guestId: string;
  guestName: string;
  blackId: string;
  whiteId: string;
  hostSidePref: OthelloSidePref;
  turn: 'black' | 'white';
  boardFlat: string;
  blackCount: number;
  whiteCount: number;
  lastMoveRow: number;
  lastMoveCol: number;
  lastMovePassed: boolean;
  lastMoveBy: string;
  moveCount: number;
  turnCount: number;
  drawOfferBy: string;
  pendingClaimBy: string;
  pendingWinner: string;
  pendingEndReason: '' | 'win' | 'draw';
  winner: string;
  endReason: OthelloEndReason;
  createdAt: Timestamp | null;
  updatedAt: Timestamp | null;
}

export interface OthelloMoveDoc {
  turnIndex: number;
  row: number;
  col: number;
  disc: Disc;
  passed: boolean;
  playerId: string;
  boardFlatAfter: string;
  createdAt: Timestamp | null;
}

export async function createOthelloRoom(
  user: User,
  hostSidePref: OthelloSidePref,
): Promise<string> {
  const hostName = sanitizeNickname(user.displayName, '房主');
  for (let attempt = 0; attempt < 5; attempt++) {
    const roomCode = generateRoomCode();
    const ref = doc(db, 'othelloRooms', roomCode);
    try {
      const existing = await getDoc(ref);
      if (existing.exists()) continue;
    } catch (err) {
      const code =
        typeof err === 'object' && err !== null && 'code' in err
          ? String((err as { code?: unknown }).code)
          : '';
      if (code === 'permission-denied') continue;
      handleFirestoreError(err, OperationType.GET, `othelloRooms/${roomCode}`);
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
        boardFlat: initialOthelloBoardFlat(),
        blackCount: 2,
        whiteCount: 2,
        lastMoveRow: -1,
        lastMoveCol: -1,
        lastMovePassed: false,
        lastMoveBy: '',
        moveCount: 0,
        turnCount: 0,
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
      handleFirestoreError(err, OperationType.CREATE, `othelloRooms/${roomCode}`);
    }
  }
  throw new Error('Could not generate a unique room code. Please try again.');
}

export async function joinOthelloRoom(
  user: User,
  rawCode: string,
): Promise<{ ok: boolean; roomCode?: string; reason?: 'invalid' | 'not_found' | 'full' }> {
  const roomCode = normalizeRoomCode(rawCode);
  if (!isValidRoomCode(roomCode)) {
    return { ok: false, reason: 'invalid' };
  }
  const ref = doc(db, 'othelloRooms', roomCode);
  try {
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      return { ok: false, reason: 'not_found' };
    }
    const room = snap.data() as OthelloRoomDoc;
    if (room.hostId === user.uid || room.guestId === user.uid) {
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
    handleFirestoreError(err, OperationType.UPDATE, `othelloRooms/${roomCode}`);
  }
}

export async function submitOthelloMove(
  user: User,
  room: OthelloRoomDoc,
  row: number,
  col: number,
): Promise<void> {
  const board = decodeOthelloBoard(room.boardFlat);
  const disc: Disc = room.turn === 'black' ? 1 : 2;
  const moveRes = applyOthelloMove(board, row, col, disc);
  if (!moveRes) return;

  const boardFlat = encodeOthelloBoard(moveRes.board);
  const counts = countDiscs(moveRes.board);
  const nextTurn = room.turn === 'black' ? 'white' : 'black';
  const ended = isOthelloGameOver(moveRes.board);

  const roomRef = doc(db, 'othelloRooms', room.roomCode);
  const moveRef = doc(db, 'othelloRooms', room.roomCode, 'moves', String(room.turnCount));
  const batch = writeBatch(db);

  if (ended) {
    const isDraw = counts.black === counts.white;
    const pendingEndReason = isDraw ? 'draw' : 'win';
    const pendingWinner = isDraw
      ? 'draw'
      : counts.black > counts.white
        ? room.blackId
        : room.whiteId;
    batch.update(roomRef, {
      turn: nextTurn,
      boardFlat,
      blackCount: counts.black,
      whiteCount: counts.white,
      lastMoveRow: row,
      lastMoveCol: col,
      lastMovePassed: false,
      lastMoveBy: user.uid,
      moveCount: room.moveCount + 1,
      turnCount: room.turnCount + 1,
      drawOfferBy: '',
      status: 'pending_outcome',
      pendingClaimBy: user.uid,
      pendingWinner,
      pendingEndReason,
      updatedAt: serverTimestamp(),
    });
  } else {
    batch.update(roomRef, {
      turn: nextTurn,
      boardFlat,
      blackCount: counts.black,
      whiteCount: counts.white,
      lastMoveRow: row,
      lastMoveCol: col,
      lastMovePassed: false,
      lastMoveBy: user.uid,
      moveCount: room.moveCount + 1,
      turnCount: room.turnCount + 1,
      drawOfferBy: '',
      updatedAt: serverTimestamp(),
    });
  }

  batch.set(moveRef, {
    turnIndex: room.turnCount,
    row,
    col,
    disc,
    passed: false,
    playerId: user.uid,
    boardFlatAfter: boardFlat,
    createdAt: serverTimestamp(),
  });

  try {
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `othelloRooms/${room.roomCode}`);
  }
}

export async function submitOthelloPass(user: User, room: OthelloRoomDoc): Promise<void> {
  const disc: Disc = room.turn === 'black' ? 1 : 2;
  const nextTurn = room.turn === 'black' ? 'white' : 'black';
  const roomRef = doc(db, 'othelloRooms', room.roomCode);
  const moveRef = doc(db, 'othelloRooms', room.roomCode, 'moves', String(room.turnCount));
  const batch = writeBatch(db);

  batch.update(roomRef, {
    turn: nextTurn,
    lastMoveRow: -1,
    lastMoveCol: -1,
    lastMovePassed: true,
    lastMoveBy: user.uid,
    turnCount: room.turnCount + 1,
    drawOfferBy: '',
    updatedAt: serverTimestamp(),
  });

  batch.set(moveRef, {
    turnIndex: room.turnCount,
    row: -1,
    col: -1,
    disc,
    passed: true,
    playerId: user.uid,
    boardFlatAfter: room.boardFlat,
    createdAt: serverTimestamp(),
  });

  try {
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `othelloRooms/${room.roomCode}`);
  }
}

export async function fetchOthelloMoves(roomCode: string): Promise<OthelloMoveDoc[]> {
  try {
    const snap = await getDocs(collection(db, 'othelloRooms', roomCode, 'moves'));
    const moves: OthelloMoveDoc[] = [];
    snap.forEach((docSnap) => {
      moves.push(docSnap.data() as OthelloMoveDoc);
    });
    moves.sort((a, b) => a.turnIndex - b.turnIndex);
    return moves;
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, `othelloRooms/${roomCode}/moves`);
  }
}

export async function confirmOthelloOutcome(
  roomCode: string,
  winner: string,
  endReason: 'win' | 'draw',
): Promise<void> {
  try {
    await updateDoc(doc(db, 'othelloRooms', roomCode), {
      status: 'completed',
      winner,
      endReason,
      pendingClaimBy: '',
      pendingWinner: '',
      pendingEndReason: '',
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `othelloRooms/${roomCode}`);
  }
}

export async function disputeOthelloRoom(roomCode: string): Promise<void> {
  try {
    await updateDoc(doc(db, 'othelloRooms', roomCode), {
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
    handleFirestoreError(err, OperationType.UPDATE, `othelloRooms/${roomCode}`);
  }
}

export async function rejectOthelloOutcome(roomCode: string): Promise<void> {
  await disputeOthelloRoom(roomCode);
}

export async function resignOthelloRoom(user: User, room: OthelloRoomDoc): Promise<void> {
  const opponentId = user.uid === room.hostId ? room.guestId : room.hostId;
  if (!opponentId) return;
  try {
    await updateDoc(doc(db, 'othelloRooms', room.roomCode), {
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
    handleFirestoreError(err, OperationType.UPDATE, `othelloRooms/${room.roomCode}`);
  }
}

export async function offerOthelloDraw(user: User, roomCode: string): Promise<void> {
  try {
    await updateDoc(doc(db, 'othelloRooms', roomCode), {
      drawOfferBy: user.uid,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `othelloRooms/${roomCode}`);
  }
}

export async function declineOthelloDraw(roomCode: string): Promise<void> {
  try {
    await updateDoc(doc(db, 'othelloRooms', roomCode), {
      drawOfferBy: '',
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `othelloRooms/${roomCode}`);
  }
}

export async function acceptOthelloDraw(roomCode: string): Promise<void> {
  try {
    await updateDoc(doc(db, 'othelloRooms', roomCode), {
      status: 'completed',
      winner: 'draw',
      endReason: 'draw',
      drawOfferBy: '',
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `othelloRooms/${roomCode}`);
  }
}

export async function cancelWaitingOthelloRoom(roomCode: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'othelloRooms', roomCode));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `othelloRooms/${roomCode}`);
  }
}

export function subscribeOthelloRoom(
  roomCode: string,
  onData: (room: OthelloRoomDoc | null) => void,
  onError?: (err: unknown) => void,
): Unsubscribe {
  return onSnapshot(
    doc(db, 'othelloRooms', roomCode),
    (snap) => {
      onData(snap.exists() ? (snap.data() as OthelloRoomDoc) : null);
    },
    (err) => {
      if (onError) onError(err);
      else handleFirestoreError(err, OperationType.GET, `othelloRooms/${roomCode}`);
    },
  );
}

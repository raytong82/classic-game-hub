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
  type DocumentData,
  type Unsubscribe,
  type UpdateData,
} from 'firebase/firestore';
import { OperationType, db, handleFirestoreError } from './firebaseClient';
import {
  generateRoomCode,
  generateSeed,
  isValidRoomCode,
  normalizeRoomCode,
  sanitizeNickname,
} from './roomCode';

export type BoardGameType =
  | 'checkers'
  | 'connect4'
  | 'tictactoe'
  | 'gobblet'
  | 'backgammon'
  | 'dotsboxes'
  | 'banqi'
  | 'chess'
  | 'xiangqi'
  | 'yahtzee'
  | 'chinesecheckers';
export type BoardRoomStatus = 'waiting' | 'active' | 'pending_outcome' | 'completed';
export type BoardSidePref = 'p1' | 'p2' | 'random';
export type BoardEndReason = '' | 'win' | 'draw' | 'resignation' | 'disputed';

export interface BoardRoomDoc {
  roomCode: string;
  gameType: BoardGameType;
  variant: string;
  status: BoardRoomStatus;
  seed: number;
  hostId: string;
  hostName: string;
  guestId: string;
  guestName: string;
  p1Id: string;
  p2Id: string;
  hostSidePref: BoardSidePref;
  turn: 'p1' | 'p2';
  boardState: string;
  lastMoveBy: string;
  turnCount: number;
  drawOfferBy: string;
  pendingClaimBy: string;
  pendingWinner: string;
  pendingEndReason: '' | 'win' | 'draw';
  winner: string;
  endReason: BoardEndReason;
  createdAt: Timestamp | null;
  updatedAt: Timestamp | null;
}

export interface BoardMoveDoc {
  turnIndex: number;
  playerId: string;
  payload: string;
  stateAfter: string;
  createdAt: Timestamp | null;
}

export async function createBoardRoom(
  user: User,
  params: {
    gameType: BoardGameType;
    variant: string;
    initialBoardState: string;
    hostSidePref: BoardSidePref;
  },
): Promise<string> {
  const hostName = sanitizeNickname(user.displayName, '房主');
  const safeVariant = params.variant.slice(0, 32) || 'standard';
  for (let attempt = 0; attempt < 5; attempt++) {
    const roomCode = generateRoomCode();
    const ref = doc(db, 'boardRooms', roomCode);
    try {
      const existing = await getDoc(ref);
      if (existing.exists()) continue;
    } catch (err) {
      const code =
        typeof err === 'object' && err !== null && 'code' in err
          ? String((err as { code?: unknown }).code)
          : '';
      if (code === 'permission-denied') continue;
      handleFirestoreError(err, OperationType.GET, `boardRooms/${roomCode}`);
    }
    try {
      await setDoc(ref, {
        roomCode,
        gameType: params.gameType,
        variant: safeVariant,
        status: 'waiting',
        seed: generateSeed(),
        hostId: user.uid,
        hostName,
        guestId: '',
        guestName: '',
        p1Id: '',
        p2Id: '',
        hostSidePref: params.hostSidePref,
        turn: 'p1',
        boardState: params.initialBoardState,
        lastMoveBy: '',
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
      handleFirestoreError(err, OperationType.CREATE, `boardRooms/${roomCode}`);
    }
  }
  throw new Error('Could not generate a unique room code. Please try again.');
}

export async function joinBoardRoom(
  user: User,
  rawCode: string,
  expectedGameType: BoardGameType,
): Promise<{
  ok: boolean;
  roomCode?: string;
  reason?: 'invalid' | 'not_found' | 'full' | 'wrong_game';
}> {
  const roomCode = normalizeRoomCode(rawCode);
  if (!isValidRoomCode(roomCode)) return { ok: false, reason: 'invalid' };
  const ref = doc(db, 'boardRooms', roomCode);
  try {
    const snap = await getDoc(ref);
    if (!snap.exists()) return { ok: false, reason: 'not_found' };
    const room = snap.data() as BoardRoomDoc;
    if (room.gameType !== expectedGameType) return { ok: false, reason: 'wrong_game' };
    if (room.hostId === user.uid || room.guestId === user.uid) {
      return { ok: true, roomCode };
    }
    if (room.status !== 'waiting' || room.guestId !== '') {
      return { ok: false, reason: 'full' };
    }

    const randomHostP1 = (room.createdAt?.toMillis() ?? 0) % 2 === 0;
    const hostIsP1 =
      room.hostSidePref === 'p1' || (room.hostSidePref === 'random' && randomHostP1);
    const p1Id = hostIsP1 ? room.hostId : user.uid;
    const p2Id = hostIsP1 ? user.uid : room.hostId;
    const guestName = sanitizeNickname(user.displayName, '挑戰者');

    await updateDoc(ref, {
      status: 'active',
      guestId: user.uid,
      guestName,
      p1Id,
      p2Id,
      updatedAt: serverTimestamp(),
    });
    return { ok: true, roomCode };
  } catch (err) {
    const code =
      typeof err === 'object' && err !== null && 'code' in err
        ? String((err as { code?: unknown }).code)
        : '';
    if (code === 'permission-denied') return { ok: false, reason: 'full' };
    handleFirestoreError(err, OperationType.UPDATE, `boardRooms/${roomCode}`);
  }
}

export async function submitBoardTurn(
  user: User,
  room: BoardRoomDoc,
  params: {
    payload: string;
    nextBoardState: string;
    pendingOutcome?: { winner: string; endReason: 'win' | 'draw' };
  },
): Promise<void> {
  const nextTurn: 'p1' | 'p2' = room.turn === 'p1' ? 'p2' : 'p1';
  const roomRef = doc(db, 'boardRooms', room.roomCode);
  const moveRef = doc(db, 'boardRooms', room.roomCode, 'moves', String(room.turnCount));
  const batch = writeBatch(db);

  const roomPatch: UpdateData<DocumentData> = {
    turn: nextTurn,
    boardState: params.nextBoardState,
    lastMoveBy: user.uid,
    turnCount: room.turnCount + 1,
    drawOfferBy: '',
    updatedAt: serverTimestamp(),
  };

  if (params.pendingOutcome) {
    roomPatch.status = 'pending_outcome';
    roomPatch.pendingClaimBy = user.uid;
    roomPatch.pendingWinner = params.pendingOutcome.winner;
    roomPatch.pendingEndReason = params.pendingOutcome.endReason;
  }

  batch.update(roomRef, roomPatch);
  batch.set(moveRef, {
    turnIndex: room.turnCount,
    playerId: user.uid,
    payload: params.payload.slice(0, 256),
    stateAfter: params.nextBoardState.slice(0, 1024),
    createdAt: serverTimestamp(),
  });

  try {
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `boardRooms/${room.roomCode}`);
  }
}

export async function confirmBoardOutcome(
  roomCode: string,
  winner: string,
  endReason: 'win' | 'draw',
): Promise<void> {
  try {
    await updateDoc(doc(db, 'boardRooms', roomCode), {
      status: 'completed',
      winner,
      endReason,
      pendingClaimBy: '',
      pendingWinner: '',
      pendingEndReason: '',
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `boardRooms/${roomCode}`);
  }
}

export async function rejectBoardOutcome(roomCode: string): Promise<void> {
  try {
    await updateDoc(doc(db, 'boardRooms', roomCode), {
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
    handleFirestoreError(err, OperationType.UPDATE, `boardRooms/${roomCode}`);
  }
}

export async function disputeBoardRoom(roomCode: string): Promise<void> {
  await rejectBoardOutcome(roomCode);
}

export async function offerBoardDraw(user: User, roomCode: string): Promise<void> {
  try {
    await updateDoc(doc(db, 'boardRooms', roomCode), {
      drawOfferBy: user.uid,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `boardRooms/${roomCode}`);
  }
}

export async function acceptBoardDraw(roomCode: string): Promise<void> {
  try {
    await updateDoc(doc(db, 'boardRooms', roomCode), {
      status: 'completed',
      winner: 'draw',
      endReason: 'draw',
      drawOfferBy: '',
      pendingClaimBy: '',
      pendingWinner: '',
      pendingEndReason: '',
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `boardRooms/${roomCode}`);
  }
}

export async function declineBoardDraw(roomCode: string): Promise<void> {
  try {
    await updateDoc(doc(db, 'boardRooms', roomCode), {
      drawOfferBy: '',
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `boardRooms/${roomCode}`);
  }
}

export async function resignBoardRoom(user: User, room: BoardRoomDoc): Promise<void> {
  const opponentId = user.uid === room.hostId ? room.guestId : room.hostId;
  if (!opponentId) return;
  try {
    await updateDoc(doc(db, 'boardRooms', room.roomCode), {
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
    handleFirestoreError(err, OperationType.UPDATE, `boardRooms/${room.roomCode}`);
  }
}

export async function cancelWaitingBoardRoom(roomCode: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'boardRooms', roomCode));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `boardRooms/${roomCode}`);
  }
}

export async function fetchBoardMoves(roomCode: string): Promise<BoardMoveDoc[]> {
  try {
    const snap = await getDocs(collection(db, 'boardRooms', roomCode, 'moves'));
    const list: BoardMoveDoc[] = [];
    snap.forEach((d) => {
      list.push(d.data() as BoardMoveDoc);
    });
    return list.sort((a, b) => a.turnIndex - b.turnIndex);
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, `boardRooms/${roomCode}/moves`);
  }
}

export function subscribeBoardRoom(
  roomCode: string,
  onData: (room: BoardRoomDoc | null) => void,
  onError?: (err: unknown) => void,
): Unsubscribe {
  return onSnapshot(
    doc(db, 'boardRooms', roomCode),
    (snap) => {
      onData(snap.exists() ? (snap.data() as BoardRoomDoc) : null);
    },
    (err) => {
      if (onError) onError(err);
      else handleFirestoreError(err, OperationType.GET, `boardRooms/${roomCode}`);
    },
  );
}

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
  MINE_FLAGS_CONFIGS,
  applyMineFlagsClick,
  applyMineFlagsMask,
  createMineFlagsBoard,
  emptyMineFlagsMask,
  encodeMineFlagsMask,
  type MineFlagsPreset,
} from '../../games/minesweeper/engine/mineFlags';
import { OperationType, db, handleFirestoreError } from './firebaseClient';
import {
  generateRoomCode,
  generateSeed,
  isValidRoomCode,
  normalizeRoomCode,
  sanitizeNickname,
} from './roomCode';

export type MineFlagsRoomStatus = 'waiting' | 'active' | 'pending_outcome' | 'completed';
export type MineFlagsSidePref = 'p1' | 'p2' | 'random';
export type MineFlagsEndReason = '' | 'win' | 'resignation' | 'disputed';

export interface MineFlagsRoomDoc {
  roomCode: string;
  status: MineFlagsRoomStatus;
  preset: MineFlagsPreset;
  seed: number;
  totalMines: number;
  targetMines: number;
  hostId: string;
  hostName: string;
  guestId: string;
  guestName: string;
  p1Id: string;
  p2Id: string;
  hostSidePref: MineFlagsSidePref;
  turn: 'p1' | 'p2';
  revealedMask: string;
  p1Score: number;
  p2Score: number;
  lastMoveRow: number;
  lastMoveCol: number;
  lastMoveHitMine: boolean;
  lastMoveBy: string;
  moveCount: number;
  pendingClaimBy: string;
  pendingWinner: string;
  pendingEndReason: '' | 'win';
  winner: string;
  endReason: MineFlagsEndReason;
  createdAt: Timestamp | null;
  updatedAt: Timestamp | null;
}

export interface MineFlagsMoveDoc {
  moveIndex: number;
  row: number;
  col: number;
  hitMine: boolean;
  playerId: string;
  createdAt: Timestamp | null;
}

export async function createMineFlagsRoom(
  user: User,
  preset: MineFlagsPreset,
  hostSidePref: MineFlagsSidePref,
): Promise<string> {
  const hostName = sanitizeNickname(user.displayName, '房主');
  const cfg = MINE_FLAGS_CONFIGS[preset];
  for (let attempt = 0; attempt < 5; attempt++) {
    const roomCode = generateRoomCode();
    const ref = doc(db, 'mineFlagsRooms', roomCode);
    try {
      const existing = await getDoc(ref);
      if (existing.exists()) continue;
    } catch (err) {
      const code =
        typeof err === 'object' && err !== null && 'code' in err
          ? String((err as { code?: unknown }).code)
          : '';
      if (code === 'permission-denied') continue;
      handleFirestoreError(err, OperationType.GET, `mineFlagsRooms/${roomCode}`);
    }
    try {
      await setDoc(ref, {
        roomCode,
        status: 'waiting',
        preset,
        seed: generateSeed(),
        totalMines: cfg.mines,
        targetMines: cfg.target,
        hostId: user.uid,
        hostName,
        guestId: '',
        guestName: '',
        p1Id: '',
        p2Id: '',
        hostSidePref,
        turn: 'p1',
        revealedMask: emptyMineFlagsMask(preset),
        p1Score: 0,
        p2Score: 0,
        lastMoveRow: -1,
        lastMoveCol: -1,
        lastMoveHitMine: false,
        lastMoveBy: '',
        moveCount: 0,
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
      handleFirestoreError(err, OperationType.CREATE, `mineFlagsRooms/${roomCode}`);
    }
  }
  throw new Error('Could not generate a unique room code. Please try again.');
}

export async function joinMineFlagsRoom(
  user: User,
  rawCode: string,
): Promise<{ ok: boolean; roomCode?: string; reason?: 'invalid' | 'not_found' | 'full' }> {
  const roomCode = normalizeRoomCode(rawCode);
  if (!isValidRoomCode(roomCode)) {
    return { ok: false, reason: 'invalid' };
  }
  const ref = doc(db, 'mineFlagsRooms', roomCode);
  try {
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      return { ok: false, reason: 'not_found' };
    }
    const room = snap.data() as MineFlagsRoomDoc;
    if (room.hostId === user.uid || room.guestId === user.uid) {
      return { ok: true, roomCode };
    }
    if (room.status !== 'waiting' || room.guestId !== '') {
      return { ok: false, reason: 'full' };
    }

    const createdMs = room.createdAt ? room.createdAt.toMillis() : 0;
    const hostIsP1 =
      room.hostSidePref === 'p1' ||
      (room.hostSidePref === 'random' && createdMs % 2 === 0);
    const p1Id = hostIsP1 ? room.hostId : user.uid;
    const p2Id = hostIsP1 ? user.uid : room.hostId;

    await updateDoc(ref, {
      status: 'active',
      guestId: user.uid,
      guestName: sanitizeNickname(user.displayName, '挑戰者'),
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
    if (code === 'permission-denied') {
      return { ok: false, reason: 'full' };
    }
    handleFirestoreError(err, OperationType.UPDATE, `mineFlagsRooms/${roomCode}`);
  }
}

export async function submitMineFlagsMove(
  user: User,
  room: MineFlagsRoomDoc,
  row: number,
  col: number,
): Promise<{ hitMine: boolean }> {
  const baseBoard = createMineFlagsBoard(room.preset, room.seed);
  const currentBoard = applyMineFlagsMask(baseBoard, room.revealedMask);
  const actor: 1 | 2 = room.turn === 'p1' ? 1 : 2;
  const outcome = applyMineFlagsClick(currentBoard, row, col, actor);
  if (!outcome.valid) return { hitMine: false };

  const nextMask = encodeMineFlagsMask(outcome.board);
  const roomRef = doc(db, 'mineFlagsRooms', room.roomCode);
  const moveRef = doc(db, 'mineFlagsRooms', room.roomCode, 'moves', String(room.moveCount));
  const batch = writeBatch(db);

  if (outcome.hitMine) {
    const nextP1Score = actor === 1 ? room.p1Score + 1 : room.p1Score;
    const nextP2Score = actor === 2 ? room.p2Score + 1 : room.p2Score;
    const won = (actor === 1 ? nextP1Score : nextP2Score) === room.targetMines;

    if (won) {
      batch.update(roomRef, {
        revealedMask: nextMask,
        p1Score: nextP1Score,
        p2Score: nextP2Score,
        lastMoveRow: row,
        lastMoveCol: col,
        lastMoveHitMine: true,
        lastMoveBy: user.uid,
        moveCount: room.moveCount + 1,
        status: 'pending_outcome',
        pendingClaimBy: user.uid,
        pendingWinner: user.uid,
        pendingEndReason: 'win',
        updatedAt: serverTimestamp(),
      });
    } else {
      batch.update(roomRef, {
        revealedMask: nextMask,
        p1Score: nextP1Score,
        p2Score: nextP2Score,
        lastMoveRow: row,
        lastMoveCol: col,
        lastMoveHitMine: true,
        lastMoveBy: user.uid,
        moveCount: room.moveCount + 1,
        updatedAt: serverTimestamp(),
      });
    }
  } else {
    const nextTurn = room.turn === 'p1' ? 'p2' : 'p1';
    batch.update(roomRef, {
      turn: nextTurn,
      revealedMask: nextMask,
      lastMoveRow: row,
      lastMoveCol: col,
      lastMoveHitMine: false,
      lastMoveBy: user.uid,
      moveCount: room.moveCount + 1,
      updatedAt: serverTimestamp(),
    });
  }

  batch.set(moveRef, {
    moveIndex: room.moveCount,
    row,
    col,
    hitMine: outcome.hitMine,
    playerId: user.uid,
    createdAt: serverTimestamp(),
  });

  try {
    await batch.commit();
    return { hitMine: outcome.hitMine };
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `mineFlagsRooms/${room.roomCode}`);
  }
}

export async function fetchMineFlagsMoves(roomCode: string): Promise<MineFlagsMoveDoc[]> {
  try {
    const snap = await getDocs(collection(db, 'mineFlagsRooms', roomCode, 'moves'));
    const moves: MineFlagsMoveDoc[] = [];
    snap.forEach((docSnap) => {
      moves.push(docSnap.data() as MineFlagsMoveDoc);
    });
    moves.sort((a, b) => a.moveIndex - b.moveIndex);
    return moves;
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, `mineFlagsRooms/${roomCode}/moves`);
  }
}

export async function confirmMineFlagsOutcome(roomCode: string, winner: string): Promise<void> {
  try {
    await updateDoc(doc(db, 'mineFlagsRooms', roomCode), {
      status: 'completed',
      winner,
      endReason: 'win',
      pendingClaimBy: '',
      pendingWinner: '',
      pendingEndReason: '',
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `mineFlagsRooms/${roomCode}`);
  }
}

export async function disputeMineFlagsRoom(roomCode: string): Promise<void> {
  try {
    await updateDoc(doc(db, 'mineFlagsRooms', roomCode), {
      status: 'completed',
      winner: 'void',
      endReason: 'disputed',
      pendingClaimBy: '',
      pendingWinner: '',
      pendingEndReason: '',
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `mineFlagsRooms/${roomCode}`);
  }
}

export async function rejectMineFlagsOutcome(roomCode: string): Promise<void> {
  await disputeMineFlagsRoom(roomCode);
}

export async function resignMineFlagsRoom(user: User, room: MineFlagsRoomDoc): Promise<void> {
  const opponentId = user.uid === room.hostId ? room.guestId : room.hostId;
  if (!opponentId) return;
  try {
    await updateDoc(doc(db, 'mineFlagsRooms', room.roomCode), {
      status: 'completed',
      winner: opponentId,
      endReason: 'resignation',
      pendingClaimBy: '',
      pendingWinner: '',
      pendingEndReason: '',
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `mineFlagsRooms/${room.roomCode}`);
  }
}

export async function cancelWaitingMineFlagsRoom(roomCode: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'mineFlagsRooms', roomCode));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `mineFlagsRooms/${roomCode}`);
  }
}

export function subscribeMineFlagsRoom(
  roomCode: string,
  onData: (room: MineFlagsRoomDoc | null) => void,
  onError?: (err: unknown) => void,
): Unsubscribe {
  return onSnapshot(
    doc(db, 'mineFlagsRooms', roomCode),
    (snap) => {
      onData(snap.exists() ? (snap.data() as MineFlagsRoomDoc) : null);
    },
    (err) => {
      if (onError) onError(err);
      else handleFirestoreError(err, OperationType.GET, `mineFlagsRooms/${roomCode}`);
    },
  );
}

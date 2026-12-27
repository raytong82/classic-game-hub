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
import { createSeededRng } from '../../games/lianliankan/engine/board';
import type { IconPackId } from '../../games/lianliankan/types';
import {
  MEMORY_CONFIGS,
  createMemoryDeck,
  type MemoryDifficulty,
} from '../../games/memory/engine/memory';
import { OperationType, db, handleFirestoreError } from './firebaseClient';
import {
  applyMemoryMaskMatch,
  emptyMemoryMask,
  generateRoomCode,
  generateSeed,
  isValidRoomCode,
  normalizeRoomCode,
  sanitizeNickname,
} from './roomCode';

export type MemoryRoomStatus = 'waiting' | 'active' | 'pending_outcome' | 'completed';
export type MemorySidePref = 'p1' | 'p2' | 'random';
export type MemoryEndReason = '' | 'win' | 'draw' | 'resignation' | 'disputed';

export interface MemoryRoomDoc {
  roomCode: string;
  status: MemoryRoomStatus;
  difficulty: MemoryDifficulty;
  iconPack: IconPackId;
  seed: number;
  totalPairs: number;
  hostId: string;
  hostName: string;
  guestId: string;
  guestName: string;
  p1Id: string;
  p2Id: string;
  hostSidePref: MemorySidePref;
  turn: 'p1' | 'p2';
  matchedMask: string;
  p1Score: number;
  p2Score: number;
  matchedPairs: number;
  lastFlipA: number;
  lastFlipB: number;
  lastFlipMatched: boolean;
  lastFlipBy: string;
  turnCount: number;
  pendingClaimBy: string;
  pendingWinner: string;
  pendingEndReason: '' | 'win' | 'draw';
  winner: string;
  endReason: MemoryEndReason;
  createdAt: Timestamp | null;
  updatedAt: Timestamp | null;
}

export interface MemoryTurnDoc {
  turnIndex: number;
  cardA: number;
  cardB: number;
  matched: boolean;
  playerId: string;
  createdAt: Timestamp | null;
}

export async function createMemoryRoom(
  user: User,
  difficulty: MemoryDifficulty,
  iconPack: IconPackId,
  hostSidePref: MemorySidePref,
): Promise<string> {
  const hostName = sanitizeNickname(user.displayName, '房主');
  const cfg = MEMORY_CONFIGS[difficulty];
  for (let attempt = 0; attempt < 5; attempt++) {
    const roomCode = generateRoomCode();
    const ref = doc(db, 'memoryRooms', roomCode);
    try {
      const existing = await getDoc(ref);
      if (existing.exists()) continue;
    } catch (err) {
      const code =
        typeof err === 'object' && err !== null && 'code' in err
          ? String((err as { code?: unknown }).code)
          : '';
      if (code === 'permission-denied') continue;
      handleFirestoreError(err, OperationType.GET, `memoryRooms/${roomCode}`);
    }
    try {
      await setDoc(ref, {
        roomCode,
        status: 'waiting',
        difficulty,
        iconPack,
        seed: generateSeed(),
        totalPairs: cfg.pairs,
        hostId: user.uid,
        hostName,
        guestId: '',
        guestName: '',
        p1Id: '',
        p2Id: '',
        hostSidePref,
        turn: 'p1',
        matchedMask: emptyMemoryMask(difficulty),
        p1Score: 0,
        p2Score: 0,
        matchedPairs: 0,
        lastFlipA: -1,
        lastFlipB: -1,
        lastFlipMatched: false,
        lastFlipBy: '',
        turnCount: 0,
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
      handleFirestoreError(err, OperationType.CREATE, `memoryRooms/${roomCode}`);
    }
  }
  throw new Error('Could not generate a unique room code. Please try again.');
}

export async function joinMemoryRoom(
  user: User,
  rawCode: string,
): Promise<{ ok: boolean; roomCode?: string; reason?: 'invalid' | 'not_found' | 'full' }> {
  const roomCode = normalizeRoomCode(rawCode);
  if (!isValidRoomCode(roomCode)) {
    return { ok: false, reason: 'invalid' };
  }
  const ref = doc(db, 'memoryRooms', roomCode);
  try {
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      return { ok: false, reason: 'not_found' };
    }
    const room = snap.data() as MemoryRoomDoc;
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
    handleFirestoreError(err, OperationType.UPDATE, `memoryRooms/${roomCode}`);
  }
}

export async function submitMemoryTurn(
  user: User,
  room: MemoryRoomDoc,
  idx1: number,
  idx2: number,
): Promise<{ matched: boolean }> {
  const cardA = Math.min(idx1, idx2);
  const cardB = Math.max(idx1, idx2);
  if (cardA === cardB || cardA < 0 || cardB >= room.matchedMask.length) {
    return { matched: false };
  }
  if (room.matchedMask[cardA] !== '0' || room.matchedMask[cardB] !== '0') {
    return { matched: false };
  }

  const deck = createMemoryDeck(room.difficulty, room.iconPack, createSeededRng(room.seed));
  const matched = deck[cardA]?.iconId === deck[cardB]?.iconId;

  const roomRef = doc(db, 'memoryRooms', room.roomCode);
  const turnRef = doc(db, 'memoryRooms', room.roomCode, 'turns', String(room.turnCount));
  const batch = writeBatch(db);

  if (matched) {
    const ownerChar: '1' | '2' = room.turn === 'p1' ? '1' : '2';
    const nextMask = applyMemoryMaskMatch(room.matchedMask, cardA, cardB, ownerChar);
    const nextP1Score = room.turn === 'p1' ? room.p1Score + 1 : room.p1Score;
    const nextP2Score = room.turn === 'p2' ? room.p2Score + 1 : room.p2Score;
    const nextMatchedPairs = room.matchedPairs + 1;
    const ended = nextMatchedPairs === room.totalPairs;

    if (ended) {
      const isDraw = nextP1Score === nextP2Score;
      const pendingEndReason = isDraw ? 'draw' : 'win';
      const pendingWinner = isDraw ? 'draw' : nextP1Score > nextP2Score ? room.p1Id : room.p2Id;
      batch.update(roomRef, {
        matchedMask: nextMask,
        p1Score: nextP1Score,
        p2Score: nextP2Score,
        matchedPairs: nextMatchedPairs,
        lastFlipA: cardA,
        lastFlipB: cardB,
        lastFlipMatched: true,
        lastFlipBy: user.uid,
        turnCount: room.turnCount + 1,
        status: 'pending_outcome',
        pendingClaimBy: user.uid,
        pendingWinner,
        pendingEndReason,
        updatedAt: serverTimestamp(),
      });
    } else {
      batch.update(roomRef, {
        matchedMask: nextMask,
        p1Score: nextP1Score,
        p2Score: nextP2Score,
        matchedPairs: nextMatchedPairs,
        lastFlipA: cardA,
        lastFlipB: cardB,
        lastFlipMatched: true,
        lastFlipBy: user.uid,
        turnCount: room.turnCount + 1,
        updatedAt: serverTimestamp(),
      });
    }
  } else {
    const nextTurn = room.turn === 'p1' ? 'p2' : 'p1';
    batch.update(roomRef, {
      turn: nextTurn,
      lastFlipA: cardA,
      lastFlipB: cardB,
      lastFlipMatched: false,
      lastFlipBy: user.uid,
      turnCount: room.turnCount + 1,
      updatedAt: serverTimestamp(),
    });
  }

  batch.set(turnRef, {
    turnIndex: room.turnCount,
    cardA,
    cardB,
    matched,
    playerId: user.uid,
    createdAt: serverTimestamp(),
  });

  try {
    await batch.commit();
    return { matched };
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `memoryRooms/${room.roomCode}`);
  }
}

export async function fetchMemoryTurns(roomCode: string): Promise<MemoryTurnDoc[]> {
  try {
    const snap = await getDocs(collection(db, 'memoryRooms', roomCode, 'turns'));
    const turns: MemoryTurnDoc[] = [];
    snap.forEach((docSnap) => {
      turns.push(docSnap.data() as MemoryTurnDoc);
    });
    turns.sort((a, b) => a.turnIndex - b.turnIndex);
    return turns;
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, `memoryRooms/${roomCode}/turns`);
  }
}

export async function confirmMemoryOutcome(
  roomCode: string,
  winner: string,
  endReason: 'win' | 'draw',
): Promise<void> {
  try {
    await updateDoc(doc(db, 'memoryRooms', roomCode), {
      status: 'completed',
      winner,
      endReason,
      pendingClaimBy: '',
      pendingWinner: '',
      pendingEndReason: '',
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `memoryRooms/${roomCode}`);
  }
}

export async function disputeMemoryRoom(roomCode: string): Promise<void> {
  try {
    await updateDoc(doc(db, 'memoryRooms', roomCode), {
      status: 'completed',
      winner: 'void',
      endReason: 'disputed',
      pendingClaimBy: '',
      pendingWinner: '',
      pendingEndReason: '',
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `memoryRooms/${roomCode}`);
  }
}

export async function rejectMemoryOutcome(roomCode: string): Promise<void> {
  await disputeMemoryRoom(roomCode);
}

export async function resignMemoryRoom(user: User, room: MemoryRoomDoc): Promise<void> {
  const opponentId = user.uid === room.hostId ? room.guestId : room.hostId;
  if (!opponentId) return;
  try {
    await updateDoc(doc(db, 'memoryRooms', room.roomCode), {
      status: 'completed',
      winner: opponentId,
      endReason: 'resignation',
      pendingClaimBy: '',
      pendingWinner: '',
      pendingEndReason: '',
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `memoryRooms/${room.roomCode}`);
  }
}

export async function cancelWaitingMemoryRoom(roomCode: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'memoryRooms', roomCode));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `memoryRooms/${roomCode}`);
  }
}

export function subscribeMemoryRoom(
  roomCode: string,
  onData: (room: MemoryRoomDoc | null) => void,
  onError?: (err: unknown) => void,
): Unsubscribe {
  return onSnapshot(
    doc(db, 'memoryRooms', roomCode),
    (snap) => {
      onData(snap.exists() ? (snap.data() as MemoryRoomDoc) : null);
    },
    (err) => {
      if (onError) onError(err);
      else handleFirestoreError(err, OperationType.GET, `memoryRooms/${roomCode}`);
    },
  );
}

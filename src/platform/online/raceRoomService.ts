import type { User } from 'firebase/auth';
import {
  Timestamp,
  collection,
  doc,
  getDoc,
  getDocs,
  onSnapshot,
  serverTimestamp,
  updateDoc,
  writeBatch,
  type Unsubscribe,
} from 'firebase/firestore';
import { OperationType, db, handleFirestoreError } from './firebaseClient';
import {
  generateRoomCode,
  generateSeed,
  isValidRoomCode,
  normalizeRoomCode,
  sanitizeNickname,
} from './roomCode';

export type RaceGameType =
  | 'hexic'
  | 'gemswap'
  | 'tetris'
  | 'mastermind'
  | 'sudoku'
  | 'freecell'
  | 'sliding15';
export type RaceDifficulty = 'easy' | 'normal' | 'hard';
export type RaceRoomStatus = 'waiting' | 'playing' | 'pending_outcome' | 'completed';
export type RaceEndReason = '' | 'timeout' | 'resignation' | 'disputed';

export interface RaceRoomDoc {
  roomCode: string;
  gameType: RaceGameType;
  difficulty: RaceDifficulty;
  status: RaceRoomStatus;
  seed: number;
  hostId: string;
  hostName: string;
  guestId: string;
  guestName: string;
  pendingClaimBy: string;
  pendingWinner: string;
  pendingEndReason: '' | 'timeout';
  winnerId: string;
  endReason: RaceEndReason;
  createdAt: Timestamp | null;
  startedAt: Timestamp | null;
  updatedAt: Timestamp | null;
}

export interface RacePlayerDoc {
  uid: string;
  displayName: string;
  score: number;
  moves: number;
  maxCombo: number;
  lastMoveAt: Timestamp | null;
  updatedAt: Timestamp | null;
}

export interface RaceMoveDoc {
  id: string;
  uid: string;
  moveIndex: number;
  payload: string;
  createdAt: Timestamp | null;
}

export async function createRaceRoom(
  user: User,
  gameType: RaceGameType,
  difficulty: RaceDifficulty,
): Promise<string> {
  const hostName = sanitizeNickname(user.displayName, '房主');
  for (let attempt = 0; attempt < 5; attempt++) {
    const roomCode = generateRoomCode();
    const roomRef = doc(db, 'raceRooms', roomCode);
    try {
      const existing = await getDoc(roomRef);
      if (existing.exists()) continue;
    } catch (err) {
      const code =
        typeof err === 'object' && err !== null && 'code' in err
          ? String((err as { code?: unknown }).code)
          : '';
      if (code === 'permission-denied') continue;
      handleFirestoreError(err, OperationType.GET, `raceRooms/${roomCode}`);
    }

    try {
      const playerRef = doc(db, 'raceRooms', roomCode, 'players', user.uid);
      const batch = writeBatch(db);
      batch.set(roomRef, {
        roomCode,
        gameType,
        difficulty,
        status: 'waiting',
        seed: generateSeed(),
        hostId: user.uid,
        hostName,
        guestId: '',
        guestName: '',
        pendingClaimBy: '',
        pendingWinner: '',
        pendingEndReason: '',
        winnerId: '',
        endReason: '',
        createdAt: serverTimestamp(),
        startedAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      batch.set(playerRef, {
        uid: user.uid,
        displayName: hostName,
        score: 0,
        moves: 0,
        maxCombo: 0,
        lastMoveAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      await batch.commit();
      return roomCode;
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `raceRooms/${roomCode}`);
    }
  }
  throw new Error('Could not generate a unique room code. Please try again.');
}

export async function joinRaceRoom(
  user: User,
  rawCode: string,
  expectedGameType: RaceGameType,
): Promise<{
  ok: boolean;
  roomCode?: string;
  reason?: 'invalid' | 'not_found' | 'full' | 'wrong_game';
}> {
  const roomCode = normalizeRoomCode(rawCode);
  if (!isValidRoomCode(roomCode)) return { ok: false, reason: 'invalid' };
  const roomRef = doc(db, 'raceRooms', roomCode);
  try {
    const snap = await getDoc(roomRef);
    if (!snap.exists()) return { ok: false, reason: 'not_found' };
    const room = snap.data() as RaceRoomDoc;
    if (room.gameType !== expectedGameType) return { ok: false, reason: 'wrong_game' };
    if (room.hostId === user.uid || room.guestId === user.uid) {
      return { ok: true, roomCode };
    }
    if (room.status !== 'waiting' || room.guestId !== '') {
      return { ok: false, reason: 'full' };
    }

    const guestName = sanitizeNickname(user.displayName, '挑戰者');
    const playerRef = doc(db, 'raceRooms', roomCode, 'players', user.uid);
    const batch = writeBatch(db);
    batch.update(roomRef, {
      status: 'playing',
      guestId: user.uid,
      guestName,
      startedAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    batch.set(playerRef, {
      uid: user.uid,
      displayName: guestName,
      score: 0,
      moves: 0,
      maxCombo: 0,
      lastMoveAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
    return { ok: true, roomCode };
  } catch (err) {
    const code =
      typeof err === 'object' && err !== null && 'code' in err
        ? String((err as { code?: unknown }).code)
        : '';
    if (code === 'permission-denied') return { ok: false, reason: 'full' };
    handleFirestoreError(err, OperationType.WRITE, `raceRooms/${roomCode}`);
  }
}

export async function syncRaceMove(
  roomCode: string,
  uid: string,
  stats: { score: number; moves: number; maxCombo: number },
  moveEvent: { moveIndex: number; payload: string },
): Promise<void> {
  const playerRef = doc(db, 'raceRooms', roomCode, 'players', uid);
  const moveRef = doc(db, 'raceRooms', roomCode, 'moves', `${uid}_${moveEvent.moveIndex}`);
  const batch = writeBatch(db);

  batch.set(moveRef, {
    uid,
    moveIndex: moveEvent.moveIndex,
    payload: moveEvent.payload.slice(0, 64),
    createdAt: serverTimestamp(),
  });
  batch.update(playerRef, {
    score: Math.max(0, Math.min(500000, Math.round(stats.score))),
    moves: Math.max(0, Math.min(300, Math.floor(stats.moves))),
    maxCombo: Math.max(0, Math.min(50, Math.floor(stats.maxCombo))),
    lastMoveAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  try {
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `raceRooms/${roomCode}/players/${uid}`);
  }
}

export async function fetchRacePlayers(roomCode: string): Promise<Record<string, RacePlayerDoc>> {
  try {
    const snap = await getDocs(collection(db, 'raceRooms', roomCode, 'players'));
    const map: Record<string, RacePlayerDoc> = {};
    snap.forEach((d) => {
      map[d.id] = d.data() as RacePlayerDoc;
    });
    return map;
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, `raceRooms/${roomCode}/players`);
  }
}

export async function fetchRaceMoves(roomCode: string): Promise<RaceMoveDoc[]> {
  try {
    const snap = await getDocs(collection(db, 'raceRooms', roomCode, 'moves'));
    const list: RaceMoveDoc[] = [];
    snap.forEach((d) => {
      list.push({ id: d.id, ...(d.data() as Omit<RaceMoveDoc, 'id'>) });
    });
    return list;
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, `raceRooms/${roomCode}/moves`);
  }
}

export async function claimRaceTimeout(
  roomCode: string,
  claimByUid: string,
  winnerId: string,
): Promise<void> {
  try {
    await updateDoc(doc(db, 'raceRooms', roomCode), {
      status: 'pending_outcome',
      pendingClaimBy: claimByUid,
      pendingWinner: winnerId,
      pendingEndReason: 'timeout',
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `raceRooms/${roomCode}`);
  }
}

export async function confirmRaceOutcome(roomCode: string, winnerId: string): Promise<void> {
  try {
    await updateDoc(doc(db, 'raceRooms', roomCode), {
      status: 'completed',
      winnerId,
      endReason: 'timeout',
      pendingClaimBy: '',
      pendingWinner: '',
      pendingEndReason: '',
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `raceRooms/${roomCode}`);
  }
}

export async function rejectRaceOutcome(roomCode: string): Promise<void> {
  try {
    await updateDoc(doc(db, 'raceRooms', roomCode), {
      status: 'completed',
      winnerId: 'void',
      endReason: 'disputed',
      pendingClaimBy: '',
      pendingWinner: '',
      pendingEndReason: '',
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `raceRooms/${roomCode}`);
  }
}

export async function voidRaceTimeoutRoom(roomCode: string): Promise<void> {
  await rejectRaceOutcome(roomCode);
}

export async function resignRaceRoom(user: User, room: RaceRoomDoc): Promise<void> {
  const opponentId = user.uid === room.hostId ? room.guestId : room.hostId;
  if (!opponentId) return;
  try {
    await updateDoc(doc(db, 'raceRooms', room.roomCode), {
      status: 'completed',
      winnerId: opponentId,
      endReason: 'resignation',
      pendingClaimBy: '',
      pendingWinner: '',
      pendingEndReason: '',
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `raceRooms/${room.roomCode}`);
  }
}

export async function cancelWaitingRaceRoom(roomCode: string, hostUid: string): Promise<void> {
  const batch = writeBatch(db);
  batch.delete(doc(db, 'raceRooms', roomCode, 'players', hostUid));
  batch.delete(doc(db, 'raceRooms', roomCode));
  try {
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `raceRooms/${roomCode}`);
  }
}

export function subscribeRaceRoom(
  roomCode: string,
  onData: (room: RaceRoomDoc | null) => void,
  onError?: (err: unknown) => void,
): Unsubscribe {
  return onSnapshot(
    doc(db, 'raceRooms', roomCode),
    (snap) => {
      onData(snap.exists() ? (snap.data() as RaceRoomDoc) : null);
    },
    (err) => {
      if (onError) onError(err);
      else handleFirestoreError(err, OperationType.GET, `raceRooms/${roomCode}`);
    },
  );
}

export function subscribeRacePlayers(
  roomCode: string,
  onData: (players: Record<string, RacePlayerDoc>) => void,
  onError?: (err: unknown) => void,
): Unsubscribe {
  return onSnapshot(
    collection(db, 'raceRooms', roomCode, 'players'),
    (snap) => {
      const map: Record<string, RacePlayerDoc> = {};
      snap.forEach((d) => {
        map[d.id] = d.data() as RacePlayerDoc;
      });
      onData(map);
    },
    (err) => {
      if (onError) onError(err);
      else handleFirestoreError(err, OperationType.LIST, `raceRooms/${roomCode}/players`);
    },
  );
}

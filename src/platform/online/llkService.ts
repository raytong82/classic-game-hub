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
import { DIFFICULTY_CONFIGS } from '../../games/lianliankan/config';
import type { DifficultyId, ShiftMode } from '../../games/lianliankan/types';
import { OperationType, db, handleFirestoreError } from './firebaseClient';
import {
  generateRoomCode,
  generateSeed,
  isValidRoomCode,
  normalizeRoomCode,
  sanitizeNickname,
} from './roomCode';

export type LlkRoomStatus = 'waiting' | 'playing' | 'pending_outcome' | 'completed';
export type LlkEndReason = '' | 'cleared' | 'resignation' | 'timeout' | 'disputed';
export type LlkPendingEndReason = '' | 'cleared' | 'timeout';
export type LlkAttackKind = 'freeze' | 'shuffle';

export interface LlkRoomDoc {
  roomCode: string;
  status: LlkRoomStatus;
  difficulty: DifficultyId;
  shiftMode: ShiftMode;
  seed: number;
  totalPairs: number;
  hostId: string;
  hostName: string;
  guestId: string;
  guestName: string;
  pendingClaimBy: string;
  pendingWinner: string;
  pendingEndReason: LlkPendingEndReason;
  winnerId: string;
  endReason: LlkEndReason;
  createdAt: Timestamp | null;
  startedAt: Timestamp | null;
  updatedAt: Timestamp | null;
}

export interface LlkPlayerDoc {
  uid: string;
  displayName: string;
  pairsLeft: number;
  score: number;
  combo: number;
  maxCombo: number;
  bombsUsed: number;
  attacksSent: number;
  finished: boolean;
  lastClearAt: Timestamp | null;
  updatedAt: Timestamp | null;
}

export interface LlkClearInput {
  clearIndex: number;
  aRow: number;
  aCol: number;
  bRow: number;
  bCol: number;
  iconId: string;
  viaBomb: boolean;
  shufflesBefore: number;
}

export interface LlkClearDoc extends LlkClearInput {
  id: string;
  uid: string;
  createdAt: Timestamp | null;
}

export interface LlkAttackDoc {
  id: string;
  fromUid: string;
  toUid: string;
  kind: LlkAttackKind;
  seq: number;
  createdAt: Timestamp | null;
}

export interface LlkProgressPayload {
  pairsLeft: number;
  score: number;
  combo: number;
  maxCombo: number;
  bombsUsed: number;
}

function getTotalPairsForDifficulty(difficulty: DifficultyId): number {
  const cfg = DIFFICULTY_CONFIGS[difficulty];
  return Math.floor((cfg.rows * cfg.cols) / 2);
}

export async function createLlkRoom(
  user: User,
  difficulty: DifficultyId,
  shiftMode: ShiftMode,
): Promise<string> {
  const hostName = sanitizeNickname(user.displayName, '房主');
  const totalPairs = getTotalPairsForDifficulty(difficulty);
  for (let attempt = 0; attempt < 5; attempt++) {
    const roomCode = generateRoomCode();
    const roomRef = doc(db, 'llkRooms', roomCode);
    try {
      const existing = await getDoc(roomRef);
      if (existing.exists()) continue;
    } catch (err) {
      const code =
        typeof err === 'object' && err !== null && 'code' in err
          ? String((err as { code?: unknown }).code)
          : '';
      if (code === 'permission-denied') continue;
      handleFirestoreError(err, OperationType.GET, `llkRooms/${roomCode}`);
    }

    try {
      const playerRef = doc(db, 'llkRooms', roomCode, 'players', user.uid);
      const batch = writeBatch(db);
      batch.set(roomRef, {
        roomCode,
        status: 'waiting',
        difficulty,
        shiftMode,
        seed: generateSeed(),
        totalPairs,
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
        pairsLeft: totalPairs,
        score: 0,
        combo: 0,
        maxCombo: 0,
        bombsUsed: 0,
        attacksSent: 0,
        finished: false,
        lastClearAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      await batch.commit();
      return roomCode;
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `llkRooms/${roomCode}`);
    }
  }
  throw new Error('Could not generate a unique room code. Please try again.');
}

export async function joinLlkRoom(
  user: User,
  rawCode: string,
): Promise<{ ok: boolean; roomCode?: string; reason?: 'invalid' | 'not_found' | 'full' }> {
  const roomCode = normalizeRoomCode(rawCode);
  if (!isValidRoomCode(roomCode)) return { ok: false, reason: 'invalid' };
  const roomRef = doc(db, 'llkRooms', roomCode);
  try {
    const snap = await getDoc(roomRef);
    if (!snap.exists()) return { ok: false, reason: 'not_found' };
    const room = snap.data() as LlkRoomDoc;
    if (room.hostId === user.uid || room.guestId === user.uid) {
      return { ok: true, roomCode };
    }
    if (room.status !== 'waiting' || room.guestId !== '') {
      return { ok: false, reason: 'full' };
    }

    const guestName = sanitizeNickname(user.displayName, '挑戰者');
    const playerRef = doc(db, 'llkRooms', roomCode, 'players', user.uid);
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
      pairsLeft: room.totalPairs,
      score: 0,
      combo: 0,
      maxCombo: 0,
      bombsUsed: 0,
      attacksSent: 0,
      finished: false,
      lastClearAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
    return { ok: true, roomCode };
  } catch (err) {
    const code =
      typeof err === 'object' && err !== null && 'code' in err
        ? String((err as { code?: unknown }).code)
        : '';
    if (code === 'permission-denied') {
      return { ok: false, reason: 'full' };
    }
    handleFirestoreError(err, OperationType.WRITE, `llkRooms/${roomCode}`);
  }
}

export async function syncLlkProgress(
  roomCode: string,
  uid: string,
  progress: LlkProgressPayload,
  clearEvent: LlkClearInput,
  claimFinish: boolean = false,
): Promise<void> {
  const playerRef = doc(db, 'llkRooms', roomCode, 'players', uid);
  const clearRef = doc(db, 'llkRooms', roomCode, 'clears', `${uid}_${clearEvent.clearIndex}`);
  const roomRef = doc(db, 'llkRooms', roomCode);
  const finished = progress.pairsLeft === 0;
  const batch = writeBatch(db);

  batch.set(clearRef, {
    uid,
    clearIndex: clearEvent.clearIndex,
    aRow: clearEvent.aRow,
    aCol: clearEvent.aCol,
    bRow: clearEvent.bRow,
    bCol: clearEvent.bCol,
    iconId: clearEvent.iconId.slice(0, 40),
    viaBomb: clearEvent.viaBomb,
    shufflesBefore: Math.max(0, Math.min(12, Math.floor(clearEvent.shufflesBefore))),
    createdAt: serverTimestamp(),
  });

  batch.update(playerRef, {
    pairsLeft: Math.max(0, Math.min(48, progress.pairsLeft)),
    score: Math.max(0, Math.min(100000, Math.round(progress.score))),
    combo: Math.max(0, Math.min(48, progress.combo)),
    maxCombo: Math.max(0, Math.min(48, progress.maxCombo)),
    bombsUsed: Math.max(0, Math.min(1, progress.bombsUsed)),
    finished,
    lastClearAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  if (claimFinish && finished) {
    batch.update(roomRef, {
      status: 'pending_outcome',
      pendingClaimBy: uid,
      pendingWinner: uid,
      pendingEndReason: 'cleared',
      updatedAt: serverTimestamp(),
    });
  }

  try {
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `llkRooms/${roomCode}/players/${uid}`);
  }
}

export async function claimLlkClearedOnly(roomCode: string, uid: string): Promise<void> {
  try {
    await updateDoc(doc(db, 'llkRooms', roomCode), {
      status: 'pending_outcome',
      pendingClaimBy: uid,
      pendingWinner: uid,
      pendingEndReason: 'cleared',
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `llkRooms/${roomCode}`);
  }
}

export async function confirmLlkOutcome(
  roomCode: string,
  winnerId: string,
  endReason: 'cleared' | 'timeout' = 'cleared',
): Promise<void> {
  try {
    await updateDoc(doc(db, 'llkRooms', roomCode), {
      status: 'completed',
      winnerId,
      endReason,
      pendingClaimBy: '',
      pendingWinner: '',
      pendingEndReason: '',
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `llkRooms/${roomCode}`);
  }
}

export async function rejectLlkOutcome(roomCode: string): Promise<void> {
  try {
    await updateDoc(doc(db, 'llkRooms', roomCode), {
      status: 'completed',
      winnerId: 'void',
      endReason: 'disputed',
      pendingClaimBy: '',
      pendingWinner: '',
      pendingEndReason: '',
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `llkRooms/${roomCode}`);
  }
}

export async function voidLlkTimeoutRoom(roomCode: string): Promise<void> {
  try {
    await updateDoc(doc(db, 'llkRooms', roomCode), {
      status: 'completed',
      winnerId: 'void',
      endReason: 'disputed',
      pendingClaimBy: '',
      pendingWinner: '',
      pendingEndReason: '',
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `llkRooms/${roomCode}`);
  }
}

export async function fetchLlkPlayers(roomCode: string): Promise<Record<string, LlkPlayerDoc>> {
  try {
    const snap = await getDocs(collection(db, 'llkRooms', roomCode, 'players'));
    const map: Record<string, LlkPlayerDoc> = {};
    snap.forEach((docSnap) => {
      map[docSnap.id] = docSnap.data() as LlkPlayerDoc;
    });
    return map;
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, `llkRooms/${roomCode}/players`);
  }
}

export async function fetchLlkClears(roomCode: string): Promise<LlkClearDoc[]> {
  try {
    const snap = await getDocs(collection(db, 'llkRooms', roomCode, 'clears'));
    const list: LlkClearDoc[] = [];
    snap.forEach((docSnap) => {
      list.push({ id: docSnap.id, ...(docSnap.data() as Omit<LlkClearDoc, 'id'>) });
    });
    return list;
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, `llkRooms/${roomCode}/clears`);
  }
}

export async function fetchLlkAttacks(roomCode: string): Promise<LlkAttackDoc[]> {
  try {
    const snap = await getDocs(collection(db, 'llkRooms', roomCode, 'attacks'));
    const list: LlkAttackDoc[] = [];
    snap.forEach((docSnap) => {
      list.push({ id: docSnap.id, ...(docSnap.data() as Omit<LlkAttackDoc, 'id'>) });
    });
    return list;
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, `llkRooms/${roomCode}/attacks`);
  }
}

export async function sendLlkAttack(
  roomCode: string,
  fromUid: string,
  toUid: string,
  kind: LlkAttackKind,
  nextSeq: number,
): Promise<void> {
  const playerRef = doc(db, 'llkRooms', roomCode, 'players', fromUid);
  const attackRef = doc(db, 'llkRooms', roomCode, 'attacks', `${fromUid}_${nextSeq}`);
  const batch = writeBatch(db);

  batch.update(playerRef, {
    attacksSent: nextSeq,
    updatedAt: serverTimestamp(),
  });
  batch.set(attackRef, {
    fromUid,
    toUid,
    kind,
    seq: nextSeq,
    createdAt: serverTimestamp(),
  });

  try {
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `llkRooms/${roomCode}/attacks/${fromUid}_${nextSeq}`);
  }
}

export async function resignLlkRoom(user: User, room: LlkRoomDoc): Promise<void> {
  const opponentId = user.uid === room.hostId ? room.guestId : room.hostId;
  if (!opponentId) return;
  try {
    await updateDoc(doc(db, 'llkRooms', room.roomCode), {
      status: 'completed',
      winnerId: opponentId,
      endReason: 'resignation',
      pendingClaimBy: '',
      pendingWinner: '',
      pendingEndReason: '',
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `llkRooms/${room.roomCode}`);
  }
}

export async function claimLlkTimeout(
  room: LlkRoomDoc,
  claimByUid: string,
  winnerId: string,
): Promise<void> {
  try {
    await updateDoc(doc(db, 'llkRooms', room.roomCode), {
      status: 'pending_outcome',
      pendingClaimBy: claimByUid,
      pendingWinner: winnerId,
      pendingEndReason: 'timeout',
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `llkRooms/${room.roomCode}`);
  }
}

export async function cancelWaitingLlkRoom(roomCode: string, hostUid: string): Promise<void> {
  const roomRef = doc(db, 'llkRooms', roomCode);
  const playerRef = doc(db, 'llkRooms', roomCode, 'players', hostUid);
  const batch = writeBatch(db);
  batch.delete(playerRef);
  batch.delete(roomRef);
  try {
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `llkRooms/${roomCode}`);
  }
}

export function subscribeLlkRoom(
  roomCode: string,
  onData: (room: LlkRoomDoc | null) => void,
  onError?: (err: unknown) => void,
): Unsubscribe {
  return onSnapshot(
    doc(db, 'llkRooms', roomCode),
    (snap) => {
      onData(snap.exists() ? (snap.data() as LlkRoomDoc) : null);
    },
    (err) => {
      if (onError) onError(err);
      else handleFirestoreError(err, OperationType.GET, `llkRooms/${roomCode}`);
    },
  );
}

export function subscribeLlkPlayers(
  roomCode: string,
  onData: (players: Record<string, LlkPlayerDoc>) => void,
  onError?: (err: unknown) => void,
): Unsubscribe {
  return onSnapshot(
    collection(db, 'llkRooms', roomCode, 'players'),
    (snap) => {
      const map: Record<string, LlkPlayerDoc> = {};
      snap.forEach((docSnap) => {
        map[docSnap.id] = docSnap.data() as LlkPlayerDoc;
      });
      onData(map);
    },
    (err) => {
      if (onError) onError(err);
      else handleFirestoreError(err, OperationType.LIST, `llkRooms/${roomCode}/players`);
    },
  );
}

export function subscribeLlkAttacks(
  roomCode: string,
  onData: (attacks: LlkAttackDoc[]) => void,
  onError?: (err: unknown) => void,
): Unsubscribe {
  return onSnapshot(
    collection(db, 'llkRooms', roomCode, 'attacks'),
    (snap) => {
      const list: LlkAttackDoc[] = [];
      snap.forEach((docSnap) => {
        list.push({ id: docSnap.id, ...(docSnap.data() as Omit<LlkAttackDoc, 'id'>) });
      });
      onData(list);
    },
    (err) => {
      if (onError) onError(err);
      else handleFirestoreError(err, OperationType.LIST, `llkRooms/${roomCode}/attacks`);
    },
  );
}

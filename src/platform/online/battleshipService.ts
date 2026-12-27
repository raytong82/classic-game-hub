import type { User } from 'firebase/auth';
import {
  Timestamp,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  onSnapshot,
  runTransaction,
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
  isValidRoomCode,
  normalizeRoomCode,
  sanitizeNickname,
} from './roomCode';

export type BattleshipRoomStatus = 'waiting' | 'setup' | 'active' | 'reveal' | 'completed';
export type BattleshipPhase = 'setup' | 'fire' | 'reply' | 'reveal' | 'done';
export type BattleshipSidePref = 'p1' | 'p2' | 'random';
export type BattleshipEndReason = '' | 'sunk_all' | 'resignation' | 'disputed';

export interface BattleshipRoomDoc {
  roomCode: string;
  status: BattleshipRoomStatus;
  phase: BattleshipPhase;
  hostId: string;
  hostName: string;
  guestId: string;
  guestName: string;
  p1Id: string;
  p2Id: string;
  hostSidePref: BattleshipSidePref;
  turn: 'p1' | 'p2';
  p1Commit: string;
  p2Commit: string;
  p1Reveal: string;
  p2Reveal: string;
  p1Grid: string;
  p2Grid: string;
  p1Hits: number;
  p2Hits: number;
  pendingRow: number;
  pendingCol: number;
  lastMoveBy: string;
  turnCount: number;
  pendingClaimBy: string;
  pendingWinner: string;
  winner: string;
  endReason: BattleshipEndReason;
  createdAt: Timestamp | null;
  updatedAt: Timestamp | null;
}

export interface BattleshipShotDoc {
  turnIndex: number;
  shooterId: string;
  defenderId: string;
  row: number;
  col: number;
  hit: boolean;
  sunkShip: string;
  createdAt: Timestamp | null;
}

export async function createBattleshipRoom(
  user: User,
  hostSidePref: BattleshipSidePref,
): Promise<string> {
  const hostName = sanitizeNickname(user.displayName, '房主');
  const emptyGrid = '0'.repeat(100);
  for (let attempt = 0; attempt < 5; attempt++) {
    const roomCode = generateRoomCode();
    const ref = doc(db, 'battleshipRooms', roomCode);
    try {
      const existing = await getDoc(ref);
      if (existing.exists()) continue;
    } catch (err) {
      const code =
        typeof err === 'object' && err !== null && 'code' in err
          ? String((err as { code?: unknown }).code)
          : '';
      if (code === 'permission-denied') continue;
      handleFirestoreError(err, OperationType.GET, `battleshipRooms/${roomCode}`);
    }
    try {
      await setDoc(ref, {
        roomCode,
        status: 'waiting',
        phase: 'setup',
        hostId: user.uid,
        hostName,
        guestId: '',
        guestName: '',
        p1Id: '',
        p2Id: '',
        hostSidePref,
        turn: 'p1',
        p1Commit: '',
        p2Commit: '',
        p1Reveal: '',
        p2Reveal: '',
        p1Grid: emptyGrid,
        p2Grid: emptyGrid,
        p1Hits: 0,
        p2Hits: 0,
        pendingRow: -1,
        pendingCol: -1,
        lastMoveBy: '',
        turnCount: 0,
        pendingClaimBy: '',
        pendingWinner: '',
        winner: '',
        endReason: '',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      return roomCode;
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `battleshipRooms/${roomCode}`);
    }
  }
  throw new Error('Could not generate a unique room code. Please try again.');
}

export async function joinBattleshipRoom(
  user: User,
  rawCode: string,
): Promise<{ ok: boolean; roomCode?: string; reason?: 'invalid' | 'not_found' | 'full' }> {
  const roomCode = normalizeRoomCode(rawCode);
  if (!isValidRoomCode(roomCode)) return { ok: false, reason: 'invalid' };
  const ref = doc(db, 'battleshipRooms', roomCode);
  try {
    const snap = await getDoc(ref);
    if (!snap.exists()) return { ok: false, reason: 'not_found' };
    const room = snap.data() as BattleshipRoomDoc;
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
      status: 'setup',
      phase: 'setup',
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
    handleFirestoreError(err, OperationType.UPDATE, `battleshipRooms/${roomCode}`);
  }
}

export async function submitBattleshipCommit(
  user: User,
  room: BattleshipRoomDoc,
  commitHex: string,
): Promise<void> {
  const ref = doc(db, 'battleshipRooms', room.roomCode);
  try {
    await runTransaction(db, async (tx) => {
      const snap = await tx.get(ref);
      if (!snap.exists()) return;
      const live = snap.data() as BattleshipRoomDoc;
      if (live.status !== 'setup') return;
      const isP1 = user.uid === live.p1Id;
      const isP2 = user.uid === live.p2Id;
      if (!isP1 && !isP2) return;
      if ((isP1 && live.p1Commit !== '') || (isP2 && live.p2Commit !== '')) return;
      const oppCommitted = isP1 ? live.p2Commit.length === 64 : live.p1Commit.length === 64;
      const patch: UpdateData<DocumentData> = isP1
        ? { p1Commit: commitHex, updatedAt: serverTimestamp() }
        : { p2Commit: commitHex, updatedAt: serverTimestamp() };
      if (oppCommitted) {
        patch.status = 'active';
        patch.phase = 'fire';
        patch.turn = 'p1';
      }
      tx.update(ref, patch);
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `battleshipRooms/${room.roomCode}`);
  }
}

export async function fireBattleshipShot(
  user: User,
  room: BattleshipRoomDoc,
  row: number,
  col: number,
): Promise<void> {
  try {
    await updateDoc(doc(db, 'battleshipRooms', room.roomCode), {
      pendingRow: row,
      pendingCol: col,
      phase: 'reply',
      lastMoveBy: user.uid,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `battleshipRooms/${room.roomCode}`);
  }
}

export async function replyBattleshipShot(
  user: User,
  room: BattleshipRoomDoc,
  result: { hit: boolean; sunkShip: string },
): Promise<void> {
  const shooterIsP1 = room.turn === 'p1';
  const shooterId = shooterIsP1 ? room.p1Id : room.p2Id;
  const idx = room.pendingRow * 10 + room.pendingCol;
  const prevGrid = shooterIsP1 ? room.p1Grid : room.p2Grid;
  const char = result.hit ? '2' : '1';
  const nextGrid = prevGrid.slice(0, idx) + char + prevGrid.slice(idx + 1);
  const nextHits = (shooterIsP1 ? room.p1Hits : room.p2Hits) + (result.hit ? 1 : 0);

  const roomRef = doc(db, 'battleshipRooms', room.roomCode);
  const shotRef = doc(db, 'battleshipRooms', room.roomCode, 'shots', String(room.turnCount));
  const batch = writeBatch(db);

  const roomPatch: UpdateData<DocumentData> = {
    pendingRow: -1,
    pendingCol: -1,
    lastMoveBy: user.uid,
    turnCount: room.turnCount + 1,
    updatedAt: serverTimestamp(),
  };

  if (shooterIsP1) {
    roomPatch.p1Grid = nextGrid;
    roomPatch.p1Hits = nextHits;
  } else {
    roomPatch.p2Grid = nextGrid;
    roomPatch.p2Hits = nextHits;
  }

  if (nextHits >= 17) {
    roomPatch.status = 'reveal';
    roomPatch.phase = 'reveal';
    roomPatch.pendingClaimBy = shooterId;
    roomPatch.pendingWinner = shooterId;
  } else {
    roomPatch.phase = 'fire';
    roomPatch.turn = shooterIsP1 ? 'p2' : 'p1';
  }

  batch.update(roomRef, roomPatch);
  batch.set(shotRef, {
    turnIndex: room.turnCount,
    shooterId,
    defenderId: user.uid,
    row: room.pendingRow,
    col: room.pendingCol,
    hit: result.hit,
    sunkShip: result.sunkShip.slice(0, 32),
    createdAt: serverTimestamp(),
  });

  try {
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `battleshipRooms/${room.roomCode}`);
  }
}

export async function submitBattleshipReveal(
  user: User,
  room: BattleshipRoomDoc,
  revealJson: string,
): Promise<void> {
  const isP1 = user.uid === room.p1Id;
  const patch = isP1
    ? { p1Reveal: revealJson, updatedAt: serverTimestamp() }
    : { p2Reveal: revealJson, updatedAt: serverTimestamp() };
  try {
    await updateDoc(doc(db, 'battleshipRooms', room.roomCode), patch);
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `battleshipRooms/${room.roomCode}`);
  }
}

export async function confirmBattleshipOutcome(roomCode: string, winner: string): Promise<void> {
  try {
    await updateDoc(doc(db, 'battleshipRooms', roomCode), {
      status: 'completed',
      phase: 'done',
      winner,
      endReason: 'sunk_all',
      pendingClaimBy: '',
      pendingWinner: '',
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `battleshipRooms/${roomCode}`);
  }
}

export async function disputeBattleshipRoom(roomCode: string): Promise<void> {
  try {
    await updateDoc(doc(db, 'battleshipRooms', roomCode), {
      status: 'completed',
      phase: 'done',
      winner: 'void',
      endReason: 'disputed',
      pendingClaimBy: '',
      pendingWinner: '',
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `battleshipRooms/${roomCode}`);
  }
}

export async function resignBattleshipRoom(user: User, room: BattleshipRoomDoc): Promise<void> {
  const opponentId = user.uid === room.hostId ? room.guestId : room.hostId;
  if (!opponentId) return;
  try {
    await updateDoc(doc(db, 'battleshipRooms', room.roomCode), {
      status: 'completed',
      phase: 'done',
      winner: opponentId,
      endReason: 'resignation',
      pendingClaimBy: '',
      pendingWinner: '',
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `battleshipRooms/${room.roomCode}`);
  }
}

export async function cancelWaitingBattleshipRoom(roomCode: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'battleshipRooms', roomCode));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `battleshipRooms/${roomCode}`);
  }
}

export async function fetchBattleshipShots(roomCode: string): Promise<BattleshipShotDoc[]> {
  try {
    const snap = await getDocs(collection(db, 'battleshipRooms', roomCode, 'shots'));
    const list: BattleshipShotDoc[] = [];
    snap.forEach((d) => {
      list.push(d.data() as BattleshipShotDoc);
    });
    return list.sort((a, b) => a.turnIndex - b.turnIndex);
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, `battleshipRooms/${roomCode}/shots`);
  }
}

export function subscribeBattleshipRoom(
  roomCode: string,
  onData: (room: BattleshipRoomDoc | null) => void,
  onError?: (err: unknown) => void,
): Unsubscribe {
  return onSnapshot(
    doc(db, 'battleshipRooms', roomCode),
    (snap) => {
      onData(snap.exists() ? (snap.data() as BattleshipRoomDoc) : null);
    },
    (err) => {
      if (onError) onError(err);
      else handleFirestoreError(err, OperationType.GET, `battleshipRooms/${roomCode}`);
    },
  );
}

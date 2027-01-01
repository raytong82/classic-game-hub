import { useCallback, useEffect, useRef, useState } from 'react';
import confetti from 'canvas-confetti';
import { onAuthStateChanged, type User } from 'firebase/auth';
import { Check, Copy, Flag, Trophy, Users, Wifi } from 'lucide-react';
import { playGameOver, playSelect, playStageClear, unlockAudio } from '../../../platform/audio';
import { useContainerSize } from '../../../platform/layout/useContainerSize';
import { OnlineAuthCard } from '../../../platform/online/OnlineAuthCard';
import { auth } from '../../../platform/online/firebaseClient';
import {
  cancelWaitingRaceRoom,
  claimRaceTimeout,
  confirmRaceOutcome,
  createRaceRoom,
  fetchRaceMoves,
  fetchRacePlayers,
  joinRaceRoom,
  rejectRaceOutcome,
  resignRaceRoom,
  subscribeRacePlayers,
  subscribeRaceRoom,
  syncRaceMove,
  voidRaceTimeoutRoom,
  type RaceDifficulty,
  type RaceMoveDoc,
  type RacePlayerDoc,
  type RaceRoomDoc,
} from '../../../platform/online/raceRoomService';
import { buildInviteUrl, clearRoomCodeFromUrl, normalizeRoomCode, readRoomCodeFromUrl } from '../../../platform/online/roomCode';
import type { Language } from '../../../platform/types';
import {
  createShuffledSliding,
  isSlidingSolved,
  slideTileAt,
  type SlidingSize,
} from '../engine/sliding15';

const RACE_DURATION_MS = 120_000;
const MOVE_THROTTLE_MS = 170;

function sizeForDiff(d: RaceDifficulty): SlidingSize {
  return d === 'easy' ? 3 : d === 'hard' ? 5 : 4;
}

function roundSeed(baseSeed: number, round: number): number {
  return ((baseSeed ^ ((round + 1) * 2654435761)) >>> 0) || 1;
}

export function replaySliding15RaceMoves(
  seed: number,
  difficulty: RaceDifficulty,
  allMoves: RaceMoveDoc[],
  uid: string,
): { valid: boolean; score: number; moves: number } {
  const size = sizeForDiff(difficulty);
  const mine = allMoves.filter((m) => m.uid === uid).sort((a, b) => a.moveIndex - b.moveIndex);
  let round = 0;
  let board = createShuffledSliding(size, roundSeed(seed, round));
  let score = 0;
  for (let i = 0; i < mine.length; i++) {
    if (mine[i].moveIndex !== i + 1) return { valid: false, score: 0, moves: 0 };
    const idx = Number(mine[i].payload);
    if (!Number.isInteger(idx)) return { valid: false, score: 0, moves: 0 };
    const next = slideTileAt(board, size, idx);
    if (!next) return { valid: false, score: 0, moves: 0 };
    board = next;
    score += 5;
    if (isSlidingSolved(board)) {
      score += size === 3 ? 600 : size === 4 ? 1200 : 2000;
      round++;
      board = createShuffledSliding(size, roundSeed(seed, round));
    }
  }
  return { valid: true, score, moves: mine.length };
}

export function Sliding15OnlineView({ language, muted }: { language: Language; muted: boolean }) {
  const zh = language === 'zhTW';
  const [user, setUser] = useState<User | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [difficulty, setDifficulty] = useState<RaceDifficulty>('easy');
  const [joinCode, setJoinCode] = useState(() => readRoomCodeFromUrl() ?? '');
  const [activeRoomCode, setActiveRoomCode] = useState<string | null>(null);
  const [room, setRoom] = useState<RaceRoomDoc | null>(null);
  const [players, setPlayers] = useState<Record<string, RacePlayerDoc>>({});
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [remainingMs, setRemainingMs] = useState(RACE_DURATION_MS);
  const [pendingElapsedMs, setPendingElapsedMs] = useState(0);

  const [round, setRound] = useState(0);
  const [board, setBoard] = useState<number[]>([]);
  const [score, setScore] = useState(0);

  const moveIndexRef = useRef(0);
  const lastSentAtRef = useRef(0);
  const seededRoomRef = useRef<string | null>(null);
  const claimSentRef = useRef(false);
  const verifiedKeyRef = useRef<string | null>(null);
  const celebratedRef = useRef<string | null>(null);
  const syncChainRef = useRef<Promise<void>>(Promise.resolve());
  const syncHaltedRef = useRef(false);
  const remainingMsRef = useRef(RACE_DURATION_MS);

  const { ref: arenaRef, size: arenaSize } = useContainerSize<HTMLDivElement>(300, 300);
  const boardPx = Math.max(210, Math.min(360, arenaSize.width - 12, arenaSize.height - 12));

  useEffect(() => onAuthStateChanged(auth, (u) => { setUser(u); setAuthLoading(false); }), []);

  useEffect(() => {
    if (!user || !activeRoomCode) return;
    const u1 = subscribeRaceRoom(activeRoomCode, (next) => {
      setRoom(next);
      if (!next) { setActiveRoomCode(null); setErrorMsg(zh ? '房間已關閉。' : 'Room closed.'); }
    }, (err) => setErrorMsg(err instanceof Error ? err.message : String(err)));
    const u2 = subscribeRacePlayers(activeRoomCode, setPlayers);
    return () => { u1(); u2(); };
  }, [activeRoomCode, user, zh]);

  useEffect(() => {
    if (!room || room.status !== 'playing') return;
    if (seededRoomRef.current === room.roomCode) return;
    seededRoomRef.current = room.roomCode;
    const sz = sizeForDiff(room.difficulty);
    setRound(0);
    setBoard(createShuffledSliding(sz, roundSeed(room.seed, 0)));
    setScore(0);
    moveIndexRef.current = 0;
    lastSentAtRef.current = 0;
    claimSentRef.current = false;
    syncHaltedRef.current = false;
  }, [room]);

  useEffect(() => {
    if (!room || room.status !== 'playing' || !room.startedAt) return;
    const startMs = room.startedAt.toMillis();
    const tick = () => {
      const rem = Math.max(0, RACE_DURATION_MS - (Date.now() - startMs));
      remainingMsRef.current = rem;
      setRemainingMs(rem);
    };
    tick();
    const id = window.setInterval(tick, 250);
    return () => window.clearInterval(id);
  }, [room]);

  useEffect(() => {
    if (!room || room.status !== 'pending_outcome') { setPendingElapsedMs(0); return; }
    const startMs = room.updatedAt?.toMillis() ?? Date.now();
    const id = window.setInterval(() => setPendingElapsedMs(Math.max(0, Date.now() - startMs)), 1000);
    return () => window.clearInterval(id);
  }, [room]);

  useEffect(() => {
    if (!user || !room || room.status !== 'playing' || !room.startedAt || claimSentRef.current) return;
    if (remainingMs > 0) return;

    let cancelled = false;
    let retryId: number | null = null;
    const triggerClaim = async () => {
      if (cancelled || claimSentRef.current) return;
      claimSentRef.current = true;
      try {
        const latest = await fetchRacePlayers(room.roomCode);
        if (cancelled) return;
        const h = latest[room.hostId]?.score ?? 0;
        const g = latest[room.guestId]?.score ?? 0;
        const winnerId = h === g ? 'draw' : h > g ? room.hostId : room.guestId;
        await claimRaceTimeout(room.roomCode, user.uid, winnerId);
      } catch {
        if (cancelled) return;
        claimSentRef.current = false;
        retryId = window.setTimeout(() => { void triggerClaim(); }, 1500);
      }
    };

    if (room.hostId === user.uid) {
      void triggerClaim();
      return () => { cancelled = true; if (retryId !== null) window.clearTimeout(retryId); };
    }
    if (room.guestId === user.uid) {
      const elapsedMs = Date.now() - room.startedAt.toMillis();
      const delay = Math.max(0, RACE_DURATION_MS + 3000 - elapsedMs);
      const id = window.setTimeout(() => { void triggerClaim(); }, delay);
      return () => { cancelled = true; window.clearTimeout(id); if (retryId !== null) window.clearTimeout(retryId); };
    }
  }, [remainingMs, room, user]);

  const verifyPending = useCallback(async (target: RaceRoomDoc, attempt: number = 0) => {
    if (!user || target.status !== 'pending_outcome' || target.pendingClaimBy === user.uid) return;
    try {
      const [pm, allMoves] = await Promise.all([fetchRacePlayers(target.roomCode), fetchRaceMoves(target.roomCode)]);
      const hDoc = pm[target.hostId];
      const gDoc = pm[target.guestId];
      const expectedTotal = (hDoc?.moves ?? 0) + (gDoc?.moves ?? 0);
      const hStats = replaySliding15RaceMoves(target.seed, target.difficulty, allMoves, target.hostId);
      const gStats = replaySliding15RaceMoves(target.seed, target.difficulty, allMoves, target.guestId);
      const ok =
        allMoves.length >= expectedTotal &&
        hStats.valid && gStats.valid &&
        hStats.moves === (hDoc?.moves ?? 0) && gStats.moves === (gDoc?.moves ?? 0) &&
        hStats.score === (hDoc?.score ?? 0) && gStats.score === (gDoc?.score ?? 0);
      if (!ok && attempt === 0) { window.setTimeout(() => { void verifyPending(target, 1); }, 900); return; }
      const expected = hStats.score === gStats.score ? 'draw' : hStats.score > gStats.score ? target.hostId : target.guestId;
      if (ok && expected === target.pendingWinner) await confirmRaceOutcome(target.roomCode, expected);
      else await rejectRaceOutcome(target.roomCode);
    } catch {
      if (attempt === 0) window.setTimeout(() => { void verifyPending(target, 1); }, 900);
      else verifiedKeyRef.current = null;
    }
  }, [user]);

  useEffect(() => {
    if (!user || !room || room.status !== 'pending_outcome' || room.pendingClaimBy === user.uid) return;
    if (verifiedKeyRef.current === room.roomCode) return;
    verifiedKeyRef.current = room.roomCode;
    void verifyPending(room, 0);
  }, [room, user, verifyPending]);

  useEffect(() => {
    if (!user || !room || room.status !== 'completed') return;
    if (celebratedRef.current === room.roomCode) return;
    celebratedRef.current = room.roomCode;
    if (room.winnerId === user.uid) {
      playStageClear(muted);
      try { void confetti({ particleCount: 80, spread: 70, origin: { y: 0.6 } }); } catch {}
    } else if (room.winnerId !== 'draw' && room.winnerId !== 'void') playGameOver(muted);
  }, [muted, room, user]);

  const size = room ? sizeForDiff(room.difficulty) : sizeForDiff(difficulty);

  const handleTileTap = (idx: number) => {
    if (!user || !room || room.status !== 'playing' || syncHaltedRef.current || remainingMs <= 0 || moveIndexRef.current >= 300) return;
    const next = slideTileAt(board, size, idx);
    if (!next) return;
    unlockAudio();

    let nextScore = score + 5;
    let nextBoard = next;
    let nextRound = round;
    if (isSlidingSolved(next)) {
      nextScore += size === 3 ? 600 : size === 4 ? 1200 : 2000;
      nextRound = round + 1;
      nextBoard = createShuffledSliding(size, roundSeed(room.seed, nextRound));
      playStageClear(muted);
    } else {
      playSelect(muted);
    }
    setBoard(nextBoard);
    setRound(nextRound);
    setScore(nextScore);

    const roomCode = room.roomCode;
    const uid = user.uid;
    const payload = String(idx);
    const maxCombo = Math.min(50, nextRound);
    const startedAtMs = room.startedAt?.toMillis() ?? 0;
    syncChainRef.current = syncChainRef.current.then(async () => {
      if (syncHaltedRef.current || seededRoomRef.current !== roomCode || remainingMsRef.current <= 0 || moveIndexRef.current >= 300) return;
      const elapsed = Date.now() - Math.max(lastSentAtRef.current, startedAtMs);
      const waitMs = Math.max(0, MOVE_THROTTLE_MS - elapsed);
      if (waitMs > 0) await new Promise((res) => window.setTimeout(res, waitMs));
      if (syncHaltedRef.current || seededRoomRef.current !== roomCode) return;
      const nextIdx = moveIndexRef.current + 1;
      for (let attempt = 0; attempt < 2; attempt++) {
        try {
          await syncRaceMove(roomCode, uid, { score: nextScore, moves: nextIdx, maxCombo }, { moveIndex: nextIdx, payload });
          moveIndexRef.current = nextIdx;
          return;
        } catch (err) {
          if (attempt === 0) await new Promise((res) => window.setTimeout(res, 220));
          else { syncHaltedRef.current = true; throw err; }
        } finally {
          lastSentAtRef.current = Date.now();
        }
      }
    }).catch((err) => setErrorMsg(err instanceof Error ? err.message : String(err)));
  };

  const handleCreate = async () => {
    if (!user) return;
    setBusy(true); setErrorMsg(null);
    try {
      const code = await createRaceRoom(user, 'sliding15', difficulty);
      setActiveRoomCode(code); setJoinCode(code);
    } catch (err) { setErrorMsg(err instanceof Error ? err.message : String(err)); }
    finally { setBusy(false); }
  };

  const handleJoin = async () => {
    if (!user) return;
    const code = normalizeRoomCode(joinCode);
    if (code.length !== 6) return;
    setBusy(true); setErrorMsg(null);
    try {
      await joinRaceRoom(user, code, 'sliding15');
      setActiveRoomCode(code);
    } catch (err) { setErrorMsg(err instanceof Error ? err.message : String(err)); }
    finally { setBusy(false); }
  };

  const leaveRoom = async () => {
    if (room && user && room.status === 'waiting' && room.hostId === user.uid) {
      try { await cancelWaitingRaceRoom(room.roomCode, user.uid); } catch {}
    }
    setActiveRoomCode(null); setRoom(null); setPlayers({});
    seededRoomRef.current = null; clearRoomCodeFromUrl();
  };

  if (authLoading) return <div className="rounded-2xl border bg-white p-6 text-center text-sm font-bold text-amber-700">{zh ? '檢查登入中…' : 'Checking auth…'}</div>;
  if (!user) return <OnlineAuthCard language={language} user={user} authLoading={authLoading} />;

  const oppId = room ? (room.hostId === user.uid ? room.guestId : room.hostId) : '';
  const oppScore = oppId ? (players[oppId]?.score ?? 0) : 0;

  return (
    <div className="flex h-full min-h-0 flex-col gap-1.5 overflow-hidden">
      {errorMsg ? <div className="shrink-0 rounded-xl border border-rose-200 bg-rose-50 px-3 py-1 text-xs font-bold text-rose-700">{errorMsg}</div> : null}

      {!room ? (
        <div className="grid gap-3 rounded-2xl border border-amber-200 bg-white p-4 shadow-sm sm:grid-cols-2">
          <div className="flex flex-col gap-2">
            <h3 className="text-sm font-black text-slate-900">{zh ? '建立華容道 120 秒競速' : 'Create 120s 15-Puzzle Race'}</h3>
            <div className="flex gap-1.5">
              {(['easy', 'normal', 'hard'] as RaceDifficulty[]).map((d) => (
                <button key={d} type="button" onClick={() => setDifficulty(d)} className={`flex-1 rounded-lg py-1 text-xs font-extrabold ${difficulty === d ? 'bg-amber-600 text-white' : 'bg-slate-100 text-slate-600'}`}>
                  {d === 'easy' ? '3×3' : d === 'normal' ? '4×4' : '5×5'}
                </button>
              ))}
            </div>
            <button type="button" disabled={busy} onClick={() => { void handleCreate(); }} className="mt-auto inline-flex items-center justify-center gap-1 rounded-xl border-2 border-amber-800 bg-amber-600 px-3 py-2 text-xs font-black text-white disabled:opacity-50"><Wifi className="h-4 w-4" />{zh ? '開房競速' : 'Create Race'}</button>
          </div>
          <div className="flex flex-col gap-2 border-t pt-3 sm:border-l sm:border-t-0 sm:pl-3 sm:pt-0">
            <h3 className="text-sm font-black text-slate-900">{zh ? '加入好友房號' : 'Join Room'}</h3>
            <input value={joinCode} onChange={(e) => setJoinCode(normalizeRoomCode(e.target.value))} maxLength={6} placeholder="ABC234" className="rounded-xl border-2 border-slate-200 px-3 py-1.5 text-center font-mono text-base font-black tracking-widest uppercase" />
            <button type="button" disabled={busy || joinCode.length !== 6} onClick={() => { void handleJoin(); }} className="mt-auto inline-flex items-center justify-center gap-1 rounded-xl border-2 border-emerald-700 bg-emerald-500 px-3 py-2 text-xs font-black text-white disabled:opacity-50"><Users className="h-4 w-4" />{zh ? '加入競速' : 'Join Race'}</button>
          </div>
        </div>
      ) : room.status === 'waiting' ? (
        <div className="flex flex-col items-center gap-3 rounded-2xl border border-amber-200 bg-white p-5 text-center shadow-sm">
          <div className="text-xs font-bold text-slate-500">{zh ? '等待對手加入華容道競速…' : 'Waiting for opponent…'}</div>
          <div className="rounded-2xl bg-amber-50 px-5 py-2 font-mono text-2xl font-black tracking-[0.25em] text-amber-900 ring-2 ring-amber-200">{room.roomCode}</div>
          <div className="flex gap-2">
            <button type="button" onClick={() => { void navigator.clipboard.writeText(buildInviteUrl('/games/sliding15', room.roomCode)).then(() => { setCopied(true); window.setTimeout(() => setCopied(false), 1800); }); }} className="inline-flex items-center gap-1 rounded-xl bg-amber-600 px-3.5 py-2 text-xs font-extrabold text-white">{copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}{copied ? (zh ? '已複製！' : 'Copied!') : zh ? '複製連結' : 'Copy Link'}</button>
            <button type="button" onClick={() => { void leaveRoom(); }} className="rounded-xl bg-slate-100 px-3.5 py-2 text-xs font-extrabold text-slate-700">{zh ? '取消' : 'Cancel'}</button>
          </div>
        </div>
      ) : (
        <>
          <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 rounded-2xl border border-amber-200 bg-white px-3 py-1.5 text-xs font-black">
            <div className="flex items-center gap-3">
              <span className="text-amber-700">{zh ? '我' : 'You'}: {score}</span>
              <span className="text-rose-600">{zh ? '對手' : 'Opp'}: {oppScore}</span>
              <span className="rounded-lg bg-slate-100 px-2 py-0.5 tabular-nums text-slate-800">{Math.ceil(remainingMs / 1000)}s</span>
            </div>
            <div className="flex items-center gap-1.5">
              {room.status === 'playing' ? <button type="button" onClick={() => { void resignRaceRoom(user, room); }} className="inline-flex items-center gap-1 rounded-lg bg-rose-50 px-2 py-0.5 text-rose-700"><Flag className="h-3 w-3" />{zh ? '棄權' : 'Resign'}</button> : null}
              {room.status === 'pending_outcome' && pendingElapsedMs > 15000 ? <button type="button" onClick={() => { void voidRaceTimeoutRoom(room.roomCode); }} className="rounded-lg bg-amber-100 px-2 py-0.5 text-amber-900">{zh ? '作廢逾時' : 'Void'}</button> : null}
              <button type="button" onClick={() => { void leaveRoom(); }} className="rounded-lg bg-slate-100 px-2 py-0.5 text-slate-700">{zh ? '離開' : 'Leave'}</button>
            </div>
          </div>

          <div ref={arenaRef} className="relative flex min-h-0 flex-1 items-center justify-center overflow-hidden">
            <div
              className="grid gap-1.5 rounded-2xl border-4 border-amber-800 bg-amber-900 p-2 shadow-xl touch-none select-none"
              style={{ width: boardPx, height: boardPx, gridTemplateColumns: `repeat(${size}, 1fr)` }}
              onPointerDown={(e) => {
                (e.currentTarget as HTMLDivElement).dataset.sx = String(e.clientX);
                (e.currentTarget as HTMLDivElement).dataset.sy = String(e.clientY);
              }}
              onPointerUp={(e) => {
                const sx = Number((e.currentTarget as HTMLDivElement).dataset.sx);
                const sy = Number((e.currentTarget as HTMLDivElement).dataset.sy);
                delete (e.currentTarget as HTMLDivElement).dataset.sx;
                delete (e.currentTarget as HTMLDivElement).dataset.sy;
                if (!Number.isFinite(sx) || !Number.isFinite(sy) || room.status !== 'playing') return;
                const dx = e.clientX - sx;
                const dy = e.clientY - sy;
                if (Math.max(Math.abs(dx), Math.abs(dy)) < 22) return;
                const blank = board.indexOf(0);
                const br = Math.floor(blank / size);
                const bc = blank % size;
                let target = -1;
                if (Math.abs(dx) > Math.abs(dy)) {
                  if (dx < 0 && bc + 1 < size) target = br * size + (bc + 1);
                  else if (dx > 0 && bc - 1 >= 0) target = br * size + (bc - 1);
                } else {
                  if (dy < 0 && br + 1 < size) target = (br + 1) * size + bc;
                  else if (dy > 0 && br - 1 >= 0) target = (br - 1) * size + bc;
                }
                if (target >= 0) handleTileTap(target);
              }}
            >
              {board.map((val, i) => (
                <button
                  key={i}
                  type="button"
                  disabled={val === 0 || room.status !== 'playing'}
                  onClick={() => handleTileTap(i)}
                  className={
                    val === 0
                      ? 'rounded-xl bg-amber-950/50'
                      : val === i + 1
                        ? 'flex items-center justify-center rounded-xl border-2 border-emerald-400 bg-emerald-100 text-xl font-black text-emerald-900 shadow-sm sm:text-2xl'
                        : 'flex items-center justify-center rounded-xl border-2 border-amber-300 bg-amber-100 text-xl font-black text-amber-950 shadow-sm hover:bg-amber-200 sm:text-2xl'
                  }
                >
                  {val || ''}
                </button>
              ))}
            </div>
            {room.status === 'completed' ? (
              <div className="pointer-events-none absolute inset-0 z-20 flex items-center justify-center p-2">
                <div className="pointer-events-auto flex items-center gap-3 rounded-2xl border-2 border-amber-300 bg-amber-50/95 px-4 py-2.5 text-sm font-black text-amber-950 shadow-xl">
                  <Trophy className="h-5 w-5 text-amber-500" />
                  <span>{room.winnerId === 'void' ? (zh ? '作廢' : 'Voided') : room.winnerId === 'draw' ? (zh ? '平手！' : 'Draw!') : room.winnerId === user.uid ? (zh ? '恭喜獲勝！' : 'You Won!') : zh ? '對手獲勝' : 'Opponent Won'}</span>
                  <button type="button" onClick={() => { void leaveRoom(); }} className="rounded-xl bg-amber-600 px-3 py-1 text-xs text-white">{zh ? '回大廳' : 'Lobby'}</button>
                </div>
              </div>
            ) : null}
          </div>
        </>
      )}
    </div>
  );
}

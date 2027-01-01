import { useCallback, useEffect, useRef, useState } from 'react';
import confetti from 'canvas-confetti';
import { onAuthStateChanged, type User } from 'firebase/auth';
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  Check,
  ChevronDown,
  Copy,
  Flag,
  Plus,
  RotateCw,
  Square,
  Timer,
  Trophy,
  Users,
  Wifi,
} from 'lucide-react';
import { playGameOver, playMatch, playSelect, playStageClear, unlockAudio } from '../../../platform/audio';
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
  type RacePlayerDoc,
  type RaceRoomDoc,
} from '../../../platform/online/raceRoomService';
import { buildInviteUrl, isValidRoomCode, normalizeRoomCode, readRoomCodeFromUrl } from '../../../platform/online/roomCode';
import { createSeededRng } from '../../../platform/rng';
import type { Language } from '../../../platform/types';
import {
  PIECE_COLORS,
  TETRIS_COLS,
  TETRIS_GRAVITY_MS,
  TETRIS_ROWS,
  applyHold,
  canPlacePiece,
  createInitialTetrisState,
  formatTetrisPayload,
  getGhostRow,
  getPieceCells,
  lockCurrentPiece,
  replayTetrisMoves,
  tryRotatePiece,
  type TetrisState,
} from '../engine/tetris';

const RACE_DURATION_MS = 120_000;
const LOCK_THROTTLE_MS = 200;

export function TetrisOnlineView({ language, muted }: { language: Language; muted: boolean }) {
  const zh = language === 'zhTW';
  const [user, setUser] = useState<User | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [difficulty, setDifficulty] = useState<RaceDifficulty>('normal');
  const [joinCode, setJoinCode] = useState(() => readRoomCodeFromUrl() ?? '');
  const [activeRoomCode, setActiveRoomCode] = useState<string | null>(null);
  const [room, setRoom] = useState<RaceRoomDoc | null>(null);
  const [players, setPlayers] = useState<Record<string, RacePlayerDoc>>({});
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [remainingMs, setRemainingMs] = useState(RACE_DURATION_MS);
  const [pendingElapsedMs, setPendingElapsedMs] = useState(0);
  const [state, setState] = useState<TetrisState | null>(null);

  const stateRef = useRef<TetrisState | null>(null);
  const rngRef = useRef<(() => number) | null>(null);
  const holdFlagRef = useRef(false);
  const moveIndexRef = useRef(0);
  const lastLockSentAtRef = useRef(0);
  const seededRoomRef = useRef<string | null>(null);
  const claimSentRef = useRef(false);
  const verifiedKeyRef = useRef<string | null>(null);
  const celebratedRef = useRef<string | null>(null);
  const syncChainRef = useRef<Promise<void>>(Promise.resolve());
  const syncHaltedRef = useRef(false);
  const remainingMsRef = useRef(RACE_DURATION_MS);

  const { ref: arenaRef, size: arenaSize } = useContainerSize<HTMLDivElement>(320, 380);
  const cellPx = Math.max(11, Math.min(22, Math.floor(Math.min((arenaSize.width - 12) / TETRIS_COLS, (arenaSize.height - 8) / TETRIS_ROWS))));

  useEffect(() => onAuthStateChanged(auth, (u) => { setUser(u); setAuthLoading(false); }), []);

  useEffect(() => {
    if (!user || !activeRoomCode) return;
    const u1 = subscribeRaceRoom(
      activeRoomCode,
      (next) => {
        setRoom(next);
        if (!next) { setActiveRoomCode(null); setErrorMsg(zh ? '房間已關閉。' : 'Room closed.'); }
      },
      (err) => setErrorMsg(err instanceof Error ? err.message : String(err)),
    );
    const u2 = subscribeRacePlayers(activeRoomCode, setPlayers);
    return () => { u1(); u2(); };
  }, [activeRoomCode, user, zh]);

  useEffect(() => {
    if (!room || room.status !== 'playing') return;
    if (seededRoomRef.current === room.roomCode) return;
    seededRoomRef.current = room.roomCode;
    const rng = createSeededRng(room.seed);
    rngRef.current = rng;
    holdFlagRef.current = false;
    moveIndexRef.current = 0;
    lastLockSentAtRef.current = 0;
    claimSentRef.current = false;
    syncHaltedRef.current = false;
    const initial = createInitialTetrisState(rng);
    stateRef.current = initial;
    setState(initial);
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

  const queueSync = useCallback((nextState: TetrisState, usedHold: boolean, rot: number, col: number, row: number) => {
    if (!user || !room || room.status !== 'playing') return;
    if (syncHaltedRef.current || moveIndexRef.current >= 300) return;
    const payload = formatTetrisPayload(usedHold, rot, col, row);
    const roomCode = room.roomCode;
    const uid = user.uid;
    const maxCombo = Math.min(50, nextState.maxCombo);
    const score = nextState.score;
    const startedAtMs = room.startedAt?.toMillis() ?? 0;
    syncChainRef.current = syncChainRef.current.then(async () => {
      if (
        syncHaltedRef.current ||
        seededRoomRef.current !== roomCode ||
        remainingMsRef.current <= 0 ||
        moveIndexRef.current >= 300
      ) {
        return;
      }
      const baseRef = Math.max(lastLockSentAtRef.current, startedAtMs);
      const elapsed = Date.now() - baseRef;
      const waitMs = Math.max(0, LOCK_THROTTLE_MS - elapsed);
      if (waitMs > 0) await new Promise((r) => window.setTimeout(r, waitMs));
      if (syncHaltedRef.current || seededRoomRef.current !== roomCode) return;
      const nextIdx = moveIndexRef.current + 1;
      for (let attempt = 0; attempt < 2; attempt++) {
        try {
          await syncRaceMove(
            roomCode,
            uid,
            { score, moves: nextIdx, maxCombo },
            { moveIndex: nextIdx, payload },
          );
          moveIndexRef.current = nextIdx;
          return;
        } catch (err) {
          if (attempt === 0) {
            await new Promise((r) => window.setTimeout(r, 220));
          } else {
            syncHaltedRef.current = true;
            throw err;
          }
        } finally {
          lastLockSentAtRef.current = Date.now();
        }
      }
    }).catch((err) => {
      setErrorMsg(err instanceof Error ? err.message : String(err));
    });
  }, [room, user]);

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
        const hScore = latest[room.hostId]?.score ?? 0;
        const gScore = latest[room.guestId]?.score ?? 0;
        const winnerId = hScore === gScore ? 'draw' : hScore > gScore ? room.hostId : room.guestId;
        await claimRaceTimeout(room.roomCode, user.uid, winnerId);
      } catch {
        if (cancelled) return;
        claimSentRef.current = false;
        retryId = window.setTimeout(() => { void triggerClaim(); }, 1500);
      }
    };

    if (room.hostId === user.uid) {
      void triggerClaim();
      return () => {
        cancelled = true;
        if (retryId !== null) window.clearTimeout(retryId);
      };
    }
    if (room.guestId === user.uid) {
      const elapsedMs = Date.now() - room.startedAt.toMillis();
      const delay = Math.max(0, RACE_DURATION_MS + 3000 - elapsedMs);
      const id = window.setTimeout(() => { void triggerClaim(); }, delay);
      return () => {
        cancelled = true;
        window.clearTimeout(id);
        if (retryId !== null) window.clearTimeout(retryId);
      };
    }
  }, [remainingMs, room, user]);

  const verifyPending = useCallback(async (target: RaceRoomDoc, attempt: number = 0) => {
    if (!user || target.status !== 'pending_outcome' || target.pendingClaimBy === user.uid) return;
    try {
      const [playerMap, allMoves] = await Promise.all([fetchRacePlayers(target.roomCode), fetchRaceMoves(target.roomCode)]);
      const hDoc = playerMap[target.hostId];
      const gDoc = playerMap[target.guestId];
      const expectedTotal = (hDoc?.moves ?? 0) + (gDoc?.moves ?? 0);
      const hStats = replayTetrisMoves(target.seed, allMoves, target.hostId);
      const gStats = replayTetrisMoves(target.seed, allMoves, target.guestId);
      const match =
        allMoves.length >= expectedTotal &&
        hStats.valid && gStats.valid &&
        hStats.moves === (hDoc?.moves ?? 0) && gStats.moves === (gDoc?.moves ?? 0) &&
        hStats.score === (hDoc?.score ?? 0) && gStats.score === (gDoc?.score ?? 0);
      if (!match && attempt === 0) {
        window.setTimeout(() => { void verifyPending(target, 1); }, 900);
        return;
      }
      const expected = hStats.score === gStats.score ? 'draw' : hStats.score > gStats.score ? target.hostId : target.guestId;
      if (match && expected === target.pendingWinner) await confirmRaceOutcome(target.roomCode, expected);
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

  const applyAndLock = useCallback((row: number) => {
    const prev = stateRef.current;
    if (!prev || prev.gameOver || room?.status !== 'playing' || !rngRef.current || moveIndexRef.current >= 300) return;
    const lockedPiece = { ...prev.current, row };
    const next = lockCurrentPiece(prev, lockedPiece, rngRef.current);
    const usedHold = holdFlagRef.current;
    holdFlagRef.current = false;
    stateRef.current = next;
    setState(next);
    queueSync(next, usedHold, lockedPiece.rot, lockedPiece.col, lockedPiece.row);
    if (next.lines > prev.lines) playMatch(Math.min(next.combo, 6), muted);
    else playSelect(muted);
  }, [muted, queueSync, room?.status]);

  const moveX = useCallback((dc: -1 | 1) => {
    const prev = stateRef.current;
    if (!prev || prev.gameOver || room?.status !== 'playing') return;
    if (!canPlacePiece(prev.board, prev.current.type, prev.current.rot, prev.current.row, prev.current.col + dc)) return;
    const next = { ...prev, current: { ...prev.current, col: prev.current.col + dc } };
    stateRef.current = next;
    setState(next);
  }, [room?.status]);

  const rotate = useCallback((dir: 1 | -1) => {
    const prev = stateRef.current;
    if (!prev || prev.gameOver || room?.status !== 'playing') return;
    const rot = tryRotatePiece(prev.board, prev.current, dir);
    if (!rot) return;
    const next = { ...prev, current: rot };
    stateRef.current = next;
    setState(next);
  }, [room?.status]);

  const softDrop = useCallback(() => {
    const prev = stateRef.current;
    if (!prev || prev.gameOver || room?.status !== 'playing') return;
    if (canPlacePiece(prev.board, prev.current.type, prev.current.rot, prev.current.row + 1, prev.current.col)) {
      const next = { ...prev, current: { ...prev.current, row: prev.current.row + 1 } };
      stateRef.current = next;
      setState(next);
      return;
    }
    applyAndLock(prev.current.row);
  }, [applyAndLock, room?.status]);

  const hardDrop = useCallback(() => {
    unlockAudio();
    const prev = stateRef.current;
    if (!prev || prev.gameOver || room?.status !== 'playing') return;
    applyAndLock(getGhostRow(prev.board, prev.current));
  }, [applyAndLock, room?.status]);

  const holdPiece = useCallback(() => {
    unlockAudio();
    const prev = stateRef.current;
    if (!prev || prev.gameOver || prev.holdUsed || !rngRef.current || room?.status !== 'playing') return;
    holdFlagRef.current = true;
    const next = applyHold(prev, rngRef.current);
    stateRef.current = next;
    setState(next);
  }, [room?.status]);

  useEffect(() => {
    if (!room || room.status !== 'playing' || !state || state.gameOver) return;
    const baseMs = TETRIS_GRAVITY_MS[room.difficulty];
    const id = window.setInterval(() => softDrop(), Math.max(120, baseMs - (state.level - 1) * 40));
    return () => window.clearInterval(id);
  }, [room, softDrop, state?.gameOver, state?.level]);

  useEffect(() => {
    if (!room || room.status !== 'playing') return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft' || e.key === 'a') { e.preventDefault(); moveX(-1); }
      else if (e.key === 'ArrowRight' || e.key === 'd') { e.preventDefault(); moveX(1); }
      else if (e.key === 'ArrowDown' || e.key === 's') { e.preventDefault(); softDrop(); }
      else if (e.key === 'ArrowUp' || e.key === 'w') { e.preventDefault(); rotate(1); }
      else if (e.key === ' ') { e.preventDefault(); hardDrop(); }
      else if (e.key === 'c' || e.key === 'Shift') { e.preventDefault(); holdPiece(); }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [hardDrop, holdPiece, moveX, room, rotate, softDrop]);

  const handleCreate = async () => {
    if (!user) return;
    setBusy(true); setErrorMsg(null);
    try {
      const code = await createRaceRoom(user, 'tetris', difficulty);
      setActiveRoomCode(code); setJoinCode(code);
    } catch (err) { setErrorMsg(err instanceof Error ? err.message : String(err)); }
    finally { setBusy(false); }
  };

  const handleJoin = async () => {
    if (!user) return;
    const norm = normalizeRoomCode(joinCode);
    if (!isValidRoomCode(norm)) { setErrorMsg(zh ? '請輸入 6 碼房號。' : 'Invalid code.'); return; }
    setBusy(true); setErrorMsg(null);
    try {
      const res = await joinRaceRoom(user, norm, 'tetris');
      if (!res.ok || !res.roomCode) setErrorMsg(zh ? '無法加入房間。' : 'Could not join.');
      else setActiveRoomCode(res.roomCode);
    } catch (err) { setErrorMsg(err instanceof Error ? err.message : String(err)); }
    finally { setBusy(false); }
  };

  const leaveRoom = async () => {
    if (room && user && room.status === 'waiting' && room.hostId === user.uid) {
      try { await cancelWaitingRaceRoom(room.roomCode, user.uid); } catch {}
    }
    setActiveRoomCode(null); setRoom(null); stateRef.current = null; setState(null); seededRoomRef.current = null; verifiedKeyRef.current = null;
  };

  const oppUid = room && user ? (room.hostId === user.uid ? room.guestId : room.hostId) : '';
  const oppScore = oppUid ? (players[oppUid]?.score ?? 0) : 0;
  const myScore = state?.score ?? 0;

  return (
    <div className="flex h-full min-h-0 flex-col gap-1.5 overflow-hidden">
      <div className="shrink-0">
        <OnlineAuthCard language={language} user={user} authLoading={authLoading} compact />
      </div>
      {errorMsg ? <div className="shrink-0 rounded-xl border border-rose-200 bg-rose-50 px-3 py-1 text-xs font-bold text-rose-700">{errorMsg}</div> : null}

      {user && !activeRoomCode ? (
        <div className="grid shrink-0 gap-2 sm:grid-cols-2">
          <section className="flex flex-col gap-2 rounded-2xl border-2 border-cyan-200 bg-white p-3 shadow-sm">
            <div className="flex items-center gap-2 text-cyan-800"><Plus className="h-4 w-4" /><h3 className="text-sm font-black">{zh ? '建立俄羅斯方塊競速' : 'Create Tetris Race'}</h3></div>
            <p className="text-[11px] font-semibold text-slate-500">{zh ? '120 秒同種子休閒親友賽（種子公開於房間內）' : '120s seeded casual friend race (room seed visible in client).'}</p>
            <div className="flex gap-1.5">
              {(['easy', 'normal', 'hard'] as RaceDifficulty[]).map((d) => (
                <button key={d} type="button" onClick={() => setDifficulty(d)} className={`rounded-lg px-2.5 py-1 text-xs font-bold ${difficulty === d ? 'bg-cyan-600 text-white' : 'bg-slate-100 text-slate-700'}`}>
                  {d === 'easy' ? (zh ? '簡' : 'E') : d === 'normal' ? (zh ? '普' : 'M') : zh ? '難' : 'H'}
                </button>
              ))}
            </div>
            <button type="button" disabled={busy} onClick={() => { void handleCreate(); }} className="mt-auto inline-flex items-center justify-center gap-1 rounded-xl border-2 border-cyan-800 bg-cyan-600 px-3 py-2 text-xs font-black text-white disabled:opacity-50"><Wifi className="h-4 w-4" />{zh ? '開房競速' : 'Create Race'}</button>
          </section>
          <section className="flex flex-col gap-2 rounded-2xl border-2 border-emerald-200 bg-white p-3 shadow-sm">
            <div className="flex items-center gap-2 text-emerald-800"><Users className="h-4 w-4" /><h3 className="text-sm font-black">{zh ? '輸入房號加入' : 'Join by Code'}</h3></div>
            <input type="text" value={joinCode} onChange={(e) => setJoinCode(normalizeRoomCode(e.target.value))} placeholder="AB3K9Q" maxLength={6} className="w-full rounded-xl border-2 border-slate-200 bg-slate-50 px-3 py-1.5 text-center font-mono text-xl font-black tracking-[0.3em] uppercase" />
            <button type="button" disabled={busy || joinCode.length !== 6} onClick={() => { void handleJoin(); }} className="mt-auto inline-flex items-center justify-center gap-1 rounded-xl border-2 border-emerald-700 bg-emerald-500 px-3 py-2 text-xs font-black text-white disabled:opacity-50"><Users className="h-4 w-4" />{zh ? '加入競速' : 'Join Race'}</button>
          </section>
        </div>
      ) : null}

      {user && room?.status === 'waiting' ? (
        <section className="flex shrink-0 flex-col items-center gap-3 rounded-2xl border-2 border-cyan-300 bg-white p-5 text-center shadow-sm">
          <div className="font-mono text-4xl font-black tracking-[0.35em] text-cyan-700">{room.roomCode}</div>
          <div className="flex gap-2">
            <button type="button" onClick={() => { void navigator.clipboard.writeText(buildInviteUrl('/games/tetris', room.roomCode)).then(() => { setCopied(true); window.setTimeout(() => setCopied(false), 1800); }); }} className="inline-flex items-center gap-1 rounded-xl bg-sky-600 px-3.5 py-2 text-xs font-extrabold text-white">{copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}{copied ? (zh ? '已複製！' : 'Copied!') : zh ? '複製連結' : 'Copy Link'}</button>
            <button type="button" onClick={() => { void leaveRoom(); }} className="rounded-xl bg-slate-100 px-3.5 py-2 text-xs font-extrabold text-slate-700">{zh ? '取消' : 'Cancel'}</button>
          </div>
        </section>
      ) : null}

      {user && room && room.status !== 'waiting' && state ? (
        <div className="relative flex min-h-0 flex-1 flex-col gap-1 overflow-hidden">
          <section className="flex shrink-0 flex-wrap items-center justify-between gap-1.5 rounded-xl border border-cyan-200 bg-white px-2.5 py-1.5 text-xs font-black">
            <span className="inline-flex items-center gap-1 text-cyan-800"><Timer className="h-3.5 w-3.5" />{Math.ceil(remainingMs / 1000)}s</span>
            <span className="text-sky-700">{zh ? `我 ${myScore}` : `Me ${myScore}`}</span>
            <span className="text-rose-600">{zh ? `對手 ${oppScore}` : `Opp ${oppScore}`}</span>
            <div className="flex gap-1">
              {room.status === 'playing' ? <button type="button" onClick={() => { void resignRaceRoom(user, room); }} className="inline-flex items-center gap-1 rounded-lg bg-rose-50 px-2 py-0.5 text-rose-700"><Flag className="h-3 w-3" />{zh ? '棄權' : 'Resign'}</button> : null}
              {room.status === 'pending_outcome' && pendingElapsedMs > 15000 ? <button type="button" onClick={() => { void voidRaceTimeoutRoom(room.roomCode); }} className="rounded-lg bg-amber-100 px-2 py-0.5 text-amber-900">{zh ? '作廢逾時' : 'Void'}</button> : null}
              <button type="button" onClick={() => { void leaveRoom(); }} className="rounded-lg bg-slate-100 px-2 py-0.5 text-slate-700">{zh ? '離開' : 'Leave'}</button>
            </div>
          </section>

          <div ref={arenaRef} className="relative flex min-h-0 flex-1 items-center justify-center overflow-hidden">
            <div
              className="overflow-hidden rounded-2xl border-4 border-slate-700 bg-slate-950 shadow-xl touch-none select-none"
              data-testid="tetris-online-board"
              onPointerDown={(e) => {
                e.currentTarget.setPointerCapture?.(e.pointerId);
                const el = e.currentTarget as HTMLDivElement;
                el.dataset.sx = String(e.clientX);
                el.dataset.sy = String(e.clientY);
                el.dataset.lx = String(e.clientX);
                el.dataset.ly = String(e.clientY);
                el.dataset.st = String(Date.now());
                el.dataset.acted = '0';
              }}
              onPointerMove={(e) => {
                const el = e.currentTarget as HTMLDivElement;
                if (!el.dataset.lx || !el.dataset.ly) return;
                const step = Math.max(18, cellPx);
                let lx = Number(el.dataset.lx);
                let ly = Number(el.dataset.ly);
                while (e.clientX - lx >= step) { moveX(1); lx += step; el.dataset.acted = '1'; }
                while (lx - e.clientX >= step) { moveX(-1); lx -= step; el.dataset.acted = '1'; }
                while (e.clientY - ly >= step + 4) { softDrop(); ly += step + 4; el.dataset.acted = '1'; }
                el.dataset.lx = String(lx);
                el.dataset.ly = String(ly);
              }}
              onPointerUp={(e) => {
                const el = e.currentTarget as HTMLDivElement;
                const sx = Number(el.dataset.sx);
                const sy = Number(el.dataset.sy);
                const st = Number(el.dataset.st);
                const acted = el.dataset.acted === '1';
                delete el.dataset.sx; delete el.dataset.sy; delete el.dataset.lx; delete el.dataset.ly; delete el.dataset.st; delete el.dataset.acted;
                if (!Number.isFinite(sx) || !Number.isFinite(sy)) return;
                const dx = e.clientX - sx;
                const dy = e.clientY - sy;
                const dt = Date.now() - st;
                if (dy > 56 && dt < 230 && Math.abs(dx) < 40) { hardDrop(); return; }
                if (!acted && dy < -40 && Math.abs(dy) > Math.abs(dx) * 1.4) { holdPiece(); return; }
                if (!acted && Math.hypot(dx, dy) < 14) { rotate(1); }
              }}
              onPointerCancel={(e) => {
                const el = e.currentTarget as HTMLDivElement;
                delete el.dataset.sx; delete el.dataset.sy; delete el.dataset.lx; delete el.dataset.ly; delete el.dataset.st; delete el.dataset.acted;
              }}
            >
              <div className="grid" style={{ gridTemplateColumns: `repeat(${TETRIS_COLS}, ${cellPx}px)`, gridTemplateRows: `repeat(${TETRIS_ROWS}, ${cellPx}px)` }}>
                {state.board.map((row, r) => row.map((val, c) => {
                  const key = `${r},${c}`;
                  const act = getPieceCells(state.current.type, state.current.rot, state.current.row, state.current.col).some(([ar, ac]) => ar === r && ac === c);
                  const pt = act ? state.current.type : val;
                  const col = pt ? PIECE_COLORS[pt] : null;
                  return <div key={key} style={{ width: cellPx, height: cellPx, backgroundColor: col ? col.fill : 'rgba(15,23,42,0.9)', borderColor: col ? col.border : 'rgba(51,65,85,0.45)' }} className="border" />;
                }))}
              </div>
            </div>

            {room.status === 'completed' ? (
              <div className="pointer-events-none absolute inset-0 z-20 flex items-center justify-center p-3">
                <div className="pointer-events-auto flex flex-wrap items-center gap-2 rounded-2xl border-2 border-amber-300 bg-amber-50/95 px-4 py-3 text-sm font-black text-amber-950 shadow-xl">
                  <Trophy className="h-5 w-5 text-amber-500" />
                  <span>{room.winnerId === 'void' ? (zh ? '對局作廢' : 'Voided') : room.winnerId === 'draw' ? (zh ? '平手！' : 'Draw!') : room.winnerId === user.uid ? (zh ? '恭喜獲勝！' : 'You Won!') : zh ? '對手獲勝' : 'Opponent Won'}</span>
                  <button type="button" onClick={() => { void leaveRoom(); }} className="rounded-xl bg-cyan-600 px-3 py-1 text-xs text-white">{zh ? '回大廳' : 'Lobby'}</button>
                </div>
              </div>
            ) : null}
          </div>

          <div className="grid shrink-0 grid-cols-6 gap-1 px-1 pb-0.5 sm:mx-auto sm:w-full sm:max-w-md">
            <button type="button" onClick={() => moveX(-1)} className="flex h-9 items-center justify-center rounded-xl border-2 border-slate-300 bg-white"><ArrowLeft className="h-4 w-4" /></button>
            <button type="button" onClick={() => moveX(1)} className="flex h-9 items-center justify-center rounded-xl border-2 border-slate-300 bg-white"><ArrowRight className="h-4 w-4" /></button>
            <button type="button" onClick={() => softDrop()} className="flex h-9 items-center justify-center rounded-xl border-2 border-slate-300 bg-white"><ChevronDown className="h-4 w-4" /></button>
            <button type="button" onClick={() => rotate(1)} className="flex h-9 items-center justify-center rounded-xl border-2 border-cyan-400 bg-cyan-50"><RotateCw className="h-4 w-4" /></button>
            <button type="button" onClick={hardDrop} className="flex h-9 items-center justify-center rounded-xl border-2 border-amber-500 bg-amber-400"><ArrowDown className="h-4 w-4" /></button>
            <button type="button" onClick={holdPiece} disabled={state.holdUsed} className="flex h-9 items-center justify-center rounded-xl border-2 border-violet-300 bg-violet-50 text-[10px] font-black disabled:opacity-40"><Square className="h-3 w-3" />H</button>
          </div>
        </div>
      ) : null}
    </div>
  );
}
export default TetrisOnlineView;

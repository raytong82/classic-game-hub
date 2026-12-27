import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import confetti from 'canvas-confetti';
import { onAuthStateChanged, type User } from 'firebase/auth';
import { Check, Copy, Flag, Infinity as InfinityIcon, Plus, Trophy, Users, Wifi } from 'lucide-react';
import { playGameOver, playSelect, playStageClear, unlockAudio } from '../../../platform/audio';
import { OnlineAuthCard } from '../../../platform/online/OnlineAuthCard';
import {
  cancelWaitingBoardRoom,
  confirmBoardOutcome,
  createBoardRoom,
  disputeBoardRoom,
  fetchBoardMoves,
  joinBoardRoom,
  rejectBoardOutcome,
  resignBoardRoom,
  submitBoardTurn,
  subscribeBoardRoom,
  type BoardRoomDoc,
  type BoardSidePref,
} from '../../../platform/online/boardRoomService';
import { auth } from '../../../platform/online/firebaseClient';
import { buildInviteUrl, isValidRoomCode, normalizeRoomCode, readRoomCodeFromUrl } from '../../../platform/online/roomCode';
import type { Language } from '../../../platform/types';
import {
  applyTttMove,
  checkTttWinner,
  createTttState,
  decodeTttState,
  encodeTttState,
  getExpiringCell,
  replayTttMoves,
  type TttVariant,
} from '../engine/tictactoe';

export function TicTacToeOnlineView({
  language,
  muted,
  initialVariant = 'infinity',
}: {
  language: Language;
  muted: boolean;
  initialVariant?: TttVariant;
}) {
  const zh = language === 'zhTW';
  const [user, setUser] = useState<User | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [variant, setVariant] = useState<TttVariant>(initialVariant);
  const [sidePref, setSidePref] = useState<BoardSidePref>('random');
  const [joinCode, setJoinCode] = useState(() => readRoomCodeFromUrl() ?? '');
  const [activeRoomCode, setActiveRoomCode] = useState<string | null>(null);
  const [room, setRoom] = useState<BoardRoomDoc | null>(null);
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [liveVerifyPending, setLiveVerifyPending] = useState(false);

  const celebratedRef = useRef<string | null>(null);
  const verifiedKeyRef = useRef<string | null>(null);
  const liveVerifiedTurnRef = useRef(-1);

  useEffect(() => onAuthStateChanged(auth, (u) => { setUser(u); setAuthLoading(false); }), []);

  useEffect(() => {
    if (!user || !activeRoomCode) return;
    return subscribeBoardRoom(
      activeRoomCode,
      (next) => {
        setRoom(next);
        if (!next) {
          setActiveRoomCode(null);
          setErrorMsg(zh ? '房間已關閉。' : 'Room closed.');
        }
      },
      (err) => setErrorMsg(err instanceof Error ? err.message : String(err)),
    );
  }, [activeRoomCode, user, zh]);

  const roomVariant: TttVariant = room?.variant === 'infinity' ? 'infinity' : 'classic';
  const state = useMemo(() => (room ? decodeTttState(room.boardState, roomVariant) : null), [room, roomVariant]);
  const winResult = useMemo(() => (state ? checkTttWinner(state) : null), [state]);
  const winSet = useMemo(() => new Set(winResult?.line ?? []), [winResult]);
  const activePlayer: 1 | 2 = room?.turn === 'p2' ? 2 : 1;
  const expiringIdx = useMemo(() => (state && room?.status === 'active' ? getExpiringCell(state, activePlayer) : null), [activePlayer, room?.status, state]);

  const isMyTurn = Boolean(
    user && room && room.status === 'active' &&
    ((room.turn === 'p1' && room.p1Id === user.uid) || (room.turn === 'p2' && room.p2Id === user.uid)),
  );

  const verifyPendingOutcome = useCallback(async (target: BoardRoomDoc, attempt: number = 0) => {
    if (!user || target.status !== 'pending_outcome' || target.pendingClaimBy === user.uid) return;
    try {
      const moves = await fetchBoardMoves(target.roomCode);
      if (moves.length !== target.turnCount && attempt === 0) {
        window.setTimeout(() => { void verifyPendingOutcome(target, 1); }, 900);
        return;
      }
      const v: TttVariant = target.variant === 'infinity' ? 'infinity' : 'classic';
      const res = replayTttMoves(v, moves, target.p1Id, target.p2Id);
      const expectedWinner = res.winner === 'draw' ? 'draw' : res.winner === 1 ? target.p1Id : res.winner === 2 ? target.p2Id : '';
      const expectedReason = res.winner === 'draw' ? 'draw' : 'win';
      if (
        res.valid &&
        encodeTttState(res.state) === target.boardState &&
        res.winner !== null &&
        expectedWinner === target.pendingWinner &&
        expectedReason === target.pendingEndReason
      ) {
        await confirmBoardOutcome(target.roomCode, target.pendingWinner, target.pendingEndReason);
      } else {
        await rejectBoardOutcome(target.roomCode);
      }
    } catch {
      if (attempt === 0) window.setTimeout(() => { void verifyPendingOutcome(target, 1); }, 900);
      else verifiedKeyRef.current = null;
    }
  }, [user]);

  useEffect(() => {
    if (!user || !room || room.status !== 'pending_outcome' || room.pendingClaimBy === user.uid) return;
    const key = `${room.roomCode}-${room.turnCount}`;
    if (verifiedKeyRef.current === key) return;
    verifiedKeyRef.current = key;
    void verifyPendingOutcome(room, 0);
  }, [room, user, verifyPendingOutcome]);

  useEffect(() => {
    if (!user || !room || room.status !== 'active' || room.turnCount === 0) return;
    if (room.lastMoveBy === user.uid || liveVerifiedTurnRef.current === room.turnCount) return;
    liveVerifiedTurnRef.current = room.turnCount;
    setLiveVerifyPending(true);
    const run = async (attempt: number) => {
      try {
        const moves = await fetchBoardMoves(room.roomCode);
        if (moves.length !== room.turnCount && attempt === 0) {
          window.setTimeout(() => { void run(1); }, 800);
          return;
        }
        const v: TttVariant = room.variant === 'infinity' ? 'infinity' : 'classic';
        const res = replayTttMoves(v, moves, room.p1Id, room.p2Id);
        if (!res.valid || encodeTttState(res.state) !== room.boardState || res.winner !== null) {
          await disputeBoardRoom(room.roomCode);
        }
      } catch {
        // retry silently
      } finally {
        setLiveVerifyPending(false);
      }
    };
    void run(0);
  }, [room, user]);

  useEffect(() => {
    if (!user || !room || room.status !== 'completed') return;
    if (celebratedRef.current === room.roomCode) return;
    celebratedRef.current = room.roomCode;
    if (room.winner === user.uid) {
      playStageClear(muted);
      try { void confetti({ particleCount: 80, spread: 70, origin: { y: 0.6 } }); } catch {}
    } else if (room.winner !== 'draw' && room.winner !== 'void') {
      playGameOver(muted);
    }
  }, [muted, room, user]);

  const handleCreate = async () => {
    if (!user) return;
    setBusy(true);
    setErrorMsg(null);
    try {
      const code = await createBoardRoom(user, {
        gameType: 'tictactoe',
        variant,
        initialBoardState: encodeTttState(createTttState(variant)),
        hostSidePref: sidePref,
      });
      setActiveRoomCode(code);
      setJoinCode(code);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(false);
    }
  };

  const handleJoin = async () => {
    if (!user) return;
    const normalized = normalizeRoomCode(joinCode);
    if (!isValidRoomCode(normalized)) {
      setErrorMsg(zh ? '請輸入 6 碼房號。' : 'Invalid room code.');
      return;
    }
    setBusy(true);
    setErrorMsg(null);
    try {
      const res = await joinBoardRoom(user, normalized, 'tictactoe');
      if (!res.ok || !res.roomCode) {
        setErrorMsg(res.reason === 'wrong_game' ? (zh ? '此房號屬於其他遊戲。' : 'Wrong game code.') : zh ? '無法加入此房間。' : 'Could not join room.');
      } else {
        setActiveRoomCode(res.roomCode);
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(false);
    }
  };

  const handlePlace = async (idx: number) => {
    if (!user || !room || !state || !isMyTurn || busy || liveVerifyPending) return;
    unlockAudio();
    const next = applyTttMove(state, idx, activePlayer);
    if (!next) return;
    setBusy(true);
    playSelect(muted);
    const win = checkTttWinner(next);
    try {
      await submitBoardTurn(user, room, {
        payload: String(idx),
        nextBoardState: encodeTttState(next),
        pendingOutcome: win
          ? { winner: win.winner === 'draw' ? 'draw' : user.uid, endReason: win.winner === 'draw' ? 'draw' : 'win' }
          : undefined,
      });
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(false);
    }
  };

  const leaveRoom = async () => {
    if (room && user && room.status === 'waiting' && room.hostId === user.uid) {
      try { await cancelWaitingBoardRoom(room.roomCode); } catch {}
    }
    setActiveRoomCode(null);
    setRoom(null);
    verifiedKeyRef.current = null;
    liveVerifiedTurnRef.current = -1;
  };

  return (
    <div className="flex flex-col gap-3">
      <OnlineAuthCard language={language} user={user} authLoading={authLoading} compact />
      {errorMsg ? <div className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-bold text-rose-700">{errorMsg}</div> : null}

      {user && !activeRoomCode ? (
        <div className="grid gap-3 sm:grid-cols-2">
          <section className="flex flex-col gap-3 rounded-2xl border-2 border-indigo-200 bg-white p-4 shadow-sm">
            <div className="flex items-center gap-2 text-indigo-800">
              <Plus className="h-4 w-4" />
              <h3 className="text-sm font-black">{zh ? '建立過三關房間' : 'Create Room'}</h3>
            </div>
            <div className="flex flex-wrap gap-1.5">
              <button type="button" onClick={() => setVariant('classic')} className={`rounded-lg px-2.5 py-1 text-xs font-extrabold ${variant === 'classic' ? 'bg-sky-600 text-white' : 'bg-slate-100 text-slate-700'}`}>
                {zh ? '經典 3×3' : 'Classic'}
              </button>
              <button type="button" onClick={() => setVariant('infinity')} className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-extrabold ${variant === 'infinity' ? 'bg-violet-600 text-white' : 'bg-slate-100 text-slate-700'}`}>
                <InfinityIcon className="h-3.5 w-3.5" />
                {zh ? '無限過三關' : 'Infinity'}
              </button>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {(['random', 'p1', 'p2'] as BoardSidePref[]).map((p) => (
                <button key={p} type="button" onClick={() => setSidePref(p)} className={`rounded-lg px-2.5 py-1 text-xs font-bold ${sidePref === p ? 'bg-indigo-600 text-white' : 'bg-slate-100 text-slate-700'}`}>
                  {p === 'random' ? (zh ? '隨機' : 'Random') : p === 'p1' ? 'X (P1)' : 'O (P2)'}
                </button>
              ))}
            </div>
            <button type="button" disabled={busy} onClick={() => { void handleCreate(); }} className="mt-auto inline-flex items-center justify-center gap-1 rounded-xl border-b-4 border-indigo-800 bg-indigo-600 px-4 py-2 text-xs font-black text-white disabled:opacity-50">
              <Wifi className="h-4 w-4" />
              {zh ? '開房對戰' : 'Create Room'}
            </button>
          </section>

          <section className="flex flex-col gap-3 rounded-2xl border-2 border-emerald-200 bg-white p-4 shadow-sm">
            <div className="flex items-center gap-2 text-emerald-800">
              <Users className="h-4 w-4" />
              <h3 className="text-sm font-black">{zh ? '輸入房號加入' : 'Join by Code'}</h3>
            </div>
            <input type="text" value={joinCode} onChange={(e) => setJoinCode(normalizeRoomCode(e.target.value))} placeholder="AB3K9Q" maxLength={6} className="w-full rounded-xl border-2 border-slate-200 bg-slate-50 px-3 py-2 text-center font-mono text-xl font-black tracking-[0.3em] uppercase" />
            <button type="button" disabled={busy || joinCode.length !== 6} onClick={() => { void handleJoin(); }} className="mt-auto inline-flex items-center justify-center gap-1 rounded-xl border-b-4 border-emerald-700 bg-emerald-500 px-4 py-2 text-xs font-black text-white disabled:opacity-50">
              <Users className="h-4 w-4" />
              {zh ? '加入對戰' : 'Join Match'}
            </button>
          </section>
        </div>
      ) : null}

      {user && room?.status === 'waiting' ? (
        <section className="flex flex-col items-center gap-3 rounded-2xl border-2 border-indigo-300 bg-white p-6 text-center shadow-sm">
          <span className="rounded-full bg-violet-100 px-3 py-1 text-xs font-extrabold text-violet-800">
            {roomVariant === 'infinity' ? (zh ? '無限過三關 · 等待對手…' : 'Infinity Mode · Waiting…') : zh ? '經典 3×3 · 等待對手…' : 'Classic Mode · Waiting…'}
          </span>
          <div className="font-mono text-4xl font-black tracking-[0.35em] text-indigo-700">{room.roomCode}</div>
          <div className="flex gap-2">
            <button type="button" onClick={() => { void navigator.clipboard.writeText(buildInviteUrl('/games/tictactoe', room.roomCode)).then(() => { setCopied(true); window.setTimeout(() => setCopied(false), 1800); }); }} className="inline-flex items-center gap-1 rounded-xl bg-sky-600 px-3.5 py-2 text-xs font-extrabold text-white">
              {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
              {copied ? (zh ? '已複製！' : 'Copied!') : zh ? '複製連結' : 'Copy Link'}
            </button>
            <button type="button" onClick={() => { void leaveRoom(); }} className="rounded-xl bg-slate-100 px-3.5 py-2 text-xs font-extrabold text-slate-700">{zh ? '取消' : 'Cancel'}</button>
          </div>
        </section>
      ) : null}

      {user && room && room.status !== 'waiting' && state ? (
        <div className="flex flex-col items-center gap-3">
          <section className="flex w-full flex-wrap items-center justify-between gap-2 rounded-2xl border border-indigo-200 bg-white p-3 text-xs shadow-sm">
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-lg bg-slate-100 px-2 py-0.5 font-mono font-black">{room.roomCode}</span>
              <span className="rounded-lg bg-violet-50 px-2 py-0.5 font-extrabold text-violet-700">
                {roomVariant === 'infinity' ? (zh ? '無限過三關' : 'Infinity') : zh ? '經典' : 'Classic'}
              </span>
              <span className="font-extrabold">
                {room.p1Id === user.uid ? 'X (P1)' : 'O (P2)'}
              </span>
              <span className={`rounded-lg px-2 py-0.5 font-extrabold ${isMyTurn ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-100 text-slate-600'}`}>
                {room.status === 'completed'
                  ? room.winner === 'void'
                    ? zh ? '作廢' : 'Voided'
                    : room.winner === 'draw'
                      ? zh ? '和局' : 'Draw'
                      : room.winner === user.uid
                        ? zh ? '你獲勝！' : 'You Won!'
                        : zh ? '對手獲勝' : 'Opponent Won'
                  : isMyTurn ? (zh ? '輪到你！' : 'Your Turn!') : zh ? '對手回合…' : 'Opponent…'}
              </span>
            </div>
            <div className="flex gap-1.5">
              {room.status === 'active' || room.status === 'pending_outcome' ? (
                <button type="button" onClick={() => { void resignBoardRoom(user, room); }} className="inline-flex items-center gap-1 rounded-xl bg-rose-50 px-2.5 py-1 font-extrabold text-rose-700">
                  <Flag className="h-3.5 w-3.5" />
                  {zh ? '認輸' : 'Resign'}
                </button>
              ) : null}
              <button type="button" onClick={() => { void leaveRoom(); }} className="rounded-xl bg-slate-100 px-2.5 py-1 font-extrabold text-slate-700">{zh ? '離開' : 'Leave'}</button>
            </div>
          </section>

          <div className="grid aspect-square w-full max-w-[360px] grid-cols-3 gap-2.5 rounded-3xl border-4 border-indigo-200 bg-indigo-100/80 p-3 shadow-lg">
            {state.cells.map((mark, idx) => {
              const isWin = winSet.has(idx);
              const isExpiring = expiringIdx === idx;
              return (
                <button
                  key={idx}
                  type="button"
                  disabled={!isMyTurn || busy || liveVerifyPending || mark !== 0}
                  onClick={() => { void handlePlace(idx); }}
                  className={[
                    'relative flex aspect-square items-center justify-center rounded-2xl border-2 border-b-4 text-5xl font-black transition',
                    isWin ? 'border-amber-400 bg-amber-100' : isExpiring ? 'border-dashed border-violet-500 bg-white/75 opacity-60 motion-safe:animate-pulse' : 'border-slate-200 bg-white',
                  ].join(' ')}
                >
                  {mark === 1 ? <span className="text-sky-600">X</span> : mark === 2 ? <span className="text-rose-500">O</span> : null}
                  {isExpiring ? <span className="absolute bottom-1 rounded bg-violet-600 px-1.5 py-0.5 text-[9px] font-black leading-none text-white">{zh ? '即將消失' : 'Next Out'}</span> : null}
                </button>
              );
            })}
          </div>

          {room.status === 'completed' ? (
            <div className="flex items-center gap-2 rounded-2xl border-2 border-amber-300 bg-amber-50 px-4 py-2 text-sm font-black text-amber-950">
              <Trophy className="h-5 w-5 text-amber-500" />
              <span>{room.winner === 'void' ? (zh ? '對局作廢' : 'Voided') : room.winner === 'draw' ? (zh ? '和局！' : 'Draw!') : room.winner === user.uid ? (zh ? '恭喜獲勝！' : 'You Won!') : zh ? '對手獲勝' : 'Opponent Won'}</span>
            </div>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}

export default TicTacToeOnlineView;

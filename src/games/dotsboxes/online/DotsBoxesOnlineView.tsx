import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import confetti from 'canvas-confetti';
import { onAuthStateChanged, type User } from 'firebase/auth';
import { Check, Copy, Flag, Handshake, Plus, Trophy, Users, Wifi } from 'lucide-react';
import { playGameOver, playMatch, playSelect, playStageClear, unlockAudio } from '../../../platform/audio';
import { useContainerSize } from '../../../platform/layout/useContainerSize';
import { OnlineAuthCard } from '../../../platform/online/OnlineAuthCard';
import {
  acceptBoardDraw,
  cancelWaitingBoardRoom,
  confirmBoardOutcome,
  createBoardRoom,
  declineBoardDraw,
  disputeBoardRoom,
  fetchBoardMoves,
  joinBoardRoom,
  offerBoardDraw,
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
import { DotsBoxesBoardSvg } from '../DotsBoxesGame';
import {
  applyDotsEdge,
  countDotsScores,
  createDotsBoxesState,
  decodeDotsBoxesState,
  encodeDotsBoxesState,
  formatDotsChain,
  getDotsBoxesWinner,
  isDotsBoxesFinished,
  replayDotsBoxesMoves,
  type DotsBoxesState,
  type DotsBoxesVariant,
  type DotsEdge,
  type PlayerId,
} from '../engine/dotsboxes';

export function DotsBoxesOnlineView({
  language,
  muted,
  initialVariant = '4x4',
}: {
  language: Language;
  muted: boolean;
  initialVariant?: DotsBoxesVariant;
}) {
  const zh = language === 'zhTW';
  const [user, setUser] = useState<User | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [variant, setVariant] = useState<DotsBoxesVariant>(initialVariant);
  const [sidePref, setSidePref] = useState<BoardSidePref>('random');
  const [joinCode, setJoinCode] = useState(() => readRoomCodeFromUrl() ?? '');
  const [activeRoomCode, setActiveRoomCode] = useState<string | null>(null);
  const [room, setRoom] = useState<BoardRoomDoc | null>(null);
  const [pendingState, setPendingState] = useState<DotsBoxesState | null>(null);
  const [pendingChain, setPendingChain] = useState<DotsEdge[]>([]);
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [pendingElapsedMs, setPendingElapsedMs] = useState(0);

  const verifiedKeyRef = useRef<string | null>(null);
  const liveVerifiedTurnRef = useRef(-1);
  const celebratedRef = useRef<string | null>(null);
  const { ref: boardAreaRef, size: boardAreaSize } = useContainerSize<HTMLDivElement>(320, 320);
  const boardSide = Math.max(220, Math.min(440, boardAreaSize.width - 12, boardAreaSize.height - 12));

  useEffect(() => onAuthStateChanged(auth, (u) => { setUser(u); setAuthLoading(false); }), []);

  useEffect(() => {
    if (!room || room.status !== 'pending_outcome') { setPendingElapsedMs(0); return; }
    const startMs = room.updatedAt?.toMillis() ?? Date.now();
    const tick = () => setPendingElapsedMs(Math.max(0, Date.now() - startMs));
    tick();
    const id = window.setInterval(tick, 1000);
    return () => window.clearInterval(id);
  }, [room]);

  useEffect(() => {
    if (!user || !activeRoomCode) return;
    return subscribeBoardRoom(activeRoomCode, (next) => {
      setRoom(next); setPendingState(null); setPendingChain([]);
      if (!next) { setActiveRoomCode(null); setErrorMsg(zh ? '房間已關閉。' : 'Room closed.'); }
    }, (err) => setErrorMsg(err instanceof Error ? err.message : String(err)));
  }, [activeRoomCode, user, zh]);

  const roomVariant: DotsBoxesVariant = room?.variant === '5x5' ? '5x5' : '4x4';
  const baseState = useMemo(() => (room ? decodeDotsBoxesState(room.boardState, roomVariant) : null), [room, roomVariant]);
  const viewState = pendingState ?? baseState;
  const myPlayer: PlayerId | null = user && room ? (room.p1Id === user.uid ? 1 : room.p2Id === user.uid ? 2 : null) : null;
  const isMyTurn = Boolean(user && room && room.status === 'active' && ((room.turn === 'p1' && room.p1Id === user.uid) || (room.turn === 'p2' && room.p2Id === user.uid)));

  const verifyPendingOutcome = useCallback(async (target: BoardRoomDoc, attempt: number = 0) => {
    if (!user || target.status !== 'pending_outcome' || target.pendingClaimBy === user.uid) return;
    try {
      const moves = await fetchBoardMoves(target.roomCode);
      if (moves.length !== target.turnCount && attempt === 0) { window.setTimeout(() => { void verifyPendingOutcome(target, 1); }, 900); return; }
      const v: DotsBoxesVariant = target.variant === '5x5' ? '5x5' : '4x4';
      const res = replayDotsBoxesMoves(v, moves, target.p1Id, target.p2Id);
      const expectedWinner = res.winner === 'draw' ? 'draw' : res.winner === 1 ? target.p1Id : res.winner === 2 ? target.p2Id : '';
      const expectedReason = res.winner === 'draw' ? 'draw' : 'win';
      if (res.valid && encodeDotsBoxesState(res.state) === target.boardState && res.winner !== null && expectedWinner === target.pendingWinner && expectedReason === target.pendingEndReason) {
        await confirmBoardOutcome(target.roomCode, target.pendingWinner, target.pendingEndReason);
      } else await rejectBoardOutcome(target.roomCode);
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
    const run = async (attempt: number) => {
      try {
        const moves = await fetchBoardMoves(room.roomCode);
        if (moves.length !== room.turnCount && attempt === 0) { window.setTimeout(() => { void run(1); }, 800); return; }
        const v: DotsBoxesVariant = room.variant === '5x5' ? '5x5' : '4x4';
        const res = replayDotsBoxesMoves(v, moves, room.p1Id, room.p2Id);
        if (!res.valid || encodeDotsBoxesState(res.state) !== room.boardState || res.winner !== null) await disputeBoardRoom(room.roomCode);
      } catch {}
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
    } else if (room.winner !== 'draw' && room.winner !== 'void') playGameOver(muted);
  }, [muted, room, user]);

  const handleCreate = async () => {
    if (!user) return;
    setBusy(true); setErrorMsg(null);
    try {
      const code = await createBoardRoom(user, { gameType: 'dotsboxes', variant, initialBoardState: encodeDotsBoxesState(createDotsBoxesState(variant)), hostSidePref: sidePref });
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
      const res = await joinBoardRoom(user, norm, 'dotsboxes');
      if (!res.ok || !res.roomCode) setErrorMsg(zh ? '無法加入房間。' : 'Could not join.');
      else setActiveRoomCode(res.roomCode);
    } catch (err) { setErrorMsg(err instanceof Error ? err.message : String(err)); }
    finally { setBusy(false); }
  };

  const handleEdge = async (edge: DotsEdge) => {
    if (!user || !room || !viewState || !myPlayer || !isMyTurn || busy) return;
    unlockAudio();
    const res = applyDotsEdge(viewState, edge, myPlayer);
    if (!res) return;
    const nextChain = [...pendingChain, edge];
    if (res.completed > 0 && !isDotsBoxesFinished(res.state)) {
      // Keep chaining locally in one atomic turn
      playMatch(res.completed, muted);
      setPendingState(res.state);
      setPendingChain(nextChain);
      return;
    }
    setBusy(true);
    playSelect(muted);
    const win = getDotsBoxesWinner(res.state);
    const winnerUid = win === 'draw' ? 'draw' : win === 1 ? room.p1Id : win === 2 ? room.p2Id : '';
    try {
      await submitBoardTurn(user, room, {
        payload: formatDotsChain(nextChain),
        nextBoardState: encodeDotsBoxesState(res.state),
        pendingOutcome: win ? { winner: winnerUid, endReason: win === 'draw' ? 'draw' : 'win' } : undefined,
      });
      setPendingState(null); setPendingChain([]);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : String(err));
    } finally { setBusy(false); }
  };

  const leaveRoom = async () => {
    if (room && user && room.status === 'waiting' && room.hostId === user.uid) {
      try { await cancelWaitingBoardRoom(room.roomCode); } catch {}
    }
    setActiveRoomCode(null); setRoom(null); setPendingState(null); setPendingChain([]); verifiedKeyRef.current = null; liveVerifiedTurnRef.current = -1;
  };

  const scores = viewState ? countDotsScores(viewState) : { p1: 0, p2: 0 };

  return (
    <div className="flex h-full min-h-0 flex-col gap-2 overflow-hidden">
      <div className="shrink-0"><OnlineAuthCard language={language} user={user} authLoading={authLoading} compact /></div>
      {errorMsg ? <div className="shrink-0 rounded-xl border border-rose-200 bg-rose-50 px-3 py-1 text-xs font-bold text-rose-700">{errorMsg}</div> : null}

      {user && !activeRoomCode ? (
        <div className="grid shrink-0 gap-2 sm:grid-cols-2">
          <section className="flex flex-col gap-2 rounded-2xl border-2 border-sky-200 bg-white p-3 shadow-sm">
            <div className="flex items-center gap-2 text-sky-800"><Plus className="h-4 w-4" /><h3 className="text-sm font-black">{zh ? '建立點格棋房間' : 'Create Dots Room'}</h3></div>
            <div className="flex gap-1.5">
              {(['4x4', '5x5'] as DotsBoxesVariant[]).map((v) => (
                <button key={v} type="button" onClick={() => setVariant(v)} className={`rounded-lg px-2.5 py-1 text-xs font-bold ${variant === v ? 'bg-indigo-600 text-white' : 'bg-slate-100 text-slate-700'}`}>{v}</button>
              ))}
              {(['random', 'p1', 'p2'] as BoardSidePref[]).map((p) => (
                <button key={p} type="button" onClick={() => setSidePref(p)} className={`rounded-lg px-2 py-1 text-xs font-bold ${sidePref === p ? 'bg-sky-600 text-white' : 'bg-slate-100 text-slate-700'}`}>{p === 'random' ? (zh ? '隨機' : 'Rnd') : p.toUpperCase()}</button>
              ))}
            </div>
            <button type="button" disabled={busy} onClick={() => { void handleCreate(); }} className="mt-auto inline-flex items-center justify-center gap-1 rounded-xl border-2 border-sky-800 bg-sky-600 px-3 py-2 text-xs font-black text-white disabled:opacity-50"><Wifi className="h-4 w-4" />{zh ? '開房對戰' : 'Create Room'}</button>
          </section>
          <section className="flex flex-col gap-2 rounded-2xl border-2 border-emerald-200 bg-white p-3 shadow-sm">
            <div className="flex items-center gap-2 text-emerald-800"><Users className="h-4 w-4" /><h3 className="text-sm font-black">{zh ? '輸入房號加入' : 'Join by Code'}</h3></div>
            <input type="text" value={joinCode} onChange={(e) => setJoinCode(normalizeRoomCode(e.target.value))} placeholder="AB3K9Q" maxLength={6} className="w-full rounded-xl border-2 border-slate-200 bg-slate-50 px-3 py-1.5 text-center font-mono text-xl font-black tracking-[0.3em] uppercase" />
            <button type="button" disabled={busy || joinCode.length !== 6} onClick={() => { void handleJoin(); }} className="mt-auto inline-flex items-center justify-center gap-1 rounded-xl border-2 border-emerald-700 bg-emerald-500 px-3 py-2 text-xs font-black text-white disabled:opacity-50"><Users className="h-4 w-4" />{zh ? '加入對戰' : 'Join Match'}</button>
          </section>
        </div>
      ) : null}

      {user && room?.status === 'waiting' ? (
        <section className="flex shrink-0 flex-col items-center gap-3 rounded-2xl border-2 border-sky-300 bg-white p-5 text-center shadow-sm">
          <div className="font-mono text-4xl font-black tracking-[0.35em] text-sky-700">{room.roomCode}</div>
          <div className="flex gap-2">
            <button type="button" onClick={() => { void navigator.clipboard.writeText(buildInviteUrl('/games/dotsboxes', room.roomCode)).then(() => { setCopied(true); window.setTimeout(() => setCopied(false), 1800); }); }} className="inline-flex items-center gap-1 rounded-xl bg-sky-600 px-3.5 py-2 text-xs font-extrabold text-white">{copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}{copied ? (zh ? '已複製！' : 'Copied!') : zh ? '複製連結' : 'Copy Link'}</button>
            <button type="button" onClick={() => { void leaveRoom(); }} className="rounded-xl bg-slate-100 px-3.5 py-2 text-xs font-extrabold text-slate-700">{zh ? '取消' : 'Cancel'}</button>
          </div>
        </section>
      ) : null}

      {user && room && room.status !== 'waiting' && viewState && myPlayer ? (
        <div className="flex min-h-0 flex-1 flex-col gap-1.5 overflow-hidden">
          <section className="flex shrink-0 flex-wrap items-center justify-between gap-1.5 rounded-xl border border-sky-200 bg-white px-2.5 py-1.5 text-xs font-black">
            <div className="flex items-center gap-2">
              <span className="font-mono">{room.roomCode}</span>
              <span className="text-sky-700">P1 {scores.p1}</span>
              <span className="text-rose-600">P2 {scores.p2}</span>
              <span className={`rounded px-1.5 py-0.5 ${isMyTurn ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-100 text-slate-600'}`}>
                {room.status === 'completed' ? (zh ? '已結束' : 'Done') : isMyTurn ? (pendingChain.length > 0 ? (zh ? '連擊中！繼續劃線' : 'Chain! Keep going') : zh ? '輪到你！' : 'Your Turn!') : zh ? '對手回合…' : 'Opponent…'}
              </span>
            </div>
            <div className="flex gap-1">
              {room.status === 'active' && roomVariant === '4x4' && room.drawOfferBy === '' ? (
                <button type="button" onClick={() => { void offerBoardDraw(user, room.roomCode); }} className="inline-flex items-center gap-1 rounded-lg border border-amber-300 bg-amber-100 px-2 py-0.5 text-amber-900"><Handshake className="h-3 w-3" />{zh ? '和棋' : 'Draw'}</button>
              ) : null}
              {room.status === 'pending_outcome' && pendingElapsedMs >= 20000 ? <button type="button" onClick={() => { void disputeBoardRoom(room.roomCode); }} className="rounded-lg bg-amber-100 px-2 py-0.5 text-amber-900">{zh ? '作廢逾時' : 'Void'}</button> : null}
              {room.status === 'active' || room.status === 'pending_outcome' ? <button type="button" onClick={() => { void resignBoardRoom(user, room); }} className="inline-flex items-center gap-1 rounded-lg bg-rose-50 px-2 py-0.5 text-rose-700"><Flag className="h-3 w-3" />{zh ? '認輸' : 'Resign'}</button> : null}
              <button type="button" onClick={() => { void leaveRoom(); }} className="rounded-lg bg-slate-100 px-2 py-0.5 text-slate-700">{zh ? '離開' : 'Leave'}</button>
            </div>
          </section>

          {room.status === 'active' && roomVariant === '4x4' && room.drawOfferBy !== '' && room.drawOfferBy !== user.uid ? (
            <div className="flex shrink-0 items-center justify-between gap-2 rounded-xl border-2 border-amber-400 bg-amber-50 px-3 py-1 text-xs font-extrabold">
              <span>{zh ? '對手提議和棋' : 'Opponent offered draw'}</span>
              <div className="flex gap-1">
                <button type="button" onClick={() => { void acceptBoardDraw(room.roomCode); }} className="rounded bg-emerald-600 px-2 py-0.5 text-white">{zh ? '同意' : 'Accept'}</button>
                <button type="button" onClick={() => { void declineBoardDraw(room.roomCode); }} className="rounded bg-slate-200 px-2 py-0.5 text-slate-700">{zh ? '拒絕' : 'Decline'}</button>
              </div>
            </div>
          ) : null}

          <div ref={boardAreaRef} className="relative flex min-h-0 flex-1 items-center justify-center overflow-hidden">
            <DotsBoxesBoardSvg state={viewState} side={boardSide} disabled={!isMyTurn || busy} onEdge={(e) => { void handleEdge(e); }} zh={zh} />
            {room.status === 'completed' ? (
              <div className="pointer-events-none absolute inset-0 z-20 flex items-center justify-center p-3">
                <div className="pointer-events-auto flex items-center gap-2 rounded-2xl border-2 border-amber-300 bg-amber-50/95 px-4 py-3 text-sm font-black shadow-xl">
                  <Trophy className="h-5 w-5 text-amber-500" />
                  <span>{room.winner === 'void' ? (zh ? '作廢' : 'Voided') : room.winner === 'draw' ? (zh ? '平手！' : 'Draw!') : room.winner === user.uid ? (zh ? '恭喜獲勝！' : 'You Won!') : zh ? '對手獲勝' : 'Opponent Won'}</span>
                  <button type="button" onClick={() => { void leaveRoom(); }} className="rounded-xl bg-sky-600 px-3 py-1 text-xs text-white">{zh ? '回大廳' : 'Lobby'}</button>
                </div>
              </div>
            ) : null}
          </div>
        </div>
      ) : null}
    </div>
  );
}
export default DotsBoxesOnlineView;

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import confetti from 'canvas-confetti';
import { onAuthStateChanged, type User } from 'firebase/auth';
import { Check, Copy, Flag, Plus, Trophy, Users, Wifi } from 'lucide-react';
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
import { useContainerSize } from '../../../platform/layout/useContainerSize';
import { auth } from '../../../platform/online/firebaseClient';
import { buildInviteUrl, isValidRoomCode, normalizeRoomCode, readRoomCodeFromUrl } from '../../../platform/online/roomCode';
import type { Language } from '../../../platform/types';
import { ChickenIcon } from '../GobbletThumbnail';
import {
  applyGobbletMove,
  checkGobbletWinner,
  createGobbletState,
  decodeGobbletState,
  encodeGobbletState,
  formatGobbletMove,
  getTopPiece,
  replayGobbletMoves,
  type GobbletPlayer,
  type GobbletSize,
} from '../engine/gobblet';

export function GobbletOnlineView({ language, muted }: { language: Language; muted: boolean }) {
  const zh = language === 'zhTW';
  const [user, setUser] = useState<User | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [sidePref, setSidePref] = useState<BoardSidePref>('random');
  const [joinCode, setJoinCode] = useState(() => readRoomCodeFromUrl() ?? '');
  const [activeRoomCode, setActiveRoomCode] = useState<string | null>(null);
  const [room, setRoom] = useState<BoardRoomDoc | null>(null);
  const [selected, setSelected] = useState<{ source: 'reserve' | number; size: GobbletSize } | null>(null);
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [liveVerifyPending, setLiveVerifyPending] = useState(false);

  const celebratedRef = useRef<string | null>(null);
  const verifiedKeyRef = useRef<string | null>(null);
  const liveVerifiedTurnRef = useRef(-1);
  const { ref: boardAreaRef, size: boardAreaSize } = useContainerSize<HTMLDivElement>(300, 300);
  const boardSide = Math.max(168, Math.min(330, boardAreaSize.width - 12, boardAreaSize.height - 12));

  useEffect(() => onAuthStateChanged(auth, (u) => { setUser(u); setAuthLoading(false); }), []);

  useEffect(() => {
    if (!user || !activeRoomCode) return;
    return subscribeBoardRoom(activeRoomCode, (next) => {
      setRoom(next);
      setSelected(null);
      if (!next) {
        setActiveRoomCode(null);
        setErrorMsg(zh ? '房間已關閉。' : 'Room closed.');
      }
    }, (err) => setErrorMsg(err instanceof Error ? err.message : String(err)));
  }, [activeRoomCode, user, zh]);

  const state = useMemo(() => (room ? decodeGobbletState(room.boardState) : null), [room]);
  const lastMover: GobbletPlayer | undefined = room && room.turnCount > 0 ? (room.turnCount % 2 === 1 ? 1 : 2) : undefined;
  const winResult = useMemo(() => (state && lastMover ? checkGobbletWinner(state, lastMover) : null), [lastMover, state]);
  const winSet = useMemo(() => new Set(winResult?.line ?? []), [winResult]);
  const myPlayer: GobbletPlayer | null = user && room ? (room.p1Id === user.uid ? 1 : room.p2Id === user.uid ? 2 : null) : null;
  const isMyTurn = Boolean(user && room && room.status === 'active' && ((room.turn === 'p1' && room.p1Id === user.uid) || (room.turn === 'p2' && room.p2Id === user.uid)));

  const verifyPendingOutcome = useCallback(async (target: BoardRoomDoc, attempt: number = 0) => {
    if (!user || target.status !== 'pending_outcome' || target.pendingClaimBy === user.uid) return;
    try {
      const moves = await fetchBoardMoves(target.roomCode);
      if (moves.length !== target.turnCount && attempt === 0) {
        window.setTimeout(() => { void verifyPendingOutcome(target, 1); }, 900);
        return;
      }
      const res = replayGobbletMoves(moves, target.p1Id, target.p2Id);
      const expectedWinner = res.winner === 1 ? target.p1Id : res.winner === 2 ? target.p2Id : '';
      if (res.valid && encodeGobbletState(res.state) === target.boardState && res.winner !== null && expectedWinner === target.pendingWinner) {
        await confirmBoardOutcome(target.roomCode, target.pendingWinner, 'win');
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
        const res = replayGobbletMoves(moves, room.p1Id, room.p2Id);
        if (!res.valid || encodeGobbletState(res.state) !== room.boardState || res.winner !== null) {
          await disputeBoardRoom(room.roomCode);
        }
      } catch {
        // leave room playable on transient read error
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
    } else if (room.winner !== 'void') playGameOver(muted);
  }, [muted, room, user]);

  const handleCreate = async () => {
    if (!user) return;
    setBusy(true);
    setErrorMsg(null);
    try {
      const code = await createBoardRoom(user, {
        gameType: 'gobblet',
        variant: 'standard',
        initialBoardState: encodeGobbletState(createGobbletState()),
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
      const res = await joinBoardRoom(user, normalized, 'gobblet');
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

  const handleCellClick = async (idx: number) => {
    if (!user || !room || !state || !myPlayer || !isMyTurn || busy || liveVerifyPending) return;
    unlockAudio();
    const top = getTopPiece(state, idx);
    if (selected) {
      if (selected.source === idx) { setSelected(null); return; }
      const move = { source: selected.source, size: selected.size, target: idx };
      const next = applyGobbletMove(state, move, myPlayer);
      if (next) {
        setBusy(true);
        playSelect(muted);
        const win = checkGobbletWinner(next, myPlayer);
        const winnerUid = win ? (win.winner === 1 ? room.p1Id : room.p2Id) : '';
        try {
          await submitBoardTurn(user, room, {
            payload: formatGobbletMove(move),
            nextBoardState: encodeGobbletState(next),
            pendingOutcome: win ? { winner: winnerUid, endReason: 'win' } : undefined,
          });
          setSelected(null);
        } catch (err) {
          setErrorMsg(err instanceof Error ? err.message : String(err));
        } finally {
          setBusy(false);
        }
        return;
      }
    }
    if (top && top.player === myPlayer) {
      playSelect(muted);
      setSelected({ source: idx, size: top.size });
    }
  };

  const leaveRoom = async () => {
    if (room && user && room.status === 'waiting' && room.hostId === user.uid) {
      try { await cancelWaitingBoardRoom(room.roomCode); } catch {}
    }
    setActiveRoomCode(null);
    setRoom(null);
    setSelected(null);
    verifiedKeyRef.current = null;
    liveVerifiedTurnRef.current = -1;
  };

  return (
    <div className="flex h-full min-h-0 flex-col gap-2 overflow-hidden">
      <div className="shrink-0">
        <OnlineAuthCard language={language} user={user} authLoading={authLoading} compact />
      </div>
      {errorMsg ? <div className="shrink-0 rounded-xl border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-bold text-rose-700">{errorMsg}</div> : null}

      {user && !activeRoomCode ? (
        <div className="grid shrink-0 gap-2.5 sm:grid-cols-2">
          <section className="flex flex-col gap-2.5 rounded-2xl border-2 border-amber-200 bg-white p-3 shadow-sm">
            <div className="flex items-center gap-2 text-amber-800">
              <Plus className="h-4 w-4" />
              <h3 className="text-sm font-black">{zh ? '建立奇雞連連房間' : 'Create Gobblet Room'}</h3>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {(['random', 'p1', 'p2'] as BoardSidePref[]).map((p) => (
                <button key={p} type="button" onClick={() => setSidePref(p)} className={`rounded-lg px-2.5 py-1 text-xs font-bold ${sidePref === p ? 'bg-amber-500 text-slate-950' : 'bg-slate-100 text-slate-700'}`}>
                  {p === 'random' ? (zh ? '隨機' : 'Random') : p === 'p1' ? (zh ? '藍雞 P1' : 'Blue P1') : zh ? '橘雞 P2' : 'Amber P2'}
                </button>
              ))}
            </div>
            <button type="button" disabled={busy} onClick={() => { void handleCreate(); }} className="mt-auto inline-flex items-center justify-center gap-1 rounded-xl border-2 border-amber-700 bg-amber-500 px-4 py-2 text-xs font-black text-slate-950 disabled:opacity-50">
              <Wifi className="h-4 w-4" />
              {zh ? '產生房號開房' : 'Create Room'}
            </button>
          </section>

          <section className="flex flex-col gap-2.5 rounded-2xl border-2 border-emerald-200 bg-white p-3 shadow-sm">
            <div className="flex items-center gap-2 text-emerald-800">
              <Users className="h-4 w-4" />
              <h3 className="text-sm font-black">{zh ? '輸入房號加入' : 'Join by Code'}</h3>
            </div>
            <input type="text" value={joinCode} onChange={(e) => setJoinCode(normalizeRoomCode(e.target.value))} placeholder="AB3K9Q" maxLength={6} className="w-full rounded-xl border-2 border-slate-200 bg-slate-50 px-3 py-1.5 text-center font-mono text-xl font-black tracking-[0.3em] uppercase" />
            <button type="button" disabled={busy || joinCode.length !== 6} onClick={() => { void handleJoin(); }} className="mt-auto inline-flex items-center justify-center gap-1 rounded-xl border-2 border-emerald-700 bg-emerald-500 px-4 py-2 text-xs font-black text-white disabled:opacity-50">
              <Users className="h-4 w-4" />
              {zh ? '加入對戰' : 'Join Match'}
            </button>
          </section>
        </div>
      ) : null}

      {user && room?.status === 'waiting' ? (
        <section className="flex shrink-0 flex-col items-center gap-3 rounded-2xl border-2 border-amber-300 bg-white p-5 text-center shadow-sm">
          <div className="font-mono text-4xl font-black tracking-[0.35em] text-amber-700">{room.roomCode}</div>
          <div className="flex gap-2">
            <button type="button" onClick={() => { void navigator.clipboard.writeText(buildInviteUrl('/games/gobblet', room.roomCode)).then(() => { setCopied(true); window.setTimeout(() => setCopied(false), 1800); }); }} className="inline-flex items-center gap-1 rounded-xl bg-sky-600 px-3.5 py-2 text-xs font-extrabold text-white">
              {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
              {copied ? (zh ? '已複製！' : 'Copied!') : zh ? '複製連結' : 'Copy Link'}
            </button>
            <button type="button" onClick={() => { void leaveRoom(); }} className="rounded-xl bg-slate-100 px-3.5 py-2 text-xs font-extrabold text-slate-700">{zh ? '取消' : 'Cancel'}</button>
          </div>
        </section>
      ) : null}

      {user && room && room.status !== 'waiting' && state && myPlayer ? (
        <div className="relative flex min-h-0 flex-1 flex-col gap-1.5 overflow-hidden">
          <section className="flex shrink-0 flex-wrap items-center justify-between gap-1.5 rounded-2xl border border-amber-200 bg-white p-2 text-xs shadow-sm">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="rounded-lg bg-slate-100 px-2 py-0.5 font-mono font-black">{room.roomCode}</span>
              <span className="font-extrabold">{myPlayer === 1 ? (zh ? '你是藍雞 P1' : 'You: Blue P1') : zh ? '你是橘雞 P2' : 'You: Amber P2'}</span>
              <span className={`rounded-lg px-2 py-0.5 font-extrabold ${isMyTurn ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-100 text-slate-600'}`}>
                {room.status === 'completed'
                  ? room.winner === 'void' ? (zh ? '作廢' : 'Voided') : room.winner === user.uid ? (zh ? '你獲勝！' : 'You Won!') : zh ? '對手獲勝' : 'Opponent Won'
                  : isMyTurn ? (zh ? '輪到你！' : 'Your Turn!') : zh ? '對手思考中…' : 'Opponent…'}
              </span>
            </div>
            <div className="flex gap-1">
              {room.status === 'active' || room.status === 'pending_outcome' ? (
                <button type="button" onClick={() => { void resignBoardRoom(user, room); }} className="inline-flex items-center gap-1 rounded-xl bg-rose-50 px-2 py-1 font-extrabold text-rose-700"><Flag className="h-3.5 w-3.5" />{zh ? '認輸' : 'Resign'}</button>
              ) : null}
              <button type="button" onClick={() => { void leaveRoom(); }} className="rounded-xl bg-slate-100 px-2 py-1 font-extrabold text-slate-700">{zh ? '離開' : 'Leave'}</button>
            </div>
          </section>

          <div ref={boardAreaRef} className="relative flex min-h-0 w-full flex-1 items-center justify-center overflow-hidden">
            <div
              className="grid grid-cols-3 gap-2 rounded-3xl border-4 border-amber-300 bg-amber-100/90 p-2 shadow-lg"
              style={{ width: boardSide, height: boardSide }}
            >
              {state.cells.map((stack, idx) => {
                const top = stack.length > 0 ? stack[stack.length - 1] : null;
                const isSel = selected?.source === idx;
                const isWin = winSet.has(idx);
                return (
                  <button key={idx} type="button" disabled={!isMyTurn || busy || liveVerifyPending} onClick={() => { void handleCellClick(idx); }} className={`relative flex aspect-square items-center justify-center rounded-2xl border-2 transition ${isWin ? 'border-emerald-500 bg-emerald-100' : isSel ? 'border-sky-500 bg-sky-100' : 'border-amber-200 bg-white'}`}>
                    {top ? <ChickenIcon player={top.player} size={top.size} className="h-[82%] w-[82%]" /> : null}
                    {stack.length > 1 ? (
                      <span className="absolute bottom-1 right-1.5 flex gap-0.5">
                        {stack.slice(0, -1).map((p, k) => <span key={k} className={`h-2 w-2 rounded-full border border-white ${p.player === 1 ? 'bg-sky-500' : 'bg-amber-500'}`} />)}
                      </span>
                    ) : null}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex shrink-0 flex-wrap items-center justify-center gap-2 rounded-2xl border-2 border-slate-200 bg-white p-1.5">
            {([1, 2, 3] as GobbletSize[]).map((sz) => {
              const cnt = state.reserves[myPlayer][sz];
              const isSel = selected?.source === 'reserve' && selected.size === sz;
              return (
                <button key={sz} type="button" disabled={!isMyTurn || cnt <= 0 || busy || liveVerifyPending} onClick={() => { unlockAudio(); setSelected(isSel ? null : { source: 'reserve', size: sz }); }} className={`relative flex h-10 w-10 items-center justify-center rounded-xl border-2 bg-white disabled:opacity-30 sm:h-11 sm:w-11 ${isSel ? 'border-emerald-500 ring-2 ring-emerald-300' : 'border-slate-200'}`}>
                  <ChickenIcon player={myPlayer} size={sz} className="h-8 w-8" />
                  <span className="absolute -right-1 -top-1 rounded-full bg-slate-800 px-1 text-[9px] font-black text-white">{cnt}</span>
                </button>
              );
            })}
          </div>

          {room.status === 'completed' ? (
            <div className="pointer-events-none absolute inset-0 z-20 flex items-center justify-center p-3">
              <div className="pointer-events-auto flex flex-wrap items-center justify-center gap-3 rounded-2xl border-2 border-amber-300 bg-amber-50/95 px-5 py-3 text-sm font-black text-amber-950 shadow-xl backdrop-blur-sm">
                <Trophy className="h-5 w-5 text-amber-500" />
                <span>{room.winner === 'void' ? (zh ? '對局作廢' : 'Voided') : room.winner === user.uid ? (zh ? '恭喜獲勝！' : 'You Won!') : zh ? '對手獲勝' : 'Opponent Won'}</span>
                <button type="button" onClick={() => { void leaveRoom(); }} className="rounded-xl bg-amber-500 px-3 py-1 text-xs font-black text-slate-950">
                  {zh ? '回大廳' : 'Lobby'}
                </button>
              </div>
            </div>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}

export default GobbletOnlineView;

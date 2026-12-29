import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import confetti from 'canvas-confetti';
import { onAuthStateChanged, type User } from 'firebase/auth';
import { Check, Copy, Crown, Flag, Plus, Trophy, Users, Wifi } from 'lucide-react';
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
import {
  CHECKERS_SIZE,
  applyCheckersTurn,
  checkCheckersWinner,
  createCheckersState,
  decodeCheckersState,
  encodeCheckersState,
  formatCheckersTurn,
  getLegalCheckersTurns,
  isKing,
  ownerOf,
  replayCheckersMoves,
  type CheckersPlayer,
  type CheckersPos,
} from '../engine/checkers';

export function CheckersOnlineView({ language, muted }: { language: Language; muted: boolean }) {
  const zh = language === 'zhTW';
  const [user, setUser] = useState<User | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [sidePref, setSidePref] = useState<BoardSidePref>('random');
  const [joinCode, setJoinCode] = useState(() => readRoomCodeFromUrl() ?? '');
  const [activeRoomCode, setActiveRoomCode] = useState<string | null>(null);
  const [room, setRoom] = useState<BoardRoomDoc | null>(null);
  const [pathSoFar, setPathSoFar] = useState<CheckersPos[]>([]);
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [liveVerifyPending, setLiveVerifyPending] = useState(false);

  const celebratedRef = useRef<string | null>(null);
  const verifiedKeyRef = useRef<string | null>(null);
  const liveVerifiedTurnRef = useRef(-1);
  const { ref: boardAreaRef, size: boardAreaSize } = useContainerSize<HTMLDivElement>(340, 340);
  const boardSide = Math.max(200, Math.min(460, boardAreaSize.width - 12, boardAreaSize.height - 12));

  useEffect(() => onAuthStateChanged(auth, (u) => { setUser(u); setAuthLoading(false); }), []);

  useEffect(() => {
    if (!user || !activeRoomCode) return;
    return subscribeBoardRoom(activeRoomCode, (next) => {
      setRoom(next);
      setPathSoFar([]);
      if (!next) { setActiveRoomCode(null); setErrorMsg(zh ? '房間已關閉。' : 'Room closed.'); }
    }, (err) => setErrorMsg(err instanceof Error ? err.message : String(err)));
  }, [activeRoomCode, user, zh]);

  const state = useMemo(() => (room ? decodeCheckersState(room.boardState) : null), [room]);
  const myPlayer: CheckersPlayer | null = user && room ? (room.p1Id === user.uid ? 1 : room.p2Id === user.uid ? 2 : null) : null;
  const isMyTurn = Boolean(user && room && room.status === 'active' && ((room.turn === 'p1' && room.p1Id === user.uid) || (room.turn === 'p2' && room.p2Id === user.uid)));
  const legalTurns = useMemo(() => (state && myPlayer && isMyTurn ? getLegalCheckersTurns(state, myPlayer) : []), [isMyTurn, myPlayer, state]);
  const candidateTurns = useMemo(
    () => (pathSoFar.length === 0 ? legalTurns : legalTurns.filter((t) => t.path.length > pathSoFar.length && pathSoFar.every((p, i) => t.path[i].r === p.r && t.path[i].c === p.c))),
    [legalTurns, pathSoFar],
  );
  const startKeys = useMemo(() => new Set(legalTurns.map((t) => `${t.path[0].r},${t.path[0].c}`)), [legalTurns]);
  const nextKeys = useMemo(() => (pathSoFar.length === 0 ? new Set<string>() : new Set(candidateTurns.map((t) => `${t.path[pathSoFar.length].r},${t.path[pathSoFar.length].c}`))), [candidateTurns, pathSoFar]);

  const verifyPendingOutcome = useCallback(async (target: BoardRoomDoc, attempt: number = 0) => {
    if (!user || target.status !== 'pending_outcome' || target.pendingClaimBy === user.uid) return;
    try {
      const moves = await fetchBoardMoves(target.roomCode);
      if (moves.length !== target.turnCount && attempt === 0) {
        window.setTimeout(() => { void verifyPendingOutcome(target, 1); }, 900);
        return;
      }
      const res = replayCheckersMoves(moves, target.p1Id, target.p2Id);
      const expectedWinner = res.winner === 'draw' ? 'draw' : res.winner === 1 ? target.p1Id : res.winner === 2 ? target.p2Id : '';
      const expectedReason = res.winner === 'draw' ? 'draw' : 'win';
      if (res.valid && encodeCheckersState(res.state) === target.boardState && res.winner !== null && expectedWinner === target.pendingWinner && expectedReason === target.pendingEndReason) {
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
        const res = replayCheckersMoves(moves, room.p1Id, room.p2Id);
        if (!res.valid || encodeCheckersState(res.state) !== room.boardState || res.winner !== null) {
          await disputeBoardRoom(room.roomCode);
        }
      } catch {
        // leave playable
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
    } else if (room.winner !== 'draw' && room.winner !== 'void') playGameOver(muted);
  }, [muted, room, user]);

  const handleCreate = async () => {
    if (!user) return;
    setBusy(true);
    setErrorMsg(null);
    try {
      const code = await createBoardRoom(user, {
        gameType: 'checkers',
        variant: 'standard',
        initialBoardState: encodeCheckersState(createCheckersState()),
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
    if (!isValidRoomCode(normalized)) { setErrorMsg(zh ? '請輸入 6 碼房號。' : 'Invalid code.'); return; }
    setBusy(true);
    setErrorMsg(null);
    try {
      const res = await joinBoardRoom(user, normalized, 'checkers');
      if (!res.ok || !res.roomCode) setErrorMsg(res.reason === 'wrong_game' ? (zh ? '此房號屬於其他遊戲。' : 'Wrong game.') : zh ? '無法加入。' : 'Join failed.');
      else setActiveRoomCode(res.roomCode);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(false);
    }
  };

  const handleCellClick = async (r: number, c: number) => {
    if (!user || !room || !state || !myPlayer || !isMyTurn || busy || liveVerifyPending) return;
    unlockAudio();
    const key = `${r},${c}`;
    if (pathSoFar.length > 0 && nextKeys.has(key)) {
      const ext = [...pathSoFar, { r, c }];
      const matching = candidateTurns.filter((t) => t.path.length >= ext.length && ext.every((p, i) => t.path[i].r === p.r && t.path[i].c === p.c));
      if (matching.length === 1 && matching[0].path.length === ext.length) {
        const next = applyCheckersTurn(state, matching[0], myPlayer);
        if (!next) return;
        const opp: CheckersPlayer = myPlayer === 1 ? 2 : 1;
        const win = checkCheckersWinner(next, opp);
        const winnerUid = win === 'draw' ? 'draw' : win === 1 ? room.p1Id : win === 2 ? room.p2Id : '';
        setBusy(true);
        playSelect(muted);
        try {
          await submitBoardTurn(user, room, {
            payload: formatCheckersTurn(matching[0]),
            nextBoardState: encodeCheckersState(next),
            pendingOutcome: win ? { winner: winnerUid, endReason: win === 'draw' ? 'draw' : 'win' } : undefined,
          });
          setPathSoFar([]);
        } catch (err) {
          setErrorMsg(err instanceof Error ? err.message : String(err));
        } finally {
          setBusy(false);
        }
        return;
      }
      setPathSoFar(ext);
      playSelect(muted);
      return;
    }
    if (startKeys.has(key)) { setPathSoFar([{ r, c }]); playSelect(muted); }
    else setPathSoFar([]);
  };

  const leaveRoom = async () => {
    if (room && user && room.status === 'waiting' && room.hostId === user.uid) {
      try { await cancelWaitingBoardRoom(room.roomCode); } catch {}
    }
    setActiveRoomCode(null);
    setRoom(null);
    setPathSoFar([]);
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
            <div className="flex items-center gap-2 text-amber-800"><Plus className="h-4 w-4" /><h3 className="text-sm font-black">{zh ? '建立跳棋房間' : 'Create Checkers Room'}</h3></div>
            <div className="flex flex-wrap gap-1.5">
              {(['random', 'p1', 'p2'] as BoardSidePref[]).map((p) => (
                <button key={p} type="button" onClick={() => setSidePref(p)} className={`rounded-lg px-2.5 py-1 text-xs font-bold ${sidePref === p ? 'bg-amber-700 text-white' : 'bg-slate-100 text-slate-700'}`}>
                  {p === 'random' ? (zh ? '隨機' : 'Random') : p === 'p1' ? (zh ? '紅方先手' : 'Red First') : zh ? '黑方後手' : 'Black 2nd'}
                </button>
              ))}
            </div>
            <button type="button" disabled={busy} onClick={() => { void handleCreate(); }} className="mt-auto inline-flex items-center justify-center gap-1 rounded-xl border-2 border-amber-900 bg-amber-700 px-4 py-2 text-xs font-black text-white disabled:opacity-50"><Wifi className="h-4 w-4" />{zh ? '開房對戰' : 'Create Room'}</button>
          </section>
          <section className="flex flex-col gap-2.5 rounded-2xl border-2 border-emerald-200 bg-white p-3 shadow-sm">
            <div className="flex items-center gap-2 text-emerald-800"><Users className="h-4 w-4" /><h3 className="text-sm font-black">{zh ? '輸入房號加入' : 'Join by Code'}</h3></div>
            <input type="text" value={joinCode} onChange={(e) => setJoinCode(normalizeRoomCode(e.target.value))} placeholder="AB3K9Q" maxLength={6} className="w-full rounded-xl border-2 border-slate-200 bg-slate-50 px-3 py-1.5 text-center font-mono text-xl font-black tracking-[0.3em] uppercase" />
            <button type="button" disabled={busy || joinCode.length !== 6} onClick={() => { void handleJoin(); }} className="mt-auto inline-flex items-center justify-center gap-1 rounded-xl border-2 border-emerald-700 bg-emerald-500 px-4 py-2 text-xs font-black text-white disabled:opacity-50"><Users className="h-4 w-4" />{zh ? '加入對戰' : 'Join Match'}</button>
          </section>
        </div>
      ) : null}

      {user && room?.status === 'waiting' ? (
        <section className="flex shrink-0 flex-col items-center gap-3 rounded-2xl border-2 border-amber-300 bg-white p-5 text-center shadow-sm">
          <div className="font-mono text-4xl font-black tracking-[0.35em] text-amber-800">{room.roomCode}</div>
          <div className="flex gap-2">
            <button type="button" onClick={() => { void navigator.clipboard.writeText(buildInviteUrl('/games/checkers', room.roomCode)).then(() => { setCopied(true); window.setTimeout(() => setCopied(false), 1800); }); }} className="inline-flex items-center gap-1 rounded-xl bg-sky-600 px-3.5 py-2 text-xs font-extrabold text-white">{copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}{copied ? (zh ? '已複製！' : 'Copied!') : zh ? '複製連結' : 'Copy Link'}</button>
            <button type="button" onClick={() => { void leaveRoom(); }} className="rounded-xl bg-slate-100 px-3.5 py-2 text-xs font-extrabold text-slate-700">{zh ? '取消' : 'Cancel'}</button>
          </div>
        </section>
      ) : null}

      {user && room && room.status !== 'waiting' && state && myPlayer ? (
        <div className="flex min-h-0 flex-1 flex-col gap-1.5 overflow-hidden">
          <section className="flex shrink-0 flex-wrap items-center justify-between gap-1.5 rounded-2xl border border-amber-200 bg-white p-2 text-xs shadow-sm">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="rounded-lg bg-slate-100 px-2 py-0.5 font-mono font-black">{room.roomCode}</span>
              <span className="font-extrabold">{myPlayer === 1 ? (zh ? '紅方 P1' : 'Red P1') : zh ? '黑方 P2' : 'Black P2'}</span>
              <span className={`rounded-lg px-2 py-0.5 font-extrabold ${isMyTurn ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-100 text-slate-600'}`}>
                {room.status === 'completed'
                  ? room.winner === 'void' ? (zh ? '作廢' : 'Voided') : room.winner === 'draw' ? (zh ? '和局' : 'Draw') : room.winner === user.uid ? (zh ? '你獲勝！' : 'You Won!') : zh ? '對手獲勝' : 'Opponent Won'
                  : isMyTurn ? (zh ? '輪到你！' : 'Your Turn!') : zh ? '對手思考中…' : 'Opponent…'}
              </span>
            </div>
            <div className="flex gap-1">
              {room.status === 'active' || room.status === 'pending_outcome' ? <button type="button" onClick={() => { void resignBoardRoom(user, room); }} className="inline-flex items-center gap-1 rounded-xl bg-rose-50 px-2 py-1 font-extrabold text-rose-700"><Flag className="h-3.5 w-3.5" />{zh ? '認輸' : 'Resign'}</button> : null}
              <button type="button" onClick={() => { void leaveRoom(); }} className="rounded-xl bg-slate-100 px-2 py-1 font-extrabold text-slate-700">{zh ? '離開' : 'Leave'}</button>
            </div>
          </section>

          <div ref={boardAreaRef} className="relative flex min-h-0 w-full flex-1 items-center justify-center overflow-hidden">
            <div className="rounded-3xl border-4 border-amber-950 bg-amber-900 p-2 shadow-xl sm:p-2.5" style={{ width: boardSide, height: boardSide }}>
              <div className="grid h-full w-full overflow-hidden rounded-xl" style={{ gridTemplateColumns: `repeat(${CHECKERS_SIZE}, minmax(0, 1fr))` }}>
                {state.board.map((row, r) => row.map((cell, c) => {
                  const dark = (r + c) % 2 === 1;
                  const key = `${r},${c}`;
                  const o = ownerOf(cell);
                  const isNext = nextKeys.has(key);
                  return (
                    <button key={key} type="button" disabled={!isMyTurn || busy || liveVerifyPending} onClick={() => { void handleCellClick(r, c); }} className={`relative flex aspect-square items-center justify-center ${dark ? 'bg-amber-800' : 'bg-amber-100'} ${isNext ? 'ring-4 ring-inset ring-emerald-400' : ''}`}>
                      {cell !== 0 ? (
                        <span className={`flex h-[78%] w-[78%] items-center justify-center rounded-full border-2 shadow-md ${o === 1 ? 'border-rose-900 bg-gradient-to-b from-rose-400 to-rose-600 text-amber-200' : 'border-slate-950 bg-gradient-to-b from-slate-600 to-slate-900 text-amber-300'}`}>
                          {isKing(cell) ? <Crown className="h-4 w-4 sm:h-5 sm:w-5" /> : null}
                        </span>
                      ) : isNext ? <span className="h-3.5 w-3.5 rounded-full bg-emerald-400" /> : null}
                    </button>
                  );
                }))}
              </div>
            </div>

            {room.status === 'completed' ? (
              <div className="pointer-events-none absolute inset-0 z-20 flex items-center justify-center p-3">
                <div className="pointer-events-auto flex flex-wrap items-center justify-center gap-3 rounded-2xl border-2 border-amber-300 bg-amber-50/95 px-5 py-3 text-sm font-black text-amber-950 shadow-xl backdrop-blur-sm">
                  <Trophy className="h-5 w-5 text-amber-500" />
                  <span>{room.winner === 'void' ? (zh ? '對局作廢' : 'Voided') : room.winner === 'draw' ? (zh ? '和局！' : 'Draw!') : room.winner === user.uid ? (zh ? '恭喜獲勝！' : 'You Won!') : zh ? '對手獲勝' : 'Opponent Won'}</span>
                  <button type="button" onClick={() => { void leaveRoom(); }} className="rounded-xl bg-amber-700 px-3 py-1 text-xs font-black text-white">
                    {zh ? '回大廳' : 'Lobby'}
                  </button>
                </div>
              </div>
            ) : null}
          </div>
        </div>
      ) : null}
    </div>
  );
}

export default CheckersOnlineView;

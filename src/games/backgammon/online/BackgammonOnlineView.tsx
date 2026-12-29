import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import confetti from 'canvas-confetti';
import { onAuthStateChanged, type User } from 'firebase/auth';
import { Check, Copy, Flag, Plus, Trophy, Undo2, Users, Wifi } from 'lucide-react';
import { playGameOver, playSelect, playStageClear } from '../../../platform/audio';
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
import { BackgammonBoard } from '../BackgammonBoard';
import {
  applyBgStep,
  checkBgWinner,
  createBgState,
  decodeBgState,
  deriveBackgammonDice,
  encodeBgState,
  formatBgSteps,
  getLegalBgTurns,
  replayBackgammonMoves,
  type BgPlayer,
  type BgStep,
} from '../engine/backgammon';

export function BackgammonOnlineView({ language, muted }: { language: Language; muted: boolean }) {
  const zh = language === 'zhTW';
  const [user, setUser] = useState<User | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [sidePref, setSidePref] = useState<BoardSidePref>('random');
  const [joinCode, setJoinCode] = useState(() => readRoomCodeFromUrl() ?? '');
  const [activeRoomCode, setActiveRoomCode] = useState<string | null>(null);
  const [room, setRoom] = useState<BoardRoomDoc | null>(null);
  const [stepsTaken, setStepsTaken] = useState<BgStep[]>([]);
  const [selectedFrom, setSelectedFrom] = useState<number | null>(null);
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
    return subscribeBoardRoom(activeRoomCode, (next) => {
      setRoom(next);
      setStepsTaken([]);
      setSelectedFrom(null);
      if (!next) { setActiveRoomCode(null); setErrorMsg(zh ? '房間已關閉。' : 'Room closed.'); }
    }, (err) => setErrorMsg(err instanceof Error ? err.message : String(err)));
  }, [activeRoomCode, user, zh]);

  const baseState = useMemo(() => (room ? decodeBgState(room.boardState) : null), [room]);
  const myPlayer: BgPlayer | null = user && room ? (room.p1Id === user.uid ? 1 : room.p2Id === user.uid ? 2 : null) : null;
  const activePlayer: BgPlayer = room?.turn === 'p2' ? 2 : 1;
  const isMyTurn = Boolean(user && room && room.status === 'active' && ((room.turn === 'p1' && room.p1Id === user.uid) || (room.turn === 'p2' && room.p2Id === user.uid)));
  const fullDice = useMemo(() => (room && room.status === 'active' ? deriveBackgammonDice(room.seed, room.turnCount) : []), [room]);

  const currentState = useMemo(() => {
    if (!baseState) return null;
    let cur = baseState;
    for (const st of stepsTaken) cur = applyBgStep(cur, st, activePlayer) ?? cur;
    return cur;
  }, [activePlayer, baseState, stepsTaken]);

  const remainingDice = useMemo(() => {
    const rem = fullDice.slice();
    for (const st of stepsTaken) {
      const idx = rem.indexOf(st.die);
      if (idx >= 0) rem.splice(idx, 1);
    }
    return rem;
  }, [fullDice, stepsTaken]);

  const legalFullTurns = useMemo(() => (baseState && room?.status === 'active' ? getLegalBgTurns(baseState, fullDice, activePlayer) : [[]]), [activePlayer, baseState, fullDice, room?.status]);
  const matchingTurns = useMemo(() => legalFullTurns.filter((seq) => seq.length >= stepsTaken.length && stepsTaken.every((st, i) => seq[i].from === st.from && seq[i].to === st.to && seq[i].die === st.die)), [legalFullTurns, stepsTaken]);
  const nextSteps = useMemo(() => matchingTurns.filter((seq) => seq.length > stepsTaken.length).map((seq) => seq[stepsTaken.length]), [matchingTurns, stepsTaken]);
  const selectableFroms = useMemo(() => new Set(nextSteps.map((s) => s.from)), [nextSteps]);
  const validTargets = useMemo(() => (selectedFrom === null ? new Set<number>() : new Set(nextSteps.filter((s) => s.from === selectedFrom).map((s) => s.to))), [nextSteps, selectedFrom]);
  const turnComplete = Boolean(isMyTurn && nextSteps.length === 0);

  const verifyPendingOutcome = useCallback(async (target: BoardRoomDoc, attempt: number = 0) => {
    if (!user || target.status !== 'pending_outcome' || target.pendingClaimBy === user.uid) return;
    try {
      const moves = await fetchBoardMoves(target.roomCode);
      if (moves.length !== target.turnCount && attempt === 0) { window.setTimeout(() => { void verifyPendingOutcome(target, 1); }, 900); return; }
      const res = replayBackgammonMoves(target.seed, moves, target.p1Id, target.p2Id);
      const expectedWinner = res.winner === 1 ? target.p1Id : res.winner === 2 ? target.p2Id : '';
      if (res.valid && encodeBgState(res.state) === target.boardState && res.winner !== null && expectedWinner === target.pendingWinner) {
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
        if (moves.length !== room.turnCount && attempt === 0) { window.setTimeout(() => { void run(1); }, 800); return; }
        const res = replayBackgammonMoves(room.seed, moves, room.p1Id, room.p2Id);
        if (!res.valid || encodeBgState(res.state) !== room.boardState || res.winner !== null) {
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
    if (room.winner === user.uid) { playStageClear(muted); try { void confetti({ particleCount: 80, spread: 70, origin: { y: 0.6 } }); } catch {} }
    else if (room.winner !== 'void') playGameOver(muted);
  }, [muted, room, user]);

  const handleCreate = async () => {
    if (!user) return;
    setBusy(true); setErrorMsg(null);
    try {
      const code = await createBoardRoom(user, { gameType: 'backgammon', variant: 'standard', initialBoardState: encodeBgState(createBgState()), hostSidePref: sidePref });
      setActiveRoomCode(code); setJoinCode(code);
    } catch (err) { setErrorMsg(err instanceof Error ? err.message : String(err)); }
    finally { setBusy(false); }
  };

  const handleJoin = async () => {
    if (!user) return;
    const normalized = normalizeRoomCode(joinCode);
    if (!isValidRoomCode(normalized)) { setErrorMsg(zh ? '請輸入 6 碼房號。' : 'Invalid code.'); return; }
    setBusy(true); setErrorMsg(null);
    try {
      const res = await joinBoardRoom(user, normalized, 'backgammon');
      if (!res.ok || !res.roomCode) setErrorMsg(res.reason === 'wrong_game' ? (zh ? '房號屬於其他遊戲。' : 'Wrong game.') : zh ? '無法加入。' : 'Join failed.');
      else setActiveRoomCode(res.roomCode);
    } catch (err) { setErrorMsg(err instanceof Error ? err.message : String(err)); }
    finally { setBusy(false); }
  };

  const handleCommit = async () => {
    if (!user || !room || !currentState || !turnComplete || busy || liveVerifyPending) return;
    setBusy(true); playSelect(muted);
    const win = checkBgWinner(currentState);
    const winnerUid = win ? (win === 1 ? room.p1Id : room.p2Id) : '';
    try {
      await submitBoardTurn(user, room, {
        payload: formatBgSteps(stepsTaken),
        nextBoardState: encodeBgState(currentState),
        pendingOutcome: win ? { winner: winnerUid, endReason: 'win' } : undefined,
      });
      setStepsTaken([]); setSelectedFrom(null);
    } catch (err) { setErrorMsg(err instanceof Error ? err.message : String(err)); }
    finally { setBusy(false); }
  };

  const leaveRoom = async () => {
    if (room && user && room.status === 'waiting' && room.hostId === user.uid) { try { await cancelWaitingBoardRoom(room.roomCode); } catch {} }
    setActiveRoomCode(null); setRoom(null); setStepsTaken([]); setSelectedFrom(null); verifiedKeyRef.current = null; liveVerifiedTurnRef.current = -1;
  };

  return (
    <div className="flex flex-col gap-3">
      <OnlineAuthCard language={language} user={user} authLoading={authLoading} compact />
      {errorMsg ? <div className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-bold text-rose-700">{errorMsg}</div> : null}

      {user && !activeRoomCode ? (
        <div className="grid gap-3 sm:grid-cols-2">
          <section className="flex flex-col gap-3 rounded-2xl border-2 border-amber-200 bg-white p-4 shadow-sm">
            <div className="flex items-center gap-2 text-amber-900"><Plus className="h-4 w-4" /><h3 className="text-sm font-black">{zh ? '建立雙陸棋房間' : 'Create Backgammon'}</h3></div>
            <div className="flex flex-wrap gap-1.5">
              {(['random', 'p1', 'p2'] as BoardSidePref[]).map((p) => (
                <button key={p} type="button" onClick={() => setSidePref(p)} className={`rounded-lg px-2.5 py-1 text-xs font-bold ${sidePref === p ? 'bg-amber-800 text-white' : 'bg-slate-100 text-slate-700'}`}>
                  {p === 'random' ? (zh ? '隨機' : 'Random') : p === 'p1' ? (zh ? '白方先手' : 'White 1st') : zh ? '黑方後手' : 'Black 2nd'}
                </button>
              ))}
            </div>
            <button type="button" disabled={busy} onClick={() => { void handleCreate(); }} className="mt-auto inline-flex items-center justify-center gap-1 rounded-xl border-2 border-amber-950 bg-amber-800 px-4 py-2 text-xs font-black text-white active:brightness-95 disabled:opacity-50"><Wifi className="h-4 w-4" />{zh ? '開房對戰' : 'Create Room'}</button>
          </section>
          <section className="flex flex-col gap-3 rounded-2xl border-2 border-emerald-200 bg-white p-4 shadow-sm">
            <div className="flex items-center gap-2 text-emerald-800"><Users className="h-4 w-4" /><h3 className="text-sm font-black">{zh ? '輸入房號加入' : 'Join by Code'}</h3></div>
            <input type="text" value={joinCode} onChange={(e) => setJoinCode(normalizeRoomCode(e.target.value))} placeholder="AB3K9Q" maxLength={6} className="w-full rounded-xl border-2 border-slate-200 bg-slate-50 px-3 py-2 text-center font-mono text-xl font-black tracking-[0.3em] uppercase" />
            <button type="button" disabled={busy || joinCode.length !== 6} onClick={() => { void handleJoin(); }} className="mt-auto inline-flex items-center justify-center gap-1 rounded-xl border-2 border-emerald-700 bg-emerald-500 px-4 py-2 text-xs font-black text-white active:brightness-95 disabled:opacity-50"><Users className="h-4 w-4" />{zh ? '加入對戰' : 'Join Match'}</button>
          </section>
        </div>
      ) : null}

      {user && room?.status === 'waiting' ? (
        <section className="flex flex-col items-center gap-3 rounded-2xl border-2 border-amber-300 bg-white p-6 text-center shadow-sm">
          <div className="font-mono text-4xl font-black tracking-[0.35em] text-amber-800">{room.roomCode}</div>
          <div className="flex gap-2">
            <button type="button" onClick={() => { void navigator.clipboard.writeText(buildInviteUrl('/games/backgammon', room.roomCode)).then(() => { setCopied(true); window.setTimeout(() => setCopied(false), 1800); }); }} className="inline-flex items-center gap-1 rounded-xl bg-sky-600 px-3.5 py-2 text-xs font-extrabold text-white">{copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}{copied ? (zh ? '已複製！' : 'Copied!') : zh ? '複製連結' : 'Copy Link'}</button>
            <button type="button" onClick={() => { void leaveRoom(); }} className="rounded-xl bg-slate-100 px-3.5 py-2 text-xs font-extrabold text-slate-700">{zh ? '取消' : 'Cancel'}</button>
          </div>
        </section>
      ) : null}

      {user && room && room.status !== 'waiting' && currentState && myPlayer ? (
        <div className="flex min-h-0 flex-1 flex-col gap-2">
          <section className="flex shrink-0 flex-wrap items-center justify-between gap-1.5 rounded-2xl border border-amber-200 bg-white px-2.5 py-2 text-xs shadow-sm">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="rounded-lg bg-slate-100 px-2 py-0.5 font-mono font-black">{room.roomCode}</span>
              <span className="font-extrabold">{myPlayer === 1 ? (zh ? '白方 P1' : 'White P1') : zh ? '黑方 P2' : 'Black P2'}</span>
              <span className={`rounded-lg px-2 py-0.5 font-extrabold ${isMyTurn ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-100 text-slate-600'}`}>
                {room.status === 'completed' ? (room.winner === 'void' ? (zh ? '作廢' : 'Voided') : room.winner === user.uid ? (zh ? '你獲勝！' : 'You Won!') : zh ? '對手獲勝' : 'Opponent Won') : isMyTurn ? (zh ? '輪到你！' : 'Your Turn!') : zh ? '對手回合…' : 'Opponent…'}
              </span>
            </div>
            <div className="flex flex-wrap gap-1">
              <button type="button" disabled={stepsTaken.length === 0 || !isMyTurn} onClick={() => { setStepsTaken((p) => p.slice(0, -1)); setSelectedFrom(null); }} className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-slate-50 px-2 py-1 font-extrabold disabled:opacity-40"><Undo2 className="h-3.5 w-3.5" />{zh ? '退步' : 'Undo'}</button>
              <button type="button" disabled={!turnComplete || busy || liveVerifyPending} onClick={() => { void handleCommit(); }} className={`inline-flex items-center gap-1 rounded-xl px-2.5 py-1 font-black text-white disabled:opacity-40 ${turnComplete ? 'tool-ready-amber bg-emerald-600' : 'bg-slate-400'}`}><Check className="h-3.5 w-3.5" />{zh ? '送出回合' : 'Submit'}</button>
              {room.status === 'active' || room.status === 'pending_outcome' ? <button type="button" onClick={() => { void resignBoardRoom(user, room); }} className="inline-flex items-center gap-1 rounded-xl bg-rose-50 px-2 py-1 font-extrabold text-rose-700"><Flag className="h-3.5 w-3.5" />{zh ? '認輸' : 'Resign'}</button> : null}
              <button type="button" onClick={() => { void leaveRoom(); }} className="rounded-xl bg-slate-100 px-2 py-1 font-extrabold text-slate-700">{zh ? '離開' : 'Leave'}</button>
            </div>
          </section>

          <div className="relative flex min-h-0 flex-1 items-center justify-center overflow-hidden">
            <BackgammonBoard
              state={currentState}
              dice={remainingDice}
              activePlayer={activePlayer}
              selectedFrom={selectedFrom}
              selectableFroms={selectableFroms}
              validTargets={validTargets}
              disabled={!isMyTurn || busy || liveVerifyPending}
              zh={zh}
              halfHeight={132}
              onSelectPoint={(pt) => {
                if (!isMyTurn) return;
                if (selectedFrom !== null && validTargets.has(pt)) {
                  const st = nextSteps.find((s) => s.from === selectedFrom && s.to === pt);
                  if (st) { setStepsTaken((p) => [...p, st]); setSelectedFrom(null); playSelect(muted); return; }
                }
                if (selectableFroms.has(pt)) { setSelectedFrom((prev) => (prev === pt ? null : pt)); playSelect(muted); }
                else setSelectedFrom(null);
              }}
              onBearOff={() => {
                if (selectedFrom === null) return;
                const st = nextSteps.find((s) => s.from === selectedFrom && s.to === 24);
                if (st) { setStepsTaken((p) => [...p, st]); setSelectedFrom(null); playSelect(muted); }
              }}
            />

            {room.status === 'completed' ? (
              <div className="absolute inset-0 z-20 flex items-center justify-center p-4">
                <div className="flex items-center justify-center gap-2 rounded-2xl border-2 border-amber-300 bg-amber-50/95 px-4 py-2 text-sm font-black text-amber-950 shadow-lg backdrop-blur-sm">
                  <Trophy className="h-5 w-5 text-amber-500" />
                  <span>{room.winner === 'void' ? (zh ? '對局作廢' : 'Voided') : room.winner === user.uid ? (zh ? '恭喜獲勝！' : 'You Won!') : zh ? '對手獲勝' : 'Opponent Won'}</span>
                </div>
              </div>
            ) : null}
          </div>
        </div>
      ) : null}
    </div>
  );
}

export default BackgammonOnlineView;

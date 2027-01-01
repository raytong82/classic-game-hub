import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import confetti from 'canvas-confetti';
import { onAuthStateChanged, type User } from 'firebase/auth';
import { Check, Copy, Dices, Flag, Trophy, Users, Wifi } from 'lucide-react';
import { playGameOver, playMatch, playSelect, playStageClear, unlockAudio } from '../../../platform/audio';
import { OnlineAuthCard } from '../../../platform/online/OnlineAuthCard';
import { auth } from '../../../platform/online/firebaseClient';
import {
  cancelWaitingBoardRoom,
  confirmBoardOutcome,
  createBoardRoom,
  disputeBoardRoom,
  fetchBoardMoves,
  joinBoardRoom,
  resignBoardRoom,
  submitBoardTurn,
  subscribeBoardRoom,
  type BoardRoomDoc,
} from '../../../platform/online/boardRoomService';
import { buildInviteUrl, clearRoomCodeFromUrl, normalizeRoomCode, readRoomCodeFromUrl } from '../../../platform/online/roomCode';
import type { Language } from '../../../platform/types';
import { DieButton } from '../YahtzeeGame';
import {
  YAHTZEE_CATEGORIES,
  YAHTZEE_LABELS,
  applyYahtzee2PTurn,
  createYahtzee2PState,
  decodeYahtzeeAction,
  deserializeYahtzee2PState,
  encodeYahtzeeAction,
  getYahtzee2PWinner,
  getYahtzeeTotals,
  rollYahtzeeDiceSeeded,
  scoreYahtzeeCategory,
  serializeYahtzee2PState,
  type YahtzeeCategory,
} from '../engine/yahtzee';

export function replayYahtzeeRoomMoves(
  seed: number,
  moves: Array<{ turnIndex: number; playerId: string; payload: string; stateAfter: string }>,
  p1Id: string,
  p2Id: string,
  expectedFinalState: string,
): { valid: boolean; winnerUid: string | null } {
  const sorted = moves.slice().sort((a, b) => a.turnIndex - b.turnIndex);
  let cur = createYahtzee2PState();
  for (let i = 0; i < sorted.length; i++) {
    const m = sorted[i];
    if (m.turnIndex !== i) return { valid: false, winnerUid: null };
    const expectedPlayer = cur.turnCount % 2 === 0 ? p1Id : p2Id;
    if (m.playerId !== expectedPlayer) return { valid: false, winnerUid: null };
    const act = decodeYahtzeeAction(m.payload);
    if (!act) return { valid: false, winnerUid: null };
    const next = applyYahtzee2PTurn(cur, seed, act);
    if (!next) return { valid: false, winnerUid: null };
    if (serializeYahtzee2PState(next) !== m.stateAfter) return { valid: false, winnerUid: null };
    cur = next;
  }
  if (serializeYahtzee2PState(cur) !== expectedFinalState) return { valid: false, winnerUid: null };
  const w = getYahtzee2PWinner(cur);
  return { valid: true, winnerUid: w === 'p1' ? p1Id : w === 'p2' ? p2Id : w === 'draw' ? 'draw' : null };
}

export function YahtzeeOnlineView({ language, muted }: { language: Language; muted: boolean }) {
  const zh = language === 'zhTW';
  const [user, setUser] = useState<User | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [joinCode, setJoinCode] = useState(() => readRoomCodeFromUrl() ?? '');
  const [activeRoomCode, setActiveRoomCode] = useState<string | null>(null);
  const [room, setRoom] = useState<BoardRoomDoc | null>(null);
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [pendingElapsedMs, setPendingElapsedMs] = useState(0);

  const [rollIndex, setRollIndex] = useState(0);
  const [hold1, setHold1] = useState(-1);
  const [hold2, setHold2] = useState(-1);
  const [held, setHeld] = useState<boolean[]>([false, false, false, false, false]);
  const [dice, setDice] = useState<number[]>([1, 2, 3, 4, 5]);
  const turnSyncKeyRef = useRef<string>('');
  const verifiedKeyRef = useRef<string | null>(null);
  const celebratedRef = useRef<string | null>(null);

  useEffect(() => onAuthStateChanged(auth, (u) => { setUser(u); setAuthLoading(false); }), []);

  useEffect(() => {
    if (!user || !activeRoomCode) return;
    return subscribeBoardRoom(
      activeRoomCode,
      (next) => {
        setRoom(next);
        if (!next) { setActiveRoomCode(null); setErrorMsg(zh ? '房間已關閉。' : 'Room closed.'); }
      },
      (err) => setErrorMsg(err instanceof Error ? err.message : String(err)),
    );
  }, [activeRoomCode, user, zh]);

  const yState = useMemo(() => (room ? deserializeYahtzee2PState(room.boardState) : null), [room]);
  const mySide: 'p1' | 'p2' | null = room && user ? (room.p1Id === user.uid ? 'p1' : room.p2Id === user.uid ? 'p2' : null) : null;
  const isMyTurn = Boolean(room && mySide && room.status === 'active' && room.turn === mySide);

  useEffect(() => {
    if (!room || !yState || room.status !== 'active') return;
    const key = `${room.roomCode}:${yState.turnCount}`;
    if (turnSyncKeyRef.current === key) return;
    turnSyncKeyRef.current = key;
    setRollIndex(0);
    setHold1(-1);
    setHold2(-1);
    setHeld([false, false, false, false, false]);
    setDice(rollYahtzeeDiceSeeded(room.seed, yState.turnCount, 0, [], 0));
  }, [room, yState]);

  useEffect(() => {
    if (!room || room.status !== 'pending_outcome') { setPendingElapsedMs(0); return; }
    const startMs = room.updatedAt?.toMillis() ?? Date.now();
    const id = window.setInterval(() => setPendingElapsedMs(Math.max(0, Date.now() - startMs)), 1000);
    return () => window.clearInterval(id);
  }, [room]);

  const verifyPending = useCallback(async (target: BoardRoomDoc, attempt: number = 0) => {
    if (!user || target.status !== 'pending_outcome' || target.pendingClaimBy === user.uid) return;
    try {
      const moves = await fetchBoardMoves(target.roomCode);
      if (moves.length < target.turnCount && attempt === 0) {
        window.setTimeout(() => { void verifyPending(target, 1); }, 900);
        return;
      }
      const rep = replayYahtzeeRoomMoves(target.seed, moves, target.p1Id, target.p2Id, target.boardState);
      if (rep.valid && rep.winnerUid && rep.winnerUid === target.pendingWinner) {
        await confirmBoardOutcome(target.roomCode, rep.winnerUid, rep.winnerUid === 'draw' ? 'draw' : 'win');
      } else {
        await disputeBoardRoom(target.roomCode);
      }
    } catch {
      if (attempt === 0) window.setTimeout(() => { void verifyPending(target, 1); }, 900);
      else verifiedKeyRef.current = null;
    }
  }, [user]);

  useEffect(() => {
    if (!user || !room || room.status !== 'pending_outcome' || room.pendingClaimBy === user.uid) return;
    const key = `${room.roomCode}:${room.turnCount}`;
    if (verifiedKeyRef.current === key) return;
    verifiedKeyRef.current = key;
    void verifyPending(room, 0);
  }, [room, user, verifyPending]);

  useEffect(() => {
    if (!user || !room || room.status !== 'completed') return;
    if (celebratedRef.current === room.roomCode) return;
    celebratedRef.current = room.roomCode;
    if (room.winner === user.uid) {
      playStageClear(muted);
      try { void confetti({ particleCount: 80, spread: 70, origin: { y: 0.6 } }); } catch {}
    } else if (room.winner !== 'draw' && room.winner !== 'void') playGameOver(muted);
  }, [muted, room, user]);

  const handleRoll = () => {
    if (!room || !yState || !isMyTurn || rollIndex >= 2 || busy) return;
    unlockAudio();
    const mask = held.reduce((m, h, i) => (h ? m | (1 << i) : m), 0);
    const nextRoll = rollIndex + 1;
    if (nextRoll === 1) setHold1(mask);
    else setHold2(mask);
    setDice(rollYahtzeeDiceSeeded(room.seed, yState.turnCount, nextRoll, dice, mask));
    setRollIndex(nextRoll);
    playSelect(muted);
  };

  const handlePickCategory = async (cat: YahtzeeCategory) => {
    if (!user || !room || !yState || !mySide || !isMyTurn || busy) return;
    if (yState[mySide][cat] !== undefined) return;
    const catIdx = YAHTZEE_CATEGORIES.indexOf(cat);
    const act = { hold1, hold2, catIdx };
    const next = applyYahtzee2PTurn(yState, room.seed, act);
    if (!next) return;
    setBusy(true); setErrorMsg(null);
    try {
      const w = getYahtzee2PWinner(next);
      await submitBoardTurn(user, room, {
        payload: encodeYahtzeeAction(act),
        nextBoardState: serializeYahtzee2PState(next),
        pendingOutcome: w
          ? { winner: w === 'p1' ? room.p1Id : w === 'p2' ? room.p2Id : 'draw', endReason: w === 'draw' ? 'draw' : 'win' }
          : undefined,
      });
      playMatch(2, muted);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(false);
    }
  };

  const handleCreate = async () => {
    if (!user) return;
    setBusy(true); setErrorMsg(null);
    try {
      const code = await createBoardRoom(user, {
        gameType: 'yahtzee',
        variant: 'standard',
        initialBoardState: serializeYahtzee2PState(createYahtzee2PState()),
        hostSidePref: 'p1',
      });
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
      const res = await joinBoardRoom(user, code, 'yahtzee');
      if (!res.ok) setErrorMsg(zh ? '無法加入房間（房號無效或已滿）。' : 'Unable to join room.');
      else setActiveRoomCode(code);
    } catch (err) { setErrorMsg(err instanceof Error ? err.message : String(err)); }
    finally { setBusy(false); }
  };

  const leaveRoom = async () => {
    if (room && user && room.status === 'waiting' && room.hostId === user.uid) {
      try { await cancelWaitingBoardRoom(room.roomCode); } catch {}
    }
    setActiveRoomCode(null); setRoom(null); clearRoomCodeFromUrl();
  };

  if (authLoading) return <div className="rounded-2xl border bg-white p-6 text-center text-sm font-bold text-rose-700">{zh ? '檢查登入中…' : 'Checking auth…'}</div>;
  if (!user) return <OnlineAuthCard language={language} user={user} authLoading={authLoading} />;

  const p1Tot = yState ? getYahtzeeTotals(yState.p1) : { upper: 0, bonus: 0, total: 0 };
  const p2Tot = yState ? getYahtzeeTotals(yState.p2) : { upper: 0, bonus: 0, total: 0 };

  return (
    <div className="flex h-full min-h-0 flex-col gap-1.5 overflow-hidden">
      {errorMsg ? <div className="shrink-0 rounded-xl border border-rose-200 bg-rose-50 px-3 py-1 text-xs font-bold text-rose-700">{errorMsg}</div> : null}

      {!room ? (
        <div className="grid gap-3 rounded-2xl border border-rose-200 bg-white p-4 shadow-sm sm:grid-cols-2">
          <div className="flex flex-col gap-2">
            <h3 className="text-sm font-black text-slate-900">{zh ? '建立快艇骰子線上房' : 'Create Yahtzee Room'}</h3>
            <p className="text-xs text-slate-500">{zh ? '13 回合輪流擲骰計分，同種子確定性重播驗證（親友休閒賽）。' : '13-round alternating dice duel with deterministic seeded replay (casual play).'}</p>
            <button type="button" disabled={busy} onClick={() => { void handleCreate(); }} className="mt-auto inline-flex items-center justify-center gap-1 rounded-xl border-2 border-rose-800 bg-rose-600 px-3 py-2 text-xs font-black text-white disabled:opacity-50"><Wifi className="h-4 w-4" />{zh ? '開房對決' : 'Create Room'}</button>
          </div>
          <div className="flex flex-col gap-2 border-t pt-3 sm:border-l sm:border-t-0 sm:pl-3 sm:pt-0">
            <h3 className="text-sm font-black text-slate-900">{zh ? '加入好友房號' : 'Join Room'}</h3>
            <input value={joinCode} onChange={(e) => setJoinCode(normalizeRoomCode(e.target.value))} maxLength={6} placeholder="ABC234" className="rounded-xl border-2 border-slate-200 px-3 py-1.5 text-center font-mono text-base font-black tracking-widest uppercase" />
            <button type="button" disabled={busy || joinCode.length !== 6} onClick={() => { void handleJoin(); }} className="mt-auto inline-flex items-center justify-center gap-1 rounded-xl border-2 border-emerald-700 bg-emerald-500 px-3 py-2 text-xs font-black text-white disabled:opacity-50"><Users className="h-4 w-4" />{zh ? '加入對決' : 'Join Room'}</button>
          </div>
        </div>
      ) : room.status === 'waiting' ? (
        <div className="flex flex-col items-center gap-3 rounded-2xl border border-rose-200 bg-white p-5 text-center shadow-sm">
          <div className="text-xs font-bold text-slate-500">{zh ? '等待對手加入快艇骰子…' : 'Waiting for opponent…'}</div>
          <div className="rounded-2xl bg-rose-50 px-5 py-2 font-mono text-2xl font-black tracking-[0.25em] text-rose-900 ring-2 ring-rose-200">{room.roomCode}</div>
          <div className="flex gap-2">
            <button type="button" onClick={() => { void navigator.clipboard.writeText(buildInviteUrl('/games/yahtzee', room.roomCode)).then(() => { setCopied(true); window.setTimeout(() => setCopied(false), 1800); }); }} className="inline-flex items-center gap-1 rounded-xl bg-rose-600 px-3.5 py-2 text-xs font-extrabold text-white">{copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}{copied ? (zh ? '已複製！' : 'Copied!') : zh ? '複製連結' : 'Copy Link'}</button>
            <button type="button" onClick={() => { void leaveRoom(); }} className="rounded-xl bg-slate-100 px-3.5 py-2 text-xs font-extrabold text-slate-700">{zh ? '取消' : 'Cancel'}</button>
          </div>
        </div>
      ) : (
        <div className="relative flex min-h-0 flex-1 flex-col gap-1.5 overflow-hidden">
          <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 rounded-2xl border border-rose-200 bg-white px-3 py-1.5 text-xs font-black">
            <div className="flex items-center gap-3">
              <span className="text-sky-700">P1: {p1Tot.total}</span>
              <span className="text-rose-600">P2: {p2Tot.total}</span>
              <span className={isMyTurn ? 'text-emerald-700' : 'text-slate-500'}>{isMyTurn ? (zh ? '輪到你！' : 'Your Turn!') : zh ? '對手回合…' : 'Opponent…'}</span>
            </div>
            <div className="flex items-center gap-1.5">
              {room.status === 'active' ? <button type="button" onClick={() => { void resignBoardRoom(user, room); }} className="inline-flex items-center gap-1 rounded-lg bg-rose-50 px-2 py-0.5 text-rose-700"><Flag className="h-3 w-3" />{zh ? '棄權' : 'Resign'}</button> : null}
              {room.status === 'pending_outcome' && pendingElapsedMs > 20000 ? <button type="button" onClick={() => { void disputeBoardRoom(room.roomCode); }} className="rounded-lg bg-amber-100 px-2 py-0.5 text-amber-900">{zh ? '作廢逾時' : 'Void'}</button> : null}
              <button type="button" onClick={() => { void leaveRoom(); }} className="rounded-lg bg-slate-100 px-2 py-0.5 text-slate-700">{zh ? '離開' : 'Leave'}</button>
            </div>
          </div>

          <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 rounded-2xl border border-slate-200 bg-rose-50/70 px-3 py-1.5">
            <div className="flex items-center gap-1.5">
              {dice.map((val, i) => (
                <DieButton
                  key={i}
                  idx={i}
                  value={val}
                  held={held[i]}
                  disabled={!isMyTurn || busy}
                  onClick={() => setHeld((prev) => prev.map((h, j) => (j === i ? !h : h)))}
                />
              ))}
            </div>
            <button
              type="button"
              disabled={!isMyTurn || rollIndex >= 2 || busy}
              onClick={handleRoll}
              className="inline-flex items-center gap-1 rounded-xl border-2 border-rose-800 bg-rose-600 px-3 py-1.5 text-xs font-black text-white disabled:opacity-45"
            >
              <Dices className="h-4 w-4" />
              {zh ? `重擲 (${2 - rollIndex})` : `Roll (${2 - rollIndex})`}
            </button>
          </div>

          {yState && mySide ? (
            <div className="grid min-h-0 flex-1 grid-cols-2 gap-1.5 overflow-hidden">
              {[YAHTZEE_CATEGORIES.slice(0, 6), YAHTZEE_CATEGORIES.slice(6)].map((group, gi) => (
                <div key={gi} className="flex min-h-0 flex-col justify-between rounded-2xl border border-slate-200 bg-white p-1.5 shadow-sm">
                  {group.map((cat) => {
                    const myVal = yState[mySide][cat];
                    const oppSide = mySide === 'p1' ? 'p2' : 'p1';
                    const oppVal = yState[oppSide][cat];
                    const preview = scoreYahtzeeCategory(dice, cat);
                    return (
                      <button
                        key={cat}
                        type="button"
                        disabled={!isMyTurn || myVal !== undefined || busy}
                        onClick={() => { void handlePickCategory(cat); }}
                        className="flex items-center justify-between rounded-lg px-2 py-1 text-xs font-bold hover:bg-amber-50 disabled:hover:bg-transparent"
                      >
                        <span className="truncate">{zh ? YAHTZEE_LABELS[cat].zhTW : YAHTZEE_LABELS[cat].en}</span>
                        <span className="flex items-center gap-2 tabular-nums">
                          <span className={`w-6 text-right font-black ${myVal !== undefined ? 'text-sky-700' : isMyTurn ? 'text-amber-600' : 'text-slate-300'}`}>
                            {myVal !== undefined ? myVal : isMyTurn ? preview : '—'}
                          </span>
                          <span className="w-6 text-right font-bold text-rose-500">{oppVal !== undefined ? oppVal : '—'}</span>
                        </span>
                      </button>
                    );
                  })}
                </div>
              ))}
            </div>
          ) : null}

          {room.status === 'completed' ? (
            <div className="pointer-events-none absolute inset-0 z-20 flex items-center justify-center p-2">
              <div className="pointer-events-auto flex items-center gap-3 rounded-2xl border-2 border-amber-300 bg-amber-50/95 px-4 py-2.5 text-sm font-black text-amber-950 shadow-xl">
                <Trophy className="h-5 w-5 text-amber-500" />
                <span>{room.winner === 'void' ? (zh ? '作廢' : 'Voided') : room.winner === 'draw' ? (zh ? '平手！' : 'Draw!') : room.winner === user.uid ? (zh ? '恭喜獲勝！' : 'You Won!') : zh ? '對手獲勝' : 'Opponent Won'}</span>
                <button type="button" onClick={() => { void leaveRoom(); }} className="rounded-xl bg-rose-600 px-3 py-1 text-xs text-white">{zh ? '回大廳' : 'Lobby'}</button>
              </div>
            </div>
          ) : null}
        </div>
      )}
    </div>
  );
}

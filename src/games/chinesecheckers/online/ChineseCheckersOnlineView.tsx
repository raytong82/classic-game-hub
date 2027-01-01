import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import confetti from 'canvas-confetti';
import { onAuthStateChanged, type User } from 'firebase/auth';
import { Check, Copy, Flag, Trophy, Users, Wifi } from 'lucide-react';
import { playGameOver, playMatch, playSelect, playStageClear, unlockAudio } from '../../../platform/audio';
import { useContainerSize } from '../../../platform/layout/useContainerSize';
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
import { ChineseCheckersBoardSvg } from '../ChineseCheckersGame';
import {
  applyCcMove,
  createCcState,
  decodeCcMove,
  deserializeCcState,
  encodeCcMove,
  getCcLegalTargetsFrom,
  getCcWinner,
  serializeCcState,
} from '../engine/chinesecheckers';

export function replayCcRoomMoves(
  moves: Array<{ turnIndex: number; playerId: string; payload: string; stateAfter: string }>,
  p1Id: string,
  p2Id: string,
  expectedFinalState: string,
): { valid: boolean; winnerUid: string | null } {
  const sorted = moves.slice().sort((a, b) => a.turnIndex - b.turnIndex);
  let cur = createCcState();
  for (let i = 0; i < sorted.length; i++) {
    const m = sorted[i];
    if (m.turnIndex !== i) return { valid: false, winnerUid: null };
    const expectedPlayer = cur.turn === 1 ? p1Id : p2Id;
    if (m.playerId !== expectedPlayer) return { valid: false, winnerUid: null };
    const decoded = decodeCcMove(m.payload);
    if (!decoded) return { valid: false, winnerUid: null };
    const next = applyCcMove(cur, decoded);
    if (!next) return { valid: false, winnerUid: null };
    if (serializeCcState(next) !== m.stateAfter) return { valid: false, winnerUid: null };
    cur = next;
  }
  if (serializeCcState(cur) !== expectedFinalState) return { valid: false, winnerUid: null };
  const w = getCcWinner(cur);
  return { valid: true, winnerUid: w === 1 ? p1Id : w === 2 ? p2Id : null };
}

export function ChineseCheckersOnlineView({ language, muted }: { language: Language; muted: boolean }) {
  const zh = language === 'zhTW';
  const [user, setUser] = useState<User | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [joinCode, setJoinCode] = useState(() => readRoomCodeFromUrl() ?? '');
  const [activeRoomCode, setActiveRoomCode] = useState<string | null>(null);
  const [room, setRoom] = useState<BoardRoomDoc | null>(null);
  const [selectedIdx, setSelectedIdx] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [pendingElapsedMs, setPendingElapsedMs] = useState(0);

  const verifiedKeyRef = useRef<string | null>(null);
  const celebratedRef = useRef<string | null>(null);
  const { ref: boardAreaRef, size: boardAreaSize } = useContainerSize<HTMLDivElement>(320, 360);
  const boardSide = Math.max(230, Math.min(440, boardAreaSize.width - 12, boardAreaSize.height - 12));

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
      const rep = replayCcRoomMoves(moves, target.p1Id, target.p2Id, target.boardState);
      if (rep.valid && rep.winnerUid && rep.winnerUid === target.pendingWinner) {
        await confirmBoardOutcome(target.roomCode, rep.winnerUid, 'win');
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
    } else if (room.winner !== 'void') playGameOver(muted);
  }, [muted, room, user]);

  const ccState = useMemo(() => (room ? deserializeCcState(room.boardState) : null), [room]);
  const mySide: 'p1' | 'p2' | null = room && user ? (room.p1Id === user.uid ? 'p1' : room.p2Id === user.uid ? 'p2' : null) : null;
  const isMyTurn = Boolean(room && mySide && room.status === 'active' && room.turn === mySide);
  const targetSet = useMemo(
    () => (ccState && isMyTurn && selectedIdx !== null ? new Set(getCcLegalTargetsFrom(ccState, selectedIdx)) : new Set<number>()),
    [ccState, isMyTurn, selectedIdx],
  );

  const handleHoleClick = async (idx: number) => {
    if (!isMyTurn || !ccState || !user || !room || busy) return;
    unlockAudio();
    if (selectedIdx !== null && targetSet.has(idx)) {
      const next = applyCcMove(ccState, { from: selectedIdx, to: idx });
      if (next) {
        setBusy(true); setErrorMsg(null);
        try {
          const w = getCcWinner(next);
          await submitBoardTurn(user, room, {
            payload: encodeCcMove({ from: selectedIdx, to: idx }),
            nextBoardState: serializeCcState(next),
            pendingOutcome: w ? { winner: w === 1 ? room.p1Id : room.p2Id, endReason: 'win' } : undefined,
          });
          playMatch(2, muted);
          setSelectedIdx(null);
        } catch (err) {
          setErrorMsg(err instanceof Error ? err.message : String(err));
        } finally {
          setBusy(false);
        }
        return;
      }
    }
    const myNum = mySide === 'p1' ? 1 : 2;
    if (ccState.board[idx] === myNum) { playSelect(muted); setSelectedIdx(selectedIdx === idx ? null : idx); }
    else setSelectedIdx(null);
  };

  const handleCreate = async () => {
    if (!user) return;
    setBusy(true); setErrorMsg(null);
    try {
      const code = await createBoardRoom(user, {
        gameType: 'chinesecheckers',
        variant: 'standard',
        initialBoardState: serializeCcState(createCcState()),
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
      const res = await joinBoardRoom(user, code, 'chinesecheckers');
      if (!res.ok) setErrorMsg(zh ? '無法加入房間（房號無效或已滿）。' : 'Unable to join room.');
      else setActiveRoomCode(code);
    } catch (err) { setErrorMsg(err instanceof Error ? err.message : String(err)); }
    finally { setBusy(false); }
  };

  const leaveRoom = async () => {
    if (room && user && room.status === 'waiting' && room.hostId === user.uid) {
      try { await cancelWaitingBoardRoom(room.roomCode); } catch {}
    }
    setActiveRoomCode(null); setRoom(null); setSelectedIdx(null); clearRoomCodeFromUrl();
  };

  if (authLoading) return <div className="rounded-2xl border bg-white p-6 text-center text-sm font-bold text-emerald-700">{zh ? '檢查登入中…' : 'Checking auth…'}</div>;
  if (!user) return <OnlineAuthCard language={language} user={user} authLoading={authLoading} />;

  return (
    <div className="flex h-full min-h-0 flex-col gap-1.5 overflow-hidden">
      {errorMsg ? <div className="shrink-0 rounded-xl border border-rose-200 bg-rose-50 px-3 py-1 text-xs font-bold text-rose-700">{errorMsg}</div> : null}

      {!room ? (
        <div className="grid gap-3 rounded-2xl border border-emerald-200 bg-white p-4 shadow-sm sm:grid-cols-2">
          <div className="flex flex-col gap-2">
            <h3 className="text-sm font-black text-slate-900">{zh ? '建立中國跳棋線上房' : 'Create Chinese Checkers Room'}</h3>
            <p className="text-xs text-slate-500">{zh ? '1v1 星形棋盤連環跳躍，先將 10 顆棋子全部送入對角陣營即勝！' : '1v1 star board with multi-hop jumps — first to fill the opposite corner wins!'}</p>
            <button type="button" disabled={busy} onClick={() => { void handleCreate(); }} className="mt-auto inline-flex items-center justify-center gap-1 rounded-xl border-2 border-emerald-800 bg-emerald-600 px-3 py-2 text-xs font-black text-white disabled:opacity-50"><Wifi className="h-4 w-4" />{zh ? '開房對弈' : 'Create Room'}</button>
          </div>
          <div className="flex flex-col gap-2 border-t pt-3 sm:border-l sm:border-t-0 sm:pl-3 sm:pt-0">
            <h3 className="text-sm font-black text-slate-900">{zh ? '加入好友房號' : 'Join Room'}</h3>
            <input value={joinCode} onChange={(e) => setJoinCode(normalizeRoomCode(e.target.value))} maxLength={6} placeholder="ABC234" className="rounded-xl border-2 border-slate-200 px-3 py-1.5 text-center font-mono text-base font-black tracking-widest uppercase" />
            <button type="button" disabled={busy || joinCode.length !== 6} onClick={() => { void handleJoin(); }} className="mt-auto inline-flex items-center justify-center gap-1 rounded-xl border-2 border-emerald-700 bg-emerald-500 px-3 py-2 text-xs font-black text-white disabled:opacity-50"><Users className="h-4 w-4" />{zh ? '加入對弈' : 'Join Room'}</button>
          </div>
        </div>
      ) : room.status === 'waiting' ? (
        <div className="flex flex-col items-center gap-3 rounded-2xl border border-emerald-200 bg-white p-5 text-center shadow-sm">
          <div className="text-xs font-bold text-slate-500">{zh ? '等待對手加入中國跳棋…' : 'Waiting for opponent…'}</div>
          <div className="rounded-2xl bg-emerald-50 px-5 py-2 font-mono text-2xl font-black tracking-[0.25em] text-emerald-900 ring-2 ring-emerald-200">{room.roomCode}</div>
          <div className="flex gap-2">
            <button type="button" onClick={() => { void navigator.clipboard.writeText(buildInviteUrl('/games/chinesecheckers', room.roomCode)).then(() => { setCopied(true); window.setTimeout(() => setCopied(false), 1800); }); }} className="inline-flex items-center gap-1 rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-extrabold text-white">{copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}{copied ? (zh ? '已複製！' : 'Copied!') : zh ? '複製連結' : 'Copy Link'}</button>
            <button type="button" onClick={() => { void leaveRoom(); }} className="rounded-xl bg-slate-100 px-3.5 py-2 text-xs font-extrabold text-slate-700">{zh ? '取消' : 'Cancel'}</button>
          </div>
        </div>
      ) : (
        <>
          <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 rounded-2xl border border-emerald-200 bg-white px-3 py-1.5 text-xs font-black">
            <div className="flex items-center gap-2">
              <span className={`rounded px-2 py-0.5 ${mySide === 'p1' ? 'bg-rose-100 text-rose-800' : 'bg-blue-100 text-blue-800'}`}>{mySide === 'p1' ? (zh ? '你執紅' : 'You: Red') : zh ? '你執藍' : 'You: Blue'}</span>
              <span className={isMyTurn ? 'text-emerald-700' : 'text-slate-500'}>{isMyTurn ? (zh ? '輪到你！' : 'Your Turn!') : zh ? '等待對手…' : 'Opponent Turn…'}</span>
            </div>
            <div className="flex items-center gap-1.5">
              {room.status === 'active' ? <button type="button" onClick={() => { void resignBoardRoom(user, room); }} className="inline-flex items-center gap-1 rounded-lg bg-rose-50 px-2 py-0.5 text-rose-700"><Flag className="h-3 w-3" />{zh ? '認輸' : 'Resign'}</button> : null}
              {room.status === 'pending_outcome' && pendingElapsedMs > 20000 ? <button type="button" onClick={() => { void disputeBoardRoom(room.roomCode); }} className="rounded-lg bg-amber-100 px-2 py-0.5 text-amber-900">{zh ? '作廢逾時' : 'Void'}</button> : null}
              <button type="button" onClick={() => { void leaveRoom(); }} className="rounded-lg bg-slate-100 px-2 py-0.5 text-slate-700">{zh ? '離開' : 'Leave'}</button>
            </div>
          </div>

          <div ref={boardAreaRef} className="relative flex min-h-0 flex-1 items-center justify-center overflow-hidden">
            {ccState ? (
              <ChineseCheckersBoardSvg
                state={ccState}
                side={boardSide}
                flipped={mySide === 'p2'}
                selectedIdx={selectedIdx}
                targetSet={targetSet}
                disabled={!isMyTurn || busy}
                onHoleClick={(idx) => { void handleHoleClick(idx); }}
                zh={zh}
              />
            ) : null}
            {room.status === 'completed' ? (
              <div className="pointer-events-none absolute inset-0 z-20 flex items-center justify-center p-2">
                <div className="pointer-events-auto flex items-center gap-3 rounded-2xl border-2 border-amber-300 bg-amber-50/95 px-4 py-2.5 text-sm font-black text-amber-950 shadow-xl">
                  <Trophy className="h-5 w-5 text-amber-500" />
                  <span>{room.winner === 'void' ? (zh ? '作廢' : 'Voided') : room.winner === user.uid ? (zh ? '恭喜獲勝！' : 'You Won!') : zh ? '對手獲勝' : 'Opponent Won'}</span>
                  <button type="button" onClick={() => { void leaveRoom(); }} className="rounded-xl bg-emerald-600 px-3 py-1 text-xs text-white">{zh ? '回大廳' : 'Lobby'}</button>
                </div>
              </div>
            ) : null}
          </div>
        </>
      )}
    </div>
  );
}

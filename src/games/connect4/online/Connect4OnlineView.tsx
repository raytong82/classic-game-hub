import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import confetti from 'canvas-confetti';
import { onAuthStateChanged, type User } from 'firebase/auth';
import { Check, Copy, Flag, Handshake, Plus, Trophy, Users, Wifi } from 'lucide-react';
import { playGameOver, playSelect, playStageClear, unlockAudio } from '../../../platform/audio';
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
import { useContainerSize } from '../../../platform/layout/useContainerSize';
import { auth } from '../../../platform/online/firebaseClient';
import {
  buildInviteUrl,
  isValidRoomCode,
  normalizeRoomCode,
  readRoomCodeFromUrl,
} from '../../../platform/online/roomCode';
import type { Language } from '../../../platform/types';
import {
  C4_COLS,
  C4_ROWS,
  applyC4Move,
  checkC4Winner,
  decodeC4Board,
  encodeC4Board,
  replayConnect4Moves,
} from '../engine/connect4';

export function Connect4OnlineView({ language, muted }: { language: Language; muted: boolean }) {
  const zh = language === 'zhTW';
  const [user, setUser] = useState<User | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [sidePref, setSidePref] = useState<BoardSidePref>('random');
  const [joinCode, setJoinCode] = useState(() => readRoomCodeFromUrl() ?? '');
  const [activeRoomCode, setActiveRoomCode] = useState<string | null>(null);
  const [room, setRoom] = useState<BoardRoomDoc | null>(null);
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [liveVerifyPending, setLiveVerifyPending] = useState(false);
  const [verifyFailed, setVerifyFailed] = useState(false);

  const celebratedRef = useRef<string | null>(null);
  const verifiedKeyRef = useRef<string | null>(null);
  const liveVerifiedTurnRef = useRef(-1);
  const { ref: boardAreaRef, size: boardAreaSize } = useContainerSize<HTMLDivElement>(340, 300);
  const boardWidth = Math.max(210, Math.min(460, boardAreaSize.width - 12, ((boardAreaSize.height - 16) * 7) / 6));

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

  const board = useMemo(() => (room ? decodeC4Board(room.boardState) : null), [room]);
  const winResult = useMemo(() => (board ? checkC4Winner(board) : null), [board]);
  const winSet = useMemo(() => new Set((winResult?.line ?? []).map((p) => `${p.r},${p.c}`)), [winResult]);

  const isMyTurn = Boolean(
    user &&
      room &&
      room.status === 'active' &&
      ((room.turn === 'p1' && room.p1Id === user.uid) ||
        (room.turn === 'p2' && room.p2Id === user.uid)),
  );

  const verifyPendingOutcome = useCallback(
    async (target: BoardRoomDoc, attempt: number = 0) => {
      if (!user || target.status !== 'pending_outcome' || target.pendingClaimBy === user.uid) return;
      try {
        const moves = await fetchBoardMoves(target.roomCode);
        if (moves.length !== target.turnCount && attempt === 0) {
          window.setTimeout(() => { void verifyPendingOutcome(target, 1); }, 900);
          return;
        }
        const res = replayConnect4Moves(moves, target.p1Id, target.p2Id);
        const expectedWinner = res.winner === 'draw' ? 'draw' : res.winner === 1 ? target.p1Id : res.winner === 2 ? target.p2Id : '';
        const expectedReason = res.winner === 'draw' ? 'draw' : 'win';
        if (
          res.valid &&
          encodeC4Board(res.board) === target.boardState &&
          res.winner !== null &&
          expectedWinner === target.pendingWinner &&
          expectedReason === target.pendingEndReason
        ) {
          await confirmBoardOutcome(target.roomCode, target.pendingWinner, target.pendingEndReason);
        } else {
          await rejectBoardOutcome(target.roomCode);
        }
        setVerifyFailed(false);
      } catch (err) {
        if (attempt === 0) {
          window.setTimeout(() => { void verifyPendingOutcome(target, 1); }, 900);
        } else {
          verifiedKeyRef.current = null;
          setVerifyFailed(true);
          setErrorMsg(err instanceof Error ? err.message : String(err));
        }
      }
    },
    [user],
  );

  useEffect(() => {
    if (!user || !room || room.status !== 'pending_outcome' || room.pendingClaimBy === user.uid) return;
    const key = `${room.roomCode}-${room.turnCount}`;
    if (verifiedKeyRef.current === key) return;
    verifiedKeyRef.current = key;
    void verifyPendingOutcome(room, 0);
  }, [room, user, verifyPendingOutcome]);

  // Live replay check after opponent's active turn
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
        const res = replayConnect4Moves(moves, room.p1Id, room.p2Id);
        if (!res.valid || encodeC4Board(res.board) !== room.boardState || res.winner !== null) {
          await disputeBoardRoom(room.roomCode);
        }
      } catch {
        // leave room playable if transient read error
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
        gameType: 'connect4',
        variant: 'standard',
        initialBoardState: '0'.repeat(C4_ROWS * C4_COLS),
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
      setErrorMsg(zh ? '請輸入 6 碼房號。' : 'Enter a valid 6-char room code.');
      return;
    }
    setBusy(true);
    setErrorMsg(null);
    try {
      const res = await joinBoardRoom(user, normalized, 'connect4');
      if (!res.ok || !res.roomCode) {
        setErrorMsg(
          res.reason === 'wrong_game'
            ? zh ? '此房號屬於其他遊戲。' : 'Code belongs to a different game.'
            : res.reason === 'not_found'
              ? zh ? '找不到此房號。' : 'Room not found.'
              : zh ? '房間已滿或無法加入。' : 'Room is full.',
        );
      } else {
        setActiveRoomCode(res.roomCode);
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(false);
    }
  };

  const handleDrop = async (col: number) => {
    if (!user || !room || !board || !isMyTurn || busy || liveVerifyPending) return;
    unlockAudio();
    const disc: 1 | 2 = room.turn === 'p1' ? 1 : 2;
    const moved = applyC4Move(board, col, disc);
    if (!moved) return;
    setBusy(true);
    setErrorMsg(null);
    playSelect(muted);
    const win = checkC4Winner(moved.board);
    try {
      await submitBoardTurn(user, room, {
        payload: String(col),
        nextBoardState: encodeC4Board(moved.board),
        pendingOutcome: win
          ? {
              winner: win.winner === 'draw' ? 'draw' : user.uid,
              endReason: win.winner === 'draw' ? 'draw' : 'win',
            }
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
    setErrorMsg(null);
    verifiedKeyRef.current = null;
    liveVerifiedTurnRef.current = -1;
  };

  return (
    <div className="flex h-full min-h-0 flex-col gap-2 overflow-hidden">
      <div className="shrink-0">
        <OnlineAuthCard language={language} user={user} authLoading={authLoading} compact />
      </div>
      {errorMsg ? (
        <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-bold text-rose-700">
          <span>{errorMsg}</span>
          {verifyFailed && room?.status === 'pending_outcome' && room.pendingClaimBy !== user?.uid ? (
            <button
              type="button"
              onClick={() => {
                setVerifyFailed(false);
                void verifyPendingOutcome(room, 0);
              }}
              className="rounded-lg bg-rose-600 px-2.5 py-1 text-[11px] font-black text-white"
            >
              {zh ? '重試驗證' : 'Retry'}
            </button>
          ) : null}
        </div>
      ) : null}

      {user && !activeRoomCode ? (
        <div className="grid shrink-0 gap-2.5 sm:grid-cols-2">
          <section className="flex flex-col gap-2.5 rounded-2xl border-2 border-blue-200 bg-white p-3 shadow-sm">
            <div className="flex items-center gap-2 text-blue-800">
              <Plus className="h-4 w-4" />
              <h3 className="text-sm font-black">{zh ? '建立四子棋房間' : 'Create Connect 4 Room'}</h3>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {(['random', 'p1', 'p2'] as BoardSidePref[]).map((p) => (
                <button
                  key={p}
                  type="button"
                  onClick={() => setSidePref(p)}
                  className={`rounded-xl px-2.5 py-1 text-xs font-extrabold ${
                    sidePref === p ? 'bg-blue-600 text-white' : 'bg-slate-100 text-slate-700'
                  }`}
                >
                  {p === 'random' ? (zh ? '隨機先後' : 'Random') : p === 'p1' ? (zh ? '紅方先手' : 'Red First') : zh ? '黃方後手' : 'Yellow 2nd'}
                </button>
              ))}
            </div>
            <button
              type="button"
              disabled={busy}
              onClick={() => { void handleCreate(); }}
              className="mt-auto inline-flex items-center justify-center gap-1.5 rounded-xl border-2 border-blue-800 bg-blue-600 px-4 py-2 text-xs font-black text-white disabled:opacity-50"
            >
              <Wifi className="h-4 w-4" />
              {zh ? '產生房號開房' : 'Create Room'}
            </button>
          </section>

          <section className="flex flex-col gap-2.5 rounded-2xl border-2 border-emerald-200 bg-white p-3 shadow-sm">
            <div className="flex items-center gap-2 text-emerald-800">
              <Users className="h-4 w-4" />
              <h3 className="text-sm font-black">{zh ? '輸入房號加入' : 'Join by Code'}</h3>
            </div>
            <input
              type="text"
              value={joinCode}
              onChange={(e) => setJoinCode(normalizeRoomCode(e.target.value))}
              placeholder="AB3K9Q"
              maxLength={6}
              className="w-full rounded-xl border-2 border-slate-200 bg-slate-50 px-3 py-1.5 text-center font-mono text-xl font-black tracking-[0.3em] uppercase"
            />
            <button
              type="button"
              disabled={busy || joinCode.length !== 6}
              onClick={() => { void handleJoin(); }}
              className="mt-auto inline-flex items-center justify-center gap-1.5 rounded-xl border-2 border-emerald-700 bg-emerald-500 px-4 py-2 text-xs font-black text-white disabled:opacity-50"
            >
              <Users className="h-4 w-4" />
              {zh ? '加入對戰' : 'Join Match'}
            </button>
          </section>
        </div>
      ) : null}

      {user && room?.status === 'waiting' ? (
        <section className="flex shrink-0 flex-col items-center gap-3 rounded-2xl border-2 border-blue-300 bg-white p-5 text-center shadow-sm">
          <span className="rounded-full bg-blue-100 px-3 py-1 text-xs font-extrabold text-blue-800">
            {zh ? '等待對手加入…' : 'Waiting for opponent…'}
          </span>
          <div className="font-mono text-4xl font-black tracking-[0.35em] text-blue-700">{room.roomCode}</div>
          <div className="flex flex-wrap justify-center gap-2">
            <button
              type="button"
              onClick={() => {
                void navigator.clipboard.writeText(buildInviteUrl('/games/connect4', room.roomCode)).then(() => {
                  setCopied(true);
                  window.setTimeout(() => setCopied(false), 1800);
                });
              }}
              className="inline-flex items-center gap-1 rounded-xl bg-sky-600 px-3.5 py-2 text-xs font-extrabold text-white"
            >
              {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
              {copied ? (zh ? '已複製！' : 'Copied!') : zh ? '複製邀請連結' : 'Copy Invite Link'}
            </button>
            <button type="button" onClick={() => { void leaveRoom(); }} className="rounded-xl bg-slate-100 px-3.5 py-2 text-xs font-extrabold text-slate-700">
              {zh ? '取消房間' : 'Cancel'}
            </button>
          </div>
        </section>
      ) : null}

      {user && room && room.status !== 'waiting' && board ? (
        <div className="flex min-h-0 flex-1 flex-col gap-1.5 overflow-hidden">
          <section className="flex shrink-0 flex-wrap items-center justify-between gap-1.5 rounded-2xl border border-blue-200 bg-white p-2 text-xs shadow-sm">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="rounded-lg bg-slate-100 px-2 py-0.5 font-mono font-black">{room.roomCode}</span>
              <span className="font-extrabold text-slate-800">
                {room.p1Id === user.uid ? (zh ? '你是紅方' : 'You: Red') : zh ? '你是黃方' : 'You: Yellow'}
              </span>
              <span className={`rounded-lg px-2 py-0.5 font-extrabold ${isMyTurn ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-100 text-slate-600'}`}>
                {room.status === 'completed'
                  ? room.winner === 'void'
                    ? zh ? '對局作廢' : 'Voided'
                    : room.winner === 'draw'
                      ? zh ? '和局' : 'Draw'
                      : room.winner === user.uid
                        ? zh ? '你獲勝！' : 'You Won!'
                        : zh ? '對手獲勝' : 'Opponent Won'
                  : room.status === 'pending_outcome'
                    ? zh ? '驗證勝負中…' : 'Confirming…'
                    : isMyTurn
                      ? zh ? '輪到你投子' : 'Your Turn'
                      : zh ? '等待對手…' : 'Opponent Turn…'}
              </span>
            </div>
            <div className="flex flex-wrap gap-1">
              {room.status === 'active' && room.drawOfferBy === '' ? (
                <button type="button" onClick={() => { void offerBoardDraw(user, room.roomCode); }} className="inline-flex items-center gap-1 rounded-xl border border-amber-300 bg-amber-100 px-2 py-1 font-extrabold text-amber-900">
                  <Handshake className="h-3.5 w-3.5" />
                  {zh ? '和棋' : 'Draw'}
                </button>
              ) : null}
              {room.status === 'active' || room.status === 'pending_outcome' ? (
                <button type="button" onClick={() => { void resignBoardRoom(user, room); }} className="inline-flex items-center gap-1 rounded-xl bg-rose-50 px-2 py-1 font-extrabold text-rose-700">
                  <Flag className="h-3.5 w-3.5" />
                  {zh ? '認輸' : 'Resign'}
                </button>
              ) : null}
              <button type="button" onClick={() => { void leaveRoom(); }} className="rounded-xl bg-slate-100 px-2 py-1 font-extrabold text-slate-700">
                {zh ? '離開' : 'Leave'}
              </button>
            </div>
          </section>

          {room.status === 'active' && room.drawOfferBy !== '' && room.drawOfferBy !== user.uid ? (
            <div className="tool-ready-amber flex shrink-0 flex-wrap items-center justify-between gap-2 rounded-2xl border-2 border-amber-400 bg-amber-50 px-3 py-1.5 text-xs font-extrabold">
              <span>{zh ? '對手提議和棋，是否同意？' : 'Opponent offered a draw.'}</span>
              <div className="flex gap-1.5">
                <button type="button" onClick={() => { void acceptBoardDraw(room.roomCode); }} className="rounded-xl bg-emerald-600 px-3 py-1 font-black text-white">{zh ? '同意' : 'Accept'}</button>
                <button type="button" onClick={() => { void declineBoardDraw(room.roomCode); }} className="rounded-xl bg-slate-200 px-3 py-1 text-slate-700">{zh ? '拒絕' : 'Decline'}</button>
              </div>
            </div>
          ) : null}

          <div ref={boardAreaRef} className="relative flex min-h-0 w-full flex-1 items-center justify-center overflow-hidden">
            <div className="rounded-3xl border-4 border-blue-900 bg-gradient-to-b from-blue-600 to-blue-800 p-2 shadow-xl sm:p-2.5" style={{ width: boardWidth }}>
              <div className="grid gap-1 rounded-2xl bg-blue-900/45 p-1" style={{ gridTemplateColumns: `repeat(${C4_COLS}, minmax(0, 1fr))` }}>
                {Array.from({ length: C4_ROWS }, (_, r) =>
                  Array.from({ length: C4_COLS }, (_, c) => {
                    const cell = board[r][c];
                    const isWin = winSet.has(`${r},${c}`);
                    return (
                      <button
                        key={`${r}-${c}`}
                        type="button"
                        disabled={!isMyTurn || busy || liveVerifyPending || board[0][c] !== 0}
                        onClick={() => { void handleDrop(c); }}
                        className={[
                          'aspect-square rounded-full border-2 transition',
                          cell === 0
                            ? 'border-blue-950/60 bg-sky-50/95'
                            : cell === 1
                              ? 'border-rose-800 bg-gradient-to-br from-rose-400 via-rose-500 to-rose-700'
                              : 'border-amber-700 bg-gradient-to-br from-yellow-200 via-amber-400 to-amber-500',
                          isWin ? 'ring-4 ring-white' : '',
                        ].join(' ')}
                      />
                    );
                  }),
                )}
              </div>
            </div>

            {room.status === 'completed' ? (
              <div className="pointer-events-none absolute inset-0 z-20 flex items-center justify-center p-3">
                <div className="pointer-events-auto flex flex-wrap items-center justify-center gap-3 rounded-2xl border-2 border-amber-300 bg-amber-50/95 px-5 py-3 shadow-xl backdrop-blur-sm">
                  <Trophy className="h-5 w-5 text-amber-500" />
                  <span className="text-sm font-black text-amber-950">
                    {room.winner === 'void'
                      ? zh ? '對局作廢（紀錄異常）' : 'Voided'
                      : room.winner === 'draw'
                        ? zh ? '和局！' : 'Draw!'
                        : room.winner === user.uid
                          ? zh ? '恭喜獲勝！' : 'You Won!'
                          : zh ? '對手獲勝' : 'Opponent Won'}
                  </span>
                  <button type="button" onClick={() => { void leaveRoom(); }} className="rounded-xl bg-blue-600 px-3 py-1 text-xs font-black text-white">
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

export default Connect4OnlineView;

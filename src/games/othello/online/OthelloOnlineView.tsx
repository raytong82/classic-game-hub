import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import confetti from 'canvas-confetti';
import { onAuthStateChanged, type User } from 'firebase/auth';
import { Check, Copy, Flag, Handshake, Plus, SkipForward, Trophy, Users, Wifi } from 'lucide-react';
import { playGameOver, playSelect, playStageClear, unlockAudio } from '../../../platform/audio';
import { OnlineAuthCard } from '../../../platform/online/OnlineAuthCard';
import { auth } from '../../../platform/online/firebaseClient';
import {
  acceptOthelloDraw,
  cancelWaitingOthelloRoom,
  confirmOthelloOutcome,
  createOthelloRoom,
  declineOthelloDraw,
  disputeOthelloRoom,
  fetchOthelloMoves,
  joinOthelloRoom,
  offerOthelloDraw,
  rejectOthelloOutcome,
  resignOthelloRoom,
  subscribeOthelloRoom,
  submitOthelloMove,
  submitOthelloPass,
  type OthelloRoomDoc,
  type OthelloSidePref,
} from '../../../platform/online/othelloService';
import { useContainerSize } from '../../../platform/layout/useContainerSize';
import {
  buildInviteUrl,
  decodeOthelloBoard,
  encodeOthelloBoard,
  isValidRoomCode,
  normalizeRoomCode,
  readRoomCodeFromUrl,
} from '../../../platform/online/roomCode';
import type { Language } from '../../../platform/types';
import {
  OTHELLO_SIZE,
  applyOthelloMove,
  countDiscs,
  createInitialOthelloBoard,
  getValidOthelloMoves,
  isOthelloGameOver,
  type Disc,
} from '../engine/othello';

interface OthelloOnlineViewProps {
  language: Language;
  muted: boolean;
}

export function OthelloOnlineView({ language, muted }: OthelloOnlineViewProps) {
  const zh = language === 'zhTW';
  const [user, setUser] = useState<User | null>(null);
  const [authLoading, setAuthLoading] = useState<boolean>(true);

  const [sidePref, setSidePref] = useState<OthelloSidePref>('random');
  const [joinCode, setJoinCode] = useState<string>(() => readRoomCodeFromUrl() ?? '');
  const [activeRoomCode, setActiveRoomCode] = useState<string | null>(null);
  const [room, setRoom] = useState<OthelloRoomDoc | null>(null);
  const [busy, setBusy] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [copied, setCopied] = useState<boolean>(false);
  const [passToast, setPassToast] = useState<string | null>(null);
  const [verifyFailed, setVerifyFailed] = useState<boolean>(false);
  const [liveVerifyPending, setLiveVerifyPending] = useState<boolean>(false);

  const verifiedKeyRef = useRef<string | null>(null);
  const liveVerifiedTurnRef = useRef<number>(-1);
  const autoPassKeyRef = useRef<string | null>(null);
  const celebratedRef = useRef<string | null>(null);
  const { ref: boardAreaRef, size: boardAreaSize } = useContainerSize<HTMLDivElement>(340, 340);
  const boardSide = Math.max(200, Math.min(460, boardAreaSize.width - 12, boardAreaSize.height - 12));

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (nextUser) => {
      setUser(nextUser);
      setAuthLoading(false);
    });
    return () => unsub();
  }, []);

  useEffect(() => {
    if (!user || !activeRoomCode) return;
    const unsub = subscribeOthelloRoom(
      activeRoomCode,
      (nextRoom) => {
        setRoom(nextRoom);
        if (!nextRoom) {
          setErrorMsg(zh ? '房間已關閉或不存在。' : 'Room closed or not found.');
          setActiveRoomCode(null);
        }
      },
      (err) => setErrorMsg(err instanceof Error ? err.message : String(err)),
    );
    return () => unsub();
  }, [user, activeRoomCode, zh]);

  useEffect(() => {
    if (room?.status === 'active') {
      verifiedKeyRef.current = null;
      setVerifyFailed(false);
      if (room.turnCount === 0) {
        liveVerifiedTurnRef.current = -1;
        setLiveVerifyPending(false);
      }
    }
  }, [room?.status, room?.turnCount]);

  const board = useMemo(
    () => (room ? decodeOthelloBoard(room.boardFlat) : null),
    [room],
  );

  const myDisc: Disc | null = useMemo(() => {
    if (!user || !room) return null;
    if (room.blackId === user.uid) return 1;
    if (room.whiteId === user.uid) return 2;
    return null;
  }, [room, user]);

  const isMyTurn = Boolean(
    user &&
      room &&
      room.status === 'active' &&
      ((room.turn === 'black' && room.blackId === user.uid) ||
        (room.turn === 'white' && room.whiteId === user.uid)),
  );

  const validMoves = useMemo(() => {
    if (!board || !myDisc || !isMyTurn) return [];
    return getValidOthelloMoves(board, myDisc);
  }, [board, myDisc, isMyTurn]);

  const validSet = useMemo(() => new Set(validMoves.map((m) => `${m.r},${m.c}`)), [validMoves]);
  const needsPass = Boolean(
    user && room && board && isMyTurn && validMoves.length === 0 && !isOthelloGameOver(board),
  );

  const roomCode = room?.roomCode ?? '';
  const roomStatus = room?.status ?? '';
  const roomTurnCount = room?.turnCount ?? 0;
  const roomLastMoveBy = room?.lastMoveBy ?? '';
  const roomBlackId = room?.blackId ?? '';
  const roomWhiteId = room?.whiteId ?? '';
  const roomBoardFlat = room?.boardFlat ?? '';
  const roomBlackCount = room?.blackCount ?? 0;
  const roomWhiteCount = room?.whiteCount ?? 0;
  const userUid = user?.uid ?? '';

  // Live replay verification after opponent moves during active play
  useEffect(() => {
    if (!userUid || !roomCode || roomStatus !== 'active') return;
    if (roomTurnCount <= 0 || !roomLastMoveBy || roomLastMoveBy === userUid || !isMyTurn) return;
    if (liveVerifiedTurnRef.current === roomTurnCount) return;
    liveVerifiedTurnRef.current = roomTurnCount;
    let cancelled = false;
    let completed = false;
    let retryTimer: number | null = null;
    const expectedTurnCount = roomTurnCount;
    setLiveVerifyPending(true);

    const runVerify = async (attempt: number) => {
      try {
        const moves = await fetchOthelloMoves(roomCode);
        if (cancelled) return;
        if (moves.length < expectedTurnCount) {
          if (attempt < 2) {
            retryTimer = window.setTimeout(() => {
              void runVerify(attempt + 1);
            }, 600);
            return;
          }
          liveVerifiedTurnRef.current = -1;
          setLiveVerifyPending(false);
          return;
        }
        if (moves.length !== expectedTurnCount) {
          liveVerifiedTurnRef.current = -1;
          setLiveVerifyPending(false);
          return;
        }
        let replayBoard = createInitialOthelloBoard();
        let expectedDisc: Disc = 1;
        let valid = true;
        for (let i = 0; i < moves.length && valid; i++) {
          const m = moves[i];
          const expectedUid = expectedDisc === 1 ? roomBlackId : roomWhiteId;
          if (m.turnIndex !== i || m.playerId !== expectedUid || m.disc !== expectedDisc) {
            valid = false;
            break;
          }
          if (m.passed) {
            if (
              getValidOthelloMoves(replayBoard, expectedDisc).length !== 0 ||
              m.boardFlatAfter !== encodeOthelloBoard(replayBoard)
            ) {
              valid = false;
              break;
            }
          } else {
            const res = applyOthelloMove(replayBoard, m.row, m.col, expectedDisc);
            if (!res || encodeOthelloBoard(res.board) !== m.boardFlatAfter) {
              valid = false;
              break;
            }
            replayBoard = res.board;
          }
          expectedDisc = expectedDisc === 1 ? 2 : 1;
        }
        if (valid) {
          const counts = countDiscs(replayBoard);
          valid =
            !isOthelloGameOver(replayBoard) &&
            encodeOthelloBoard(replayBoard) === roomBoardFlat &&
            counts.black === roomBlackCount &&
            counts.white === roomWhiteCount;
        }
        if (!valid && !cancelled) {
          await disputeOthelloRoom(roomCode);
          setErrorMsg(zh ? '偵測到異常棋盤狀態，對局已作廢。' : 'Board integrity mismatch — match voided.');
        }
        completed = true;
        if (!cancelled) setLiveVerifyPending(false);
      } catch {
        liveVerifiedTurnRef.current = -1;
        if (!cancelled) setLiveVerifyPending(false);
      }
    };

    void runVerify(0);
    return () => {
      cancelled = true;
      if (retryTimer !== null) window.clearTimeout(retryTimer);
      setLiveVerifyPending(false);
      if (!completed) liveVerifiedTurnRef.current = -1;
    };
  }, [
    isMyTurn,
    roomBlackCount,
    roomBlackId,
    roomBoardFlat,
    roomCode,
    roomLastMoveBy,
    roomStatus,
    roomTurnCount,
    roomWhiteCount,
    roomWhiteId,
    userUid,
    zh,
  ]);

  // Auto-pass after 700ms when active player has no legal moves
  useEffect(() => {
    if (!needsPass || liveVerifyPending || !user || !room) return;
    const key = `${room.roomCode}-${room.turnCount}`;
    if (autoPassKeyRef.current === key) return;
    autoPassKeyRef.current = key;
    setPassToast(zh ? '無合法落子，自動讓手…' : 'No legal moves — passing turn…');
    const timer = window.setTimeout(() => {
      void submitOthelloPass(user, room)
        .catch((err) => {
          autoPassKeyRef.current = null;
          setErrorMsg(err instanceof Error ? err.message : String(err));
        })
        .finally(() => {
          window.setTimeout(() => setPassToast(null), 1200);
        });
    }, 700);
    return () => window.clearTimeout(timer);
  }, [liveVerifyPending, needsPass, room, user, zh]);

  // Verify opponent's pending_outcome by replaying /moves log from initial board
  const verifyPendingOutcome = useCallback(
    async (targetRoom: OthelloRoomDoc, attempt: number = 0) => {
      if (!user || targetRoom.status !== 'pending_outcome') return;
      if (!targetRoom.pendingClaimBy || targetRoom.pendingClaimBy === user.uid) return;
      try {
        const moves = await fetchOthelloMoves(targetRoom.roomCode);
        if (moves.length < targetRoom.turnCount && attempt === 0) {
          window.setTimeout(() => {
            void verifyPendingOutcome(targetRoom, 1);
          }, 1000);
          return;
        }
        let replayBoard = createInitialOthelloBoard();
        let expectedDisc: Disc = 1;
        let valid = moves.length === targetRoom.turnCount;

        for (let i = 0; i < moves.length && valid; i++) {
          const m = moves[i];
          const expectedUid = expectedDisc === 1 ? targetRoom.blackId : targetRoom.whiteId;
          if (m.turnIndex !== i || m.playerId !== expectedUid || m.disc !== expectedDisc) {
            valid = false;
            break;
          }
          if (m.passed) {
            if (getValidOthelloMoves(replayBoard, expectedDisc).length !== 0) {
              valid = false;
              break;
            }
            if (m.boardFlatAfter !== encodeOthelloBoard(replayBoard)) {
              valid = false;
              break;
            }
          } else {
            const res = applyOthelloMove(replayBoard, m.row, m.col, expectedDisc);
            if (!res || encodeOthelloBoard(res.board) !== m.boardFlatAfter) {
              valid = false;
              break;
            }
            replayBoard = res.board;
          }
          expectedDisc = expectedDisc === 1 ? 2 : 1;
        }

        if (valid) {
          const finalFlat = encodeOthelloBoard(replayBoard);
          const counts = countDiscs(replayBoard);
          const ended = isOthelloGameOver(replayBoard);
          const expectedReason = counts.black === counts.white ? 'draw' : 'win';
          const expectedWinner =
            counts.black === counts.white
              ? 'draw'
              : counts.black > counts.white
                ? targetRoom.blackId
                : targetRoom.whiteId;
          valid =
            ended &&
            finalFlat === targetRoom.boardFlat &&
            counts.black === targetRoom.blackCount &&
            counts.white === targetRoom.whiteCount &&
            targetRoom.pendingEndReason === expectedReason &&
            targetRoom.pendingWinner === expectedWinner;
        }

        if (valid && (targetRoom.pendingEndReason === 'win' || targetRoom.pendingEndReason === 'draw')) {
          await confirmOthelloOutcome(
            targetRoom.roomCode,
            targetRoom.pendingWinner,
            targetRoom.pendingEndReason,
          );
        } else {
          await rejectOthelloOutcome(targetRoom.roomCode);
        }
        setVerifyFailed(false);
      } catch (err) {
        if (attempt === 0) {
          window.setTimeout(() => {
            void verifyPendingOutcome(targetRoom, 1);
          }, 1000);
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
    if (!user || !room || room.status !== 'pending_outcome') return;
    if (room.pendingClaimBy === user.uid || room.pendingClaimBy === '') return;
    const key = `${room.roomCode}-${room.turnCount}`;
    if (verifiedKeyRef.current === key) return;
    verifiedKeyRef.current = key;
    void verifyPendingOutcome(room, 0);
  }, [room, user, verifyPendingOutcome]);

  useEffect(() => {
    if (!user || !room || room.status !== 'completed') return;
    if (celebratedRef.current === room.roomCode) return;
    celebratedRef.current = room.roomCode;
    if (room.winner === user.uid) {
      playStageClear(muted);
      try {
        void confetti({ particleCount: 90, spread: 70, origin: { y: 0.6 } });
      } catch {}
    } else if (room.winner !== 'draw' && room.winner !== 'void') {
      playGameOver(muted);
    }
  }, [muted, room, user]);

  const handleCreate = async () => {
    if (!user) return;
    setBusy(true);
    setErrorMsg(null);
    try {
      const code = await createOthelloRoom(user, sidePref);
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
      setErrorMsg(zh ? '請輸入 6 碼大寫英數房號。' : 'Enter a valid 6-character room code.');
      return;
    }
    setBusy(true);
    setErrorMsg(null);
    try {
      const res = await joinOthelloRoom(user, normalized);
      if (!res.ok || !res.roomCode) {
        setErrorMsg(
          res.reason === 'not_found'
            ? zh ? '找不到此房號，請確認後重試。' : 'Room not found.'
            : res.reason === 'full'
              ? zh ? '房間已滿或對局已開始。' : 'Room is full or started.'
              : zh ? '房號格式不正確。' : 'Invalid room code.',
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

  const handleCopyInvite = async () => {
    if (!activeRoomCode) return;
    const url = buildInviteUrl('/games/othello', activeRoomCode);
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  };

  const handleCellClick = async (r: number, c: number) => {
    if (!user || !room || !isMyTurn || busy || liveVerifyPending || !validSet.has(`${r},${c}`)) return;
    unlockAudio();
    setBusy(true);
    setErrorMsg(null);
    playSelect(muted);
    try {
      await submitOthelloMove(user, room, r, c);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(false);
    }
  };

  const leaveRoom = async () => {
    if (room && user && room.status === 'waiting' && room.hostId === user.uid) {
      try {
        await cancelWaitingOthelloRoom(room.roomCode);
      } catch (err) {
        setErrorMsg(err instanceof Error ? err.message : String(err));
        return;
      }
    }
    setActiveRoomCode(null);
    setRoom(null);
    setErrorMsg(null);
    setVerifyFailed(false);
    setLiveVerifyPending(false);
    verifiedKeyRef.current = null;
    autoPassKeyRef.current = null;
    liveVerifiedTurnRef.current = -1;
  };

  const totalDiscs = room ? room.blackCount + room.whiteCount : 4;
  const blackPct = totalDiscs > 0 && room ? Math.round((room.blackCount / totalDiscs) * 100) : 50;
  const mySideLabel =
    user && room
      ? room.blackId === user.uid
        ? zh ? '你執黑棋（先手）' : 'You: Black'
        : room.whiteId === user.uid
          ? zh ? '你執白棋（後手）' : 'You: White'
          : ''
      : '';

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
                setErrorMsg(null);
                setVerifyFailed(false);
                verifiedKeyRef.current = `${room.roomCode}-${room.turnCount}`;
                void verifyPendingOutcome(room, 0);
              }}
              className="rounded-lg bg-rose-600 px-2.5 py-1 text-[11px] font-black text-white hover:bg-rose-500"
            >
              {zh ? '重試驗證' : 'Retry Verify'}
            </button>
          ) : null}
        </div>
      ) : null}

      {/* Lobby */}
      {user && !activeRoomCode ? (
        <div className="grid shrink-0 gap-2.5 sm:grid-cols-2">
          <section className="flex flex-col gap-2.5 rounded-2xl border-2 border-emerald-200 bg-white p-3 shadow-sm">
            <div className="flex items-center gap-2 text-emerald-800">
              <Plus className="h-4 w-4" />
              <h3 className="text-sm font-black">{zh ? '建立黑白棋房間' : 'Create Othello Room'}</h3>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {(['random', 'black', 'white'] as OthelloSidePref[]).map((p) => (
                <button
                  key={p}
                  type="button"
                  onClick={() => setSidePref(p)}
                  className={`rounded-xl px-2.5 py-1 text-xs font-extrabold ${
                    sidePref === p ? 'bg-emerald-600 text-white' : 'bg-slate-100 text-slate-700'
                  }`}
                >
                  {p === 'random'
                    ? zh ? '隨機先後' : 'Random'
                    : p === 'black'
                      ? zh ? '執黑先手' : 'Black First'
                      : zh ? '執白後手' : 'White Second'}
                </button>
              ))}
            </div>
            <button
              type="button"
              disabled={busy}
              onClick={() => {
                void handleCreate();
              }}
              className="mt-auto inline-flex items-center justify-center gap-1.5 rounded-xl border-2 border-emerald-800 bg-emerald-600 px-4 py-2 text-xs font-black text-white hover:bg-emerald-500 disabled:opacity-50"
            >
              <Wifi className="h-4 w-4" />
              {zh ? '產生 6 碼房號並開房' : 'Create Room'}
            </button>
          </section>

          <section className="flex flex-col gap-2.5 rounded-2xl border-2 border-sky-200 bg-white p-3 shadow-sm">
            <div className="flex items-center gap-2 text-sky-700">
              <Users className="h-4 w-4" />
              <h3 className="text-sm font-black">{zh ? '輸入房號加入' : 'Join by Room Code'}</h3>
            </div>
            <input
              type="text"
              value={joinCode}
              onChange={(e) => setJoinCode(normalizeRoomCode(e.target.value))}
              placeholder="AB3K9Q"
              maxLength={6}
              className="w-full rounded-xl border-2 border-slate-200 bg-slate-50 px-3 py-1.5 text-center font-mono text-xl font-black tracking-[0.3em] uppercase outline-none focus:border-sky-500"
            />
            <button
              type="button"
              disabled={busy || joinCode.length !== 6}
              onClick={() => {
                void handleJoin();
              }}
              className="mt-auto inline-flex items-center justify-center gap-1.5 rounded-xl border-2 border-sky-700 bg-sky-500 px-4 py-2 text-xs font-black text-white hover:bg-sky-400 disabled:opacity-50"
            >
              <Users className="h-4 w-4" />
              {zh ? '加入對弈' : 'Join Match'}
            </button>
          </section>
        </div>
      ) : null}

      {/* Waiting Room */}
      {user && room?.status === 'waiting' ? (
        <section className="flex shrink-0 flex-col items-center gap-3 rounded-2xl border-2 border-emerald-300 bg-white p-5 text-center shadow-sm">
          <span className="rounded-full bg-emerald-100 px-3 py-1 text-xs font-extrabold text-emerald-800">
            {zh ? '等待對手加入…' : 'Waiting for opponent…'}
          </span>
          <div className="font-mono text-4xl font-black tracking-[0.35em] text-emerald-700">
            {room.roomCode}
          </div>
          <div className="flex flex-wrap justify-center gap-2">
            <button
              type="button"
              onClick={() => {
                void handleCopyInvite();
              }}
              className="inline-flex items-center gap-1 rounded-xl bg-sky-600 px-3.5 py-2 text-xs font-extrabold text-white hover:bg-sky-500"
            >
              {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
              {copied ? (zh ? '已複製邀請連結！' : 'Copied!') : zh ? '複製邀請連結' : 'Copy Invite Link'}
            </button>
            <button
              type="button"
              onClick={() => {
                void leaveRoom();
              }}
              className="rounded-xl bg-slate-100 px-3.5 py-2 text-xs font-extrabold text-slate-700 hover:bg-slate-200"
            >
              {zh ? '取消房間' : 'Cancel'}
            </button>
          </div>
        </section>
      ) : null}

      {/* Active / Pending / Completed Board */}
      {user && room && room.status !== 'waiting' && board ? (
        <div className="flex min-h-0 flex-1 flex-col gap-1.5 overflow-hidden">
          <section className="shrink-0 rounded-2xl border border-emerald-200 bg-white p-2 text-xs shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-1.5">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="rounded-lg bg-slate-100 px-2 py-0.5 font-mono font-black text-slate-800">
                  {room.roomCode}
                </span>
                <span className="font-extrabold text-emerald-900">{mySideLabel}</span>
                <span
                  className={`rounded-lg px-2 py-0.5 font-extrabold ${
                    room.status === 'completed'
                      ? 'bg-amber-100 text-amber-900'
                      : isMyTurn
                        ? 'bg-emerald-100 text-emerald-800'
                        : 'bg-slate-100 text-slate-600'
                  }`}
                >
                  {room.status === 'completed'
                    ? room.endReason === 'disputed' || room.winner === 'void'
                      ? zh ? '對局作廢（紀錄異常）' : 'Voided (Disputed)'
                      : room.winner === 'draw'
                        ? zh ? '平手結束' : 'Draw'
                        : room.winner === user.uid
                          ? zh ? '你獲勝了！' : 'You Won!'
                          : zh ? '對手獲勝' : 'Opponent Won'
                    : room.status === 'pending_outcome'
                      ? zh ? '勝負驗證中…' : 'Confirming result…'
                      : needsPass
                        ? zh ? '無合法步，讓手中…' : 'Passing…'
                        : isMyTurn
                          ? zh ? '輪到你落子' : 'Your Turn'
                          : zh ? '等待對手落子…' : 'Opponent Turn…'}
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-1">
                {needsPass ? (
                  <button
                    type="button"
                    data-tool-ready={!(liveVerifyPending || busy) ? 'true' : 'false'}
                    disabled={liveVerifyPending || busy}
                    onClick={() => {
                      void submitOthelloPass(user, room).catch((err) => {
                        setErrorMsg(err instanceof Error ? err.message : String(err));
                      });
                    }}
                    className={[
                      'relative inline-flex items-center gap-1 rounded-xl border-2 border-amber-600 bg-amber-500 px-2 py-1 font-extrabold text-slate-950 transition hover:bg-amber-400 disabled:cursor-not-allowed disabled:opacity-45',
                      !(liveVerifyPending || busy) ? 'tool-ready-amber' : '',
                    ].join(' ')}
                  >
                    {!(liveVerifyPending || busy) ? (
                      <>
                        <span
                          aria-hidden="true"
                          className="tool-ready-sheen-layer pointer-events-none absolute inset-0 overflow-hidden rounded-[inherit]"
                        />
                        <span className="absolute -right-1 -top-1 flex h-2.5 w-2.5" aria-hidden="true">
                          <span className="absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-80 motion-safe:animate-pulse" />
                          <span className="relative inline-flex h-2.5 w-2.5 rounded-full border border-white bg-emerald-500" />
                        </span>
                      </>
                    ) : null}
                    <SkipForward className="relative h-3.5 w-3.5" />
                    <span className="relative">{zh ? '讓手' : 'Pass'}</span>
                  </button>
                ) : null}
                {room.status === 'active' && room.drawOfferBy === '' ? (
                  <button
                    type="button"
                    data-tool-ready="true"
                    onClick={() => {
                      void offerOthelloDraw(user, room.roomCode).catch((err) => {
                        setErrorMsg(err instanceof Error ? err.message : String(err));
                      });
                    }}
                    className="inline-flex items-center gap-1 rounded-xl border border-amber-300 bg-amber-100 px-2 py-1 font-extrabold text-amber-900 transition hover:bg-amber-200"
                  >
                    <Handshake className="h-3.5 w-3.5" />
                    {zh ? '提議和棋' : 'Offer Draw'}
                  </button>
                ) : null}
                {room.status === 'active' || room.status === 'pending_outcome' ? (
                  <button
                    type="button"
                    onClick={() => {
                      void resignOthelloRoom(user, room).catch((err) => {
                        setErrorMsg(err instanceof Error ? err.message : String(err));
                      });
                    }}
                    className="inline-flex items-center gap-1 rounded-xl bg-rose-50 px-2 py-1 font-extrabold text-rose-700 hover:bg-rose-100"
                  >
                    <Flag className="h-3.5 w-3.5" />
                    {zh ? '認輸' : 'Resign'}
                  </button>
                ) : null}
                <button
                  type="button"
                  onClick={() => {
                    void leaveRoom();
                  }}
                  className="rounded-xl bg-slate-100 px-2 py-1 font-extrabold text-slate-700 hover:bg-slate-200"
                >
                  {zh ? '離開房間' : 'Leave'}
                </button>
              </div>
            </div>

            {/* Disc Bar */}
            <div className="mt-1.5 flex items-center gap-2 text-xs font-black">
              <span className="inline-flex items-center gap-1 text-slate-900">
                <span className="h-3 w-3 rounded-full bg-slate-900" />
                <span>{room.blackCount}</span>
              </span>
              <div className="flex h-2.5 flex-1 overflow-hidden rounded-full border border-slate-300 bg-white shadow-inner">
                <div className="h-full bg-slate-900 transition-[width] duration-300" style={{ width: `${blackPct}%` }} />
              </div>
              <span className="inline-flex items-center gap-1 text-slate-700">
                <span>{room.whiteCount}</span>
                <span className="h-3 w-3 rounded-full border border-slate-400 bg-white" />
              </span>
            </div>
          </section>

          {room.status === 'active' && room.drawOfferBy !== '' && room.drawOfferBy !== user.uid ? (
            <div className="tool-ready-amber flex shrink-0 flex-wrap items-center justify-between gap-2 rounded-2xl border-2 border-amber-400 bg-amber-50 px-3 py-1.5 text-xs font-extrabold text-amber-950">
              <span className="inline-flex items-center gap-1.5">
                <span className="relative flex h-2.5 w-2.5" aria-hidden="true">
                  <span className="absolute inline-flex h-full w-full rounded-full bg-amber-400 opacity-80 motion-safe:animate-pulse" />
                  <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-amber-500" />
                </span>
                {zh ? '對手提議和棋，是否同意？' : 'Opponent offered a draw.'}
              </span>
              <div className="flex gap-1.5">
                <button
                  type="button"
                  data-tool-ready="true"
                  onClick={() => {
                    void acceptOthelloDraw(room.roomCode).catch((err) => {
                      setErrorMsg(err instanceof Error ? err.message : String(err));
                    });
                  }}
                  className="relative inline-flex items-center gap-1 rounded-xl bg-emerald-600 px-3 py-1 font-black text-white shadow-sm transition hover:bg-emerald-500"
                >
                  <span
                    aria-hidden="true"
                    className="tool-ready-sheen-layer pointer-events-none absolute inset-0 overflow-hidden rounded-[inherit]"
                  />
                  <span className="relative">{zh ? '同意和棋' : 'Accept'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    void declineOthelloDraw(room.roomCode).catch((err) => {
                      setErrorMsg(err instanceof Error ? err.message : String(err));
                    });
                  }}
                  className="rounded-xl bg-slate-200 px-3 py-1 text-slate-700 hover:bg-slate-300"
                >
                  {zh ? '拒絕' : 'Decline'}
                </button>
              </div>
            </div>
          ) : null}

          <div
            ref={boardAreaRef}
            className="relative flex min-h-0 w-full flex-1 items-center justify-center overflow-hidden"
          >
            <div
              className="relative rounded-3xl border-4 border-emerald-900 bg-emerald-900 p-2 shadow-xl sm:p-2.5"
              style={{ width: boardSide, height: boardSide }}
            >
              <div
                className="grid h-full w-full gap-[2px] bg-emerald-950/60"
                style={{ gridTemplateColumns: `repeat(${OTHELLO_SIZE}, minmax(0, 1fr))` }}
                role="grid"
                aria-label={zh ? '黑白棋線上棋盤' : 'Online Othello board'}
              >
                {board.map((row, r) =>
                  row.map((cell, c) => {
                    const key = `${r},${c}`;
                    const isValid = isMyTurn && !busy && !liveVerifyPending && validSet.has(key);
                    const isLast = !room.lastMovePassed && room.lastMoveRow === r && room.lastMoveCol === c;
                    return (
                      <button
                        key={key}
                        type="button"
                        disabled={!isValid}
                        onClick={() => {
                          void handleCellClick(r, c);
                        }}
                        aria-label={`${zh ? '格子' : 'Cell'} (${r + 1}, ${c + 1})`}
                        className="relative flex aspect-square items-center justify-center bg-emerald-600 transition hover:bg-emerald-500 disabled:hover:bg-emerald-600"
                      >
                        {cell !== 0 ? (
                          <span
                            className={`flex h-[82%] w-[82%] items-center justify-center rounded-full shadow-md ${
                              cell === 1
                                ? 'border border-slate-950 bg-gradient-to-br from-slate-600 via-slate-900 to-black'
                                : 'border border-slate-300 bg-gradient-to-br from-white via-slate-50 to-slate-200'
                            }`}
                          >
                            {isLast ? <span className="h-2 w-2 rounded-full bg-rose-500" /> : null}
                          </span>
                        ) : isValid ? (
                          <span className="h-[28%] w-[28%] rounded-full bg-amber-200/80" />
                        ) : null}
                      </button>
                    );
                  }),
                )}
              </div>

              {passToast ? (
                <div className="pointer-events-none absolute left-1/2 top-3 z-20 -translate-x-1/2 whitespace-nowrap rounded-full bg-amber-600 px-4 py-1 text-xs font-extrabold text-white shadow-lg">
                  {passToast}
                </div>
              ) : null}
            </div>

            {room.status === 'completed' ? (
              <div className="pointer-events-none absolute inset-0 z-20 flex items-center justify-center p-3">
                <div className="pointer-events-auto flex flex-wrap items-center justify-center gap-3 rounded-2xl border-2 border-amber-300 bg-amber-50/95 px-5 py-3 shadow-xl backdrop-blur-sm">
                  <Trophy className={`h-5 w-5 ${room.winner === user.uid ? 'text-amber-500' : 'text-slate-400'}`} />
                  <span className="text-base font-black text-amber-950">
                    {room.endReason === 'disputed' || room.winner === 'void'
                      ? zh ? `對局已作廢（紀錄異常）(${room.blackCount} : ${room.whiteCount})` : `Match Voided (${room.blackCount} : ${room.whiteCount})`
                      : room.winner === 'draw'
                        ? zh ? `平手！(${room.blackCount} : ${room.whiteCount})` : `Draw! (${room.blackCount} : ${room.whiteCount})`
                        : room.winner === user.uid
                          ? zh ? `你獲勝了！(${room.blackCount} : ${room.whiteCount})` : `You Won! (${room.blackCount} : ${room.whiteCount})`
                          : zh ? `對手獲勝 (${room.blackCount} : ${room.whiteCount})` : `Opponent Won (${room.blackCount} : ${room.whiteCount})`}
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      void leaveRoom();
                    }}
                    className="rounded-xl bg-emerald-600 px-4 py-1.5 text-xs font-black text-white hover:bg-emerald-500"
                  >
                    {zh ? '回連線大廳' : 'Back to Lobby'}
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
export default OthelloOnlineView;

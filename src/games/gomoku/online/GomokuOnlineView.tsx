import { useEffect, useMemo, useRef, useState } from 'react';
import confetti from 'canvas-confetti';
import { onAuthStateChanged, type User } from 'firebase/auth';
import { Check, Copy, Flag, Handshake, Plus, Trophy, Users, Wifi } from 'lucide-react';
import { playGameOver, playSelect, playStageClear, unlockAudio } from '../../../platform/audio';
import { OnlineAuthCard } from '../../../platform/online/OnlineAuthCard';
import { auth } from '../../../platform/online/firebaseClient';
import {
  acceptGomokuDraw,
  cancelWaitingGomokuRoom,
  confirmGomokuOutcome,
  createGomokuRoom,
  declineGomokuDraw,
  joinGomokuRoom,
  offerGomokuDraw,
  rejectGomokuOutcome,
  resignGomokuRoom,
  subscribeGomokuRoom,
  submitGomokuMove,
  type GomokuRoomDoc,
  type GomokuSidePref,
} from '../../../platform/online/gomokuService';
import { useContainerSize } from '../../../platform/layout/useContainerSize';
import {
  buildInviteUrl,
  decodeGomokuBoard,
  isValidRoomCode,
  normalizeRoomCode,
  readRoomCodeFromUrl,
} from '../../../platform/online/roomCode';
import type { Language } from '../../../platform/types';
import { BOARD_SIZE, checkWinner } from '../engine/gomoku';

const STAR_POINTS = new Set(['3,3', '3,11', '7,7', '11,3', '11,11']);

interface GomokuOnlineViewProps {
  language: Language;
  muted: boolean;
}

export function GomokuOnlineView({ language, muted }: GomokuOnlineViewProps) {
  const zh = language === 'zhTW';
  const [user, setUser] = useState<User | null>(null);
  const [authLoading, setAuthLoading] = useState<boolean>(true);

  const [sidePref, setSidePref] = useState<GomokuSidePref>('random');
  const [joinCode, setJoinCode] = useState<string>(() => readRoomCodeFromUrl() ?? '');
  const [activeRoomCode, setActiveRoomCode] = useState<string | null>(null);
  const [room, setRoom] = useState<GomokuRoomDoc | null>(null);
  const [busy, setBusy] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [copied, setCopied] = useState<boolean>(false);

  const verifiedKeyRef = useRef<string | null>(null);
  const celebratedRef = useRef<string | null>(null);
  const { ref: boardAreaRef, size: boardAreaSize } = useContainerSize<HTMLDivElement>(340, 340);
  const boardSide = Math.max(200, Math.min(540, boardAreaSize.width - 12, boardAreaSize.height - 12));

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (nextUser) => {
      setUser(nextUser);
      setAuthLoading(false);
    });
    return () => unsub();
  }, []);

  useEffect(() => {
    if (!user || !activeRoomCode) return;
    const unsub = subscribeGomokuRoom(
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

  const board = useMemo(
    () => (room ? decodeGomokuBoard(room.boardFlat) : null),
    [room],
  );

  const winResult = useMemo(() => (board ? checkWinner(board) : null), [board]);
  const winningSet = useMemo(() => {
    const s = new Set<string>();
    if (winResult) {
      for (const p of winResult.line) s.add(`${p.r},${p.c}`);
    }
    return s;
  }, [winResult]);

  // Auto-verify opponent's pending win/draw claim using local pure checkWinner()
  useEffect(() => {
    if (!user || !room || !board || room.status !== 'pending_outcome') return;
    if (room.pendingClaimBy === user.uid || room.pendingClaimBy === '') return;
    const key = `${room.roomCode}-${room.moveCount}`;
    if (verifiedKeyRef.current === key) return;
    verifiedKeyRef.current = key;

    const checked = checkWinner(board);
    const validClaim =
      checked !== null &&
      ((room.pendingEndReason === 'draw' && checked.winner === 'draw') ||
        (room.pendingEndReason === 'win' &&
          checked.winner !== 'draw' &&
          ((checked.winner === 1 && room.blackId === room.pendingWinner) ||
            (checked.winner === 2 && room.whiteId === room.pendingWinner))));

    const action =
      validClaim && (room.pendingEndReason === 'win' || room.pendingEndReason === 'draw')
        ? () => confirmGomokuOutcome(room.roomCode, room.pendingWinner, room.pendingEndReason as 'win' | 'draw')
        : () => rejectGomokuOutcome(room.roomCode);

    void action().catch((err) => {
      window.setTimeout(() => {
        void action().catch((retryErr) => {
          verifiedKeyRef.current = null;
          setErrorMsg(retryErr instanceof Error ? retryErr.message : String(retryErr ?? err));
        });
      }, 1000);
    });
  }, [board, room, user]);

  // Win/loss sound + confetti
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
      const code = await createGomokuRoom(user, sidePref);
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
      const res = await joinGomokuRoom(user, normalized);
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
    const url = buildInviteUrl('/games/gomoku', activeRoomCode);
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  };

  const isMyTurn =
    Boolean(user && room && room.status === 'active') &&
    ((room!.turn === 'black' && room!.blackId === user!.uid) ||
      (room!.turn === 'white' && room!.whiteId === user!.uid));

  const myStoneLabel =
    user && room
      ? room.blackId === user.uid
        ? zh ? '你執黑棋（先手）' : 'You: Black'
        : room.whiteId === user.uid
          ? zh ? '你執白棋（後手）' : 'You: White'
          : ''
      : '';

  const handlePlaceStone = async (r: number, c: number) => {
    if (!user || !room || !board || !isMyTurn || busy) return;
    if (board[r][c] !== 0) return;
    unlockAudio();
    setBusy(true);
    setErrorMsg(null);
    playSelect(muted);
    try {
      await submitGomokuMove(user, room, r, c);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(false);
    }
  };

  const leaveRoom = async () => {
    if (room && user && room.status === 'waiting' && room.hostId === user.uid) {
      try {
        await cancelWaitingGomokuRoom(room.roomCode);
      } catch {}
    }
    setActiveRoomCode(null);
    setRoom(null);
    setErrorMsg(null);
    verifiedKeyRef.current = null;
  };

  return (
    <div className="flex h-full min-h-0 flex-col gap-2 overflow-hidden">
      <div className="shrink-0">
        <OnlineAuthCard language={language} user={user} authLoading={authLoading} compact />
      </div>

      {errorMsg ? (
        <div className="shrink-0 rounded-xl border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-bold text-rose-700">
          {errorMsg}
        </div>
      ) : null}

      {/* Lobby */}
      {user && !activeRoomCode ? (
        <div className="grid shrink-0 gap-2.5 sm:grid-cols-2">
          <section className="flex flex-col gap-2.5 rounded-2xl border-2 border-amber-200 bg-white p-3 shadow-sm">
            <div className="flex items-center gap-2 text-amber-800">
              <Plus className="h-4 w-4" />
              <h3 className="text-sm font-black">{zh ? '建立五子棋房間' : 'Create Gomoku Room'}</h3>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {(['random', 'black', 'white'] as GomokuSidePref[]).map((p) => (
                <button
                  key={p}
                  type="button"
                  onClick={() => setSidePref(p)}
                  className={`rounded-xl px-2.5 py-1 text-xs font-extrabold transition ${
                    sidePref === p
                      ? 'bg-amber-500 text-white'
                      : 'bg-slate-100 text-slate-700 hover:bg-amber-50'
                  }`}
                >
                  {p === 'random'
                    ? zh ? '隨機先後' : 'Random'
                    : p === 'black'
                      ? zh ? '執黑先手' : 'Black'
                      : zh ? '執白後手' : 'White'}
                </button>
              ))}
            </div>
            <button
              type="button"
              disabled={busy}
              onClick={() => {
                void handleCreate();
              }}
              className="mt-auto inline-flex items-center justify-center gap-1.5 rounded-xl border-2 border-sky-700 bg-sky-500 px-4 py-2 text-xs font-black text-white hover:bg-sky-400 disabled:opacity-50"
            >
              <Wifi className="h-4 w-4" />
              {zh ? '建立 6 碼房間' : 'Create Room'}
            </button>
          </section>

          <section className="flex flex-col gap-2.5 rounded-2xl border-2 border-emerald-200 bg-white p-3 shadow-sm">
            <div className="flex items-center gap-2 text-emerald-700">
              <Users className="h-4 w-4" />
              <h3 className="text-sm font-black">{zh ? '輸入房號加入' : 'Join by Room Code'}</h3>
            </div>
            <input
              type="text"
              value={joinCode}
              onChange={(e) => setJoinCode(normalizeRoomCode(e.target.value))}
              placeholder="AB3K9Q"
              maxLength={6}
              className="w-full rounded-xl border-2 border-slate-200 bg-slate-50 px-3 py-1.5 text-center font-mono text-xl font-black tracking-[0.3em] uppercase outline-none focus:border-emerald-500"
            />
            <button
              type="button"
              disabled={busy || joinCode.length !== 6}
              onClick={() => {
                void handleJoin();
              }}
              className="mt-auto inline-flex items-center justify-center gap-1.5 rounded-xl border-2 border-emerald-700 bg-emerald-500 px-4 py-2 text-xs font-black text-white hover:bg-emerald-400 disabled:opacity-50"
            >
              <Users className="h-4 w-4" />
              {zh ? '加入對弈' : 'Join Match'}
            </button>
          </section>
        </div>
      ) : null}

      {/* Waiting Room */}
      {user && room?.status === 'waiting' ? (
        <section className="flex shrink-0 flex-col items-center gap-3 rounded-2xl border-2 border-amber-300 bg-white p-5 text-center shadow-sm">
          <span className="rounded-full bg-amber-100 px-3 py-1 text-xs font-extrabold text-amber-800">
            {zh ? '等待對手加入…' : 'Waiting for opponent…'}
          </span>
          <div className="font-mono text-4xl font-black tracking-[0.35em] text-amber-700">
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
          <section className="flex shrink-0 flex-wrap items-center justify-between gap-1.5 rounded-2xl border border-amber-200 bg-white p-2 text-xs shadow-sm">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="rounded-lg bg-slate-100 px-2 py-0.5 font-mono font-black text-slate-800">
                {room.roomCode}
              </span>
              <span className="font-extrabold text-amber-900">{myStoneLabel}</span>
              <span className={`rounded-lg px-2 py-0.5 font-extrabold ${
                room.status === 'completed'
                  ? 'bg-amber-100 text-amber-900'
                  : isMyTurn
                    ? 'bg-emerald-100 text-emerald-800'
                    : 'bg-slate-100 text-slate-600'
              }`}>
                {room.status === 'completed'
                  ? room.endReason === 'disputed' || room.winner === 'void'
                    ? zh ? '對局作廢（紀錄異常）' : 'Voided (Disputed)'
                    : room.winner === 'draw'
                      ? zh ? '和局結束' : 'Draw'
                      : room.winner === user.uid
                        ? zh ? '你獲勝了！' : 'You Won!'
                        : zh ? '對手獲勝' : 'Opponent Won'
                  : room.status === 'pending_outcome'
                    ? zh ? '勝負驗證中…' : 'Confirming result…'
                    : isMyTurn
                      ? zh ? '輪到你落子' : 'Your Turn'
                      : zh ? '等待對手落子…' : 'Opponent Turn…'}
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-1">
              {room.status === 'active' && room.drawOfferBy === '' ? (
                <button
                  type="button"
                  data-tool-ready="true"
                  onClick={() => {
                    void offerGomokuDraw(user, room.roomCode).catch((err) => {
                      setErrorMsg(err instanceof Error ? err.message : String(err));
                    });
                  }}
                  className="relative inline-flex items-center gap-1 rounded-xl border border-amber-300 bg-amber-100 px-2 py-1 font-extrabold text-amber-900 transition hover:bg-amber-200"
                >
                  <Handshake className="h-3.5 w-3.5" />
                  {zh ? '提議和棋' : 'Offer Draw'}
                </button>
              ) : null}
              {room.status === 'active' || room.status === 'pending_outcome' ? (
                <button
                  type="button"
                  onClick={() => {
                    void resignGomokuRoom(user, room).catch((err) => {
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
                    void acceptGomokuDraw(room.roomCode).catch((err) => {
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
                    void declineGomokuDraw(room.roomCode).catch((err) => {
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
              className="rounded-3xl border-4 border-amber-800/40 bg-gradient-to-br from-amber-200 via-amber-300/90 to-amber-400/80 p-1.5 shadow-xl sm:p-2.5"
              style={{ width: boardSide, height: boardSide }}
            >
              <div
                className="grid h-full w-full"
                style={{ gridTemplateColumns: `repeat(${BOARD_SIZE}, minmax(0, 1fr))` }}
                role="grid"
                aria-label={zh ? '五子棋線上棋盤' : 'Online Gomoku board'}
              >
                {board.map((row, r) =>
                  row.map((cell, c) => {
                    const key = `${r},${c}`;
                    const isLast = room.lastMoveRow === r && room.lastMoveCol === c;
                    const isWin = winningSet.has(key);
                    const isStar = STAR_POINTS.has(key);
                    return (
                      <button
                        key={key}
                        type="button"
                        disabled={!isMyTurn || cell !== 0 || busy}
                        onClick={() => {
                          void handlePlaceStone(r, c);
                        }}
                        aria-label={`${zh ? '位置' : 'Cell'} (${r + 1}, ${c + 1})`}
                        className="relative flex aspect-square items-center justify-center disabled:cursor-default"
                      >
                        <span
                          className="pointer-events-none absolute top-1/2 h-[1.5px] -translate-y-1/2 bg-amber-900/65"
                          style={{
                            left: c === 0 ? '50%' : '0',
                            right: c === BOARD_SIZE - 1 ? '50%' : '0',
                          }}
                        />
                        <span
                          className="pointer-events-none absolute left-1/2 w-[1.5px] -translate-x-1/2 bg-amber-900/65"
                          style={{
                            top: r === 0 ? '50%' : '0',
                            bottom: r === BOARD_SIZE - 1 ? '50%' : '0',
                          }}
                        />
                        {isStar && cell === 0 ? (
                          <span className="pointer-events-none h-1.5 w-1.5 rounded-full bg-amber-950/80 sm:h-2 sm:w-2" />
                        ) : null}
                        {cell !== 0 ? (
                          <span
                            className={[
                              'relative z-10 flex h-[86%] w-[86%] items-center justify-center rounded-full shadow-md',
                              cell === 1
                                ? 'border border-slate-950 bg-gradient-to-br from-slate-600 via-slate-900 to-black'
                                : 'border border-slate-400 bg-gradient-to-br from-white via-slate-50 to-slate-300',
                              isWin ? 'ring-2 ring-amber-400 ring-offset-1 ring-offset-amber-200' : '',
                            ].join(' ')}
                          >
                            {isLast ? (
                              <span className="h-2 w-2 rounded-full bg-rose-500 sm:h-2.5 sm:w-2.5" />
                            ) : null}
                          </span>
                        ) : null}
                      </button>
                    );
                  }),
                )}
              </div>
            </div>

            {room.status === 'completed' ? (
              <div className="pointer-events-none absolute inset-0 z-20 flex items-center justify-center p-3">
                <div className="pointer-events-auto flex flex-wrap items-center justify-center gap-3 rounded-2xl border-2 border-amber-300 bg-amber-50/95 px-5 py-3 shadow-xl backdrop-blur-sm">
                  <Trophy className="h-5 w-5 text-amber-600" />
                  <span className="text-sm font-black text-amber-950">
                    {room.endReason === 'disputed' || room.winner === 'void'
                      ? zh ? '對局已作廢（紀錄異常）' : 'Match Voided (Disputed)'
                      : room.winner === 'draw'
                        ? zh ? '和局！' : 'Draw!'
                        : room.winner === user.uid
                          ? zh ? '恭喜獲勝！' : 'You Won!'
                          : zh ? '再接再厲！' : 'Opponent Won!'}
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      void leaveRoom();
                    }}
                    className="rounded-xl bg-sky-500 px-4 py-1.5 text-xs font-extrabold text-white hover:bg-sky-400"
                  >
                    {zh ? '返回連線大廳' : 'Back to Lobby'}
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
export default GomokuOnlineView;

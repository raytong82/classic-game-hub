import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import confetti from 'canvas-confetti';
import { onAuthStateChanged, type User } from 'firebase/auth';
import { Check, Copy, Flag, Plus, Trophy, Users, Wifi } from 'lucide-react';
import {
  playGameOver,
  playMatch,
  playSelect,
  playStageClear,
  unlockAudio,
} from '../../../platform/audio';
import { LandscapeHintBar } from '../../../platform/layout/LandscapeHintBar';
import { useContainerSize } from '../../../platform/layout/useContainerSize';
import { OnlineAuthCard } from '../../../platform/online/OnlineAuthCard';
import { auth } from '../../../platform/online/firebaseClient';
import {
  cancelWaitingMineFlagsRoom,
  confirmMineFlagsOutcome,
  createMineFlagsRoom,
  disputeMineFlagsRoom,
  fetchMineFlagsMoves,
  joinMineFlagsRoom,
  rejectMineFlagsOutcome,
  resignMineFlagsRoom,
  subscribeMineFlagsRoom,
  submitMineFlagsMove,
  type MineFlagsRoomDoc,
  type MineFlagsSidePref,
} from '../../../platform/online/mineFlagsService';
import {
  buildInviteUrl,
  isValidRoomCode,
  normalizeRoomCode,
  readRoomCodeFromUrl,
} from '../../../platform/online/roomCode';
import type { Language } from '../../../platform/types';
import {
  MINE_FLAGS_CONFIGS,
  applyMineFlagsMask,
  countMineFlagsScores,
  createMineFlagsBoard,
  replayMineFlagsMoves,
  type MineFlagsPreset,
} from '../engine/mineFlags';

const NUM_COLORS: Record<number, string> = {
  1: 'text-blue-600',
  2: 'text-emerald-600',
  3: 'text-rose-600',
  4: 'text-indigo-700',
  5: 'text-amber-800',
  6: 'text-cyan-700',
  7: 'text-slate-900',
  8: 'text-slate-600',
};

interface MineFlagsOnlineViewProps {
  language: Language;
  muted: boolean;
}

export function MineFlagsOnlineView({ language, muted }: MineFlagsOnlineViewProps) {
  const zh = language === 'zhTW';
  const [user, setUser] = useState<User | null>(null);
  const [authLoading, setAuthLoading] = useState<boolean>(true);

  const [preset, setPreset] = useState<MineFlagsPreset>('compact');
  const [sidePref, setSidePref] = useState<MineFlagsSidePref>('random');
  const [joinCode, setJoinCode] = useState<string>(() => readRoomCodeFromUrl() ?? '');
  const [activeRoomCode, setActiveRoomCode] = useState<string | null>(null);
  const [room, setRoom] = useState<MineFlagsRoomDoc | null>(null);
  const [busy, setBusy] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [copied, setCopied] = useState<boolean>(false);
  const [bonusToast, setBonusToast] = useState<string | null>(null);
  const [verifyFailed, setVerifyFailed] = useState<boolean>(false);
  const [liveVerifyPending, setLiveVerifyPending] = useState<boolean>(false);

  const seenMoveCountRef = useRef<number>(0);
  const verifiedKeyRef = useRef<string | null>(null);
  const liveVerifiedMoveRef = useRef<number>(-1);
  const celebratedRef = useRef<string | null>(null);
  const boardSize = useContainerSize<HTMLDivElement>(340, 340);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (nextUser) => {
      setUser(nextUser);
      setAuthLoading(false);
    });
    return () => unsub();
  }, []);

  useEffect(() => {
    if (!user || !activeRoomCode) return;
    const unsub = subscribeMineFlagsRoom(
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
      if (room.moveCount === 0) {
        liveVerifiedMoveRef.current = -1;
        setLiveVerifyPending(false);
      }
    }
  }, [room?.status, room?.moveCount]);

  useEffect(() => {
    if (!room || room.moveCount <= seenMoveCountRef.current) return;
    seenMoveCountRef.current = room.moveCount;
    if (room.lastMoveHitMine) {
      playMatch(2, muted);
      setBonusToast(zh ? '找到地雷！+1 分並獲得連踩機會！' : 'Mine found! +1 & Bonus Turn!');
      window.setTimeout(() => setBonusToast(null), 1600);
    } else {
      playSelect(muted);
    }
  }, [room, muted, zh]);

  const board = useMemo(() => {
    if (!room) return null;
    const base = createMineFlagsBoard(room.preset, room.seed);
    return applyMineFlagsMask(base, room.revealedMask);
  }, [room]);

  const liveCounts = useMemo(
    () => (board ? countMineFlagsScores(board) : { p1: 0, p2: 0, minesLeft: 19 }),
    [board],
  );

  const isMyTurn = Boolean(
    user &&
      room &&
      room.status === 'active' &&
      ((room.turn === 'p1' && room.p1Id === user.uid) ||
        (room.turn === 'p2' && room.p2Id === user.uid)),
  );

  const roomCode = room?.roomCode ?? '';
  const roomStatus = room?.status ?? '';
  const roomMoveCount = room?.moveCount ?? 0;
  const roomLastMoveBy = room?.lastMoveBy ?? '';
  const roomLastMoveRow = room?.lastMoveRow ?? -1;
  const roomLastMoveCol = room?.lastMoveCol ?? -1;
  const roomLastMoveHitMine = room?.lastMoveHitMine ?? false;
  const roomPreset = room?.preset ?? 'compact';
  const roomSeed = room?.seed ?? 1;
  const roomRevealedMask = room?.revealedMask ?? '';
  const roomP1Id = room?.p1Id ?? '';
  const roomP2Id = room?.p2Id ?? '';
  const roomP1Score = room?.p1Score ?? 0;
  const roomP2Score = room?.p2Score ?? 0;
  const userUid = user?.uid ?? '';

  // Live check after opponent moves: 0-read mine hit check, plus replay check on safe flood moves
  useEffect(() => {
    if (!userUid || !roomCode || roomStatus !== 'active') return;
    if (roomMoveCount <= 0 || !roomLastMoveBy || roomLastMoveBy === userUid) return;
    if (liveVerifiedMoveRef.current === roomMoveCount) return;

    const baseBoard = createMineFlagsBoard(roomPreset, roomSeed);
    const cols = baseBoard[0]?.length ?? 0;
    let maskValid = roomRevealedMask.length === baseBoard.length * cols;
    let p1MaskCount = 0;
    let p2MaskCount = 0;
    if (maskValid) {
      for (let r = 0; r < baseBoard.length && maskValid; r++) {
        for (let c = 0; c < cols; c++) {
          const ch = roomRevealedMask[r * cols + c];
          const isMine = baseBoard[r][c].isMine;
          if (ch === '1') {
            if (!isMine) {
              maskValid = false;
              break;
            }
            p1MaskCount += 1;
          } else if (ch === '2') {
            if (!isMine) {
              maskValid = false;
              break;
            }
            p2MaskCount += 1;
          } else if (ch === '3') {
            if (isMine) {
              maskValid = false;
              break;
            }
          } else if (ch !== '0') {
            maskValid = false;
            break;
          }
        }
      }
      if (maskValid && (p1MaskCount !== roomP1Score || p2MaskCount !== roomP2Score)) {
        maskValid = false;
      }
    }

    const cell = baseBoard[roomLastMoveRow]?.[roomLastMoveCol];
    if (!cell || cell.isMine !== roomLastMoveHitMine || !maskValid) {
      liveVerifiedMoveRef.current = roomMoveCount;
      void disputeMineFlagsRoom(roomCode)
        .then(() => {
          setErrorMsg(zh ? '偵測到異常地雷判定，對局已作廢。' : 'Mine integrity mismatch — match voided.');
        })
        .catch(() => {
          liveVerifiedMoveRef.current = -1;
        });
      return;
    }

    if (roomLastMoveHitMine || !isMyTurn) return;
    liveVerifiedMoveRef.current = roomMoveCount;
    let cancelled = false;
    let completed = false;
    let retryTimer: number | null = null;
    const expectedMoveCount = roomMoveCount;
    setLiveVerifyPending(true);

    const runVerify = async (attempt: number) => {
      try {
        const moves = await fetchMineFlagsMoves(roomCode);
        if (cancelled) return;
        if (moves.length < expectedMoveCount) {
          if (attempt < 2) {
            retryTimer = window.setTimeout(() => {
              void runVerify(attempt + 1);
            }, 600);
            return;
          }
          liveVerifiedMoveRef.current = -1;
          setLiveVerifyPending(false);
          return;
        }
        if (moves.length !== expectedMoveCount) {
          liveVerifiedMoveRef.current = -1;
          setLiveVerifyPending(false);
          return;
        }
        const replay = replayMineFlagsMoves(roomPreset, roomSeed, moves, roomP1Id, roomP2Id);
        const tampered =
          !replay.valid ||
          replay.mask !== roomRevealedMask ||
          replay.p1Score !== roomP1Score ||
          replay.p2Score !== roomP2Score;
        if (tampered && !cancelled) {
          await disputeMineFlagsRoom(roomCode);
          setErrorMsg(zh ? '偵測到異常棋盤狀態，對局已作廢。' : 'Board integrity mismatch — match voided.');
        }
        completed = true;
        if (!cancelled) setLiveVerifyPending(false);
      } catch {
        liveVerifiedMoveRef.current = -1;
        if (!cancelled) setLiveVerifyPending(false);
      }
    };

    void runVerify(0);
    return () => {
      cancelled = true;
      if (retryTimer !== null) window.clearTimeout(retryTimer);
      setLiveVerifyPending(false);
      if (!completed) liveVerifiedMoveRef.current = -1;
    };
  }, [
    isMyTurn,
    roomCode,
    roomLastMoveBy,
    roomLastMoveCol,
    roomLastMoveHitMine,
    roomLastMoveRow,
    roomMoveCount,
    roomP1Id,
    roomP1Score,
    roomP2Id,
    roomP2Score,
    roomPreset,
    roomRevealedMask,
    roomSeed,
    roomStatus,
    userUid,
    zh,
  ]);

  const verifyPendingOutcome = useCallback(
    async (targetRoom: MineFlagsRoomDoc, attempt: number = 0) => {
      if (!user || targetRoom.status !== 'pending_outcome') return;
      if (!targetRoom.pendingClaimBy || targetRoom.pendingClaimBy === user.uid) return;
      try {
        const moves = await fetchMineFlagsMoves(targetRoom.roomCode);
        if (moves.length < targetRoom.moveCount && attempt === 0) {
          window.setTimeout(() => {
            void verifyPendingOutcome(targetRoom, 1);
          }, 1000);
          return;
        }
        const replay = replayMineFlagsMoves(
          targetRoom.preset,
          targetRoom.seed,
          moves,
          targetRoom.p1Id,
          targetRoom.p2Id,
        );
        const claimantIsP1 = targetRoom.pendingWinner === targetRoom.p1Id;
        const claimantScore = claimantIsP1 ? replay.p1Score : replay.p2Score;
        const valid =
          replay.valid &&
          moves.length === targetRoom.moveCount &&
          replay.mask === targetRoom.revealedMask &&
          replay.p1Score === targetRoom.p1Score &&
          replay.p2Score === targetRoom.p2Score &&
          claimantScore === targetRoom.targetMines;

        if (valid) {
          await confirmMineFlagsOutcome(targetRoom.roomCode, targetRoom.pendingWinner);
        } else {
          await rejectMineFlagsOutcome(targetRoom.roomCode);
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
    const key = `${room.roomCode}-${room.moveCount}`;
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
    } else if (room.winner !== 'void') {
      playGameOver(muted);
    }
  }, [muted, room, user]);

  const handleCreate = async () => {
    if (!user) return;
    setBusy(true);
    setErrorMsg(null);
    seenMoveCountRef.current = 0;
    try {
      const code = await createMineFlagsRoom(user, preset, sidePref);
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
    seenMoveCountRef.current = 0;
    try {
      const res = await joinMineFlagsRoom(user, normalized);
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
    const url = buildInviteUrl('/games/minesweeper', activeRoomCode);
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  };

  const handleCellClick = async (r: number, c: number) => {
    if (!user || !room || !board || !isMyTurn || busy || liveVerifyPending) return;
    if (board[r][c].state !== 'hidden') return;
    unlockAudio();
    setBusy(true);
    setErrorMsg(null);
    try {
      await submitMineFlagsMove(user, room, r, c);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(false);
    }
  };

  const leaveRoom = async () => {
    if (room && user && room.status === 'waiting' && room.hostId === user.uid) {
      try {
        await cancelWaitingMineFlagsRoom(room.roomCode);
      } catch (err) {
        setErrorMsg(err instanceof Error ? err.message : String(err));
        return;
      }
    }
    seenMoveCountRef.current = 0;
    setActiveRoomCode(null);
    setRoom(null);
    setErrorMsg(null);
    setVerifyFailed(false);
    setLiveVerifyPending(false);
    verifiedKeyRef.current = null;
    liveVerifiedMoveRef.current = -1;
  };

  const cfg = room ? MINE_FLAGS_CONFIGS[room.preset] : MINE_FLAGS_CONFIGS[preset];
  const cellPx = Math.max(
    16,
    Math.min(
      36,
      Math.floor(
        Math.min(
          (Math.max(180, boardSize.width - 20) - (cfg.cols - 1) * 2) / cfg.cols,
          (Math.max(180, boardSize.height - 20) - (cfg.rows - 1) * 2) / cfg.rows,
        ),
      ),
    ),
  );
  const p1Name = room ? (room.p1Id === room.hostId ? room.hostName : room.guestName || 'P1') : 'P1';
  const p2Name = room ? (room.p2Id === room.hostId ? room.hostName : room.guestName || 'P2') : 'P2';
  const myRoleLabel =
    user && room
      ? room.p1Id === user.uid
        ? zh ? '你是藍旗 P1（先手）' : 'You: Blue Flag (P1)'
        : room.p2Id === user.uid
          ? zh ? '你是紅旗 P2（後手）' : 'You: Red Flag (P2)'
          : ''
      : '';

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-2">
      <OnlineAuthCard language={language} user={user} authLoading={authLoading} compact />

      {errorMsg ? (
        <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-bold text-rose-700">
          <span>{errorMsg}</span>
          {verifyFailed && room?.status === 'pending_outcome' && room.pendingClaimBy !== user?.uid ? (
            <button
              type="button"
              onClick={() => {
                setErrorMsg(null);
                setVerifyFailed(false);
                verifiedKeyRef.current = `${room.roomCode}-${room.moveCount}`;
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
        <div className="grid gap-3 sm:grid-cols-2">
          <section className="flex flex-col gap-3 rounded-2xl border-2 border-slate-300 bg-white p-4 shadow-sm">
            <div className="flex items-center gap-2 text-slate-800">
              <Plus className="h-4 w-4" />
              <h3 className="text-sm font-black">{zh ? '建立搶旗對戰房間' : 'Create Mine Flags Room'}</h3>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {(['compact', 'classic'] as MineFlagsPreset[]).map((p) => (
                <button
                  key={p}
                  type="button"
                  onClick={() => setPreset(p)}
                  className={`rounded-xl px-3 py-1.5 text-xs font-extrabold ${
                    preset === p ? 'bg-slate-800 text-white' : 'bg-slate-100 text-slate-700'
                  }`}
                >
                  {p === 'compact'
                    ? zh ? '快戰 10×10（先搶 10 雷）' : 'Compact 10×10 (First to 10)'
                    : zh ? '經典 16×16（先搶 26 雷）' : 'Classic 16×16 (First to 26)'}
                </button>
              ))}
            </div>
            <div className="flex flex-wrap gap-1.5">
              {(['random', 'p1', 'p2'] as MineFlagsSidePref[]).map((p) => (
                <button
                  key={p}
                  type="button"
                  onClick={() => setSidePref(p)}
                  className={`rounded-lg px-2.5 py-1 text-xs font-bold ${
                    sidePref === p ? 'bg-sky-600 text-white' : 'bg-slate-100 text-slate-600'
                  }`}
                >
                  {p === 'random'
                    ? zh ? '隨機先後' : 'Random'
                    : p === 'p1'
                      ? zh ? '藍旗先手' : 'Blue First'
                      : zh ? '紅旗後手' : 'Red Second'}
                </button>
              ))}
            </div>
            <button
              type="button"
              disabled={busy}
              onClick={() => {
                void handleCreate();
              }}
              className="mt-auto inline-flex items-center justify-center gap-1.5 rounded-xl border-2 border-slate-900 bg-slate-800 px-4 py-2 text-xs font-black text-white hover:bg-slate-700 active:brightness-95 disabled:opacity-50"
            >
              <Wifi className="h-4 w-4" />
              {zh ? '產生 6 碼房號並開房' : 'Create Room'}
            </button>
          </section>

          <section className="flex flex-col gap-3 rounded-2xl border-2 border-sky-200 bg-white p-4 shadow-sm">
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
              className="w-full rounded-xl border-2 border-slate-200 bg-slate-50 px-3 py-2 text-center font-mono text-xl font-black tracking-[0.3em] uppercase outline-none focus:border-sky-500"
            />
            <button
              type="button"
              disabled={busy || joinCode.length !== 6}
              onClick={() => {
                void handleJoin();
              }}
              className="mt-auto inline-flex items-center justify-center gap-1.5 rounded-xl border-2 border-sky-700 bg-sky-500 px-4 py-2 text-xs font-black text-white hover:bg-sky-400 active:brightness-95 disabled:opacity-50"
            >
              <Users className="h-4 w-4" />
              {zh ? '加入對戰' : 'Join Match'}
            </button>
          </section>
        </div>
      ) : null}

      {/* Waiting Room */}
      {user && room?.status === 'waiting' ? (
        <section className="flex flex-col items-center gap-3 rounded-2xl border-2 border-slate-300 bg-white p-6 text-center shadow-sm">
          <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-extrabold text-slate-800">
            {zh ? '等待對手加入…' : 'Waiting for opponent…'}
          </span>
          <div className="font-mono text-4xl font-black tracking-[0.35em] text-slate-800">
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
        <div className="flex min-h-0 flex-1 flex-col gap-2">
          {cfg.id === 'classic' ? <LandscapeHintBar gameId="minesweeper-16" language={language} /> : null}
          <section className="shrink-0 rounded-2xl border border-slate-200 bg-white p-2 text-xs shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-1.5">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="rounded-lg bg-slate-100 px-2 py-0.5 font-mono font-black text-slate-800">
                  {room.roomCode}
                </span>
                <span className="font-extrabold text-slate-700">{myRoleLabel}</span>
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
                      : room.winner === user.uid
                        ? zh ? '你贏得搶旗！' : 'You Won!'
                        : zh ? '對手獲勝' : 'Opponent Won'
                    : room.status === 'pending_outcome'
                      ? zh ? '勝負驗證中…' : 'Confirming…'
                      : isMyTurn
                        ? zh ? '輪到你挖雷！' : 'Your Turn!'
                        : zh ? '等待對手行動…' : 'Opponent Turn…'}
                </span>
              </div>

              <div className="flex items-center gap-1">
                {room.status === 'active' || room.status === 'pending_outcome' ? (
                  <button
                    type="button"
                    onClick={() => {
                      void resignMineFlagsRoom(user, room).catch((err) => {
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
                  {zh ? '離開' : 'Leave'}
                </button>
              </div>
            </div>

            <div className="mt-1.5 grid grid-cols-2 gap-1.5">
              <div
                className={`flex items-center justify-between rounded-xl border-2 px-2.5 py-1 font-black ${
                  room.status === 'active' && room.turn === 'p1'
                    ? 'border-sky-500 bg-sky-50 text-sky-900'
                    : 'border-slate-200 bg-slate-50 text-slate-600'
                }`}
              >
                <span className="inline-flex items-center gap-1 truncate">
                  <Flag className="h-3 w-3 fill-sky-500 text-sky-600" />
                  {p1Name}
                </span>
                <span className="tabular-nums">
                  {room.p1Score}/{room.targetMines}
                </span>
              </div>
              <div
                className={`flex items-center justify-between rounded-xl border-2 px-2.5 py-1 font-black ${
                  room.status === 'active' && room.turn === 'p2'
                    ? 'border-rose-500 bg-rose-50 text-rose-900'
                    : 'border-slate-200 bg-slate-50 text-slate-600'
                }`}
              >
                <span className="inline-flex items-center gap-1 truncate">
                  <Flag className="h-3 w-3 fill-rose-500 text-rose-600" />
                  {p2Name}
                </span>
                <span className="tabular-nums">
                  {room.p2Score}/{room.targetMines}
                </span>
              </div>
            </div>

            <div className="mt-1 text-center text-[11px] font-bold text-slate-500">
              {zh
                ? `剩餘未挖地雷：${liveCounts.minesLeft} 顆 · 踩到地雷得 1 分並連踩！`
                : `Mines left: ${liveCounts.minesLeft} · Mine = +1 & bonus turn!`}
            </div>
          </section>

          <div ref={boardSize.ref} className="relative flex min-h-0 w-full flex-1 items-center justify-center overflow-hidden">
            {bonusToast ? (
              <div className="animate-toast-in pointer-events-none absolute left-1/2 top-2 z-30 whitespace-nowrap rounded-full bg-amber-500 px-3.5 py-1 text-xs font-black text-slate-950 shadow-lg">
                {bonusToast}
              </div>
            ) : null}

            <div className="rounded-2xl border-2 border-slate-300 bg-slate-200/90 p-1.5 shadow-inner sm:p-2.5">
              <div
                className="mx-auto grid w-fit gap-0.5 rounded-xl bg-slate-300 p-0.5 shadow"
                style={{ gridTemplateColumns: `repeat(${cfg.cols}, ${cellPx}px)` }}
                role="grid"
                aria-label={zh ? '掃雷搶旗線上棋盤' : 'Online Minesweeper Flags board'}
              >
                {board.map((row) =>
                  row.map((cell) => {
                    const isLast = room.lastMoveRow === cell.r && room.lastMoveCol === cell.c;
                    const iconSize = cellPx < 22 ? 'h-3 w-3' : 'h-4 w-4';
                    return (
                      <button
                        key={`${cell.r},${cell.c}`}
                        type="button"
                        disabled={!isMyTurn || cell.state !== 'hidden' || busy || liveVerifyPending}
                        onClick={() => {
                          void handleCellClick(cell.r, cell.c);
                        }}
                        aria-label={`${zh ? '格子' : 'Cell'} (${cell.r + 1}, ${cell.c + 1})`}
                        style={{ width: cellPx, height: cellPx }}
                        className={[
                          'flex items-center justify-center rounded-[4px] border font-black transition-colors select-none',
                          cellPx < 22 ? 'text-[10px]' : 'text-xs',
                          cell.state === 'mine1'
                            ? 'border-sky-500 bg-sky-200'
                            : cell.state === 'mine2'
                              ? 'border-rose-500 bg-rose-200'
                              : cell.state === 'safe'
                                ? 'border-slate-200/80 bg-slate-50'
                                : 'border-slate-400 bg-slate-200 hover:bg-slate-100 disabled:hover:bg-slate-200',
                          isLast ? 'shadow-[inset_0_0_0_2px_rgba(245,158,11,0.9)]' : '',
                        ].join(' ')}
                      >
                        {cell.state === 'mine1' ? (
                          <Flag className={`${iconSize} fill-sky-600 text-sky-700`} />
                        ) : cell.state === 'mine2' ? (
                          <Flag className={`${iconSize} fill-rose-600 text-rose-700`} />
                        ) : cell.state === 'safe' && cell.adjacent > 0 ? (
                          <span className={NUM_COLORS[cell.adjacent] ?? 'text-slate-900'}>
                            {cell.adjacent}
                          </span>
                        ) : null}
                      </button>
                    );
                  }),
                )}
              </div>
            </div>

            {room.status === 'completed' ? (
              <div className="absolute inset-0 z-30 flex items-center justify-center p-4">
                <div className="flex flex-wrap items-center justify-center gap-3 rounded-2xl border-2 border-amber-300 bg-amber-50/95 px-5 py-3 shadow-xl backdrop-blur-sm">
                  <Trophy className={`h-5 w-5 ${room.winner === user.uid ? 'text-amber-500' : 'text-slate-400'}`} />
                  <span className="text-base font-black text-amber-950">
                    {room.endReason === 'disputed' || room.winner === 'void'
                      ? zh ? `對局已作廢（紀錄異常）(${room.p1Score} : ${room.p2Score})` : `Match Voided (${room.p1Score} : ${room.p2Score})`
                      : room.winner === user.uid
                        ? zh ? `搶旗勝利！(${room.p1Score} : ${room.p2Score})` : `Victory! (${room.p1Score} : ${room.p2Score})`
                        : zh ? `對手獲勝 (${room.p1Score} : ${room.p2Score})` : `Opponent Won (${room.p1Score} : ${room.p2Score})`}
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      void leaveRoom();
                    }}
                    className="rounded-xl bg-slate-800 px-4 py-1.5 text-xs font-black text-white hover:bg-slate-700"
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
export default MineFlagsOnlineView;

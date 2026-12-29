import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import confetti from 'canvas-confetti';
import { onAuthStateChanged, type User } from 'firebase/auth';
import { Check, Copy, Flag, Plus, Trophy, Users, Wifi } from 'lucide-react';
import {
  playGameOver,
  playMatch,
  playMismatch,
  playSelect,
  playStageClear,
  unlockAudio,
} from '../../../platform/audio';
import { OnlineAuthCard } from '../../../platform/online/OnlineAuthCard';
import { auth } from '../../../platform/online/firebaseClient';
import {
  cancelWaitingMemoryRoom,
  confirmMemoryOutcome,
  createMemoryRoom,
  disputeMemoryRoom,
  fetchMemoryTurns,
  joinMemoryRoom,
  rejectMemoryOutcome,
  resignMemoryRoom,
  subscribeMemoryRoom,
  submitMemoryTurn,
  type MemoryRoomDoc,
  type MemorySidePref,
} from '../../../platform/online/memoryService';
import {
  applyMemoryMaskMatch,
  buildInviteUrl,
  emptyMemoryMask,
  isValidRoomCode,
  normalizeRoomCode,
  readRoomCodeFromUrl,
} from '../../../platform/online/roomCode';
import type { Language } from '../../../platform/types';
import { ICON_PACK_LIST } from '../../lianliankan/config';
import { createSeededRng } from '../../lianliankan/engine/board';
import { TileCornerMark } from '../../lianliankan/icons/cornerMark';
import { resolveIconDef } from '../../lianliankan/icons/iconPacks';
import type { IconPackId } from '../../lianliankan/types';
import {
  MEMORY_CONFIGS,
  createMemoryDeck,
  type MemoryDifficulty,
} from '../engine/memory';

interface MemoryOnlineViewProps {
  language: Language;
  muted: boolean;
  initialDifficulty: MemoryDifficulty;
  initialIconPack: IconPackId;
}

export function MemoryOnlineView({
  language,
  muted,
  initialDifficulty,
  initialIconPack,
}: MemoryOnlineViewProps) {
  const zh = language === 'zhTW';
  const [user, setUser] = useState<User | null>(null);
  const [authLoading, setAuthLoading] = useState<boolean>(true);

  const [difficulty, setDifficulty] = useState<MemoryDifficulty>(initialDifficulty);
  const [iconPack, setIconPack] = useState<IconPackId>(initialIconPack);
  const [sidePref, setSidePref] = useState<MemorySidePref>('random');
  const [joinCode, setJoinCode] = useState<string>(() => readRoomCodeFromUrl() ?? '');
  const [activeRoomCode, setActiveRoomCode] = useState<string | null>(null);
  const [room, setRoom] = useState<MemoryRoomDoc | null>(null);
  const [busy, setBusy] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [copied, setCopied] = useState<boolean>(false);
  const [verifyFailed, setVerifyFailed] = useState<boolean>(false);

  const [selectedIdx, setSelectedIdx] = useState<number | null>(null);
  const [recentFlip, setRecentFlip] = useState<number[]>([]);

  const seenTurnCountRef = useRef<number>(0);
  const flipTimerRef = useRef<number | null>(null);
  const verifiedKeyRef = useRef<string | null>(null);
  const liveDisputedTurnRef = useRef<number>(-1);
  const celebratedRef = useRef<string | null>(null);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (nextUser) => {
      setUser(nextUser);
      setAuthLoading(false);
    });
    return () => unsub();
  }, []);

  useEffect(() => {
    return () => {
      if (flipTimerRef.current !== null) window.clearTimeout(flipTimerRef.current);
    };
  }, []);

  useEffect(() => {
    if (!user || !activeRoomCode) return;
    const unsub = subscribeMemoryRoom(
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
        liveDisputedTurnRef.current = -1;
      }
    }
  }, [room?.status, room?.turnCount]);

  // Show every committed flip pair to BOTH players briefly (~1050ms)
  useEffect(() => {
    if (!room || room.turnCount <= seenTurnCountRef.current) return;
    seenTurnCountRef.current = room.turnCount;
    setSelectedIdx(null);

    if (room.lastFlipA >= 0 && room.lastFlipB >= 0) {
      if (room.lastFlipMatched) {
        playMatch(1, muted);
      } else {
        playMismatch(muted);
      }
      setRecentFlip([room.lastFlipA, room.lastFlipB]);
      if (flipTimerRef.current !== null) window.clearTimeout(flipTimerRef.current);
      flipTimerRef.current = window.setTimeout(() => {
        setRecentFlip([]);
        flipTimerRef.current = null;
      }, 1050);
    }
  }, [room, muted]);

  const deck = useMemo(() => {
    if (!room) return [];
    return createMemoryDeck(room.difficulty, room.iconPack, createSeededRng(room.seed));
  }, [room]);

  // 0-read instant check: verify opponent's claimed match/mismatch against seeded deck
  useEffect(() => {
    if (!user || !room || room.status !== 'active') return;
    if (
      room.turnCount <= 0 ||
      !room.lastFlipBy ||
      room.lastFlipBy === user.uid ||
      room.lastFlipA < 0 ||
      room.lastFlipB <= room.lastFlipA
    ) {
      return;
    }
    if (liveDisputedTurnRef.current === room.turnCount) return;
    if (deck.length === 0) return;
    const cardA = deck[room.lastFlipA];
    const cardB = deck[room.lastFlipB];
    if (!cardA || !cardB) return;
    const actualMatched = cardA.iconId === cardB.iconId;

    let maskValid = room.matchedMask.length === deck.length;
    const seenOwnerByIcon = new Map<string, string>();
    let p1MaskCount = 0;
    let p2MaskCount = 0;
    if (maskValid) {
      for (let i = 0; i < deck.length; i++) {
        const ch = room.matchedMask[i];
        if (ch === '1') p1MaskCount += 1;
        else if (ch === '2') p2MaskCount += 1;
        else if (ch !== '0') {
          maskValid = false;
          break;
        }
        const iconId = deck[i].iconId;
        const prevOwner = seenOwnerByIcon.get(iconId);
        if (prevOwner === undefined) {
          seenOwnerByIcon.set(iconId, ch);
        } else if (prevOwner !== ch) {
          maskValid = false;
          break;
        }
      }
      if (maskValid && (p1MaskCount !== room.p1Score * 2 || p2MaskCount !== room.p2Score * 2)) {
        maskValid = false;
      }
    }

    if (actualMatched !== room.lastFlipMatched || !maskValid) {
      liveDisputedTurnRef.current = room.turnCount;
      void disputeMemoryRoom(room.roomCode)
        .then(() => {
          setErrorMsg(zh ? '偵測到異常翻牌結果，對局已作廢。' : 'Flip integrity mismatch — match voided.');
        })
        .catch(() => {
          liveDisputedTurnRef.current = -1;
        });
    }
  }, [deck, room, user, zh]);

  const isMyTurn = Boolean(
    user &&
      room &&
      room.status === 'active' &&
      ((room.turn === 'p1' && room.p1Id === user.uid) ||
        (room.turn === 'p2' && room.p2Id === user.uid)),
  );

  // Verify opponent's pending_outcome by replaying /turns against seeded deck
  const verifyPendingOutcome = useCallback(
    async (targetRoom: MemoryRoomDoc, attempt: number = 0) => {
      if (!user || targetRoom.status !== 'pending_outcome') return;
      if (!targetRoom.pendingClaimBy || targetRoom.pendingClaimBy === user.uid) return;
      try {
        const turns = await fetchMemoryTurns(targetRoom.roomCode);
        if (turns.length < targetRoom.turnCount && attempt === 0) {
          window.setTimeout(() => {
            void verifyPendingOutcome(targetRoom, 1);
          }, 1000);
          return;
        }
        const replayDeck = createMemoryDeck(
          targetRoom.difficulty,
          targetRoom.iconPack,
          createSeededRng(targetRoom.seed),
        );
        let mask = emptyMemoryMask(targetRoom.difficulty);
        let expectedActor: 'p1' | 'p2' = 'p1';
        let p1Score = 0;
        let p2Score = 0;
        let matchedPairs = 0;
        let valid = turns.length === targetRoom.turnCount;

        for (let i = 0; i < turns.length && valid; i++) {
          const t = turns[i];
          const expectedUid = expectedActor === 'p1' ? targetRoom.p1Id : targetRoom.p2Id;
          if (
            t.turnIndex !== i ||
            t.playerId !== expectedUid ||
            t.cardA < 0 ||
            t.cardB <= t.cardA ||
            t.cardB >= replayDeck.length ||
            mask[t.cardA] !== '0' ||
            mask[t.cardB] !== '0'
          ) {
            valid = false;
            break;
          }
          const isMatch = replayDeck[t.cardA].iconId === replayDeck[t.cardB].iconId;
          if (isMatch !== t.matched) {
            valid = false;
            break;
          }
          if (isMatch) {
            mask = applyMemoryMaskMatch(mask, t.cardA, t.cardB, expectedActor === 'p1' ? '1' : '2');
            matchedPairs += 1;
            if (expectedActor === 'p1') p1Score += 1;
            else p2Score += 1;
            // Bonus turn on match
          } else {
            expectedActor = expectedActor === 'p1' ? 'p2' : 'p1';
          }
        }

        if (valid) {
          const expectedReason = p1Score === p2Score ? 'draw' : 'win';
          const expectedWinner =
            p1Score === p2Score ? 'draw' : p1Score > p2Score ? targetRoom.p1Id : targetRoom.p2Id;
          valid =
            matchedPairs === targetRoom.totalPairs &&
            mask === targetRoom.matchedMask &&
            p1Score === targetRoom.p1Score &&
            p2Score === targetRoom.p2Score &&
            targetRoom.pendingEndReason === expectedReason &&
            targetRoom.pendingWinner === expectedWinner;
        }

        if (valid && (targetRoom.pendingEndReason === 'win' || targetRoom.pendingEndReason === 'draw')) {
          await confirmMemoryOutcome(
            targetRoom.roomCode,
            targetRoom.pendingWinner,
            targetRoom.pendingEndReason,
          );
        } else {
          await rejectMemoryOutcome(targetRoom.roomCode);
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
    seenTurnCountRef.current = 0;
    try {
      const code = await createMemoryRoom(user, difficulty, iconPack, sidePref);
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
    seenTurnCountRef.current = 0;
    try {
      const res = await joinMemoryRoom(user, normalized);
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
    const url = buildInviteUrl('/games/memory', activeRoomCode);
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  };

  const handleCardClick = async (idx: number) => {
    if (!user || !room || !isMyTurn || busy) return;
    if (room.matchedMask[idx] !== '0') return;
    unlockAudio();

    // Clear recent mismatch preview right away when next player taps
    if (recentFlip.length > 0) {
      if (flipTimerRef.current !== null) {
        window.clearTimeout(flipTimerRef.current);
        flipTimerRef.current = null;
      }
      setRecentFlip([]);
    }

    if (selectedIdx === null) {
      playSelect(muted);
      setSelectedIdx(idx);
      return;
    }
    if (selectedIdx === idx) {
      setSelectedIdx(null);
      return;
    }

    const first = selectedIdx;
    setBusy(true);
    setErrorMsg(null);
    setSelectedIdx(null);
    try {
      await submitMemoryTurn(user, room, first, idx);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(false);
    }
  };

  const leaveRoom = async () => {
    if (room && user && room.status === 'waiting' && room.hostId === user.uid) {
      try {
        await cancelWaitingMemoryRoom(room.roomCode);
      } catch (err) {
        setErrorMsg(err instanceof Error ? err.message : String(err));
        return;
      }
    }
    if (flipTimerRef.current !== null) window.clearTimeout(flipTimerRef.current);
    setRecentFlip([]);
    setSelectedIdx(null);
    seenTurnCountRef.current = 0;
    setActiveRoomCode(null);
    setRoom(null);
    setErrorMsg(null);
    setVerifyFailed(false);
    verifiedKeyRef.current = null;
    liveDisputedTurnRef.current = -1;
  };

  const cfg = room ? MEMORY_CONFIGS[room.difficulty] : MEMORY_CONFIGS[difficulty];
  const p1Name = room ? (room.p1Id === room.hostId ? room.hostName : room.guestName || 'P1') : 'P1';
  const p2Name = room ? (room.p2Id === room.hostId ? room.hostName : room.guestName || 'P2') : 'P2';
  const myRoleLabel =
    user && room
      ? room.p1Id === user.uid
        ? zh ? '你是 P1（藍方先手）' : 'You: P1 (Blue)'
        : room.p2Id === user.uid
          ? zh ? '你是 P2（紅方後手）' : 'You: P2 (Rose)'
          : ''
      : '';

  return (
    <div className="flex flex-col gap-3">
      <OnlineAuthCard language={language} user={user} authLoading={authLoading} compact />

      {errorMsg ? (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2 text-xs font-bold text-rose-700">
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
        <div className="grid gap-3 sm:grid-cols-2">
          <section className="flex flex-col gap-3 rounded-2xl border-2 border-emerald-200 bg-white p-4 shadow-sm">
            <div className="flex items-center gap-2 text-emerald-800">
              <Plus className="h-4 w-4" />
              <h3 className="text-sm font-black">{zh ? '建立翻牌房間' : 'Create Memory Room'}</h3>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {(['easy', 'normal', 'hard'] as MemoryDifficulty[]).map((d) => (
                <button
                  key={d}
                  type="button"
                  onClick={() => setDifficulty(d)}
                  className={`rounded-lg px-2.5 py-1 text-xs font-extrabold ${
                    difficulty === d ? 'bg-emerald-600 text-white' : 'bg-slate-100 text-slate-700'
                  }`}
                >
                  {d === 'easy' ? '3×4' : d === 'normal' ? '4×4' : '4×6'}
                </button>
              ))}
            </div>
            <div className="flex flex-wrap gap-1.5">
              {ICON_PACK_LIST.map((pack) => (
                <button
                  key={pack.id}
                  type="button"
                  onClick={() => setIconPack(pack.id)}
                  className={`rounded-lg px-2.5 py-1 text-xs font-bold ${
                    iconPack === pack.id ? 'bg-teal-600 text-white' : 'bg-slate-100 text-slate-600'
                  }`}
                >
                  {pack.id === 'classic'
                    ? zh ? '鮮果' : 'Classic'
                    : pack.id === 'animals'
                      ? zh ? '動物' : 'Animals'
                      : zh ? '符號' : 'Symbols'}
                </button>
              ))}
            </div>
            <div className="flex flex-wrap gap-1.5">
              {(['random', 'p1', 'p2'] as MemorySidePref[]).map((p) => (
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
                      ? zh ? '先手 (P1)' : 'P1 First'
                      : zh ? '後手 (P2)' : 'P2 Second'}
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
              className="mt-auto inline-flex items-center justify-center gap-1.5 rounded-xl border-2 border-sky-700 bg-sky-500 px-4 py-2 text-xs font-black text-white hover:bg-sky-400 disabled:opacity-50"
            >
              <Users className="h-4 w-4" />
              {zh ? '加入對戰' : 'Join Match'}
            </button>
          </section>
        </div>
      ) : null}

      {/* Waiting Room */}
      {user && room?.status === 'waiting' ? (
        <section className="flex flex-col items-center gap-3 rounded-2xl border-2 border-emerald-300 bg-white p-6 text-center shadow-sm">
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

      {/* Active / Pending / Completed Game */}
      {user && room && room.status !== 'waiting' ? (
        <div className="flex flex-col gap-3">
          <section className="rounded-2xl border border-emerald-200 bg-white p-3 text-xs shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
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
                      : room.winner === 'draw'
                        ? zh ? '平手！' : 'Draw!'
                        : room.winner === user.uid
                          ? zh ? '你獲勝了！' : 'You Won!'
                          : zh ? '對手獲勝' : 'Opponent Won'
                    : room.status === 'pending_outcome'
                      ? zh ? '勝負驗證中…' : 'Confirming…'
                      : isMyTurn
                        ? zh ? '輪到你翻兩張' : 'Your Turn (Flip 2)'
                        : zh ? '等待對手翻牌…' : 'Opponent Turn…'}
                </span>
              </div>
              <div className="flex items-center gap-1.5">
                {room.status === 'active' || room.status === 'pending_outcome' ? (
                  <button
                    type="button"
                    onClick={() => {
                      void resignMemoryRoom(user, room).catch((err) => {
                        setErrorMsg(err instanceof Error ? err.message : String(err));
                      });
                    }}
                    className="inline-flex items-center gap-1 rounded-xl bg-rose-50 px-2.5 py-1 font-extrabold text-rose-700 hover:bg-rose-100"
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
                  className="rounded-xl bg-slate-100 px-2.5 py-1 font-extrabold text-slate-700 hover:bg-slate-200"
                >
                  {zh ? '離開' : 'Leave'}
                </button>
              </div>
            </div>

            <div className="mt-2.5 grid grid-cols-2 gap-2">
              <div
                className={`flex items-center justify-between rounded-xl border-2 px-3 py-1.5 font-black ${
                  room.status === 'active' && room.turn === 'p1'
                    ? 'border-sky-500 bg-sky-50 text-sky-900'
                    : 'border-slate-200 bg-slate-50 text-slate-600'
                }`}
              >
                <span className="truncate">{p1Name} (P1)</span>
                <span className="text-base tabular-nums">{room.p1Score}</span>
              </div>
              <div
                className={`flex items-center justify-between rounded-xl border-2 px-3 py-1.5 font-black ${
                  room.status === 'active' && room.turn === 'p2'
                    ? 'border-rose-500 bg-rose-50 text-rose-900'
                    : 'border-slate-200 bg-slate-50 text-slate-600'
                }`}
              >
                <span className="truncate">{p2Name} (P2)</span>
                <span className="text-base tabular-nums">{room.p2Score}</span>
              </div>
            </div>
          </section>

          <div className="mx-auto w-full max-w-2xl rounded-3xl border-2 border-emerald-200 bg-gradient-to-b from-emerald-50/90 to-teal-50/80 p-3 shadow-inner sm:p-5">
            <div
              className="grid gap-2 sm:gap-3"
              style={{ gridTemplateColumns: `repeat(${cfg.cols}, minmax(0, 1fr))` }}
              role="grid"
              aria-label={zh ? '記憶翻翻樂線上牌面' : 'Online Memory cards grid'}
            >
              {deck.map((card, idx) => {
                const owner = room.matchedMask[idx];
                const isMatched = owner === '1' || owner === '2';
                const isFaceUp = isMatched || selectedIdx === idx || recentFlip.includes(idx);
                const iconDef = resolveIconDef(card.iconId, room.iconPack);

                return (
                  <button
                    key={card.uid}
                    type="button"
                    disabled={!isMyTurn || isMatched || busy}
                    onClick={() => {
                      void handleCardClick(idx);
                    }}
                    aria-label={isFaceUp ? iconDef.name[language] : `${zh ? '翻牌' : 'Card'} ${idx + 1}`}
                    style={
                      isFaceUp
                        ? {
                            backgroundColor: iconDef.tileBg,
                            borderColor:
                              owner === '1' ? '#0284c7' : owner === '2' ? '#e11d48' : iconDef.tileBorder,
                            borderBottomColor:
                              owner === '1' ? '#0369a1' : owner === '2' ? '#be123c' : iconDef.tileShadow,
                          }
                        : undefined
                    }
                    className={[
                      'relative flex aspect-square items-center justify-center rounded-2xl border-2 p-2 transition duration-150 sm:p-3',
                      isFaceUp
                        ? isMatched
                          ? owner === '1'
                            ? 'opacity-90 ring-2 ring-sky-400'
                            : 'opacity-90 ring-2 ring-rose-400'
                          : 'shadow-sm'
                        : 'border-emerald-700 bg-gradient-to-br from-emerald-500 to-teal-600 text-white shadow hover:brightness-105 disabled:opacity-80',
                    ].join(' ')}
                  >
                    {isFaceUp ? (
                      <>
                        <TileCornerMark kind={iconDef.cornerMark} color={iconDef.frameAccent} />
                        {iconDef.renderSvg('block h-full w-full pointer-events-none')}
                        {isMatched ? (
                          <span
                            className={`absolute right-1 top-1 flex h-4 w-4 items-center justify-center rounded-full text-[10px] font-black text-white shadow ${
                              owner === '1' ? 'bg-sky-600' : 'bg-rose-600'
                            }`}
                          >
                            {owner}
                          </span>
                        ) : null}
                      </>
                    ) : (
                      <span className="text-xl font-black text-emerald-100 sm:text-3xl">?</span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {room.status === 'completed' ? (
            <div className="flex flex-wrap items-center justify-center gap-3 rounded-2xl border-2 border-amber-300 bg-amber-50 px-5 py-3 shadow-sm">
              <Trophy className={`h-5 w-5 ${room.winner === user.uid ? 'text-amber-500' : 'text-slate-400'}`} />
              <span className="text-base font-black text-amber-950">
                {room.endReason === 'disputed' || room.winner === 'void'
                  ? zh ? `對局已作廢（紀錄異常）(${room.p1Score} : ${room.p2Score})` : `Match Voided (${room.p1Score} : ${room.p2Score})`
                  : room.winner === 'draw'
                    ? zh ? `平手！(${room.p1Score} : ${room.p2Score})` : `Draw! (${room.p1Score} : ${room.p2Score})`
                    : room.winner === user.uid
                      ? zh ? `恭喜獲勝！(${room.p1Score} : ${room.p2Score})` : `You Won! (${room.p1Score} : ${room.p2Score})`
                      : zh ? `對手獲勝 (${room.p1Score} : ${room.p2Score})` : `Opponent Won (${room.p1Score} : ${room.p2Score})`}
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
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
export default MemoryOnlineView;

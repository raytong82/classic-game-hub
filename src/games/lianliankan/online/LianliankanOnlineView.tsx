import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import confetti from 'canvas-confetti';
import { onAuthStateChanged, type User } from 'firebase/auth';
import {
  Check,
  Copy,
  Flag,
  Plus,
  Snowflake,
  Trophy,
  Users,
  Wifi,
  X,
} from 'lucide-react';
import {
  playAutoShuffle,
  playBomb,
  playDeselect,
  playGameOver,
  playHint,
  playMatch,
  playMismatch,
  playSelect,
  playShuffle,
  playStageClear,
  unlockAudio,
} from '../../../platform/audio';
import { t } from '../../../platform/i18n';
import { OnlineAuthCard } from '../../../platform/online/OnlineAuthCard';
import { auth } from '../../../platform/online/firebaseClient';
import {
  cancelWaitingLlkRoom,
  claimLlkClearedOnly,
  claimLlkTimeout,
  confirmLlkOutcome,
  createLlkRoom,
  fetchLlkAttacks,
  fetchLlkClears,
  fetchLlkPlayers,
  joinLlkRoom,
  rejectLlkOutcome,
  resignLlkRoom,
  sendLlkAttack,
  subscribeLlkAttacks,
  subscribeLlkPlayers,
  subscribeLlkRoom,
  syncLlkProgress,
  voidLlkTimeoutRoom,
  type LlkAttackDoc,
  type LlkAttackKind,
  type LlkClearInput,
  type LlkPlayerDoc,
  type LlkProgressPayload,
  type LlkRoomDoc,
} from '../../../platform/online/llkService';
import {
  buildInviteUrl,
  isValidRoomCode,
  normalizeRoomCode,
  readRoomCodeFromUrl,
  sanitizeNickname,
} from '../../../platform/online/roomCode';
import type { Language } from '../../../platform/types';
import { GameBoard, posKey } from '../components/GameBoard';
import { LlkDisruptToolbar } from '../components/LlkDisruptToolbar';
import { PowerUpDock } from '../components/PowerUpDock';
import { DIFFICULTY_CONFIGS, DIFFICULTY_ORDER, SHIFT_MODE_LIST } from '../config';
import { createBoard, createSeededRng, shuffleBoard } from '../engine/board';
import { deriveLlkShuffleRng, replayLlkClears } from '../engine/onlineReplay';
import {
  countRemainingTiles,
  findBestHintPair,
  findBombPair,
  findConnectionPath,
  hasAnyValidMove,
} from '../engine/pathfinder';
import { applyBoardShift } from '../engine/shift';
import { getIconIdsForDifficulty } from '../icons/iconPacks';
import type {
  Board,
  DifficultyId,
  GridPos,
  IconPackId,
  ItemCounts,
  MatchPath,
  ShiftMode,
} from '../types';

interface LianliankanOnlineViewProps {
  language: Language;
  muted: boolean;
  iconPack: IconPackId;
  initialDifficulty: DifficultyId;
  initialShiftMode: ShiftMode;
  onClose: () => void;
}

const MATCH_TIME_LIMIT_SEC = 180;
const ATTACK_CHARGE_EVERY = 3;
const MAX_ATTACKS_PER_GAME = 10;

export function LianliankanOnlineView({
  language,
  muted,
  iconPack,
  initialDifficulty,
  initialShiftMode,
  onClose,
}: LianliankanOnlineViewProps) {
  const zh = language === 'zhTW';
  const [user, setUser] = useState<User | null>(null);
  const [authLoading, setAuthLoading] = useState<boolean>(true);

  const [difficulty, setDifficulty] = useState<DifficultyId>(initialDifficulty);
  const [shiftMode, setShiftMode] = useState<ShiftMode>(initialShiftMode);
  const [joinCode, setJoinCode] = useState<string>(() => readRoomCodeFromUrl() ?? '');
  const [activeRoomCode, setActiveRoomCode] = useState<string | null>(null);
  const [busy, setBusy] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [copied, setCopied] = useState<boolean>(false);

  const [room, setRoom] = useState<LlkRoomDoc | null>(null);
  const [players, setPlayers] = useState<Record<string, LlkPlayerDoc>>({});
  const [attacks, setAttacks] = useState<LlkAttackDoc[]>([]);

  // Local Mode A race board state
  const [board, setBoard] = useState<Board>([]);
  const [items, setItems] = useState<ItemCounts>({ hint: 3, shuffle: 2, bomb: 1 });
  const [score, setScore] = useState<number>(0);
  const [combo, setCombo] = useState<number>(0);
  const [maxCombo, setMaxCombo] = useState<number>(0);
  const [comboRemainingMs, setComboRemainingMs] = useState<number>(0);
  const [matchStreak, setMatchStreak] = useState<number>(0);
  const [attackCharges, setAttackCharges] = useState<number>(0);
  const [attacksSent, setAttacksSent] = useState<number>(0);
  const [frozenUntilMs, setFrozenUntilMs] = useState<number>(0);
  const [elapsedSec, setElapsedSec] = useState<number>(0);

  const [selected, setSelected] = useState<GridPos | null>(null);
  const [hintPath, setHintPath] = useState<MatchPath | null>(null);
  const [matchPath, setMatchPath] = useState<MatchPath | null>(null);
  const [clearingKeys, setClearingKeys] = useState<Set<string>>(() => new Set());
  const [mismatchKeys, setMismatchKeys] = useState<Set<string>>(() => new Set());
  const [toast, setToast] = useState<string | null>(null);

  const boardInitSeedRef = useRef<string | null>(null);
  const seenAttackIdsRef = useRef<Set<string>>(new Set());
  const isBusyMoveRef = useRef<boolean>(false);
  const finishSentRef = useRef<boolean>(false);
  const celebratedRef = useRef<string | null>(null);
  const timersRef = useRef<number[]>([]);
  const writeQueueRef = useRef<Promise<void>>(Promise.resolve());
  const lastAttackMsRef = useRef<number>(0);
  const lastProgressDoneMsRef = useRef<number>(0);
  const verifiedOutcomeKeyRef = useRef<string | null>(null);
  const finalClearRef = useRef<{ progress: LlkProgressPayload; clearEvent: LlkClearInput } | null>(null);
  const finalPairCommittedRef = useRef<boolean>(false);
  const bombsUsedRef = useRef<number>(0);
  const pendingShufflesRef = useRef<number>(0);
  const deferredAttackShufflesRef = useRef<number>(0);
  const nextClearIndexRef = useRef<number>(1);
  const [finishFailed, setFinishFailed] = useState<boolean>(false);
  const [verifyFailed, setVerifyFailed] = useState<boolean>(false);
  const [attackCoolingDown, setAttackCoolingDown] = useState<boolean>(false);
  const [chargeJustReady, setChargeJustReady] = useState<boolean>(false);

  const enqueueWrite = useCallback((task: () => Promise<void>) => {
    const next = writeQueueRef.current.then(task, task);
    writeQueueRef.current = next.catch(() => {});
    return next;
  }, []);

  const schedule = useCallback((fn: () => void, ms: number) => {
    const id = window.setTimeout(() => {
      timersRef.current = timersRef.current.filter((tId) => tId !== id);
      fn();
    }, ms);
    timersRef.current.push(id);
  }, []);

  useEffect(() => {
    return () => {
      for (const id of timersRef.current) window.clearTimeout(id);
      timersRef.current = [];
    };
  }, []);

  const showToast = useCallback(
    (msg: string) => {
      setToast(msg);
      schedule(() => setToast((cur) => (cur === msg ? null : cur)), 2400);
    },
    [schedule],
  );

  // Auth listener
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (nextUser) => {
      setUser(nextUser);
      setAuthLoading(false);
    });
    return () => unsub();
  }, []);

  // Reset board when entering a new playing room
  useEffect(() => {
    if (!room || room.status !== 'playing') return;
    const initKey = `${room.roomCode}-${room.seed}`;
    if (boardInitSeedRef.current === initKey) return;
    boardInitSeedRef.current = initKey;
    seenAttackIdsRef.current = new Set();
    finishSentRef.current = false;
    finalPairCommittedRef.current = false;
    finalClearRef.current = null;
    bombsUsedRef.current = 0;
    pendingShufflesRef.current = 0;
    deferredAttackShufflesRef.current = 0;
    nextClearIndexRef.current = 1;
    lastProgressDoneMsRef.current = 0;
    verifiedOutcomeKeyRef.current = null;
    setFinishFailed(false);
    setVerifyFailed(false);

    const cfg = DIFFICULTY_CONFIGS[room.difficulty];
    const iconIds = getIconIdsForDifficulty(iconPack, cfg.iconCount);
    const rng = createSeededRng(room.seed);
    setBoard(createBoard(cfg.rows, cfg.cols, iconIds, rng));
    setItems({
      hint: 3,
      shuffle: 2,
      bomb: 1,
    });
    setScore(0);
    setCombo(0);
    setMaxCombo(0);
    setComboRemainingMs(0);
    setMatchStreak(0);
    setAttackCharges(0);
    setAttacksSent(0);
    setAttackCoolingDown(false);
    setChargeJustReady(false);
    lastAttackMsRef.current = 0;
    setFrozenUntilMs(0);
    setElapsedSec(0);
    setSelected(null);
    setHintPath(null);
    setMatchPath(null);
    setClearingKeys(new Set());
    setMismatchKeys(new Set());
  }, [room, iconPack]);

  // Subscribe to room, players, and attacks only after signed in & roomCode active
  useEffect(() => {
    if (!user || !activeRoomCode) return;
    const unsubRoom = subscribeLlkRoom(
      activeRoomCode,
      (nextRoom) => {
        setRoom(nextRoom);
        if (!nextRoom) {
          setErrorMsg(zh ? '房間已關閉或不存在。' : 'Room closed or not found.');
          setActiveRoomCode(null);
        }
      },
      (err) => {
        setErrorMsg(err instanceof Error ? err.message : String(err));
      },
    );
    const unsubPlayers = subscribeLlkPlayers(
      activeRoomCode,
      (map) => setPlayers(map),
      () => {},
    );
    const unsubAttacks = subscribeLlkAttacks(
      activeRoomCode,
      (list) => setAttacks(list),
      () => {},
    );
    return () => {
      unsubRoom();
      unsubPlayers();
      unsubAttacks();
    };
  }, [user, activeRoomCode, zh]);

  // Apply incoming opponent attacks
  useEffect(() => {
    if (!user || !room || room.status !== 'playing') return;
    for (const atk of attacks) {
      if (seenAttackIdsRef.current.has(atk.id)) continue;
      seenAttackIdsRef.current.add(atk.id);
      if (atk.toUid !== user.uid) continue;

      if (atk.kind === 'freeze') {
        playMismatch(muted);
        setFrozenUntilMs(Date.now() + 2500);
        showToast(zh ? '❄️ 遭到對手冰凍 2.5 秒！' : '❄️ Frozen by opponent for 2.5s!');
      } else if (atk.kind === 'shuffle') {
        playAutoShuffle(muted);
        setSelected(null);
        setHintPath(null);
        if (isBusyMoveRef.current) {
          deferredAttackShufflesRef.current += 1;
        } else {
          const step = pendingShufflesRef.current + 1;
          pendingShufflesRef.current = step;
          const targetClearIdx = nextClearIndexRef.current;
          setBoard((prev) =>
            countRemainingTiles(prev) >= 2
              ? shuffleBoard(prev, deriveLlkShuffleRng(room.seed, targetClearIdx, step))
              : prev,
          );
        }
        showToast(zh ? '🔀 遭到對手干擾重列棋盤！' : '🔀 Opponent shuffled your board!');
      }
    }
  }, [attacks, muted, room, showToast, user, zh]);

  // Race elapsed clock & combo decay
  useEffect(() => {
    if (!room || (room.status !== 'playing' && room.status !== 'pending_outcome')) return;
    const id = window.setInterval(() => {
      const startedMs = room.startedAt ? room.startedAt.toMillis() : Date.now();
      setElapsedSec(Math.max(0, (Date.now() - startedMs) / 1000));
      if (room.status === 'playing') {
        setComboRemainingMs((prev) => {
          if (prev <= 0) return 0;
          const next = Math.max(0, prev - 100);
          if (next === 0) setCombo(0);
          return next;
        });
      }
    }, 100);
    return () => window.clearInterval(id);
  }, [room]);

  // Verify opponent's pending_outcome clear or timeout claim against authoritative server docs
  const verifyPendingOutcome = useCallback(
    async (targetRoom: LlkRoomDoc, attempt: number = 0) => {
      if (!user || targetRoom.status !== 'pending_outcome') return;
      const claimantUid = targetRoom.pendingClaimBy;
      if (!claimantUid || claimantUid === user.uid) return;
      const reason = targetRoom.pendingEndReason;
      if (reason !== 'cleared' && reason !== 'timeout') return;

      const mapClearEntry = (c: Awaited<ReturnType<typeof fetchLlkClears>>[number]) => ({
        clearIndex: c.clearIndex,
        aRow: c.aRow,
        aCol: c.aCol,
        bRow: c.bRow,
        bCol: c.bCol,
        iconId: c.iconId,
        viaBomb: c.viaBomb,
        shufflesBefore: c.shufflesBefore,
        createdAtMs: c.createdAt ? c.createdAt.toMillis() : undefined,
      });

      const retryLater = () => {
        schedule(() => {
          void verifyPendingOutcome(targetRoom, 1);
        }, 1000);
      };

      try {
        const [freshPlayers, clears, allAttacks] = await Promise.all([
          fetchLlkPlayers(targetRoom.roomCode),
          fetchLlkClears(targetRoom.roomCode),
          fetchLlkAttacks(targetRoom.roomCode),
        ]);

        if (reason === 'cleared') {
          const claimantDoc = freshPlayers[claimantUid];
          if (!claimantDoc || !claimantDoc.finished || claimantDoc.pairsLeft !== 0) {
            if (attempt === 0) {
              retryLater();
              return;
            }
            throw new Error('Claimant player state not finalized yet');
          }
          const claimantClears = clears.filter((c) => c.uid === claimantUid);
          const claimantShuffleAttacks = allAttacks.filter(
            (a) => a.toUid === claimantUid && a.kind === 'shuffle',
          );
          const hasPendingServerTs =
            claimantClears.some((c) => !c.createdAt) ||
            claimantShuffleAttacks.some((a) => !a.createdAt);
          if ((claimantClears.length !== targetRoom.totalPairs || hasPendingServerTs) && attempt === 0) {
            retryLater();
            return;
          }
          const shuffleTimesMs = claimantShuffleAttacks.map((a) =>
            a.createdAt ? a.createdAt.toMillis() : Number.POSITIVE_INFINITY,
          );
          const replay = replayLlkClears({
            difficulty: targetRoom.difficulty,
            shiftMode: targetRoom.shiftMode,
            seed: targetRoom.seed,
            totalPairs: targetRoom.totalPairs,
            expectedClears: targetRoom.totalPairs,
            clears: claimantClears.map(mapClearEntry),
            receivedShuffleAttacks: shuffleTimesMs.length,
            receivedShuffleAttackTimesMs: shuffleTimesMs,
            reportedScore: claimantDoc.score,
            reportedBombsUsed: claimantDoc.bombsUsed,
          });
          const valid = replay.valid && targetRoom.pendingWinner === claimantUid;
          if (valid) {
            await confirmLlkOutcome(targetRoom.roomCode, targetRoom.pendingWinner, 'cleared');
          } else {
            await rejectLlkOutcome(targetRoom.roomCode);
          }
        } else {
          const hostDoc = freshPlayers[targetRoom.hostId];
          const guestDoc = freshPlayers[targetRoom.guestId];
          if (!hostDoc || !guestDoc) {
            if (attempt === 0) {
              retryLater();
              return;
            }
            throw new Error('Player docs unavailable');
          }
          if (hostDoc.pairsLeft <= 0 || guestDoc.pairsLeft <= 0) {
            await rejectLlkOutcome(targetRoom.roomCode);
            return;
          }
          const hostExpected = targetRoom.totalPairs - hostDoc.pairsLeft;
          const guestExpected = targetRoom.totalPairs - guestDoc.pairsLeft;
          const hostClears = clears.filter((c) => c.uid === targetRoom.hostId);
          const guestClears = clears.filter((c) => c.uid === targetRoom.guestId);
          const hostShuffleAttacks = allAttacks.filter(
            (a) => a.toUid === targetRoom.hostId && a.kind === 'shuffle',
          );
          const guestShuffleAttacks = allAttacks.filter(
            (a) => a.toUid === targetRoom.guestId && a.kind === 'shuffle',
          );
          const hasPendingServerTs =
            hostClears.some((c) => !c.createdAt) ||
            guestClears.some((c) => !c.createdAt) ||
            hostShuffleAttacks.some((a) => !a.createdAt) ||
            guestShuffleAttacks.some((a) => !a.createdAt);
          if (
            (hostClears.length !== hostExpected ||
              guestClears.length !== guestExpected ||
              hasPendingServerTs) &&
            attempt === 0
          ) {
            retryLater();
            return;
          }
          const hostShuffleTimes = hostShuffleAttacks.map((a) =>
            a.createdAt ? a.createdAt.toMillis() : Number.POSITIVE_INFINITY,
          );
          const guestShuffleTimes = guestShuffleAttacks.map((a) =>
            a.createdAt ? a.createdAt.toMillis() : Number.POSITIVE_INFINITY,
          );
          const hostReplay = replayLlkClears({
            difficulty: targetRoom.difficulty,
            shiftMode: targetRoom.shiftMode,
            seed: targetRoom.seed,
            totalPairs: targetRoom.totalPairs,
            expectedClears: hostExpected,
            clears: hostClears.map(mapClearEntry),
            receivedShuffleAttacks: hostShuffleTimes.length,
            receivedShuffleAttackTimesMs: hostShuffleTimes,
            reportedScore: hostDoc.score,
            reportedBombsUsed: hostDoc.bombsUsed,
          });
          const guestReplay = replayLlkClears({
            difficulty: targetRoom.difficulty,
            shiftMode: targetRoom.shiftMode,
            seed: targetRoom.seed,
            totalPairs: targetRoom.totalPairs,
            expectedClears: guestExpected,
            clears: guestClears.map(mapClearEntry),
            receivedShuffleAttacks: guestShuffleTimes.length,
            receivedShuffleAttackTimesMs: guestShuffleTimes,
            reportedScore: guestDoc.score,
            reportedBombsUsed: guestDoc.bombsUsed,
          });
          let expectedWinner = 'draw';
          if (hostDoc.pairsLeft < guestDoc.pairsLeft) expectedWinner = targetRoom.hostId;
          else if (guestDoc.pairsLeft < hostDoc.pairsLeft) expectedWinner = targetRoom.guestId;
          else if (hostDoc.score > guestDoc.score) expectedWinner = targetRoom.hostId;
          else if (guestDoc.score > hostDoc.score) expectedWinner = targetRoom.guestId;

          const valid =
            hostReplay.valid &&
            guestReplay.valid &&
            targetRoom.pendingWinner === expectedWinner;
          if (valid) {
            await confirmLlkOutcome(targetRoom.roomCode, targetRoom.pendingWinner, 'timeout');
          } else {
            await rejectLlkOutcome(targetRoom.roomCode);
          }
        }
        setVerifyFailed(false);
      } catch (err) {
        if (attempt === 0) {
          retryLater();
        } else {
          verifiedOutcomeKeyRef.current = null;
          setVerifyFailed(true);
          setErrorMsg(err instanceof Error ? err.message : String(err));
        }
      }
    },
    [schedule, user],
  );

  useEffect(() => {
    if (!user || !room || room.status !== 'pending_outcome') return;
    const claimantUid = room.pendingClaimBy;
    if (!claimantUid || claimantUid === user.uid) return;
    if (room.pendingEndReason !== 'cleared' && room.pendingEndReason !== 'timeout') return;
    const key = `${room.roomCode}-${claimantUid}-${room.pendingEndReason}`;
    if (verifiedOutcomeKeyRef.current === key) return;
    verifiedOutcomeKeyRef.current = key;
    void verifyPendingOutcome(room, 0);
  }, [room, user, verifyPendingOutcome]);

  // Celebrate / end audio once when completed
  useEffect(() => {
    if (!room || room.status !== 'completed' || !user) return;
    if (celebratedRef.current === room.roomCode) return;
    celebratedRef.current = room.roomCode;
    if (room.winnerId === user.uid) {
      playStageClear(muted);
      try {
        void confetti({ particleCount: 95, spread: 75, origin: { y: 0.6 } });
      } catch {}
    } else if (room.winnerId !== 'draw' && room.winnerId !== 'void') {
      playGameOver(muted);
    }
  }, [muted, room, user]);

  const opponentId = useMemo(() => {
    if (!room || !user) return '';
    return user.uid === room.hostId ? room.guestId : room.hostId;
  }, [room, user]);

  const opponentDoc = opponentId ? players[opponentId] : undefined;
  const myDoc = user ? players[user.uid] : undefined;
  const myPairsLeft = Math.floor(countRemainingTiles(board) / 2);
  const isFrozen = frozenUntilMs > Date.now();
  const frozenRemaining = isFrozen ? Math.max(0, (frozenUntilMs - Date.now()) / 1000) : 0;
  const timeLeftSec = Math.max(0, MATCH_TIME_LIMIT_SEC - elapsedSec);
  const isExpired = Boolean(room && room.status === 'playing' && timeLeftSec <= 0);
  const pendingGraceElapsed = Boolean(
    room &&
      room.status === 'pending_outcome' &&
      room.updatedAt &&
      Date.now() >= room.updatedAt.toMillis() + 15000,
  );
  const canSettleTimeout = Boolean(
    room &&
      timeLeftSec <= 0 &&
      (room.status === 'playing' || (room.status === 'pending_outcome' && pendingGraceElapsed)),
  );

  const myDisplayName = sanitizeNickname(user?.displayName, zh ? '玩家' : 'Player');

  const handleCreateRoom = async () => {
    if (!user) return;
    setBusy(true);
    setErrorMsg(null);
    try {
      const code = await createLlkRoom(user, difficulty, shiftMode);
      setActiveRoomCode(code);
      setJoinCode(code);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(false);
    }
  };

  const handleJoinRoom = async (codeOverride?: string) => {
    if (!user) return;
    const normalized = normalizeRoomCode(codeOverride ?? joinCode);
    if (!isValidRoomCode(normalized)) {
      setErrorMsg(zh ? '請輸入 6 碼大寫英數房號。' : 'Enter a valid 6-character room code.');
      return;
    }
    setBusy(true);
    setErrorMsg(null);
    try {
      const res = await joinLlkRoom(user, normalized);
      if (!res.ok || !res.roomCode) {
        setErrorMsg(
          res.reason === 'not_found'
            ? zh ? '找不到此房號，請確認後重試。' : 'Room not found.'
            : res.reason === 'full'
              ? zh ? '房間已滿或對局已經開始。' : 'Room is full or already started.'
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
    const url = buildInviteUrl('/games/lianliankan', activeRoomCode);
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      schedule(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
      showToast(url);
    }
  };

  const handleLeaveOrCancel = async () => {
    if (room && user) {
      if (room.status === 'waiting' && room.hostId === user.uid) {
        try {
          await cancelWaitingLlkRoom(room.roomCode, user.uid);
        } catch (err) {
          setErrorMsg(err instanceof Error ? err.message : String(err));
          return;
        }
      } else if (room.status === 'playing' || room.status === 'pending_outcome') {
        try {
          await resignLlkRoom(user, room);
        } catch (err) {
          setErrorMsg(err instanceof Error ? err.message : String(err));
        }
        return;
      }
    }
    boardInitSeedRef.current = null;
    pendingShufflesRef.current = 0;
    deferredAttackShufflesRef.current = 0;
    nextClearIndexRef.current = 1;
    setAttackCoolingDown(false);
    setChargeJustReady(false);
    setRoom(null);
    setPlayers({});
    setAttacks([]);
    setActiveRoomCode(null);
    setErrorMsg(null);
  };

  const handleSendAttack = async (kind: LlkAttackKind) => {
    if (!user || !room || room.status !== 'playing' || isExpired || !opponentId) return;
    if (attackCharges <= 0 || attacksSent >= MAX_ATTACKS_PER_GAME) return;
    const now = Date.now();
    if (attackCoolingDown || now - lastAttackMsRef.current < 1100) {
      showToast(zh ? '干擾道具冷卻中（1 秒）…' : 'Attack cooling down (1s)…');
      return;
    }
    unlockAudio();
    const nextSeq = attacksSent + 1;
    lastAttackMsRef.current = now;
    setAttackCoolingDown(true);
    schedule(() => setAttackCoolingDown(false), 1100);
    setAttackCharges((prev) => Math.max(0, prev - 1));
    setAttacksSent(nextSeq);
    playBomb(muted);
    showToast(
      kind === 'freeze'
        ? zh ? '已送出 ❄️ 冰凍攻擊！' : 'Sent ❄️ Freeze attack!'
        : zh ? '已送出 🔀 重列攻擊！' : 'Sent 🔀 Shuffle attack!',
    );
    try {
      await enqueueWrite(() =>
        sendLlkAttack(room.roomCode, user.uid, opponentId, kind, nextSeq),
      );
    } catch (err) {
      setAttacksSent((prev) => Math.max(0, prev - 1));
      setAttackCharges((prev) => prev + 1);
      lastAttackMsRef.current = 0;
      setAttackCoolingDown(false);
      setErrorMsg(err instanceof Error ? err.message : String(err));
    }
  };

  const submitProgressWithRetry = useCallback(
    async (
      roomCode: string,
      uid: string,
      payload: LlkProgressPayload,
      clearEvent: LlkClearInput,
      claimFinish: boolean,
      attempt: number = 0,
    ): Promise<void> => {
      const elapsed = Date.now() - lastProgressDoneMsRef.current;
      if (lastProgressDoneMsRef.current > 0 && elapsed < 260) {
        await new Promise<void>((resolve) => window.setTimeout(resolve, 260 - elapsed));
      }
      try {
        await syncLlkProgress(roomCode, uid, payload, clearEvent, claimFinish);
        lastProgressDoneMsRef.current = Date.now();
      } catch (err) {
        if (attempt < 2) {
          await new Promise<void>((resolve) => window.setTimeout(resolve, 350 * (attempt + 1)));
          return submitProgressWithRetry(roomCode, uid, payload, clearEvent, claimFinish, attempt + 1);
        }
        throw err;
      }
    },
    [],
  );

  const commitOnlineClear = useCallback(
    (a: GridPos, b: GridPos, path: MatchPath | null, viaBomb: boolean) => {
      if (!user || !room || room.status !== 'playing' || isExpired) return;
      const tileA = board[a.r]?.[a.c];
      if (!tileA) return;
      const clearedIconId = tileA.iconId.slice(0, 40);
      const diffCfg = DIFFICULTY_CONFIGS[room.difficulty];
      isBusyMoveRef.current = true;
      setSelected(null);
      setHintPath(null);
      setClearingKeys(new Set([posKey(a.r, a.c), posKey(b.r, b.c)]));
      setMatchPath(path);

      const serverComboStale =
        lastProgressDoneMsRef.current > 0 && Date.now() - lastProgressDoneMsRef.current >= 8000;
      const nextCombo = viaBomb
        ? comboRemainingMs > 0 && !serverComboStale
          ? combo
          : 0
        : comboRemainingMs > 0 && !serverComboStale
          ? combo + 1
          : 1;
      const nextMaxCombo = Math.max(maxCombo, nextCombo);
      const comboMult = viaBomb ? 1 : 1 + Math.min(nextCombo - 1, 8) * 0.25;
      const gained = Math.round(diffCfg.basePairScore * (viaBomb ? 0.8 : comboMult));
      const nextScore = score + gained;
      const nextStreak = viaBomb ? matchStreak : matchStreak + 1;
      const shouldChargeAttack =
        !viaBomb &&
        nextStreak % ATTACK_CHARGE_EVERY === 0 &&
        attacksSent + attackCharges < MAX_ATTACKS_PER_GAME;

      setScore(nextScore);
      if (!viaBomb) {
        setCombo(nextCombo);
        setMaxCombo(nextMaxCombo);
        setComboRemainingMs(diffCfg.comboWindowMs);
        playMatch(nextCombo, muted);
        setMatchStreak(nextStreak);
      } else {
        if (nextCombo === 0) {
          setCombo(0);
          setComboRemainingMs(0);
        }
        playBomb(muted);
      }

      const clearedBoard = board.map((row) => row.slice());
      clearedBoard[a.r][a.c] = null;
      clearedBoard[b.r][b.c] = null;
      const remainingPairs = Math.floor(countRemainingTiles(clearedBoard) / 2);
      const clearIndex = room.totalPairs - remainingPairs;
      const shufflesBefore = pendingShufflesRef.current;
      pendingShufflesRef.current = 0;
      const clearEvent: LlkClearInput = {
        clearIndex,
        aRow: a.r,
        aCol: a.c,
        bRow: b.r,
        bCol: b.c,
        iconId: clearedIconId,
        viaBomb,
        shufflesBefore,
      };
      const nextBombsUsed = viaBomb ? Math.min(1, bombsUsedRef.current + 1) : bombsUsedRef.current;
      bombsUsedRef.current = nextBombsUsed;
      const progressPayload: LlkProgressPayload = {
        pairsLeft: remainingPairs,
        score: nextScore,
        combo: nextCombo,
        maxCombo: nextMaxCombo,
        bombsUsed: nextBombsUsed,
      };

      schedule(() => {
        setClearingKeys(new Set());
        setMatchPath(null);
        isBusyMoveRef.current = false;
        nextClearIndexRef.current = clearIndex + 1;

        if (remainingPairs === 0) {
          deferredAttackShufflesRef.current = 0;
          setBoard(clearedBoard);
          if (!finishSentRef.current) {
            finishSentRef.current = true;
            finalClearRef.current = { progress: progressPayload, clearEvent };
            const startedMs = room.startedAt ? room.startedAt.toMillis() : Date.now();
            const minClearMs = room.totalPairs * 350 + 1000;
            const waitMs = Math.max(0, minClearMs - (Date.now() - startedMs));
            const submitFinish = () => {
              void enqueueWrite(async () => {
                try {
                  await submitProgressWithRetry(
                    room.roomCode,
                    user.uid,
                    progressPayload,
                    clearEvent,
                    true,
                    0,
                  );
                  finalPairCommittedRef.current = true;
                  setFinishFailed(false);
                } catch (err) {
                  try {
                    await submitProgressWithRetry(
                      room.roomCode,
                      user.uid,
                      progressPayload,
                      clearEvent,
                      false,
                      0,
                    );
                    finalPairCommittedRef.current = true;
                  } catch {}
                  finishSentRef.current = false;
                  setFinishFailed(true);
                  setErrorMsg(err instanceof Error ? err.message : String(err));
                }
              });
            };
            if (waitMs > 0) schedule(submitFinish, waitMs);
            else submitFinish();
          }
          return;
        }

        let shifted = applyBoardShift(clearedBoard, room.shiftMode);
        if (!hasAnyValidMove(shifted)) {
          shifted = shuffleBoard(shifted, deriveLlkShuffleRng(room.seed, clearIndex, 0));
          playAutoShuffle(muted);
          showToast(t('toastAutoShuffle', language));
        }
        if (deferredAttackShufflesRef.current > 0) {
          const pendingAttacks = deferredAttackShufflesRef.current;
          deferredAttackShufflesRef.current = 0;
          for (let i = 0; i < pendingAttacks; i++) {
            if (countRemainingTiles(shifted) >= 2) {
              const step = pendingShufflesRef.current + 1;
              pendingShufflesRef.current = step;
              shifted = shuffleBoard(shifted, deriveLlkShuffleRng(room.seed, clearIndex + 1, step));
            }
          }
        }
        setBoard(shifted);

        // Enqueue spaced progress + /clears write first, then unlock attack charge
        void enqueueWrite(() =>
          submitProgressWithRetry(
            room.roomCode,
            user.uid,
            progressPayload,
            clearEvent,
            false,
            0,
          ),
        )
          .then(() => {
            if (shouldChargeAttack) {
              setAttackCharges((prev) => prev + 1);
              setChargeJustReady(true);
              schedule(() => setChargeJustReady(false), 950);
              showToast(zh ? '⚡ 干擾道具已充能 +1！' : '⚡ Disrupt item charged +1!');
            }
          })
          .catch((err) => {
            setErrorMsg(err instanceof Error ? err.message : String(err));
          });
      }, 240);
    },
    [
      attackCharges,
      attacksSent,
      board,
      combo,
      comboRemainingMs,
      enqueueWrite,
      isExpired,
      language,
      matchStreak,
      maxCombo,
      muted,
      room,
      schedule,
      score,
      showToast,
      submitProgressWithRetry,
      user,
      zh,
    ],
  );

  const handleRetryFinishClaim = async () => {
    if (!user || !room || room.status !== 'playing' || isExpired) return;
    setErrorMsg(null);
    setBusy(true);
    try {
      if (finalPairCommittedRef.current || (myDoc?.pairsLeft === 0 && myDoc?.finished)) {
        await claimLlkClearedOnly(room.roomCode, user.uid);
      } else if (finalClearRef.current) {
        const saved = finalClearRef.current;
        await enqueueWrite(() =>
          submitProgressWithRetry(
            room.roomCode,
            user.uid,
            saved.progress,
            saved.clearEvent,
            true,
            0,
          ),
        );
        finalPairCommittedRef.current = true;
      }
      setFinishFailed(false);
    } catch (err) {
      setFinishFailed(true);
      setErrorMsg(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(false);
    }
  };

  const handleTileClick = useCallback(
    (pos: GridPos) => {
      unlockAudio();
      if (!room || room.status !== 'playing' || isBusyMoveRef.current || isFrozen || isExpired) return;
      const tile = board[pos.r]?.[pos.c];
      if (!tile) return;

      if (selected && selected.r === pos.r && selected.c === pos.c) {
        setSelected(null);
        playDeselect(muted);
        return;
      }
      if (!selected) {
        setSelected(pos);
        playSelect(muted);
        return;
      }
      const prevTile = board[selected.r]?.[selected.c];
      if (!prevTile || prevTile.iconId !== tile.iconId) {
        setSelected(pos);
        playSelect(muted);
        return;
      }
      const path = findConnectionPath(board, selected, pos);
      if (path) {
        commitOnlineClear(selected, pos, path, false);
        return;
      }
      playMismatch(muted);
      setMismatchKeys(new Set([posKey(selected.r, selected.c), posKey(pos.r, pos.c)]));
      setSelected(pos);
      schedule(() => setMismatchKeys(new Set()), 300);
    },
    [board, commitOnlineClear, isExpired, isFrozen, muted, room, schedule, selected],
  );

  const handleHint = () => {
    if (!room || room.status !== 'playing' || isBusyMoveRef.current || isFrozen || isExpired) return;
    if (items.hint !== null && items.hint <= 0) return;
    const hint = findBestHintPair(board);
    if (!hint) return;
    setItems((prev) => ({ ...prev, hint: prev.hint === null ? null : Math.max(0, prev.hint - 1) }));
    playHint(muted);
    setHintPath(hint);
    schedule(() => setHintPath(null), 2600);
  };

  const handleShuffle = () => {
    if (!room || room.status !== 'playing' || isBusyMoveRef.current || isFrozen || isExpired) return;
    if (items.shuffle <= 0 || countRemainingTiles(board) < 2) return;
    const step = pendingShufflesRef.current + 1;
    pendingShufflesRef.current = step;
    const targetClearIdx = nextClearIndexRef.current;
    setItems((prev) => ({ ...prev, shuffle: Math.max(0, prev.shuffle - 1) }));
    setSelected(null);
    setHintPath(null);
    setBoard((prev) => shuffleBoard(prev, deriveLlkShuffleRng(room.seed, targetClearIdx, step)));
    playShuffle(muted);
  };

  const handleBomb = () => {
    if (!room || room.status !== 'playing' || isBusyMoveRef.current || isFrozen || isExpired) return;
    if (items.bomb <= 0) return;
    const pair = findBombPair(board);
    if (!pair) return;
    setItems((prev) => ({ ...prev, bomb: Math.max(0, prev.bomb - 1) }));
    commitOnlineClear(pair.a, pair.b, findConnectionPath(board, pair.a, pair.b), true);
  };

  const handleClaimTimeout = async () => {
    if (!user || !room || !canSettleTimeout || busy) return;
    setBusy(true);
    setErrorMsg(null);
    try {
      const freshPlayers = await fetchLlkPlayers(room.roomCode);
      const hDoc = freshPlayers[room.hostId];
      const gDoc = freshPlayers[room.guestId];
      if (!hDoc || !gDoc) return;
      if (room.status === 'pending_outcome' || hDoc.pairsLeft === 0 || gDoc.pairsLeft === 0) {
        await voidLlkTimeoutRoom(room.roomCode);
        return;
      }
      let winnerId = 'draw';
      if (hDoc.pairsLeft < gDoc.pairsLeft) winnerId = room.hostId;
      else if (gDoc.pairsLeft < hDoc.pairsLeft) winnerId = room.guestId;
      else if (hDoc.score > gDoc.score) winnerId = room.hostId;
      else if (gDoc.score > hDoc.score) winnerId = room.guestId;
      await claimLlkTimeout(room, user.uid, winnerId);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(false);
    }
  };

  const oppPairsLeft = opponentDoc?.pairsLeft ?? room?.totalPairs ?? 0;
  const totalPairs = room?.totalPairs ?? 24;
  const oppProgressPct = Math.round(((totalPairs - oppPairsLeft) / Math.max(1, totalPairs)) * 100);
  const myProgressPct = Math.round(((totalPairs - myPairsLeft) / Math.max(1, totalPairs)) * 100);

  const isActiveStage = Boolean(user && room && room.status === 'playing');

  return (
    <div
      className={`fixed inset-0 z-50 flex flex-col bg-gradient-to-b from-sky-50 via-white to-cyan-50 p-2 sm:p-3 ${
        isActiveStage ? 'h-[100dvh] overflow-hidden' : 'overflow-y-auto'
      }`}
    >
      <div
        className={`mx-auto flex w-full max-w-5xl flex-col gap-1.5 sm:gap-2 ${
          isActiveStage ? 'min-h-0 flex-1 overflow-hidden' : ''
        }`}
      >
        {/* Header Bar */}
        <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 rounded-2xl border border-sky-200 bg-white px-2.5 py-1.5 shadow-sm sm:px-3 sm:py-2">
          <div className="flex items-center gap-2">
            <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-sky-600 text-white sm:h-8 sm:w-8 sm:rounded-xl">
              <Wifi className="h-4 w-4" />
            </span>
            <div>
              <h2 className="text-sm font-black text-slate-900 sm:text-base">
                {zh ? '連連看線上雙人競速 (模式 A)' : 'Lianliankan Online 2P Race'}
              </h2>
              {!isActiveStage ? (
                <p className="text-[11px] font-semibold text-slate-500">
                  {zh ? '同種子公平開盤 · 連擊互丟冰凍與重列干擾' : 'Mirrored-seed race · Freeze & Shuffle disrupt items'}
                </p>
              ) : null}
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            {room && (room.status === 'playing' || room.status === 'pending_outcome') ? (
              <button
                type="button"
                onClick={() => {
                  void handleLeaveOrCancel();
                }}
                className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1 text-xs font-extrabold text-rose-700 hover:bg-rose-100"
              >
                <Flag className="h-3.5 w-3.5" />
                {zh ? '認輸離開' : 'Resign'}
              </button>
            ) : null}
            <button
              type="button"
              onClick={onClose}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-100 px-2.5 py-1 text-xs font-extrabold text-slate-700 hover:bg-slate-200"
            >
              <X className="h-3.5 w-3.5" />
              {zh ? '返回單機' : 'Solo Mode'}
            </button>
          </div>
        </div>

        <OnlineAuthCard language={language} user={user} authLoading={authLoading} compact />

        {errorMsg ? (
          <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-bold text-rose-700">
            <span>{errorMsg}</span>
            {finishFailed && room?.status === 'playing' && !isExpired ? (
              <button
                type="button"
                disabled={busy}
                onClick={() => {
                  void handleRetryFinishClaim();
                }}
                className="rounded-lg bg-rose-600 px-3 py-1 text-[11px] font-black text-white hover:bg-rose-500 disabled:opacity-50"
              >
                {zh ? '重試送出通關判定' : 'Retry Finish Claim'}
              </button>
            ) : null}
          </div>
        ) : null}

        {/* Lobby: Create or Join */}
        {user && !activeRoomCode ? (
          <div className="grid gap-4 sm:grid-cols-2">
            <section className="flex flex-col gap-3 rounded-3xl border-2 border-sky-200 bg-white p-5 shadow-sm">
              <div className="flex items-center gap-2 text-sky-700">
                <Plus className="h-5 w-5" />
                <h3 className="text-base font-black">{zh ? '建立新房間' : 'Create Room'}</h3>
              </div>
              <div className="space-y-2 text-xs font-bold text-slate-700">
                <div>{zh ? '難度' : 'Difficulty'}</div>
                <div className="flex flex-wrap gap-1.5">
                  {DIFFICULTY_ORDER.map((d) => (
                    <button
                      key={d}
                      type="button"
                      onClick={() => setDifficulty(d)}
                      className={`rounded-xl px-3 py-1.5 font-extrabold transition ${
                        difficulty === d
                          ? 'bg-sky-600 text-white'
                          : 'bg-slate-100 text-slate-700 hover:bg-sky-50'
                      }`}
                    >
                      {d === 'easy'
                        ? zh ? '簡單 (6×8)' : 'Easy (6×8)'
                        : d === 'normal'
                          ? zh ? '普通 (8×10)' : 'Normal (8×10)'
                          : zh ? '困難 (8×12)' : 'Hard (8×12)'}
                    </button>
                  ))}
                </div>
                <div className="pt-1">{zh ? '移位規則' : 'Shift Rule'}</div>
                <select
                  value={shiftMode}
                  onChange={(e) => setShiftMode(e.target.value as ShiftMode)}
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-bold text-slate-800"
                >
                  {SHIFT_MODE_LIST.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.arrow} {t(m.labelKey, language)}
                    </option>
                  ))}
                </select>
              </div>
              <button
                type="button"
                disabled={busy}
                onClick={() => {
                  void handleCreateRoom();
                }}
                className="mt-auto inline-flex items-center justify-center gap-2 rounded-2xl border-2 border-sky-700 bg-sky-500 px-4 py-2.5 text-sm font-black text-white shadow hover:bg-sky-400 disabled:opacity-50"
              >
                <Plus className="h-4 w-4" />
                {zh ? '產生 6 碼房號並開房' : 'Create 6-Char Room'}
              </button>
            </section>

            <section className="flex flex-col gap-3 rounded-3xl border-2 border-emerald-200 bg-white p-5 shadow-sm">
              <div className="flex items-center gap-2 text-emerald-700">
                <Users className="h-5 w-5" />
                <h3 className="text-base font-black">{zh ? '輸入房號加入' : 'Join by Room Code'}</h3>
              </div>
              <p className="text-xs text-slate-500">
                {zh ? '向好友索取 6 碼英數房號，或直接開啟好友分享的邀請連結。' : 'Enter the 6-character code from your friend or open their invite link.'}
              </p>
              <input
                type="text"
                value={joinCode}
                onChange={(e) => setJoinCode(normalizeRoomCode(e.target.value))}
                placeholder="AB3K9Q"
                maxLength={6}
                className="w-full rounded-2xl border-2 border-slate-200 bg-slate-50 px-4 py-3 text-center font-mono text-2xl font-black tracking-[0.35em] text-slate-900 uppercase outline-none focus:border-emerald-500"
              />
              <button
                type="button"
                disabled={busy || joinCode.length !== 6}
                onClick={() => {
                  void handleJoinRoom();
                }}
                className="mt-auto inline-flex items-center justify-center gap-2 rounded-2xl border-2 border-emerald-700 bg-emerald-500 px-4 py-2.5 text-sm font-black text-white shadow hover:bg-emerald-400 disabled:opacity-50"
              >
                <Users className="h-4 w-4" />
                {zh ? '加入對戰房間' : 'Join Race Room'}
              </button>
            </section>
          </div>
        ) : null}

        {/* Waiting Room */}
        {user && activeRoomCode && room?.status === 'waiting' ? (
          <section className="flex flex-col items-center gap-4 rounded-3xl border-2 border-sky-300 bg-white p-6 text-center shadow-md">
            <span className="rounded-full bg-amber-100 px-3 py-1 text-xs font-extrabold text-amber-800">
              {zh ? '等待第 2 位玩家加入中…' : 'Waiting for opponent to join…'}
            </span>
            <div className="font-mono text-4xl font-black tracking-[0.35em] text-sky-700 sm:text-5xl">
              {room.roomCode}
            </div>
            <p className="text-xs font-semibold text-slate-500">
              {zh
                ? `難度：${room.difficulty.toUpperCase()} · 移位：${room.shiftMode} · 同種子編號 #${room.seed}`
                : `Difficulty: ${room.difficulty.toUpperCase()} · Shift: ${room.shiftMode} · Seed #${room.seed}`}
            </p>
            <div className="flex flex-wrap justify-center gap-2">
              <button
                type="button"
                onClick={() => {
                  void handleCopyInvite();
                }}
                className="inline-flex items-center gap-1.5 rounded-2xl bg-sky-600 px-4 py-2 text-xs font-extrabold text-white shadow hover:bg-sky-500"
              >
                {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
                {copied ? (zh ? '已複製邀請連結！' : 'Copied Invite Link!') : zh ? '複製邀請連結' : 'Copy Invite Link'}
              </button>
              <button
                type="button"
                onClick={() => {
                  void handleLeaveOrCancel();
                }}
                className="inline-flex items-center gap-1.5 rounded-2xl bg-slate-100 px-4 py-2 text-xs font-extrabold text-slate-700 hover:bg-slate-200"
              >
                {zh ? '取消房間' : 'Cancel Room'}
              </button>
            </div>
          </section>
        ) : null}

        {/* Active Race */}
        {user && room && room.status === 'playing' ? (
          <div className="flex min-h-0 flex-1 flex-col gap-1.5 overflow-hidden sm:gap-2">
            {/* Dual Progress HUD */}
            <section className="grid shrink-0 gap-1.5 rounded-2xl border border-sky-200 bg-white p-2 shadow-sm sm:grid-cols-2 sm:p-2.5">
              <div className="space-y-0.5">
                <div className="flex items-center justify-between text-[11px] font-extrabold text-sky-900 sm:text-xs">
                  <span className="truncate">{myDisplayName} ({zh ? '你' : 'You'})</span>
                  <span className="shrink-0 tabular-nums">
                    {zh ? `剩 ${myPairsLeft}` : `${myPairsLeft} left`} · {score}
                  </span>
                </div>
                <div className="h-2 overflow-hidden rounded-full bg-slate-200">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-sky-500 to-cyan-400 transition-[width] duration-200"
                    style={{ width: `${myProgressPct}%` }}
                  />
                </div>
              </div>
              <div className="space-y-0.5">
                <div className="flex items-center justify-between text-[11px] font-extrabold text-rose-800 sm:text-xs">
                  <span className="truncate">{opponentDoc?.displayName ?? (zh ? '對手' : 'Opponent')}</span>
                  <span className="shrink-0 tabular-nums">
                    {zh ? `剩 ${oppPairsLeft}` : `${oppPairsLeft} left`} · {opponentDoc?.score ?? 0}
                  </span>
                </div>
                <div className="h-2 overflow-hidden rounded-full bg-slate-200">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-rose-500 to-amber-400 transition-[width] duration-200"
                    style={{ width: `${oppProgressPct}%` }}
                  />
                </div>
              </div>

              <div className="flex flex-col gap-1.5 border-t border-slate-100 pt-1.5 sm:col-span-2">
                <div className="flex items-center justify-between gap-2 text-xs font-extrabold text-slate-700">
                  <div className="flex items-center gap-2">
                    <span className="rounded-lg bg-slate-100 px-2 py-0.5 font-mono text-[11px]">
                      {room.roomCode}
                    </span>
                    <span className={`rounded-lg px-2 py-0.5 text-[11px] tabular-nums ${timeLeftSec <= 20 ? 'bg-rose-100 text-rose-700' : 'bg-sky-50 text-sky-800'}`}>
                      {zh ? `倒數 ${Math.ceil(timeLeftSec)}s` : `${Math.ceil(timeLeftSec)}s left`}
                    </span>
                  </div>
                  {canSettleTimeout ? (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => {
                        void handleClaimTimeout();
                      }}
                      className="rounded-lg bg-amber-500 px-2.5 py-0.5 text-[11px] font-black text-slate-950 hover:bg-amber-400 disabled:opacity-50"
                    >
                      {zh ? '結算對局' : 'Settle Timeout'}
                    </button>
                  ) : null}
                </div>

                <LlkDisruptToolbar
                  language={language}
                  matchStreak={matchStreak}
                  chargeEvery={ATTACK_CHARGE_EVERY}
                  attackCharges={attackCharges}
                  attacksSent={attacksSent}
                  maxAttacks={MAX_ATTACKS_PER_GAME}
                  isExpired={isExpired}
                  isCoolingDown={attackCoolingDown}
                  justCharged={chargeJustReady}
                  onSendAttack={(kind) => {
                    void handleSendAttack(kind);
                  }}
                />
              </div>
            </section>

            {/* Frozen / Toast / Expired Overlays + Zero-Scroll Board */}
            <div className="relative flex min-h-0 flex-1 flex-col">
              {board.length > 0 ? (
                <GameBoard
                  board={board}
                  iconPack={iconPack}
                  language={language}
                  selected={selected}
                  hintPath={hintPath}
                  matchPath={matchPath}
                  clearingKeys={clearingKeys}
                  mismatchKeys={mismatchKeys}
                  paused={false}
                  onTileClick={handleTileClick}
                />
              ) : null}

              {toast ? (
                <div
                  role="status"
                  className="animate-toast-in pointer-events-none absolute left-1/2 top-2 z-30 max-w-[92%] whitespace-nowrap rounded-full bg-slate-900/90 px-3.5 py-1 text-xs font-extrabold text-amber-200 shadow-lg"
                >
                  {toast}
                </div>
              ) : null}

              {isExpired ? (
                <div className="absolute inset-0 z-30 flex items-center justify-center rounded-2xl bg-slate-900/45 p-3 backdrop-blur-[1px]">
                  <div className="flex flex-col items-center gap-3 rounded-2xl border-2 border-amber-300 bg-amber-50 px-5 py-4 text-center text-xs font-extrabold text-amber-950 shadow-xl">
                    <span>
                      {zh ? '時間已到！請點擊結算對局以判定勝負。' : 'Time is up! Settle the match to record the winner.'}
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        void handleClaimTimeout();
                      }}
                      className="rounded-xl bg-amber-500 px-4 py-1.5 text-xs font-black text-slate-950 hover:bg-amber-400"
                    >
                      {zh ? '結算對局' : 'Settle Timeout'}
                    </button>
                  </div>
                </div>
              ) : null}

              {isFrozen ? (
                <div className="absolute inset-0 z-30 flex items-center justify-center rounded-2xl bg-cyan-500/35 backdrop-blur-[2px]">
                  <div className="flex items-center gap-2 rounded-2xl bg-white/95 px-5 py-3 text-sm font-black text-cyan-800 shadow-[0_0_24px_rgba(6,182,212,0.6)] ring-2 ring-cyan-400">
                    <Snowflake className="h-5 w-5 text-cyan-600" />
                    {zh ? `冰凍中 ${frozenRemaining.toFixed(1)}s` : `Frozen ${frozenRemaining.toFixed(1)}s`}
                  </div>
                </div>
              ) : null}
            </div>

            <PowerUpDock
              language={language}
              items={items}
              disabled={isFrozen || isExpired}
              versusMode={true}
              onUseHint={handleHint}
              onUseShuffle={handleShuffle}
              onUseBomb={handleBomb}
            />
          </div>
        ) : null}

        {/* Pending Outcome Verification */}
        {user && room && room.status === 'pending_outcome' ? (
          <section className="flex flex-col items-center gap-4 rounded-3xl border-2 border-sky-300 bg-white p-6 text-center shadow-md">
            <span className="rounded-full bg-sky-100 px-3 py-1 text-xs font-extrabold text-sky-800">
              {zh ? '勝負驗證中' : 'Verifying Outcome'}
            </span>
            <h3 className="text-xl font-black text-slate-900">
              {room.pendingEndReason === 'timeout'
                ? room.pendingClaimBy === user.uid
                  ? zh ? '時間已到！等待對手驗證雙方消除紀錄…' : 'Time up! Waiting for opponent to verify clear logs…'
                  : zh ? '時間已到，正在驗證雙方消除紀錄…' : 'Time up! Verifying both players’ clear logs…'
                : room.pendingClaimBy === user.uid
                  ? zh ? '已清空棋盤！等待對手驗證勝負…' : 'Board Cleared! Waiting for opponent to verify…'
                  : zh ? '對手已清空棋盤，正在驗證通關紀錄…' : 'Opponent cleared the board. Verifying clear log…'}
            </h3>
            <div className="grid w-full max-w-md grid-cols-2 gap-3 text-sm">
              <div className="rounded-2xl bg-sky-50 p-3">
                <div className="text-xs font-bold text-sky-700">{myDisplayName}</div>
                <div className="mt-1 text-xl font-black text-sky-950">{myDoc?.score ?? score}</div>
                <div className="text-[11px] font-semibold text-slate-500">
                  {zh ? `剩 ${myDoc?.pairsLeft ?? myPairsLeft} 對` : `${myDoc?.pairsLeft ?? myPairsLeft} left`}
                </div>
              </div>
              <div className="rounded-2xl bg-rose-50 p-3">
                <div className="text-xs font-bold text-rose-700">{opponentDoc?.displayName ?? (zh ? '對手' : 'Opponent')}</div>
                <div className="mt-1 text-xl font-black text-rose-950">{opponentDoc?.score ?? 0}</div>
                <div className="text-[11px] font-semibold text-slate-500">
                  {zh ? `剩 ${opponentDoc?.pairsLeft ?? oppPairsLeft} 對` : `${opponentDoc?.pairsLeft ?? oppPairsLeft} left`}
                </div>
              </div>
            </div>
            <div className="flex flex-wrap justify-center gap-2">
              {verifyFailed && room.pendingClaimBy !== user.uid ? (
                <button
                  type="button"
                  onClick={() => {
                    setErrorMsg(null);
                    setVerifyFailed(false);
                    verifiedOutcomeKeyRef.current = `${room.roomCode}-${room.pendingClaimBy}-${room.pendingEndReason}`;
                    void verifyPendingOutcome(room, 0);
                  }}
                  className="rounded-2xl bg-sky-600 px-4 py-2 text-xs font-black text-white hover:bg-sky-500"
                >
                  {zh ? '重試驗證對手紀錄' : 'Retry Verification'}
                </button>
              ) : null}
              {canSettleTimeout ? (
                <button
                  type="button"
                  onClick={() => {
                    void handleClaimTimeout();
                  }}
                  className="rounded-2xl bg-amber-500 px-4 py-2 text-xs font-black text-slate-950 hover:bg-amber-400"
                >
                  {zh ? '時間已到，直接結算' : 'Settle Timeout'}
                </button>
              ) : null}
              <button
                type="button"
                onClick={() => {
                  void handleLeaveOrCancel();
                }}
                className="rounded-2xl bg-rose-50 px-4 py-2 text-xs font-extrabold text-rose-700 hover:bg-rose-100"
              >
                {zh ? '認輸離開' : 'Resign'}
              </button>
            </div>
          </section>
        ) : null}

        {/* Completed Summary */}
        {user && room && room.status === 'completed' ? (
          <section className="flex flex-col items-center gap-4 rounded-3xl border-2 border-amber-300 bg-white p-6 text-center shadow-lg">
            <Trophy className={`h-10 w-10 ${room.winnerId === user.uid ? 'text-amber-500' : 'text-slate-400'}`} />
            <h3 className="text-2xl font-black text-slate-900">
              {room.endReason === 'disputed' || room.winnerId === 'void'
                ? zh ? '對局已作廢（紀錄異常或逾時未驗證）' : 'Match Voided (Disputed / Unverified)'
                : room.winnerId === 'draw'
                  ? zh ? '平手！' : 'Draw!'
                  : room.winnerId === user.uid
                    ? zh ? '恭喜你贏得線上競速！' : 'You Won the Race!'
                    : zh ? '對手率先完成！' : 'Opponent Won!'}
            </h3>
            <div className="grid w-full max-w-md grid-cols-2 gap-3 text-sm">
              <div className="rounded-2xl bg-sky-50 p-3">
                <div className="text-xs font-bold text-sky-700">{myDisplayName}</div>
                <div className="mt-1 text-xl font-black text-sky-950">{myDoc?.score ?? score}</div>
                <div className="text-[11px] font-semibold text-slate-500">
                  {zh ? `剩 ${myDoc?.pairsLeft ?? myPairsLeft} 對` : `${myDoc?.pairsLeft ?? myPairsLeft} left`}
                </div>
              </div>
              <div className="rounded-2xl bg-rose-50 p-3">
                <div className="text-xs font-bold text-rose-700">{opponentDoc?.displayName ?? (zh ? '對手' : 'Opponent')}</div>
                <div className="mt-1 text-xl font-black text-rose-950">{opponentDoc?.score ?? 0}</div>
                <div className="text-[11px] font-semibold text-slate-500">
                  {zh ? `剩 ${opponentDoc?.pairsLeft ?? oppPairsLeft} 對` : `${opponentDoc?.pairsLeft ?? oppPairsLeft} left`}
                </div>
              </div>
            </div>
            <div className="flex flex-wrap justify-center gap-2">
              <button
                type="button"
                onClick={() => {
                  boardInitSeedRef.current = null;
                  pendingShufflesRef.current = 0;
                  deferredAttackShufflesRef.current = 0;
                  nextClearIndexRef.current = 1;
                  setAttackCoolingDown(false);
                  setChargeJustReady(false);
                  setRoom(null);
                  setPlayers({});
                  setAttacks([]);
                  setActiveRoomCode(null);
                }}
                className="rounded-2xl border-2 border-sky-700 bg-sky-500 px-5 py-2 text-sm font-black text-white hover:bg-sky-400"
              >
                {zh ? '再戰一局（回連線大廳）' : 'Play Again (Lobby)'}
              </button>
              <button
                type="button"
                onClick={onClose}
                className="rounded-2xl bg-slate-100 px-5 py-2 text-sm font-extrabold text-slate-700 hover:bg-slate-200"
              >
                {zh ? '返回單機' : 'Solo Mode'}
              </button>
            </div>
          </section>
        ) : null}
      </div>
    </div>
  );
}
export default LianliankanOnlineView;

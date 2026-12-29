import { useCallback, useEffect, useRef, useState } from 'react';
import confetti from 'canvas-confetti';
import { onAuthStateChanged, type User } from 'firebase/auth';
import {
  Check,
  Copy,
  Flag,
  MoveHorizontal,
  MoveVertical,
  Plus,
  Sparkles,
  Timer,
  Trophy,
  Users,
  Wifi,
} from 'lucide-react';
import { playGameOver, playMatch, playMismatch, playSelect, playStageClear, unlockAudio } from '../../../platform/audio';
import { OnlineAuthCard } from '../../../platform/online/OnlineAuthCard';
import { auth } from '../../../platform/online/firebaseClient';
import {
  cancelWaitingRaceRoom,
  claimRaceTimeout,
  confirmRaceOutcome,
  createRaceRoom,
  fetchRaceMoves,
  fetchRacePlayers,
  joinRaceRoom,
  rejectRaceOutcome,
  resignRaceRoom,
  subscribeRacePlayers,
  subscribeRaceRoom,
  syncRaceMove,
  voidRaceTimeoutRoom,
  type RaceDifficulty,
  type RacePlayerDoc,
  type RaceRoomDoc,
} from '../../../platform/online/raceRoomService';
import {
  buildInviteUrl,
  isValidRoomCode,
  normalizeRoomCode,
  readRoomCodeFromUrl,
} from '../../../platform/online/roomCode';
import { createSeededRng } from '../../../platform/rng';
import type { Language } from '../../../platform/types';
import {
  GEM_CONFIGS,
  applySwapAndResolveOnce,
  createGemBoard,
  findBestSwapHint,
  isAdjacent,
  replayGemSwapMoves,
  resolveCascadeStep,
  shuffleGemBoard,
  type GemBoard,
  type GemPos,
} from '../engine/gemswap';
import { GEM_VISUALS, renderGemIcon } from '../icons/gemIcons';

const RACE_DURATION_MS = 120_000;

export function GemSwapOnlineView({ language, muted }: { language: Language; muted: boolean }) {
  const zh = language === 'zhTW';
  const [user, setUser] = useState<User | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [difficulty, setDifficulty] = useState<RaceDifficulty>('normal');
  const [joinCode, setJoinCode] = useState(() => readRoomCodeFromUrl() ?? '');
  const [activeRoomCode, setActiveRoomCode] = useState<string | null>(null);
  const [room, setRoom] = useState<RaceRoomDoc | null>(null);
  const [players, setPlayers] = useState<Record<string, RacePlayerDoc>>({});
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);
  const [reducedFx, setReducedFx] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [remainingMs, setRemainingMs] = useState(RACE_DURATION_MS);
  const [pendingElapsedMs, setPendingElapsedMs] = useState(0);

  const [board, setBoard] = useState<GemBoard | null>(null);
  const [selected, setSelected] = useState<GemPos | null>(null);
  const [score, setScore] = useState(0);
  const [moveCount, setMoveCount] = useState(0);
  const [maxCombo, setMaxCombo] = useState(0);

  const rngRef = useRef<(() => number) | null>(null);
  const rngCallsRef = useRef(0);
  const syncBusyRef = useRef(false);
  const lastMoveSentAtRef = useRef(0);
  const seededRoomRef = useRef<string | null>(null);
  const claimSentRef = useRef(false);
  const verifiedKeyRef = useRef<string | null>(null);
  const celebratedRef = useRef<string | null>(null);

  useEffect(() => onAuthStateChanged(auth, (u) => { setUser(u); setAuthLoading(false); }), []);

  useEffect(() => {
    if (!user || !activeRoomCode) return;
    const unsubRoom = subscribeRaceRoom(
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
    const unsubPlayers = subscribeRacePlayers(activeRoomCode, setPlayers);
    return () => {
      unsubRoom();
      unsubPlayers();
    };
  }, [activeRoomCode, user, zh]);

  useEffect(() => {
    if (!room || room.status !== 'playing') return;
    if (seededRoomRef.current === room.roomCode) return;
    seededRoomRef.current = room.roomCode;
    const cfg = GEM_CONFIGS[room.difficulty];
    const baseRng = createSeededRng(room.seed);
    rngCallsRef.current = 0;
    const rng = () => {
      rngCallsRef.current += 1;
      return baseRng();
    };
    rngRef.current = rng;
    syncBusyRef.current = false;
    lastMoveSentAtRef.current = 0;
    setBoard(createGemBoard(cfg.size, cfg.gemCount, rng));
    setSelected(null);
    setScore(0);
    setMoveCount(0);
    setMaxCombo(0);
    claimSentRef.current = false;
  }, [room]);

  useEffect(() => {
    if (!room || room.status !== 'playing' || !room.startedAt) return;
    const startMs = room.startedAt.toMillis();
    const tick = () => setRemainingMs(Math.max(0, RACE_DURATION_MS - (Date.now() - startMs)));
    tick();
    const id = window.setInterval(tick, 250);
    return () => window.clearInterval(id);
  }, [room]);

  useEffect(() => {
    if (!room || room.status !== 'pending_outcome') {
      setPendingElapsedMs(0);
      return;
    }
    const startMs = room.updatedAt?.toMillis() ?? Date.now();
    const update = () => setPendingElapsedMs(Math.max(0, Date.now() - startMs));
    update();
    const id = window.setInterval(update, 1000);
    return () => window.clearInterval(id);
  }, [room]);

  useEffect(() => {
    if (!user || !room || room.status !== 'playing' || !room.startedAt || claimSentRef.current) return;
    if (remainingMs > 0) return;

    const triggerClaim = async () => {
      if (claimSentRef.current) return;
      claimSentRef.current = true;
      try {
        const latest = await fetchRacePlayers(room.roomCode);
        const hScore = latest[room.hostId]?.score ?? 0;
        const gScore = latest[room.guestId]?.score ?? 0;
        const winnerId = hScore === gScore ? 'draw' : hScore > gScore ? room.hostId : room.guestId;
        await claimRaceTimeout(room.roomCode, user.uid, winnerId);
      } catch {
        claimSentRef.current = false;
      }
    };

    if (room.hostId === user.uid) {
      void triggerClaim();
      return;
    }
    if (room.guestId === user.uid) {
      const elapsedMs = Date.now() - room.startedAt.toMillis();
      const delay = Math.max(0, RACE_DURATION_MS + 3000 - elapsedMs);
      const id = window.setTimeout(() => { void triggerClaim(); }, delay);
      return () => window.clearTimeout(id);
    }
  }, [remainingMs, room, user]);

  const verifyPending = useCallback(
    async (target: RaceRoomDoc) => {
      if (!user || target.status !== 'pending_outcome' || target.pendingClaimBy === user.uid) return;
      try {
        let [latestPlayers, allMoves] = await Promise.all([
          fetchRacePlayers(target.roomCode),
          fetchRaceMoves(target.roomCode),
        ]);
        const expectedTotal =
          (latestPlayers[target.hostId]?.moves ?? 0) + (latestPlayers[target.guestId]?.moves ?? 0);
        if (allMoves.length < expectedTotal) {
          await new Promise((r) => window.setTimeout(r, 900));
          [latestPlayers, allMoves] = await Promise.all([
            fetchRacePlayers(target.roomCode),
            fetchRaceMoves(target.roomCode),
          ]);
        }
        const hRep = replayGemSwapMoves({
          difficulty: target.difficulty,
          seed: target.seed,
          moves: allMoves.filter((m) => m.uid === target.hostId),
        });
        const gRep = replayGemSwapMoves({
          difficulty: target.difficulty,
          seed: target.seed,
          moves: allMoves.filter((m) => m.uid === target.guestId),
        });
        const claimedH = latestPlayers[target.hostId]?.score ?? 0;
        const claimedG = latestPlayers[target.guestId]?.score ?? 0;
        const expectedWinner =
          hRep.score === gRep.score ? 'draw' : hRep.score > gRep.score ? target.hostId : target.guestId;

        if (
          hRep.valid &&
          gRep.valid &&
          hRep.score === claimedH &&
          gRep.score === claimedG &&
          expectedWinner === target.pendingWinner
        ) {
          await confirmRaceOutcome(target.roomCode, expectedWinner);
        } else {
          await rejectRaceOutcome(target.roomCode);
        }
      } catch (err) {
        verifiedKeyRef.current = null;
        setErrorMsg(err instanceof Error ? err.message : String(err));
      }
    },
    [user],
  );

  useEffect(() => {
    if (!user || !room || room.status !== 'pending_outcome' || room.pendingClaimBy === user.uid) return;
    const key = `${room.roomCode}-${room.status}`;
    if (verifiedKeyRef.current === key) return;
    verifiedKeyRef.current = key;
    void verifyPending(room);
  }, [room, user, verifyPending]);

  useEffect(() => {
    if (!user || !room || room.status !== 'completed') return;
    if (celebratedRef.current === room.roomCode) return;
    celebratedRef.current = room.roomCode;
    if (room.winnerId === user.uid) {
      playStageClear(muted);
      try {
        void confetti({ particleCount: 85, spread: 70, origin: { y: 0.6 } });
      } catch {}
    } else if (room.winnerId !== 'draw' && room.winnerId !== 'void') {
      playGameOver(muted);
    }
  }, [muted, room, user]);

  const cfg = room ? GEM_CONFIGS[room.difficulty] : GEM_CONFIGS[difficulty];

  const handleCreate = async () => {
    if (!user) return;
    setBusy(true);
    setErrorMsg(null);
    try {
      const code = await createRaceRoom(user, 'gemswap', difficulty);
      setActiveRoomCode(code);
      setJoinCode(code);
      seededRoomRef.current = null;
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
      const res = await joinRaceRoom(user, normalized, 'gemswap');
      if (!res.ok || !res.roomCode) {
        setErrorMsg(
          res.reason === 'wrong_game'
            ? zh ? '此房號屬於其他遊戲。' : 'Room belongs to another game.'
            : res.reason === 'not_found'
              ? zh ? '找不到此房號。' : 'Room not found.'
              : zh ? '房間已滿或無法加入。' : 'Room is full.',
        );
      } else {
        setActiveRoomCode(res.roomCode);
        seededRoomRef.current = null;
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(false);
    }
  };

  const handleSwap = async (a: GemPos, b: GemPos) => {
    if (!user || !room || room.status !== 'playing' || !board || !rngRef.current || remainingMs <= 0) return;
    if (moveCount >= 300 || !isAdjacent(a, b) || syncBusyRef.current) return;
    if (Date.now() - lastMoveSentAtRef.current < 170) return;
    unlockAudio();
    setSelected(null);

    const savedCalls = rngCallsRef.current;
    const first = applySwapAndResolveOnce(board, a, b, cfg.gemCount, rngRef.current);
    if (!first) {
      playMismatch(muted);
      return;
    }

    let nextBoard = first.board;
    let delta = first.scoreDelta;
    let combo = 1;
    let hasMore = first.hasMoreMatches;
    let safety = 0;
    while (hasMore && safety < 40) {
      safety += 1;
      combo += 1;
      const step = resolveCascadeStep(nextBoard, cfg.gemCount, combo, undefined, rngRef.current);
      if (step.clearedCount === 0) break;
      nextBoard = step.board;
      delta += step.scoreDelta;
      hasMore = step.hasMoreMatches;
    }
    if (!findBestSwapHint(nextBoard)) {
      nextBoard = shuffleGemBoard(nextBoard, cfg.gemCount, rngRef.current);
    }

    const nextScore = score + delta;
    const nextMoves = moveCount + 1;
    const nextMaxCombo = Math.max(maxCombo, combo);

    syncBusyRef.current = true;
    try {
      await syncRaceMove(
        room.roomCode,
        user.uid,
        { score: nextScore, moves: nextMoves, maxCombo: nextMaxCombo },
        { moveIndex: nextMoves, payload: `${a.r},${a.c},${b.r},${b.c}` },
      );
      lastMoveSentAtRef.current = Date.now();
      setBoard(nextBoard);
      setScore(nextScore);
      setMoveCount(nextMoves);
      setMaxCombo(nextMaxCombo);
      playMatch(Math.min(4, combo), muted);
      if (!reducedFx && combo >= 3) {
        try {
          void confetti({ particleCount: 32, spread: 60, origin: { y: 0.6 } });
        } catch {}
      }
    } catch (err) {
      const restored = createSeededRng(room.seed);
      for (let i = 0; i < savedCalls; i++) restored();
      rngCallsRef.current = savedCalls;
      rngRef.current = () => {
        rngCallsRef.current += 1;
        return restored();
      };
      setErrorMsg(err instanceof Error ? err.message : String(err));
    } finally {
      syncBusyRef.current = false;
    }
  };

  const leaveRoom = async () => {
    if (room && user && room.status === 'waiting' && room.hostId === user.uid) {
      try {
        await cancelWaitingRaceRoom(room.roomCode, user.uid);
      } catch {}
    }
    setActiveRoomCode(null);
    setRoom(null);
    setBoard(null);
    setErrorMsg(null);
    seededRoomRef.current = null;
    verifiedKeyRef.current = null;
  };

  const rivalUid = user && room ? (user.uid === room.hostId ? room.guestId : room.hostId) : '';
  const rivalScore = rivalUid ? players[rivalUid]?.score ?? 0 : 0;

  return (
    <div className="flex flex-col gap-3">
      <OnlineAuthCard language={language} user={user} authLoading={authLoading} compact />
      {errorMsg ? (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-bold text-rose-700">
          {errorMsg}
        </div>
      ) : null}

      {user && !activeRoomCode ? (
        <div className="grid gap-3 sm:grid-cols-2">
          <section className="flex flex-col gap-3 rounded-2xl border-2 border-violet-200 bg-white p-4 shadow-sm">
            <div className="flex items-center gap-2 text-violet-800">
              <Plus className="h-4 w-4" />
              <h3 className="text-sm font-black">{zh ? '建立 120 秒寶石競速房' : 'Create 120s Gem Race'}</h3>
            </div>
            <p className="text-[11px] font-medium text-slate-600">
              {zh
                ? '雙方使用相同隨機種子消除比高分，終局自動重播步數驗證。'
                : 'Casual mirrored-seed race; both move logs are replayed at timeout.'}
            </p>
            <div className="flex gap-1.5">
              {(['easy', 'normal', 'hard'] as RaceDifficulty[]).map((d) => (
                <button
                  key={d}
                  type="button"
                  onClick={() => setDifficulty(d)}
                  className={`rounded-xl px-3 py-1.5 text-xs font-extrabold ${
                    difficulty === d ? 'bg-violet-600 text-white' : 'bg-slate-100 text-slate-700'
                  }`}
                >
                  {d === 'easy' ? (zh ? '簡單' : 'Easy') : d === 'normal' ? (zh ? '普通' : 'Normal') : zh ? '困難' : 'Hard'}
                </button>
              ))}
            </div>
            <button
              type="button"
              disabled={busy}
              onClick={() => { void handleCreate(); }}
              className="mt-auto inline-flex items-center justify-center gap-1.5 rounded-xl border-2 border-violet-800 bg-violet-600 px-4 py-2 text-xs font-black text-white disabled:opacity-50"
            >
              <Wifi className="h-4 w-4" />
              {zh ? '產生房號開房' : 'Create Room'}
            </button>
          </section>

          <section className="flex flex-col gap-3 rounded-2xl border-2 border-emerald-200 bg-white p-4 shadow-sm">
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
              className="w-full rounded-xl border-2 border-slate-200 bg-slate-50 px-3 py-2 text-center font-mono text-xl font-black tracking-[0.3em] uppercase"
            />
            <button
              type="button"
              disabled={busy || joinCode.length !== 6}
              onClick={() => { void handleJoin(); }}
              className="mt-auto inline-flex items-center justify-center gap-1.5 rounded-xl border-2 border-emerald-700 bg-emerald-500 px-4 py-2 text-xs font-black text-white disabled:opacity-50"
            >
              <Users className="h-4 w-4" />
              {zh ? '加入競速' : 'Join Race'}
            </button>
          </section>
        </div>
      ) : null}

      {user && room?.status === 'waiting' ? (
        <section className="flex flex-col items-center gap-3 rounded-2xl border-2 border-violet-300 bg-white p-6 text-center shadow-sm">
          <span className="rounded-full bg-violet-100 px-3 py-1 text-xs font-extrabold text-violet-800">
            {zh ? '等待對手加入…' : 'Waiting for opponent…'}
          </span>
          <div className="font-mono text-4xl font-black tracking-[0.35em] text-violet-700">{room.roomCode}</div>
          <div className="flex flex-wrap justify-center gap-2">
            <button
              type="button"
              onClick={() => {
                void navigator.clipboard.writeText(buildInviteUrl('/games/gemswap', room.roomCode)).then(() => {
                  setCopied(true);
                  window.setTimeout(() => setCopied(false), 1800);
                });
              }}
              className="inline-flex items-center gap-1 rounded-xl bg-violet-600 px-3.5 py-2 text-xs font-extrabold text-white"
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
        <div className="flex min-h-0 flex-1 flex-col gap-2">
          <section className="flex shrink-0 flex-wrap items-center justify-between gap-1.5 rounded-2xl border border-violet-200 bg-white px-2.5 py-2 text-xs shadow-sm">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="inline-flex items-center gap-1 rounded-lg bg-slate-100 px-2 py-0.5 font-mono font-black">
                <Timer className="h-3.5 w-3.5 text-violet-600" />
                {Math.ceil(remainingMs / 1000)}s
              </span>
              <span className="rounded-lg bg-emerald-50 px-2 py-0.5 font-black text-emerald-800">
                {zh ? `你 ${score}` : `You ${score}`}
              </span>
              <span className="rounded-lg bg-rose-50 px-2 py-0.5 font-black text-rose-800">
                {zh ? `對手 ${rivalScore}` : `Rival ${rivalScore}`}
              </span>
            </div>
            <div className="flex flex-wrap gap-1.5">
              <button
                type="button"
                onClick={() => setReducedFx((v) => !v)}
                className="inline-flex items-center gap-1 rounded-xl border border-amber-300 bg-amber-50 px-2 py-1 font-bold text-amber-900"
              >
                <Sparkles className="h-3.5 w-3.5" />
                {reducedFx ? (zh ? '精簡' : 'Min') : zh ? '炫彩' : 'FX'}
              </button>
              {room.status === 'pending_outcome' && pendingElapsedMs >= 15000 ? (
                <button
                  type="button"
                  onClick={() => { void voidRaceTimeoutRoom(room.roomCode); }}
                  className="rounded-xl bg-amber-400 px-2.5 py-1 font-extrabold text-amber-950"
                >
                  {zh ? '結算逾時作廢' : 'Void Stalled'}
                </button>
              ) : null}
              {room.status === 'playing' ? (
                <button
                  type="button"
                  onClick={() => { void resignRaceRoom(user, room); }}
                  className="inline-flex items-center gap-1 rounded-xl bg-rose-50 px-2.5 py-1 font-extrabold text-rose-700"
                >
                  <Flag className="h-3.5 w-3.5" />
                  {zh ? '認輸' : 'Resign'}
                </button>
              ) : null}
              <button
                type="button"
                onClick={() => { void leaveRoom(); }}
                className="rounded-xl bg-slate-100 px-2.5 py-1 font-extrabold text-slate-700"
              >
                {zh ? '離開' : 'Leave'}
              </button>
            </div>
          </section>

          <div className="relative flex min-h-0 flex-1 items-center justify-center">
            <div className="aspect-square h-full max-h-[420px] w-auto max-w-full rounded-3xl border-2 border-violet-300 bg-gradient-to-b from-violet-100 to-fuchsia-100 p-2 shadow-inner sm:p-2.5">
              <div className="grid h-full w-full gap-1" style={{ gridTemplateColumns: `repeat(${cfg.size}, minmax(0, 1fr))` }}>
                {board.map((row, r) =>
                  row.map((cell, c) => {
                    const isSel = selected?.r === r && selected?.c === c;
                    const visual = GEM_VISUALS[cell.color % GEM_VISUALS.length];
                    return (
                      <button
                        key={cell.uid}
                        type="button"
                        disabled={room.status !== 'playing' || remainingMs <= 0}
                        onClick={() => {
                          if (!selected) {
                            setSelected({ r, c });
                            playSelect(muted);
                          } else if (selected.r === r && selected.c === c) {
                            setSelected(null);
                          } else if (isAdjacent(selected, { r, c })) {
                            void handleSwap(selected, { r, c });
                          } else {
                            setSelected({ r, c });
                            playSelect(muted);
                          }
                        }}
                        style={{
                          backgroundColor: cell.special === 'rainbow' ? '#fef9c3' : visual.bg,
                          borderColor: isSel ? '#0284c7' : visual.border,
                        }}
                        className={`relative flex aspect-square items-center justify-center rounded-xl border-2 p-1 transition-[box-shadow,filter,border-color] duration-100 ${
                          isSel ? 'z-10 shadow-[0_0_0_2px_rgba(14,165,233,0.9),0_0_12px_rgba(14,165,233,0.55)] brightness-105' : ''
                        }`}
                      >
                        {renderGemIcon(cell.color, cell.special, 'block h-full w-full pointer-events-none')}
                        {cell.special === 'row' ? <MoveHorizontal className="pointer-events-none absolute bottom-0.5 h-3 w-3 rounded bg-white/85 text-slate-900" /> : null}
                        {cell.special === 'col' ? <MoveVertical className="pointer-events-none absolute right-0.5 h-3 w-3 rounded bg-white/85 text-slate-900" /> : null}
                      </button>
                    );
                  }),
                )}
              </div>
            </div>

            {room.status === 'completed' ? (
              <div className="absolute inset-0 z-20 flex items-center justify-center p-4">
                <div className="flex flex-wrap items-center justify-center gap-3 rounded-2xl border-2 border-amber-300 bg-amber-50/95 px-4 py-3 shadow-lg backdrop-blur-sm">
                  <Trophy className="h-5 w-5 text-amber-500" />
                  <span className="text-sm font-black text-amber-950">
                    {room.winnerId === 'void'
                      ? zh ? '對局作廢' : 'Voided'
                      : room.winnerId === 'draw'
                        ? zh ? '平手！' : 'Draw!'
                        : room.winnerId === user.uid
                          ? zh ? '恭喜獲勝！' : 'You Won!'
                          : zh ? '對手獲勝' : 'Opponent Won'}
                  </span>
                  <button type="button" onClick={() => { void leaveRoom(); }} className="rounded-xl bg-violet-600 px-3 py-1 text-xs font-black text-white">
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

export default GemSwapOnlineView;

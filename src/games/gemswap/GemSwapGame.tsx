import { Suspense, lazy, useCallback, useEffect, useRef, useState } from 'react';
import type { CSSProperties } from 'react';
import confetti from 'canvas-confetti';
import {
  Flame,
  Infinity as InfinityIcon,
  Lightbulb,
  MoveHorizontal,
  MoveVertical,
  RotateCcw,
  Shuffle,
  Sparkles,
  Trophy,
  User,
  Users,
  Wifi,
} from 'lucide-react';
import {
  playAutoShuffle,
  playGameOver,
  playHint,
  playMatch,
  playMismatch,
  playSelect,
  playShuffle,
  playStageClear,
  unlockAudio,
} from '../../platform/audio';
import { useContainerSize } from '../../platform/layout/useContainerSize';
import { readStorage, writeStorage } from '../../platform/storage';
import type { GameShellProps } from '../../platform/types';
import {
  applySwapAndResolveOnce,
  createGemBoard,
  findBestSwapHint,
  GEM_CONFIGS,
  isAdjacent,
  resolveCascadeStep,
  shuffleGemBoard,
  type GemBoard,
  type GemDifficulty,
  type GemPos,
  type ResolveStepResult,
} from './engine/gemswap';
import { GEM_VISUALS, renderGemIcon } from './icons/gemIcons';
import { readGemRecords, updateGemRecord, type GemRecords } from './storage/records';

const GemSwapOnlineView = lazy(() => import('./online/GemSwapOnlineView'));
const REDUCED_FX_KEY = 'cgh_v1_gemswap_reduced_fx';
const DUEL_TOTAL_MOVES = 20;

interface ParticleFx {
  id: string;
  xPct: number;
  yPct: number;
  tx: number;
  ty: number;
  color: string;
}

interface FloatTextFx {
  id: string;
  xPct: number;
  yPct: number;
  text: string;
  subText?: string;
  isSpecial: boolean;
}

interface LaserFx {
  id: string;
  orientation: 'h' | 'v';
  index: number;
}

interface LightningFx {
  id: string;
  origin: GemPos;
  targets: GemPos[];
}

function readInitialReducedFx(): boolean {
  const saved = readStorage<boolean | null>(REDUCED_FX_KEY, null);
  if (typeof saved === 'boolean') return saved;
  if (typeof window !== 'undefined' && typeof window.matchMedia === 'function') {
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  }
  return false;
}

import { clearSavedSession, readSavedSession, useGameSessionSave } from '../../platform/sessionSave';

interface SavedGemSwap {
  mode: 'solo' | 'local2p';
  difficulty: GemDifficulty;
  endless: boolean;
  board: GemBoard;
  score: number;
  duelScores: [number, number];
  duelTurn: 0 | 1;
  movesLeft: number;
  shufflesLeft: number;
}

export function GemSwapGame({ language, muted, isOnline = true }: GameShellProps) {
  const zh = language === 'zhTW';
  const [saved] = useState<SavedGemSwap | null>(() => readSavedSession<SavedGemSwap>('gemswap'));
  const [mode, setMode] = useState<'solo' | 'local2p'>(() => saved?.mode ?? 'solo');
  const [onlineOpen, setOnlineOpen] = useState(false);
  const [offlineWarn, setOfflineWarn] = useState(false);
  const [difficulty, setDifficulty] = useState<GemDifficulty>(() => saved?.difficulty ?? 'easy');
  const [endless, setEndless] = useState<boolean>(() => saved?.endless ?? false);
  const [reducedFx, setReducedFx] = useState<boolean>(() => readInitialReducedFx());

  const cfg = GEM_CONFIGS[difficulty];
  const [board, setBoard] = useState<GemBoard>(() =>
    saved?.board ?? createGemBoard(GEM_CONFIGS.easy.size, GEM_CONFIGS.easy.gemCount),
  );
  const [selected, setSelected] = useState<GemPos | null>(null);
  const [hintPair, setHintPair] = useState<[GemPos, GemPos] | null>(null);
  const [score, setScore] = useState<number>(() => saved?.score ?? 0);
  const [duelScores, setDuelScores] = useState<[number, number]>(() => saved?.duelScores ?? [0, 0]);
  const [duelTurn, setDuelTurn] = useState<0 | 1>(() => saved?.duelTurn ?? 0);
  const [movesLeft, setMovesLeft] = useState<number>(() => saved?.movesLeft ?? GEM_CONFIGS.easy.moves);
  const [shufflesLeft, setShufflesLeft] = useState<number>(() => saved?.shufflesLeft ?? GEM_CONFIGS.easy.shuffles);
  const [combo, setCombo] = useState<number>(0);
  const [phase, setPhase] = useState<'playing' | 'won' | 'lost' | 'duel_done'>('playing');
  const [toast, setToast] = useState<string | null>(null);
  const [records, setRecords] = useState<GemRecords>(() => readGemRecords());
  const boardSize = useContainerSize<HTMLDivElement>(340, 340);

  useGameSessionSave<SavedGemSwap>({
    gameId: 'gemswap',
    canSave: !onlineOpen && phase === 'playing' && (score > 0 || duelScores[0] > 0 || duelScores[1] > 0),
    getSnapshot: () => ({ mode, difficulty, endless, board, score, duelScores, duelTurn, movesLeft, shufflesLeft }),
  });

  useEffect(() => {
    if (phase !== 'playing') clearSavedSession('gemswap');
  }, [phase]);

  // FX States
  const [particles, setParticles] = useState<ParticleFx[]>([]);
  const [floatTexts, setFloatTexts] = useState<FloatTextFx[]>([]);
  const [lasers, setLasers] = useState<LaserFx[]>([]);
  const [lightning, setLightning] = useState<LightningFx | null>(null);
  const [shaking, setShaking] = useState<boolean>(false);
  const [invalidKeys, setInvalidKeys] = useState<Set<string>>(() => new Set());
  const [droppedUids, setDroppedUids] = useState<Set<string>>(() => new Set());

  const busyRef = useRef(false);
  const fxSeqRef = useRef(0);
  const cascadeTimerRef = useRef<number | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const shakeTimerRef = useRef<number | null>(null);
  const invalidTimerRef = useRef<number | null>(null);
  const dragStartRef = useRef<{ r: number; c: number; x: number; y: number } | null>(null);

  const clearTimers = useCallback(() => {
    if (cascadeTimerRef.current !== null) window.clearTimeout(cascadeTimerRef.current);
    if (toastTimerRef.current !== null) window.clearTimeout(toastTimerRef.current);
    if (shakeTimerRef.current !== null) window.clearTimeout(shakeTimerRef.current);
    if (invalidTimerRef.current !== null) window.clearTimeout(invalidTimerRef.current);
    cascadeTimerRef.current = null;
    toastTimerRef.current = null;
    shakeTimerRef.current = null;
    invalidTimerRef.current = null;
    busyRef.current = false;
  }, []);

  useEffect(() => () => clearTimers(), [clearTimers]);

  const toggleReducedFx = () => {
    setReducedFx((prev) => {
      const next = !prev;
      writeStorage(REDUCED_FX_KEY, next);
      return next;
    });
  };

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    if (toastTimerRef.current !== null) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(null), 2000);
  }, []);

  const triggerStepFx = useCallback(
    (step: ResolveStepResult, stepCombo: number) => {
      if (reducedFx || step.clearedCount === 0) return;

      const size = cfg.size;
      const cellCenterPct = (idx: number) => ((idx + 0.5) / size) * 100;

      // 1. Spawn drop bounce UIDs
      setDroppedUids(new Set(step.spawnedKeys));

      // 2. Color-matched radial burst particles (cap to keep 60fps smooth)
      const batchId = ++fxSeqRef.current;
      const burstItems: ParticleFx[] = [];
      const cappedCells = step.clearedCells.slice(0, 18);
      for (const cell of cappedCells) {
        const cx = cellCenterPct(cell.c);
        const cy = cellCenterPct(cell.r);
        const colorHex = GEM_VISUALS[cell.color % GEM_VISUALS.length].border;
        for (let k = 0; k < 6; k++) {
          const angle = (Math.PI * 2 * k) / 6 + (batchId % 3) * 0.35;
          const dist = 24 + ((k * 13 + batchId) % 22);
          burstItems.push({
            id: `p-${batchId}-${cell.r}-${cell.c}-${k}`,
            xPct: cx,
            yPct: cy,
            tx: Math.round(Math.cos(angle) * dist),
            ty: Math.round(Math.sin(angle) * dist),
            color: colorHex,
          });
        }
      }
      setParticles((prev) => [...prev, ...burstItems]);
      window.setTimeout(() => {
        setParticles((prev) => prev.filter((p) => !p.id.startsWith(`p-${batchId}-`)));
      }, 500);

      // 3. Floating score & combo popup at centroid of cleared cells
      const avgR =
        step.clearedCells.reduce((acc, p) => acc + p.r, 0) / Math.max(1, step.clearedCells.length);
      const avgC =
        step.clearedCells.reduce((acc, p) => acc + p.c, 0) / Math.max(1, step.clearedCells.length);
      const floatId = `f-${batchId}`;
      const isRainbow = Boolean(step.rainbowOrigin);
      const isLaser = step.laserRows.length > 0 || step.laserCols.length > 0;
      const floatEntry: FloatTextFx = {
        id: floatId,
        xPct: Math.min(84, Math.max(16, cellCenterPct(avgC))),
        yPct: Math.min(84, Math.max(16, cellCenterPct(avgR))),
        text: `+${step.scoreDelta}`,
        subText: isRainbow
          ? zh ? '彩虹爆裂！' : 'RAINBOW!'
          : stepCombo >= 2
            ? `COMBO ×${stepCombo}!`
            : isLaser
              ? zh ? '雷射掃射！' : 'LASER!'
              : undefined,
        isSpecial: isRainbow || isLaser || stepCombo >= 2,
      };
      setFloatTexts((prev) => [...prev, floatEntry]);
      window.setTimeout(() => {
        setFloatTexts((prev) => prev.filter((f) => f.id !== floatId));
      }, 860);

      // 4. Laser beam sweeps
      const newLasers: LaserFx[] = [
        ...step.laserRows.map((row) => ({ id: `lh-${batchId}-${row}`, orientation: 'h' as const, index: row })),
        ...step.laserCols.map((col) => ({ id: `lv-${batchId}-${col}`, orientation: 'v' as const, index: col })),
      ];
      if (newLasers.length > 0) {
        setLasers((prev) => [...prev, ...newLasers]);
        window.setTimeout(() => {
          setLasers((prev) => prev.filter((l) => !l.id.includes(`-${batchId}-`)));
        }, 390);
      }

      // 5. Rainbow lightning arcs
      if (step.rainbowOrigin && step.rainbowTargets.length > 0) {
        const lid = `ln-${batchId}`;
        setLightning({ id: lid, origin: step.rainbowOrigin, targets: step.rainbowTargets });
        window.setTimeout(() => {
          setLightning((prev) => (prev && prev.id === lid ? null : prev));
        }, 440);
      }

      // 6. Micro screen shake & confetti on high combos / specials
      if (stepCombo >= 2 || isLaser || isRainbow) {
        setShaking(true);
        if (shakeTimerRef.current !== null) window.clearTimeout(shakeTimerRef.current);
        shakeTimerRef.current = window.setTimeout(() => setShaking(false), 240);
      }
      if (stepCombo >= 3 || isRainbow) {
        try {
          void confetti({ particleCount: isRainbow ? 70 : 38, spread: 68, origin: { y: 0.58 } });
        } catch {}
      }
    },
    [reducedFx, cfg.size, zh],
  );

  const resetGame = useCallback(
    (
      nextDiff: GemDifficulty = difficulty,
      nextEndless: boolean = endless,
      nextMode: 'solo' | 'local2p' = mode,
    ) => {
      clearTimers();
      const c = GEM_CONFIGS[nextDiff];
      setOnlineOpen(false);
      setOfflineWarn(false);
      setMode(nextMode);
      setDifficulty(nextDiff);
      setEndless(nextMode === 'local2p' ? false : nextEndless);
      setBoard(createGemBoard(c.size, c.gemCount));
      setSelected(null);
      setHintPair(null);
      setScore(0);
      setDuelScores([0, 0]);
      setDuelTurn(0);
      setMovesLeft(nextMode === 'local2p' ? DUEL_TOTAL_MOVES : c.moves);
      setShufflesLeft(c.shuffles);
      setCombo(0);
      setPhase('playing');
      setToast(null);
      setParticles([]);
      setFloatTexts([]);
      setLasers([]);
      setLightning(null);
      setShaking(false);
      setInvalidKeys(new Set());
      setDroppedUids(new Set());
    },
    [clearTimers, difficulty, endless, mode],
  );

  const runCascadeLoop = useCallback(
    (
      currentBoard: GemBoard,
      currentScore: number,
      currentCombo: number,
      currentMaxCombo: number,
      remainingMoves: number,
      activeDuelPlayer: 0 | 1 | null,
    ) => {
      cascadeTimerRef.current = window.setTimeout(() => {
        const nextCombo = currentCombo + 1;
        const step = resolveCascadeStep(currentBoard, cfg.gemCount, nextCombo);
        if (step.clearedCount === 0) {
          let finalBoard = step.board;
          if (!findBestSwapHint(finalBoard)) {
            finalBoard = shuffleGemBoard(finalBoard, cfg.gemCount);
            playAutoShuffle(muted);
            showToast(zh ? '無可交換組合，已自動免費重排！' : 'No swaps left — auto-shuffled!');
          }
          setBoard(finalBoard);
          setCombo(0);
          busyRef.current = false;

          if (activeDuelPlayer !== null) {
            if (remainingMoves <= 0) {
              setPhase('duel_done');
              playStageClear(muted);
              try {
                void confetti({ particleCount: 90, spread: 75, origin: { y: 0.6 } });
              } catch {}
            } else {
              setDuelTurn(activeDuelPlayer === 0 ? 1 : 0);
            }
            return;
          }

          if (!endless && currentScore >= cfg.targetScore) {
            setPhase('won');
            setRecords(updateGemRecord(difficulty, currentScore, currentMaxCombo, true));
            playStageClear(muted);
            try {
              void confetti({ particleCount: 95, spread: 75, origin: { y: 0.6 } });
            } catch {}
          } else if (!endless && remainingMoves <= 0) {
            setPhase('lost');
            setRecords(updateGemRecord(difficulty, currentScore, currentMaxCombo, false));
            playGameOver(muted);
          } else {
            setRecords(updateGemRecord(difficulty, currentScore, currentMaxCombo, false));
          }
          return;
        }

        const totalScore = currentScore + step.scoreDelta;
        const nextMax = Math.max(currentMaxCombo, nextCombo);
        setBoard(step.board);
        if (activeDuelPlayer !== null) {
          setDuelScores((prev) =>
            activeDuelPlayer === 0
              ? [prev[0] + step.scoreDelta, prev[1]]
              : [prev[0], prev[1] + step.scoreDelta],
          );
        } else {
          setScore(totalScore);
        }
        setCombo(nextCombo);
        playMatch(nextCombo, muted);
        triggerStepFx(step, nextCombo);

        if (step.hasMoreMatches) {
          runCascadeLoop(step.board, totalScore, nextCombo, nextMax, remainingMoves, activeDuelPlayer);
        } else {
          let finalBoard = step.board;
          if (!findBestSwapHint(finalBoard)) {
            finalBoard = shuffleGemBoard(finalBoard, cfg.gemCount);
            playAutoShuffle(muted);
            showToast(zh ? '無可交換組合，已自動免費重排！' : 'No swaps left — auto-shuffled!');
          }
          setBoard(finalBoard);
          busyRef.current = false;

          if (activeDuelPlayer !== null) {
            if (remainingMoves <= 0) {
              setPhase('duel_done');
              playStageClear(muted);
              try {
                void confetti({ particleCount: 90, spread: 75, origin: { y: 0.6 } });
              } catch {}
            } else {
              setDuelTurn(activeDuelPlayer === 0 ? 1 : 0);
            }
            return;
          }

          if (!endless && totalScore >= cfg.targetScore) {
            setPhase('won');
            setRecords(updateGemRecord(difficulty, totalScore, nextMax, true));
            playStageClear(muted);
            try {
              void confetti({ particleCount: 95, spread: 75, origin: { y: 0.6 } });
            } catch {}
          } else if (!endless && remainingMoves <= 0) {
            setPhase('lost');
            setRecords(updateGemRecord(difficulty, totalScore, nextMax, false));
            playGameOver(muted);
          } else {
            setRecords(updateGemRecord(difficulty, totalScore, nextMax, false));
          }
        }
      }, 240);
    },
    [cfg.gemCount, cfg.targetScore, difficulty, endless, muted, showToast, triggerStepFx, zh],
  );

  const trySwap = useCallback(
    (a: GemPos, b: GemPos) => {
      if (phase !== 'playing' || busyRef.current) return;
      if (!isAdjacent(a, b)) return;
      setSelected(null);
      setHintPair(null);

      const res = applySwapAndResolveOnce(board, a, b, cfg.gemCount);
      if (!res) {
        playMismatch(muted);
        showToast(zh ? '無法形成 3 連消' : 'Must match 3 or more');
        setInvalidKeys(new Set([`${a.r},${a.c}`, `${b.r},${b.c}`]));
        if (invalidTimerRef.current !== null) window.clearTimeout(invalidTimerRef.current);
        invalidTimerRef.current = window.setTimeout(() => setInvalidKeys(new Set()), 320);
        return;
      }

      busyRef.current = true;
      const activeDuelPlayer: 0 | 1 | null = mode === 'local2p' ? duelTurn : null;
      const nextScore = score + res.scoreDelta;
      const nextMoves =
        activeDuelPlayer !== null || !endless ? Math.max(0, movesLeft - 1) : movesLeft;

      setBoard(res.board);
      if (activeDuelPlayer !== null) {
        setDuelScores((prev) =>
          activeDuelPlayer === 0
            ? [prev[0] + res.scoreDelta, prev[1]]
            : [prev[0], prev[1] + res.scoreDelta],
        );
      } else {
        setScore(nextScore);
      }
      setMovesLeft(nextMoves);
      setCombo(1);
      playMatch(1, muted);
      triggerStepFx(res, 1);

      runCascadeLoop(res.board, nextScore, 1, 1, nextMoves, activeDuelPlayer);
    },
    [phase, board, cfg.gemCount, muted, showToast, zh, mode, duelTurn, score, endless, movesLeft, triggerStepFx, runCascadeLoop],
  );

  const handleCellClick = (r: number, c: number) => {
    unlockAudio();
    if (phase !== 'playing' || busyRef.current) return;
    if (!selected) {
      setSelected({ r, c });
      playSelect(muted);
      return;
    }
    if (selected.r === r && selected.c === c) {
      setSelected(null);
      return;
    }
    if (isAdjacent(selected, { r, c })) {
      trySwap(selected, { r, c });
    } else {
      setSelected({ r, c });
      playSelect(muted);
    }
  };

  const handlePointerDown = (e: React.PointerEvent, r: number, c: number) => {
    dragStartRef.current = { r, c, x: e.clientX, y: e.clientY };
  };

  const handlePointerUp = (e: React.PointerEvent) => {
    const start = dragStartRef.current;
    dragStartRef.current = null;
    if (!start || phase !== 'playing' || busyRef.current) return;
    const dx = e.clientX - start.x;
    const dy = e.clientY - start.y;
    if (Math.max(Math.abs(dx), Math.abs(dy)) < 20) return;

    const target: GemPos =
      Math.abs(dx) > Math.abs(dy)
        ? { r: start.r, c: start.c + (dx > 0 ? 1 : -1) }
        : { r: start.r + (dy > 0 ? 1 : -1), c: start.c };
    if (target.r < 0 || target.r >= cfg.size || target.c < 0 || target.c >= cfg.size) return;
    trySwap({ r: start.r, c: start.c }, target);
  };

  const handleHint = () => {
    unlockAudio();
    if (phase !== 'playing' || busyRef.current) return;
    const hint = findBestSwapHint(board);
    if (!hint) return;
    setHintPair(hint);
    playHint(muted);
  };

  const handleShuffle = () => {
    unlockAudio();
    if (phase !== 'playing' || busyRef.current || shufflesLeft <= 0) return;
    setShufflesLeft((s) => Math.max(0, s - 1));
    setSelected(null);
    setHintPair(null);
    setBoard(shuffleGemBoard(board, cfg.gemCount));
    playShuffle(muted);
  };

  const progressPct = Math.min(100, Math.round((score / cfg.targetScore) * 100));
  const hintSet = new Set<string>(
    hintPair ? [`${hintPair[0].r},${hintPair[0].c}`, `${hintPair[1].r},${hintPair[1].c}`] : [],
  );
  const diffLabel = (d: GemDifficulty) =>
    d === 'easy' ? (zh ? '簡單' : 'Easy') : d === 'normal' ? (zh ? '普通' : 'Normal') : zh ? '困難' : 'Hard';
  const boardSide = Math.max(200, Math.min(460, boardSize.width - 12, boardSize.height - 12));

  return (
    <main className="mx-auto flex h-full min-h-0 w-full max-w-3xl flex-col gap-1.5 overflow-hidden px-2 py-1.5 sm:gap-2 sm:px-4 sm:py-2">
      <section className="shrink-0 rounded-2xl border border-violet-200 bg-white/95 p-2 shadow-sm sm:p-2.5">
        <div className="flex flex-wrap items-center justify-between gap-1.5 pb-1.5">
          <div className="flex flex-wrap items-center gap-1">
            <button
              type="button"
              onClick={() => resetGame(difficulty, endless, 'solo')}
              className={`inline-flex items-center gap-1 rounded-xl border-2 px-2 py-1 text-[11px] font-extrabold transition sm:px-2.5 sm:text-xs ${
                !onlineOpen && mode === 'solo'
                  ? 'border-violet-600 bg-violet-600 text-white'
                  : 'border-slate-200 bg-white text-slate-700'
              }`}
            >
              <User className="h-3.5 w-3.5" />
              {zh ? '單人模式' : 'Solo'}
            </button>
            <button
              type="button"
              data-testid="gem-mode-local2p"
              onClick={() => resetGame(difficulty, false, 'local2p')}
              className={`inline-flex items-center gap-1 rounded-xl border-2 px-2 py-1 text-[11px] font-extrabold transition sm:px-2.5 sm:text-xs ${
                !onlineOpen && mode === 'local2p'
                  ? 'border-violet-600 bg-violet-600 text-white'
                  : 'border-slate-200 bg-white text-slate-700'
              }`}
            >
              <Users className="h-3.5 w-3.5" />
              {zh ? '本機雙人' : 'Local 2P'}
            </button>
            <button
              type="button"
              onClick={() => {
                if (!isOnline) {
                  setOfflineWarn(true);
                  return;
                }
                setOfflineWarn(false);
                setOnlineOpen(true);
              }}
              className={`inline-flex items-center gap-1 rounded-xl border-2 px-2 py-1 text-[11px] font-extrabold transition sm:px-2.5 sm:text-xs ${
                onlineOpen
                  ? 'border-emerald-600 bg-emerald-600 text-white'
                  : 'border-slate-200 bg-white text-slate-700 hover:border-emerald-300'
              }`}
            >
              <Wifi className="h-3.5 w-3.5" />
              {zh ? '線上雙人' : 'Online 2P'}
            </button>
          </div>
          {!onlineOpen ? (
            <div className="flex items-center gap-1 text-xs font-bold text-violet-900">
              <Trophy className="h-3.5 w-3.5 text-amber-500" />
              <span className="tabular-nums">{records[difficulty].bestScore}</span>
            </div>
          ) : null}
        </div>

        {offlineWarn ? (
          <div className="mb-1.5 rounded-xl border border-amber-200 bg-amber-50 px-2.5 py-1 text-[11px] font-bold text-amber-900">
            {zh
              ? '目前為離線模式，線上雙人競速需要網路；單人與本機雙人可離線遊玩。'
              : 'Offline mode — Online 2P race needs internet (Solo & Local 2P remain offline).'}
          </div>
        ) : null}

        {!onlineOpen ? (
          <>
            <div className="flex flex-wrap items-center justify-between gap-1.5 border-t border-slate-100 pt-1.5">
              <div className="flex flex-wrap items-center gap-1">
                {(['easy', 'normal', 'hard'] as GemDifficulty[]).map((d) => (
                  <button
                    key={d}
                    type="button"
                    onClick={() => resetGame(d, endless, mode)}
                    className={`rounded-lg px-2 py-0.5 text-[11px] font-extrabold transition sm:px-2.5 sm:py-1 sm:text-xs ${
                      difficulty === d
                        ? 'bg-violet-600 text-white'
                        : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                    }`}
                  >
                    {diffLabel(d)}
                  </button>
                ))}
                {mode === 'solo' ? (
                  <button
                    type="button"
                    onClick={() => resetGame(difficulty, !endless, 'solo')}
                    className={`inline-flex items-center gap-1 rounded-lg border px-1.5 py-0.5 text-[11px] font-bold transition sm:px-2 sm:py-1 sm:text-xs ${
                      endless
                        ? 'border-emerald-400 bg-emerald-50 text-emerald-800'
                        : 'border-slate-200 bg-slate-50 text-slate-600'
                    }`}
                  >
                    <InfinityIcon className="h-3 w-3" />
                    {zh ? '無盡' : 'Endless'}
                  </button>
                ) : null}
                <button
                  type="button"
                  onClick={toggleReducedFx}
                  data-testid="gem-fx-toggle"
                  aria-pressed={!reducedFx}
                  className={`inline-flex items-center gap-1 rounded-lg border px-1.5 py-0.5 text-[11px] font-bold transition sm:px-2 sm:py-1 sm:text-xs ${
                    reducedFx
                      ? 'border-slate-300 bg-slate-100 text-slate-600'
                      : 'border-amber-300 bg-amber-50 text-amber-900'
                  }`}
                >
                  <Sparkles className="h-3 w-3" />
                  {reducedFx ? (zh ? '精簡特效' : 'Reduced FX') : zh ? '炫彩特效' : 'Full FX'}
                </button>
              </div>
            </div>

            <div className="mt-1.5 flex flex-wrap items-center justify-between gap-1.5 border-t border-slate-100 pt-1.5">
              <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-black sm:text-xs">
                {mode === 'local2p' ? (
                  <>
                    <span
                      data-testid="gem-duel-p1"
                      className={`rounded-lg px-2 py-0.5 tabular-nums ${
                        duelTurn === 0 && phase === 'playing'
                          ? 'bg-rose-600 text-white'
                          : 'bg-rose-50 text-rose-800'
                      }`}
                    >
                      P1: {duelScores[0]}
                    </span>
                    <span
                      data-testid="gem-duel-p2"
                      className={`rounded-lg px-2 py-0.5 tabular-nums ${
                        duelTurn === 1 && phase === 'playing'
                          ? 'bg-sky-600 text-white'
                          : 'bg-sky-50 text-sky-800'
                      }`}
                    >
                      P2: {duelScores[1]}
                    </span>
                    <span className="rounded-lg bg-slate-100 px-2 py-0.5 text-slate-700 tabular-nums">
                      {zh ? '剩' : 'Left'}: <span data-testid="gem-moves">{movesLeft}</span>
                    </span>
                  </>
                ) : (
                  <>
                    <span className="rounded-lg bg-violet-50 px-2 py-0.5 text-violet-900 tabular-nums">
                      {zh ? '分數' : 'Score'}: <span data-testid="gem-score">{score}</span>
                    </span>
                    {!endless ? (
                      <span className="rounded-lg bg-sky-50 px-2 py-0.5 text-sky-800 tabular-nums">
                        {zh ? '步數' : 'Moves'}: <span data-testid="gem-moves">{movesLeft}</span>
                      </span>
                    ) : null}
                  </>
                )}
                <span
                  aria-hidden={combo <= 1}
                  className={`inline-flex min-w-[46px] items-center justify-center gap-0.5 rounded-lg bg-amber-100 px-1.5 py-0.5 text-orange-700 tabular-nums ${
                    combo > 1 ? 'animate-pulse opacity-100' : 'opacity-0'
                  }`}
                >
                  <Flame className="h-3 w-3" />×{Math.max(2, combo)}
                </span>
              </div>

              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={handleHint}
                  disabled={phase !== 'playing'}
                  className="inline-flex items-center gap-1 rounded-lg border border-amber-300 bg-amber-50 px-2 py-1 text-[11px] font-extrabold text-amber-900 hover:bg-amber-100 active:brightness-95 disabled:opacity-45 sm:text-xs"
                >
                  <Lightbulb className="h-3.5 w-3.5" />
                  {zh ? '提示' : 'Hint'}
                </button>
                <button
                  type="button"
                  onClick={handleShuffle}
                  disabled={phase !== 'playing' || shufflesLeft <= 0}
                  className="inline-flex items-center gap-1 rounded-lg border border-sky-200 bg-sky-50 px-2 py-1 text-[11px] font-extrabold text-sky-800 hover:bg-sky-100 active:brightness-95 disabled:opacity-45 sm:text-xs"
                >
                  <Shuffle className="h-3.5 w-3.5" />
                  {zh ? '洗牌' : 'Shuffle'} ({shufflesLeft})
                </button>
                <button
                  type="button"
                  onClick={() => resetGame()}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-2 py-1 text-[11px] font-extrabold text-slate-700 hover:bg-slate-100 active:brightness-95 sm:text-xs"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  {zh ? '重開' : 'Restart'}
                </button>
              </div>
            </div>

            {mode === 'solo' && !endless ? (
              <div className="mt-1.5 flex items-center gap-2 text-[11px] font-bold text-slate-500">
                <span className="shrink-0 tabular-nums">{zh ? `目標 ${cfg.targetScore}` : `Goal ${cfg.targetScore}`}</span>
                <div className="h-2 flex-1 overflow-hidden rounded-full bg-slate-200">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-violet-500 to-fuchsia-500 transition-[width] duration-200"
                    style={{ width: `${progressPct}%` }}
                  />
                </div>
                <span className="shrink-0 tabular-nums">{progressPct}%</span>
              </div>
            ) : null}
          </>
        ) : null}
      </section>

      {onlineOpen ? (
        <div className="flex min-h-0 flex-1 flex-col overflow-y-auto">
          <Suspense
            fallback={
              <div className="rounded-2xl border border-violet-200 bg-white p-8 text-center text-sm font-bold text-violet-700">
                {zh ? '載入線上競速模組中…' : 'Loading Online 2P Race…'}
              </div>
            }
          >
            <GemSwapOnlineView language={language} muted={muted} />
          </Suspense>
        </div>
      ) : (
        <div ref={boardSize.ref} className="relative flex min-h-0 w-full flex-1 items-center justify-center overflow-hidden">
          {/* Gem Board with Arcade FX Layer */}
          <div
            style={{ width: boardSide, height: boardSide, touchAction: 'none' }}
            className={[
              'relative overflow-hidden rounded-3xl border-2 border-violet-300 bg-gradient-to-b from-violet-100 to-fuchsia-100 p-1.5 shadow-inner sm:p-2.5',
              shaking && !reducedFx ? 'animate-fx-board-shake' : '',
            ].join(' ')}
          >
            <div
              className="relative grid h-full w-full gap-1 sm:gap-1.5"
              style={{
                gridTemplateColumns: `repeat(${cfg.size}, minmax(0, 1fr))`,
                gridTemplateRows: `repeat(${cfg.size}, minmax(0, 1fr))`,
              }}
              role="grid"
              aria-label={zh ? '寶石對對碰棋盤' : 'Gem Swap board'}
            >
              {board.map((row, r) =>
                row.map((cell, c) => {
                  const key = `${r},${c}`;
                  const isSelected = selected !== null && selected.r === r && selected.c === c;
                  const isHinted = hintSet.has(key);
                  const isInvalid = invalidKeys.has(key);
                  const isDropped = droppedUids.has(cell.uid);
                  const visual = GEM_VISUALS[cell.color % GEM_VISUALS.length];

                  return (
                    <button
                      key={cell.uid}
                      type="button"
                      data-testid={`gem-cell-${r}-${c}`}
                      data-hinted={isHinted ? 'true' : undefined}
                      onClick={() => handleCellClick(r, c)}
                      onPointerDown={(e) => handlePointerDown(e, r, c)}
                      onPointerUp={handlePointerUp}
                      aria-label={`${zh ? visual.nameZh : visual.nameEn} (${r + 1}, ${c + 1})`}
                      style={{
                        backgroundColor: cell.special === 'rainbow' ? '#fef9c3' : visual.bg,
                        borderColor: isSelected ? '#0284c7' : isHinted ? '#f59e0b' : visual.border,
                      }}
                      className={[
                        'relative flex h-full w-full items-center justify-center rounded-xl border-2 p-0.5 transition-[box-shadow,filter,border-color] duration-100 select-none sm:p-1',
                        isSelected
                          ? 'z-10 shadow-[0_0_0_2px_rgba(14,165,233,0.9),0_0_14px_rgba(14,165,233,0.55)] brightness-105'
                          : 'hover:brightness-[1.03]',
                        isHinted ? 'animate-tile-hint z-10' : '',
                        isInvalid ? 'animate-tile-shake' : '',
                        isDropped && !reducedFx ? 'animate-fx-gem-drop' : '',
                      ].join(' ')}
                    >
                      {renderGemIcon(cell.color, cell.special, 'block h-full w-full pointer-events-none')}
                      {cell.special === 'row' ? (
                        <MoveHorizontal className="pointer-events-none absolute bottom-0.5 h-3 w-3 rounded bg-white/85 text-slate-900" />
                      ) : null}
                      {cell.special === 'col' ? (
                        <MoveVertical className="pointer-events-none absolute right-0.5 h-3 w-3 rounded bg-white/85 text-slate-900" />
                      ) : null}
                    </button>
                  );
                }),
              )}

              {/* FX Overlay Layer (Lasers, Lightning, Particles, Float Scores) */}
              {!reducedFx ? (
                <div className="pointer-events-none absolute inset-0 z-20 overflow-hidden" aria-hidden="true">
                  {lasers.map((l) =>
                    l.orientation === 'h' ? (
                      <div
                        key={l.id}
                        className="animate-fx-laser-h absolute left-0 right-0 h-5 rounded-full bg-gradient-to-r from-amber-300 via-white to-sky-300 shadow-[0_0_16px_rgba(250,204,21,0.95)]"
                        style={{ top: `${((l.index + 0.5) / cfg.size) * 100}%` }}
                      />
                    ) : (
                      <div
                        key={l.id}
                        className="animate-fx-laser-v absolute bottom-0 top-0 w-5 rounded-full bg-gradient-to-b from-amber-300 via-white to-sky-300 shadow-[0_0_16px_rgba(250,204,21,0.95)]"
                        style={{ left: `${((l.index + 0.5) / cfg.size) * 100}%` }}
                      />
                    ),
                  )}

                  {lightning ? (
                    <svg className="absolute inset-0 h-full w-full overflow-visible" viewBox="0 0 100 100" preserveAspectRatio="none">
                      {lightning.targets.map((target, idx) => {
                        const x1 = ((lightning.origin.c + 0.5) / cfg.size) * 100;
                        const y1 = ((lightning.origin.r + 0.5) / cfg.size) * 100;
                        const x2 = ((target.c + 0.5) / cfg.size) * 100;
                        const y2 = ((target.r + 0.5) / cfg.size) * 100;
                        const mx = (x1 + x2) / 2 + (idx % 2 === 0 ? 4 : -4);
                        const my = (y1 + y2) / 2 + (idx % 2 === 0 ? -4 : 4);
                        return (
                          <path
                            key={`${lightning.id}-${idx}`}
                            d={`M ${x1} ${y1} L ${mx} ${my} L ${x2} ${y2}`}
                            fill="none"
                            stroke="#fde047"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            className="animate-fx-lightning"
                          />
                        );
                      })}
                    </svg>
                  ) : null}

                  {particles.map((p) => (
                    <span
                      key={p.id}
                      className="animate-fx-particle absolute h-2.5 w-2.5 rounded-full shadow-sm"
                      style={
                        {
                          left: `${p.xPct}%`,
                          top: `${p.yPct}%`,
                          backgroundColor: p.color,
                          '--tx': `${p.tx}px`,
                          '--ty': `${p.ty}px`,
                        } as CSSProperties
                      }
                    />
                  ))}

                  {floatTexts.map((f) => (
                    <div
                      key={f.id}
                      className="animate-fx-float-score absolute text-center"
                      style={{ left: `${f.xPct}%`, top: `${f.yPct}%` }}
                    >
                      <span
                        className={`block whitespace-nowrap font-black drop-shadow-[0_2px_4px_rgba(15,23,42,0.75)] ${
                          f.isSpecial ? 'text-xl text-amber-300 sm:text-2xl' : 'text-lg text-white'
                        }`}
                      >
                        {f.text}
                      </span>
                      {f.subText ? (
                        <span className="block whitespace-nowrap rounded-full bg-violet-900/85 px-2 py-0.5 text-[10px] font-black text-amber-200 shadow">
                          {f.subText}
                        </span>
                      ) : null}
                    </div>
                  ))}
                </div>
              ) : null}
            </div>
          </div>

          {toast ? (
            <div
              role="status"
              className="animate-toast-in pointer-events-none absolute left-1/2 top-2 z-30 whitespace-nowrap rounded-full bg-violet-800 px-3.5 py-1 text-xs font-extrabold text-white shadow-lg"
            >
              {toast}
            </div>
          ) : null}

          {phase !== 'playing' ? (
            <div className="absolute inset-0 z-30 flex items-center justify-center p-4">
              <div
                className={`flex flex-wrap items-center justify-center gap-3 rounded-2xl border-2 px-5 py-3 shadow-xl backdrop-blur-sm ${
                  phase === 'won' || phase === 'duel_done'
                    ? 'border-emerald-300 bg-emerald-50/95 text-emerald-950'
                    : 'border-rose-300 bg-rose-50/95 text-rose-950'
                }`}
              >
                <span className="text-base font-black">
                  {phase === 'duel_done'
                    ? duelScores[0] === duelScores[1]
                      ? zh ? `平手！(${duelScores[0]} : ${duelScores[1]})` : `Draw! (${duelScores[0]} : ${duelScores[1]})`
                      : duelScores[0] > duelScores[1]
                        ? zh ? `玩家 1 獲勝！(${duelScores[0]} : ${duelScores[1]})` : `P1 Wins! (${duelScores[0]} : ${duelScores[1]})`
                        : zh ? `玩家 2 獲勝！(${duelScores[1]} : ${duelScores[0]})` : `P2 Wins! (${duelScores[1]} : ${duelScores[0]})`
                    : phase === 'won'
                      ? zh ? `達成目標！總分 ${score}` : `Goal reached! Score ${score}`
                      : zh ? `步數用完！總分 ${score}` : `Out of moves! Score ${score}`}
                </span>
                <button
                  type="button"
                  onClick={() => resetGame()}
                  className="rounded-xl border-2 border-violet-700 bg-violet-600 px-4 py-1.5 text-sm font-extrabold text-white active:brightness-95"
                >
                  {zh ? '再玩一局' : 'Play Again'}
                </button>
              </div>
            </div>
          ) : null}
        </div>
      )}
    </main>
  );
}
export default GemSwapGame;

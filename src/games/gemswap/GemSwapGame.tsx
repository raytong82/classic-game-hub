import { useCallback, useEffect, useRef, useState } from 'react';
import confetti from 'canvas-confetti';
import {
  Flame,
  Infinity as InfinityIcon,
  Lightbulb,
  MoveHorizontal,
  MoveVertical,
  RotateCcw,
  Shuffle,
  Trophy,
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
} from './engine/gemswap';
import { GEM_VISUALS, renderGemIcon } from './icons/gemIcons';
import { readGemRecords, updateGemRecord, type GemRecords } from './storage/records';

export function GemSwapGame({ language, muted }: GameShellProps) {
  const zh = language === 'zhTW';
  const [difficulty, setDifficulty] = useState<GemDifficulty>('easy');
  const [endless, setEndless] = useState<boolean>(false);

  const cfg = GEM_CONFIGS[difficulty];
  const [board, setBoard] = useState<GemBoard>(() =>
    createGemBoard(GEM_CONFIGS.easy.size, GEM_CONFIGS.easy.gemCount),
  );
  const [selected, setSelected] = useState<GemPos | null>(null);
  const [hintPair, setHintPair] = useState<[GemPos, GemPos] | null>(null);
  const [score, setScore] = useState<number>(0);
  const [movesLeft, setMovesLeft] = useState<number>(GEM_CONFIGS.easy.moves);
  const [shufflesLeft, setShufflesLeft] = useState<number>(GEM_CONFIGS.easy.shuffles);
  const [combo, setCombo] = useState<number>(0);
  const [maxCombo, setMaxCombo] = useState<number>(0);
  const [phase, setPhase] = useState<'playing' | 'won' | 'lost'>('playing');
  const [toast, setToast] = useState<string | null>(null);
  const [records, setRecords] = useState<GemRecords>(() => readGemRecords());

  const busyRef = useRef(false);
  const cascadeTimerRef = useRef<number | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const dragStartRef = useRef<{ r: number; c: number; x: number; y: number } | null>(null);

  const clearTimers = useCallback(() => {
    if (cascadeTimerRef.current !== null) window.clearTimeout(cascadeTimerRef.current);
    if (toastTimerRef.current !== null) window.clearTimeout(toastTimerRef.current);
    cascadeTimerRef.current = null;
    toastTimerRef.current = null;
    busyRef.current = false;
  }, []);

  useEffect(() => () => clearTimers(), [clearTimers]);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    if (toastTimerRef.current !== null) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(null), 2000);
  }, []);

  const resetGame = useCallback(
    (nextDiff: GemDifficulty = difficulty, nextEndless: boolean = endless) => {
      clearTimers();
      const c = GEM_CONFIGS[nextDiff];
      setDifficulty(nextDiff);
      setEndless(nextEndless);
      setBoard(createGemBoard(c.size, c.gemCount));
      setSelected(null);
      setHintPair(null);
      setScore(0);
      setMovesLeft(c.moves);
      setShufflesLeft(c.shuffles);
      setCombo(0);
      setMaxCombo(0);
      setPhase('playing');
      setToast(null);
    },
    [clearTimers, difficulty, endless],
  );

  const runCascadeLoop = useCallback(
    (
      currentBoard: GemBoard,
      currentScore: number,
      currentCombo: number,
      currentMaxCombo: number,
      remainingMoves: number,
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

          if (!endless && currentScore >= cfg.targetScore) {
            setPhase('won');
            setRecords(updateGemRecord(difficulty, currentScore, currentMaxCombo, true));
            playStageClear(muted);
            try {
              void confetti({ particleCount: 85, spread: 70, origin: { y: 0.6 } });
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
        setScore(totalScore);
        setCombo(nextCombo);
        setMaxCombo(nextMax);
        playMatch(nextCombo, muted);

        if (step.hasMoreMatches) {
          runCascadeLoop(step.board, totalScore, nextCombo, nextMax, remainingMoves);
        } else {
          let finalBoard = step.board;
          if (!findBestSwapHint(finalBoard)) {
            finalBoard = shuffleGemBoard(finalBoard, cfg.gemCount);
            playAutoShuffle(muted);
            showToast(zh ? '無可交換組合，已自動免費重排！' : 'No swaps left — auto-shuffled!');
          }
          setBoard(finalBoard);
          busyRef.current = false;

          if (!endless && totalScore >= cfg.targetScore) {
            setPhase('won');
            setRecords(updateGemRecord(difficulty, totalScore, nextMax, true));
            playStageClear(muted);
            try {
              void confetti({ particleCount: 85, spread: 70, origin: { y: 0.6 } });
            } catch {}
          } else if (!endless && remainingMoves <= 0) {
            setPhase('lost');
            setRecords(updateGemRecord(difficulty, totalScore, nextMax, false));
            playGameOver(muted);
          } else {
            setRecords(updateGemRecord(difficulty, totalScore, nextMax, false));
          }
        }
      }, 220);
    },
    [cfg.gemCount, cfg.targetScore, difficulty, endless, muted, showToast, zh],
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
        return;
      }

      busyRef.current = true;
      const nextScore = score + res.scoreDelta;
      const nextMoves = endless ? movesLeft : Math.max(0, movesLeft - 1);
      const nextMax = Math.max(maxCombo, 1);

      setBoard(res.board);
      setScore(nextScore);
      setMovesLeft(nextMoves);
      setCombo(1);
      setMaxCombo(nextMax);
      playMatch(1, muted);

      runCascadeLoop(res.board, nextScore, 1, nextMax, nextMoves);
    },
    [phase, board, cfg.gemCount, muted, showToast, zh, score, endless, movesLeft, maxCombo, runCascadeLoop],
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

  return (
    <main className="mx-auto flex w-full max-w-3xl flex-col gap-3 px-2.5 py-3 sm:gap-4 sm:px-5 sm:py-4">
      <section className="rounded-2xl border border-violet-200 bg-white/95 p-3 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            {(['easy', 'normal', 'hard'] as GemDifficulty[]).map((d) => (
              <button
                key={d}
                type="button"
                onClick={() => resetGame(d, endless)}
                className={`rounded-xl px-2.5 py-1 text-xs font-extrabold transition ${
                  difficulty === d
                    ? 'bg-violet-600 text-white'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                {diffLabel(d)}
              </button>
            ))}
            <button
              type="button"
              onClick={() => resetGame(difficulty, !endless)}
              className={`inline-flex items-center gap-1 rounded-xl border px-2 py-1 text-xs font-bold transition ${
                endless
                  ? 'border-emerald-400 bg-emerald-50 text-emerald-800'
                  : 'border-slate-200 bg-slate-50 text-slate-600'
              }`}
            >
              <InfinityIcon className="h-3.5 w-3.5" />
              {zh ? '無盡' : 'Endless'}
            </button>
          </div>

          <div className="flex items-center gap-1.5 text-xs font-bold text-violet-900">
            <Trophy className="h-4 w-4 text-amber-500" />
            <span>{records[difficulty].bestScore}</span>
          </div>
        </div>

        <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-2.5">
          <div className="flex flex-wrap items-center gap-2 text-xs font-black sm:text-sm">
            <span className="rounded-lg bg-violet-50 px-2.5 py-1 text-violet-900">
              {zh ? '分數' : 'Score'}: <span data-testid="gem-score">{score}</span>
            </span>
            {!endless ? (
              <span className="rounded-lg bg-sky-50 px-2.5 py-1 text-sky-800">
                {zh ? '步數' : 'Moves'}: <span data-testid="gem-moves">{movesLeft}</span>
              </span>
            ) : null}
            {combo > 1 ? (
              <span className="inline-flex items-center gap-0.5 rounded-lg bg-amber-100 px-2 py-1 text-orange-700">
                <Flame className="h-3.5 w-3.5" />×{combo}
              </span>
            ) : null}
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={handleHint}
              disabled={phase !== 'playing'}
              className="inline-flex items-center gap-1 rounded-xl border border-amber-300 bg-amber-50 px-2.5 py-1.5 text-xs font-extrabold text-amber-900 hover:bg-amber-100 disabled:opacity-45"
            >
              <Lightbulb className="h-3.5 w-3.5" />
              {zh ? '提示' : 'Hint'}
            </button>
            <button
              type="button"
              onClick={handleShuffle}
              disabled={phase !== 'playing' || shufflesLeft <= 0}
              className="inline-flex items-center gap-1 rounded-xl border border-sky-200 bg-sky-50 px-2.5 py-1.5 text-xs font-extrabold text-sky-800 hover:bg-sky-100 disabled:opacity-45"
            >
              <Shuffle className="h-3.5 w-3.5" />
              {zh ? '洗牌' : 'Shuffle'} ({shufflesLeft})
            </button>
            <button
              type="button"
              onClick={() => resetGame()}
              className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-extrabold text-slate-700 hover:bg-slate-100"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              {zh ? '重開' : 'Restart'}
            </button>
          </div>
        </div>

        {!endless ? (
          <div className="mt-2 flex items-center gap-2 text-[11px] font-bold text-slate-500">
            <span>{zh ? `目標 ${cfg.targetScore}` : `Goal ${cfg.targetScore}`}</span>
            <div className="h-2.5 flex-1 overflow-hidden rounded-full bg-slate-200">
              <div
                className="h-full rounded-full bg-gradient-to-r from-violet-500 to-fuchsia-500 transition-[width] duration-200"
                style={{ width: `${progressPct}%` }}
              />
            </div>
            <span>{progressPct}%</span>
          </div>
        ) : null}
      </section>

      {/* Gem Board */}
      <div className="relative mx-auto w-full max-w-[460px]">
        <div
          style={{ touchAction: 'none' }}
          className="rounded-3xl border-2 border-violet-300 bg-gradient-to-b from-violet-100 to-fuchsia-100 p-2 shadow-inner sm:p-3"
        >
          <div
            className="grid aspect-square gap-1 sm:gap-1.5"
            style={{ gridTemplateColumns: `repeat(${cfg.size}, minmax(0, 1fr))` }}
            role="grid"
            aria-label={zh ? '寶石對對碰棋盤' : 'Gem Swap board'}
          >
            {board.map((row, r) =>
              row.map((cell, c) => {
                const key = `${r},${c}`;
                const isSelected = selected !== null && selected.r === r && selected.c === c;
                const isHinted = hintSet.has(key);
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
                      'relative flex aspect-square items-center justify-center rounded-xl border-2 border-b-[3px] p-1 transition-transform duration-100 select-none',
                      isSelected ? 'z-10 scale-110 ring-2 ring-sky-500' : 'hover:scale-105',
                      isHinted ? 'animate-tile-hint z-10 ring-2 ring-amber-400' : '',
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
          </div>
        </div>

        {toast ? (
          <div
            role="status"
            className="animate-toast-in pointer-events-none absolute left-1/2 top-2.5 z-20 whitespace-nowrap rounded-full bg-violet-800 px-3.5 py-1 text-xs font-extrabold text-white shadow-lg"
          >
            {toast}
          </div>
        ) : null}
      </div>

      {phase !== 'playing' ? (
        <div
          className={`flex flex-wrap items-center justify-center gap-3 rounded-2xl border-2 px-5 py-3 shadow-sm ${
            phase === 'won'
              ? 'border-emerald-300 bg-emerald-50 text-emerald-950'
              : 'border-rose-300 bg-rose-50 text-rose-950'
          }`}
        >
          <span className="text-base font-black">
            {phase === 'won'
              ? zh ? `達成目標！總分 ${score}` : `Goal reached! Score ${score}`
              : zh ? `步數用完！總分 ${score}` : `Out of moves! Score ${score}`}
          </span>
          <button
            type="button"
            onClick={() => resetGame()}
            className="rounded-xl border-b-2 border-violet-700 bg-violet-600 px-4 py-1.5 text-sm font-extrabold text-white"
          >
            {zh ? '再玩一局' : 'Play Again'}
          </button>
        </div>
      ) : (
        <p className="text-center text-xs text-slate-500">
          {zh
            ? '點擊或滑動相鄰寶石交換。4 連消產生直線雷射，5 連消或 T/L 型產生彩虹炸彈！'
            : 'Tap or swipe adjacent gems. Match 4 for a line blaster, 5 or T/L for a rainbow bomb!'}
        </p>
      )}
    </main>
  );
}
export default GemSwapGame;

import { useCallback, useEffect, useRef, useState } from 'react';
import confetti from 'canvas-confetti';
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Lightbulb,
  RotateCcw,
  Trophy,
  Undo2,
} from 'lucide-react';
import {
  playGameOver,
  playHint,
  playMatch,
  playSelect,
  playStageClear,
  unlockAudio,
} from '../../platform/audio';
import { useContainerSize } from '../../platform/layout/useContainerSize';
import type { GameShellProps } from '../../platform/types';
import {
  canAnyMove,
  cloneGrid,
  createInitialGrid,
  getMaxTile,
  slideGrid,
  spawnRandomTile,
  suggestBestDirection,
  TARGET_BY_SIZE,
  type Direction2048,
  type Grid2048,
  type Size2048,
} from './engine/game2048';
import { read2048Records, update2048Record, type Records2048 } from './storage/records';

const TILE_COLORS: Record<number, string> = {
  0: 'bg-amber-900/15 text-transparent',
  2: 'bg-[#eee4da] text-[#5c534a] border-b-[#d2c5b7]',
  4: 'bg-[#ede0c8] text-[#5c534a] border-b-[#cfbda0]',
  8: 'bg-[#f2b179] text-white border-b-[#d98c4d]',
  16: 'bg-[#f59563] text-white border-b-[#d4703e]',
  32: 'bg-[#f67c5f] text-white border-b-[#d15539]',
  64: 'bg-[#f65e3b] text-white border-b-[#c93c1e]',
  128: 'bg-[#edcf72] text-white border-b-[#cfa93f]',
  256: 'bg-[#edcc61] text-white border-b-[#c9a32f]',
  512: 'bg-[#edc850] text-white border-b-[#c49c24]',
  1024: 'bg-[#edc53f] text-white border-b-[#bd9416]',
  2048: 'bg-[#edc22e] text-white border-b-[#b88d0f] ring-2 ring-amber-200',
};

interface UndoSnap {
  grid: Grid2048;
  score: number;
}

const DIR_LABEL = {
  up: { zhTW: '上 ↑', en: 'Up ↑' },
  down: { zhTW: '下 ↓', en: 'Down ↓' },
  left: { zhTW: '左 ←', en: 'Left ←' },
  right: { zhTW: '右 →', en: 'Right →' },
};

import { clearSavedSession, readSavedSession, useGameSessionSave } from '../../platform/sessionSave';

interface Saved2048 {
  size: Size2048;
  grid: Grid2048;
  score: number;
  targetReached: boolean;
}

export function Game2048Game({ language, muted }: GameShellProps) {
  const zh = language === 'zhTW';
  const [saved] = useState<Saved2048 | null>(() => readSavedSession<Saved2048>('game2048'));
  const [size, setSize] = useState<Size2048>(() => saved?.size ?? 4);
  const [grid, setGrid] = useState<Grid2048>(() => saved?.grid ?? createInitialGrid(4));
  const [score, setScore] = useState<number>(() => saved?.score ?? 0);
  const [undoStack, setUndoStack] = useState<UndoSnap[]>([]);
  const [mergedKeys, setMergedKeys] = useState<Set<string>>(() => new Set());
  const [hintDir, setHintDir] = useState<Direction2048 | null>(null);
  const [wonBanner, setWonBanner] = useState<boolean>(false);
  const [targetReached, setTargetReached] = useState<boolean>(() => saved?.targetReached ?? false);
  const [gameOver, setGameOver] = useState<boolean>(false);
  const [records, setRecords] = useState<Records2048>(() => read2048Records());
  const boardSize = useContainerSize<HTMLDivElement>(340, 320);

  const swipeStartRef = useRef<{ x: number; y: number } | null>(null);
  const target = TARGET_BY_SIZE[size];
  const bestForSize = records[String(size) as '3' | '4' | '5'].bestScore;

  useGameSessionSave<Saved2048>({
    gameId: 'game2048',
    canSave: !gameOver && (score > 0 || undoStack.length > 0),
    getSnapshot: () => ({ size, grid, score, targetReached }),
  });

  useEffect(() => {
    if (gameOver) clearSavedSession('game2048');
  }, [gameOver]);

  const resetGame = useCallback(
    (nextSize: Size2048 = size) => {
      clearSavedSession('game2048');
      setSize(nextSize);
      setGrid(createInitialGrid(nextSize));
      setScore(0);
      setUndoStack([]);
      setMergedKeys(new Set());
      setHintDir(null);
      setWonBanner(false);
      setTargetReached(false);
      setGameOver(false);
    },
    [size],
  );

  const performMove = useCallback(
    (dir: Direction2048) => {
      unlockAudio();
      if (gameOver) return;
      const res = slideGrid(grid, dir);
      if (!res.moved) return;

      const withSpawn = spawnRandomTile(res.grid);
      const nextScore = score + res.scoreDelta;
      const nextMax = getMaxTile(withSpawn);
      const hitTargetNow = !targetReached && nextMax >= target;

      setUndoStack((prev) => [...prev.slice(-4), { grid: cloneGrid(grid), score }]);
      setGrid(withSpawn);
      setScore(nextScore);
      setMergedKeys(new Set(res.mergedKeys));
      setHintDir(null);

      if (res.scoreDelta > 0) {
        playMatch(Math.min(8, Math.floor(Math.log2(res.scoreDelta))), muted);
      } else {
        playSelect(muted);
      }

      setRecords(update2048Record(size, nextScore, nextMax, hitTargetNow));
      if (hitTargetNow) {
        setTargetReached(true);
        setWonBanner(true);
        playStageClear(muted);
        try {
          void confetti({ particleCount: 90, spread: 70, origin: { y: 0.6 } });
        } catch {}
      } else if (!canAnyMove(withSpawn)) {
        setGameOver(true);
        playGameOver(muted);
      }
    },
    [gameOver, grid, score, targetReached, target, muted, size],
  );

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLSelectElement) return;
      const key = e.key.toLowerCase();
      if (e.key === 'ArrowUp' || key === 'w') {
        e.preventDefault();
        performMove('up');
      } else if (e.key === 'ArrowDown' || key === 's') {
        e.preventDefault();
        performMove('down');
      } else if (e.key === 'ArrowLeft' || key === 'a') {
        e.preventDefault();
        performMove('left');
      } else if (e.key === 'ArrowRight' || key === 'd') {
        e.preventDefault();
        performMove('right');
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [performMove]);

  const handleUndo = () => {
    unlockAudio();
    if (undoStack.length === 0) return;
    const last = undoStack[undoStack.length - 1];
    setUndoStack((prev) => prev.slice(0, -1));
    setGrid(last.grid);
    setScore(last.score);
    setGameOver(false);
    setHintDir(null);
  };

  const handleHint = () => {
    unlockAudio();
    if (gameOver) return;
    const suggestion = suggestBestDirection(grid);
    if (!suggestion) return;
    setHintDir(suggestion);
    playHint(muted);
  };

  const onPointerDown = (e: React.PointerEvent) => {
    e.currentTarget.setPointerCapture?.(e.pointerId);
    swipeStartRef.current = { x: e.clientX, y: e.clientY };
  };

  const onPointerUp = (e: React.PointerEvent) => {
    const start = swipeStartRef.current;
    swipeStartRef.current = null;
    if (!start) return;
    const dx = e.clientX - start.x;
    const dy = e.clientY - start.y;
    const absX = Math.abs(dx);
    const absY = Math.abs(dy);
    if (Math.max(absX, absY) < 24) return;
    if (absX > absY) {
      performMove(dx > 0 ? 'right' : 'left');
    } else {
      performMove(dy > 0 ? 'down' : 'up');
    }
  };

  const boardSide = Math.max(190, Math.min(400, boardSize.width - 16, boardSize.height - 16));

  return (
    <main className="mx-auto flex h-full min-h-0 w-full max-w-2xl flex-col gap-1.5 overflow-hidden px-2 py-1.5 sm:gap-2 sm:px-4 sm:py-2">
      <section className="shrink-0 rounded-2xl border border-amber-200 bg-white/95 p-2 shadow-sm sm:p-2.5">
        <div className="flex flex-wrap items-center justify-between gap-1.5">
          <div className="flex items-center gap-1">
            {([3, 4, 5] as Size2048[]).map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => resetGame(s)}
                className={`rounded-lg px-2 py-0.5 text-[11px] font-extrabold transition sm:px-2.5 sm:py-1 sm:text-xs ${
                  size === s
                    ? 'bg-amber-500 text-white'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                {s}×{s} ({TARGET_BY_SIZE[s]})
              </button>
            ))}
          </div>

          <div className="flex items-center gap-1.5 text-[11px] font-black sm:text-xs">
            <span className="rounded-lg bg-amber-50 px-2 py-0.5 text-amber-900 tabular-nums">
              {zh ? '分數' : 'Score'}: <span data-testid="g2048-score">{score}</span>
            </span>
            <span className="inline-flex items-center gap-1 rounded-lg bg-sky-50 px-2 py-0.5 text-sky-900 tabular-nums">
              <Trophy className="h-3.5 w-3.5 text-amber-500" />
              {bestForSize}
            </span>
          </div>
        </div>

        <div className="mt-1.5 flex flex-wrap items-center justify-between gap-1.5 border-t border-slate-100 pt-1.5">
          <div className="text-[11px] font-bold text-slate-600 sm:text-xs">
            {hintDir ? (
              <span className="rounded-lg bg-emerald-100 px-2 py-0.5 font-extrabold text-emerald-900">
                {zh ? `建議：${DIR_LABEL[hintDir].zhTW}` : `Hint: ${DIR_LABEL[hintDir].en}`}
              </span>
            ) : (
              <span>{zh ? `目標：${target}` : `Target: ${target}`}</span>
            )}
          </div>

          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={handleHint}
              disabled={gameOver}
              className="inline-flex items-center gap-1 rounded-lg border border-amber-300 bg-amber-50 px-2 py-1 text-[11px] font-extrabold text-amber-900 hover:bg-amber-100 active:brightness-95 disabled:opacity-45 sm:text-xs"
            >
              <Lightbulb className="h-3.5 w-3.5" />
              {zh ? '建議' : 'Hint'}
            </button>
            <button
              type="button"
              onClick={handleUndo}
              disabled={undoStack.length === 0}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-2 py-1 text-[11px] font-extrabold text-slate-700 hover:bg-slate-100 active:brightness-95 disabled:opacity-45 sm:text-xs"
            >
              <Undo2 className="h-3.5 w-3.5" />
              {zh ? '悔步' : 'Undo'} ({undoStack.length})
            </button>
            <button
              type="button"
              onClick={() => resetGame()}
              className="inline-flex items-center gap-1 rounded-lg border border-sky-200 bg-sky-50 px-2 py-1 text-[11px] font-extrabold text-sky-800 hover:bg-sky-100 active:brightness-95 sm:text-xs"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              {zh ? '重開' : 'Restart'}
            </button>
          </div>
        </div>
      </section>

      {/* Board */}
      <div ref={boardSize.ref} className="relative flex min-h-0 w-full flex-1 items-center justify-center overflow-hidden">
        <div
          onPointerDown={onPointerDown}
          onPointerUp={onPointerUp}
          style={{ width: boardSide, height: boardSide, touchAction: 'none' }}
          className="select-none rounded-3xl bg-[#bbada0] p-2 shadow-lg sm:p-2.5"
          role="grid"
          aria-label={zh ? '2048 遊戲棋盤' : '2048 grid'}
        >
          <div
            className="grid h-full w-full gap-1.5 sm:gap-2"
            style={{
              gridTemplateColumns: `repeat(${size}, minmax(0, 1fr))`,
              gridTemplateRows: `repeat(${size}, minmax(0, 1fr))`,
            }}
          >
            {grid.map((row, r) =>
              row.map((val, c) => {
                const key = `${r},${c}`;
                const colorCls =
                  TILE_COLORS[val] ?? 'bg-slate-900 text-amber-200 border-slate-950';
                const isMerged = mergedKeys.has(key);
                const fontCls =
                  val >= 1024
                    ? size === 5
                      ? 'text-sm sm:text-base'
                      : 'text-lg sm:text-xl'
                    : val >= 128
                      ? size === 5
                        ? 'text-base sm:text-lg'
                        : 'text-xl sm:text-2xl'
                      : size === 5
                        ? 'text-lg sm:text-xl'
                        : 'text-2xl sm:text-3xl';

                return (
                  <div
                    key={key}
                    data-testid={`g2048-cell-${r}-${c}`}
                    className={[
                      'flex h-full w-full items-center justify-center rounded-xl border-2 font-black transition-[box-shadow,filter,background-color] duration-100',
                      val > 0 ? 'shadow-sm' : 'border-transparent',
                      colorCls,
                      fontCls,
                      isMerged ? 'brightness-110 shadow-[0_0_12px_rgba(251,191,36,0.75)]' : '',
                    ].join(' ')}
                  >
                    {val > 0 ? val : ''}
                  </div>
                );
              }),
            )}
          </div>
        </div>

        {wonBanner ? (
          <div className="absolute inset-0 z-20 flex items-center justify-center p-4">
            <div className="flex flex-wrap items-center justify-center gap-3 rounded-2xl border-2 border-amber-300 bg-amber-50/95 px-5 py-3 shadow-xl backdrop-blur-sm">
              <span className="text-base font-black text-amber-950">
                {zh ? `達成 ${target}！恭喜過關！` : `Reached ${target}!`}
              </span>
              <button
                type="button"
                onClick={() => setWonBanner(false)}
                className="rounded-xl border-2 border-emerald-700 bg-emerald-500 px-3.5 py-1.5 text-sm font-extrabold text-white active:brightness-95"
              >
                {zh ? '繼續挑戰' : 'Keep Playing'}
              </button>
              <button
                type="button"
                onClick={() => resetGame()}
                className="rounded-xl border-2 border-sky-700 bg-sky-500 px-3.5 py-1.5 text-sm font-extrabold text-white active:brightness-95"
              >
                {zh ? '新局' : 'New Game'}
              </button>
            </div>
          </div>
        ) : gameOver ? (
          <div className="absolute inset-0 z-20 flex items-center justify-center p-4">
            <div className="flex flex-wrap items-center justify-center gap-3 rounded-2xl border-2 border-rose-300 bg-rose-50/95 px-5 py-3 shadow-xl backdrop-blur-sm">
              <span className="text-base font-black text-rose-950">
                {zh ? `沒有可移動步數！總分 ${score}` : `Game Over! Score ${score}`}
              </span>
              <button
                type="button"
                onClick={() => resetGame()}
                className="rounded-xl border-2 border-sky-700 bg-sky-500 px-4 py-1.5 text-sm font-extrabold text-white active:brightness-95"
              >
                {zh ? '再玩一局' : 'Play Again'}
              </button>
            </div>
          </div>
        ) : null}
      </div>

      {/* Compact D-Pad for easy tap/mobile play */}
      <div className="mx-auto flex shrink-0 flex-col items-center gap-1 pb-0.5">
        <button
          type="button"
          onClick={() => performMove('up')}
          aria-label={zh ? '向上滑動' : 'Move Up'}
          className={`flex h-9 w-12 items-center justify-center rounded-xl border-2 shadow-sm transition-colors active:brightness-95 ${
            hintDir === 'up'
              ? 'border-emerald-700 bg-emerald-500 text-white'
              : 'border-slate-300 bg-white text-slate-700 hover:bg-sky-50'
          }`}
        >
          <ArrowUp className="h-5 w-5" />
        </button>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => performMove('left')}
            aria-label={zh ? '向左滑動' : 'Move Left'}
            className={`flex h-9 w-12 items-center justify-center rounded-xl border-2 shadow-sm transition-colors active:brightness-95 ${
              hintDir === 'left'
                ? 'border-emerald-700 bg-emerald-500 text-white'
                : 'border-slate-300 bg-white text-slate-700 hover:bg-sky-50'
            }`}
          >
            <ArrowLeft className="h-5 w-5" />
          </button>
          <button
            type="button"
            onClick={() => performMove('down')}
            aria-label={zh ? '向下滑動' : 'Move Down'}
            className={`flex h-9 w-12 items-center justify-center rounded-xl border-2 shadow-sm transition-colors active:brightness-95 ${
              hintDir === 'down'
                ? 'border-emerald-700 bg-emerald-500 text-white'
                : 'border-slate-300 bg-white text-slate-700 hover:bg-sky-50'
            }`}
          >
            <ArrowDown className="h-5 w-5" />
          </button>
          <button
            type="button"
            onClick={() => performMove('right')}
            aria-label={zh ? '向右滑動' : 'Move Right'}
            className={`flex h-9 w-12 items-center justify-center rounded-xl border-2 shadow-sm transition-colors active:brightness-95 ${
              hintDir === 'right'
                ? 'border-emerald-700 bg-emerald-500 text-white'
                : 'border-slate-300 bg-white text-slate-700 hover:bg-sky-50'
            }`}
          >
            <ArrowRight className="h-5 w-5" />
          </button>
        </div>
      </div>
    </main>
  );
}
export default Game2048Game;

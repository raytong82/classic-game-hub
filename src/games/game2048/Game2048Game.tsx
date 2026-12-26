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

export function Game2048Game({ language, muted }: GameShellProps) {
  const zh = language === 'zhTW';
  const [size, setSize] = useState<Size2048>(4);
  const [grid, setGrid] = useState<Grid2048>(() => createInitialGrid(4));
  const [score, setScore] = useState<number>(0);
  const [undoStack, setUndoStack] = useState<UndoSnap[]>([]);
  const [mergedKeys, setMergedKeys] = useState<Set<string>>(() => new Set());
  const [hintDir, setHintDir] = useState<Direction2048 | null>(null);
  const [wonBanner, setWonBanner] = useState<boolean>(false);
  const [targetReached, setTargetReached] = useState<boolean>(false);
  const [gameOver, setGameOver] = useState<boolean>(false);
  const [records, setRecords] = useState<Records2048>(() => read2048Records());

  const swipeStartRef = useRef<{ x: number; y: number } | null>(null);
  const target = TARGET_BY_SIZE[size];
  const bestForSize = records[String(size) as '3' | '4' | '5'].bestScore;

  const resetGame = useCallback(
    (nextSize: Size2048 = size) => {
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

  return (
    <main className="mx-auto flex w-full max-w-2xl flex-col gap-3 px-3 py-3 sm:gap-4 sm:px-5 sm:py-4">
      <section className="rounded-2xl border border-amber-200 bg-white/95 p-3 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
            {([3, 4, 5] as Size2048[]).map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => resetGame(s)}
                className={`rounded-xl px-2.5 py-1 text-xs font-extrabold transition ${
                  size === s
                    ? 'bg-amber-500 text-white'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                {s}×{s} ({TARGET_BY_SIZE[s]})
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2 text-xs font-black">
            <span className="rounded-lg bg-amber-50 px-2.5 py-1 text-amber-900">
              {zh ? '分數' : 'Score'}: <span data-testid="g2048-score">{score}</span>
            </span>
            <span className="inline-flex items-center gap-1 rounded-lg bg-sky-50 px-2.5 py-1 text-sky-900">
              <Trophy className="h-3.5 w-3.5 text-amber-500" />
              {bestForSize}
            </span>
          </div>
        </div>

        <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-2.5">
          <div className="text-xs font-bold text-slate-600">
            {hintDir ? (
              <span className="rounded-lg bg-emerald-100 px-2.5 py-1 font-extrabold text-emerald-900">
                {zh ? `建議方向：${DIR_LABEL[hintDir].zhTW}` : `Hint: ${DIR_LABEL[hintDir].en}`}
              </span>
            ) : (
              <span>{zh ? `目標方塊：${target}` : `Target: ${target}`}</span>
            )}
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={handleHint}
              disabled={gameOver}
              className="inline-flex items-center gap-1 rounded-xl border border-amber-300 bg-amber-50 px-2.5 py-1.5 text-xs font-extrabold text-amber-900 hover:bg-amber-100 disabled:opacity-45"
            >
              <Lightbulb className="h-3.5 w-3.5" />
              {zh ? '建議' : 'Hint'}
            </button>
            <button
              type="button"
              onClick={handleUndo}
              disabled={undoStack.length === 0}
              className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-extrabold text-slate-700 hover:bg-slate-100 disabled:opacity-45"
            >
              <Undo2 className="h-3.5 w-3.5" />
              {zh ? '悔步' : 'Undo'} ({undoStack.length})
            </button>
            <button
              type="button"
              onClick={() => resetGame()}
              className="inline-flex items-center gap-1 rounded-xl border border-sky-200 bg-sky-50 px-2.5 py-1.5 text-xs font-extrabold text-sky-800 hover:bg-sky-100"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              {zh ? '重開' : 'Restart'}
            </button>
          </div>
        </div>
      </section>

      {/* Board */}
      <div
        onPointerDown={onPointerDown}
        onPointerUp={onPointerUp}
        style={{ touchAction: 'none' }}
        className="mx-auto w-full max-w-[440px] select-none rounded-3xl bg-[#bbada0] p-2.5 shadow-lg sm:p-3.5"
        role="grid"
        aria-label={zh ? '2048 遊戲棋盤' : '2048 grid'}
      >
        <div
          className="grid aspect-square gap-2 sm:gap-2.5"
          style={{ gridTemplateColumns: `repeat(${size}, minmax(0, 1fr))` }}
        >
          {grid.map((row, r) =>
            row.map((val, c) => {
              const key = `${r},${c}`;
              const colorCls =
                TILE_COLORS[val] ?? 'bg-slate-900 text-amber-200 border-b-slate-950';
              const isMerged = mergedKeys.has(key);
              const fontCls =
                val >= 1024
                  ? size === 5
                    ? 'text-base sm:text-lg'
                    : 'text-xl sm:text-2xl'
                  : val >= 128
                    ? size === 5
                      ? 'text-lg sm:text-xl'
                      : 'text-2xl sm:text-3xl'
                    : size === 5
                      ? 'text-xl sm:text-2xl'
                      : 'text-2xl sm:text-4xl';

              return (
                <div
                  key={key}
                  data-testid={`g2048-cell-${r}-${c}`}
                  className={[
                    'flex aspect-square items-center justify-center rounded-xl font-black transition-all duration-100',
                    val > 0 ? 'border-b-4 shadow-sm' : '',
                    colorCls,
                    fontCls,
                    isMerged ? 'scale-105' : '',
                  ].join(' ')}
                >
                  {val > 0 ? val : ''}
                </div>
              );
            }),
          )}
        </div>
      </div>

      {/* Compact D-Pad for easy tap/mobile play */}
      <div className="mx-auto flex flex-col items-center gap-1.5">
        <button
          type="button"
          onClick={() => performMove('up')}
          aria-label={zh ? '向上滑動' : 'Move Up'}
          className={`flex h-10 w-14 items-center justify-center rounded-xl border-b-2 shadow-sm transition active:translate-y-0.5 ${
            hintDir === 'up'
              ? 'border-emerald-700 bg-emerald-500 text-white'
              : 'border-slate-300 bg-white text-slate-700 hover:bg-sky-50'
          }`}
        >
          <ArrowUp className="h-5 w-5" />
        </button>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => performMove('left')}
            aria-label={zh ? '向左滑動' : 'Move Left'}
            className={`flex h-10 w-14 items-center justify-center rounded-xl border-b-2 shadow-sm transition active:translate-y-0.5 ${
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
            className={`flex h-10 w-14 items-center justify-center rounded-xl border-b-2 shadow-sm transition active:translate-y-0.5 ${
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
            className={`flex h-10 w-14 items-center justify-center rounded-xl border-b-2 shadow-sm transition active:translate-y-0.5 ${
              hintDir === 'right'
                ? 'border-emerald-700 bg-emerald-500 text-white'
                : 'border-slate-300 bg-white text-slate-700 hover:bg-sky-50'
            }`}
          >
            <ArrowRight className="h-5 w-5" />
          </button>
        </div>
      </div>

      {wonBanner ? (
        <div className="flex flex-wrap items-center justify-center gap-3 rounded-2xl border-2 border-amber-300 bg-amber-50 px-5 py-3 shadow-sm">
          <span className="text-base font-black text-amber-950">
            {zh ? `達成 ${target}！恭喜過關！` : `Reached ${target}!`}
          </span>
          <button
            type="button"
            onClick={() => setWonBanner(false)}
            className="rounded-xl border-b-2 border-emerald-700 bg-emerald-500 px-3.5 py-1.5 text-sm font-extrabold text-white"
          >
            {zh ? '繼續挑戰' : 'Keep Playing'}
          </button>
          <button
            type="button"
            onClick={() => resetGame()}
            className="rounded-xl border-b-2 border-sky-700 bg-sky-500 px-3.5 py-1.5 text-sm font-extrabold text-white"
          >
            {zh ? '新局' : 'New Game'}
          </button>
        </div>
      ) : gameOver ? (
        <div className="flex flex-wrap items-center justify-center gap-3 rounded-2xl border-2 border-rose-300 bg-rose-50 px-5 py-3 shadow-sm">
          <span className="text-base font-black text-rose-950">
            {zh ? `沒有可移動步數！總分 ${score}` : `Game Over! Score ${score}`}
          </span>
          <button
            type="button"
            onClick={() => resetGame()}
            className="rounded-xl border-b-2 border-sky-700 bg-sky-500 px-4 py-1.5 text-sm font-extrabold text-white"
          >
            {zh ? '再玩一局' : 'Play Again'}
          </button>
        </div>
      ) : (
        <p className="text-center text-xs text-slate-500">
          {zh ? '支援方向鍵 / WASD、觸控滑動棋盤，或點擊下方方向鈕。' : 'Use Arrow/WASD keys, swipe the board, or tap the D-pad.'}
        </p>
      )}
    </main>
  );
}
export default Game2048Game;

import { useCallback, useEffect, useState } from 'react';
import confetti from 'canvas-confetti';
import { Bomb, Flag, Lightbulb, Pickaxe, RotateCcw, Shield, Trophy } from 'lucide-react';
import {
  playGameOver,
  playHint,
  playSelect,
  playStageClear,
  unlockAudio,
} from '../../platform/audio';
import type { GameShellProps } from '../../platform/types';
import {
  checkMineWin,
  chordReveal,
  countFlags,
  createEmptyMineBoard,
  findSafeHintCell,
  MINE_CONFIGS,
  placeMinesSafe,
  revealAllMines,
  revealCell,
  toggleFlag,
  type MineBoard,
  type MineDifficulty,
} from './engine/minesweeper';
import { readMineRecords, recordMineOutcome, type MineRecords } from './storage/records';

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

type MinePhase = 'ready' | 'playing' | 'won' | 'lost';

export function MinesweeperGame({ language, muted }: GameShellProps) {
  const zh = language === 'zhTW';
  const [difficulty, setDifficulty] = useState<MineDifficulty>('easy');
  const [board, setBoard] = useState<MineBoard>(() =>
    createEmptyMineBoard(MINE_CONFIGS.easy.rows, MINE_CONFIGS.easy.cols),
  );
  const [phase, setPhase] = useState<MinePhase>('ready');
  const [tool, setTool] = useState<'dig' | 'flag'>('dig');
  const [hintsLeft, setHintsLeft] = useState<number>(MINE_CONFIGS.easy.hints);
  const [hintCell, setHintCell] = useState<{ r: number; c: number } | null>(null);
  const [undoAvailable, setUndoAvailable] = useState<MineBoard | null>(null);
  const [shieldUsed, setShieldUsed] = useState<boolean>(false);
  const [elapsedSeconds, setElapsedSeconds] = useState<number>(0);
  const [records, setRecords] = useState<MineRecords>(() => readMineRecords());

  const cfg = MINE_CONFIGS[difficulty];

  const resetGame = useCallback(
    (nextDiff: MineDifficulty = difficulty) => {
      const nextCfg = MINE_CONFIGS[nextDiff];
      setDifficulty(nextDiff);
      setBoard(createEmptyMineBoard(nextCfg.rows, nextCfg.cols));
      setPhase('ready');
      setTool('dig');
      setHintsLeft(nextCfg.hints);
      setHintCell(null);
      setUndoAvailable(null);
      setShieldUsed(false);
      setElapsedSeconds(0);
    },
    [difficulty],
  );

  useEffect(() => {
    if (phase !== 'playing') return;
    const id = window.setInterval(() => {
      if (typeof document !== 'undefined' && document.hidden) return;
      setElapsedSeconds((prev) => prev + 1);
    }, 1000);
    return () => window.clearInterval(id);
  }, [phase]);

  const finishOutcome = useCallback(
    (nextBoard: MineBoard, won: boolean) => {
      if (won) {
        setBoard(nextBoard);
        setPhase('won');
        setUndoAvailable(null);
        setRecords(recordMineOutcome(difficulty, true, elapsedSeconds));
        playStageClear(muted);
        try {
          void confetti({ particleCount: 85, spread: 70, origin: { y: 0.6 } });
        } catch {}
      } else {
        setBoard(revealAllMines(nextBoard));
        setPhase('lost');
        setRecords(recordMineOutcome(difficulty, false, elapsedSeconds));
        playGameOver(muted);
      }
    },
    [difficulty, elapsedSeconds, muted],
  );

  const handleDig = (r: number, c: number) => {
    if (phase === 'won' || phase === 'lost') return;
    setHintCell(null);

    if (phase === 'ready') {
      const populated = placeMinesSafe(board, cfg.mines, r, c);
      const outcome = revealCell(populated, r, c);
      setPhase('playing');
      playSelect(muted);
      if (checkMineWin(outcome.board)) {
        finishOutcome(outcome.board, true);
      } else {
        setBoard(outcome.board);
      }
      return;
    }

    const cell = board[r][c];
    if (cell.flagged) return;

    const prevSnapshot = board;
    const outcome = cell.revealed ? chordReveal(board, r, c) : revealCell(board, r, c);
    if (outcome.revealedCount === 0) return;

    if (outcome.hitMine) {
      if (!shieldUsed) {
        setUndoAvailable(prevSnapshot);
      }
      finishOutcome(outcome.board, false);
      return;
    }

    playSelect(muted);
    if (checkMineWin(outcome.board)) {
      finishOutcome(outcome.board, true);
    } else {
      setBoard(outcome.board);
    }
  };

  const handleCellClick = (r: number, c: number) => {
    unlockAudio();
    if (phase === 'won' || phase === 'lost') return;
    if (tool === 'flag') {
      if (board[r][c].revealed) {
        handleDig(r, c);
      } else {
        setBoard(toggleFlag(board, r, c));
        playSelect(muted);
      }
      return;
    }
    handleDig(r, c);
  };

  const handleContextMenu = (e: React.MouseEvent, r: number, c: number) => {
    e.preventDefault();
    unlockAudio();
    if (phase === 'won' || phase === 'lost' || board[r][c].revealed) return;
    setBoard(toggleFlag(board, r, c));
    playSelect(muted);
  };

  const handleHint = () => {
    unlockAudio();
    if (phase !== 'playing' || hintsLeft <= 0) return;
    const safe = findSafeHintCell(board);
    if (!safe) return;
    setHintsLeft((prev) => Math.max(0, prev - 1));
    setHintCell(safe);
    playHint(muted);
  };

  const handleUndoMine = () => {
    unlockAudio();
    if (!undoAvailable || shieldUsed || phase !== 'lost') return;
    setBoard(undoAvailable);
    setUndoAvailable(null);
    setShieldUsed(true);
    setPhase('playing');
    playHint(muted);
  };

  const minesRemaining = cfg.mines - countFlags(board);
  const bestTime = records[difficulty].bestTimeSeconds;
  const cellPx = difficulty === 'easy' ? 36 : difficulty === 'normal' ? 30 : 28;
  const diffLabel = (d: MineDifficulty) =>
    d === 'easy' ? (zh ? '簡單' : 'Easy') : d === 'normal' ? (zh ? '普通' : 'Normal') : zh ? '困難' : 'Hard';

  return (
    <main className="mx-auto flex w-full max-w-4xl flex-col gap-3 px-2.5 py-3 sm:gap-4 sm:px-5 sm:py-4">
      <section className="rounded-2xl border border-slate-200 bg-white/95 p-3 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            {(['easy', 'normal', 'hard'] as MineDifficulty[]).map((d) => (
              <button
                key={d}
                type="button"
                onClick={() => resetGame(d)}
                className={`rounded-xl px-2.5 py-1 text-xs font-extrabold transition ${
                  difficulty === d
                    ? 'bg-slate-800 text-white'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                {diffLabel(d)} ({MINE_CONFIGS[d].rows}×{MINE_CONFIGS[d].cols})
              </button>
            ))}
          </div>

          <div className="flex items-center gap-1.5 text-xs font-bold text-slate-700">
            <Trophy className="h-4 w-4 text-amber-500" />
            <span>
              {bestTime !== null
                ? zh ? `最快 ${bestTime}s` : `Best ${bestTime}s`
                : zh ? '尚無紀錄' : 'No record'}
            </span>
          </div>
        </div>

        <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-2.5">
          <div className="flex flex-wrap items-center gap-2 text-xs font-black sm:text-sm">
            <span className="inline-flex items-center gap-1 rounded-lg bg-rose-50 px-2.5 py-1 text-rose-700">
              <Bomb className="h-4 w-4" />
              <span data-testid="mine-remaining">{minesRemaining}</span>
            </span>
            <span className="rounded-lg bg-sky-50 px-2.5 py-1 text-sky-800 tabular-nums">
              {Math.floor(elapsedSeconds / 60)}:{String(elapsedSeconds % 60).padStart(2, '0')}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {/* Dig / Flag Mode Switch (crucial for mobile) */}
            <div className="inline-flex overflow-hidden rounded-xl border border-slate-200 bg-slate-100 p-0.5">
              <button
                type="button"
                onClick={() => setTool('dig')}
                className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-extrabold transition ${
                  tool === 'dig' ? 'bg-sky-500 text-white shadow-sm' : 'text-slate-600'
                }`}
              >
                <Pickaxe className="h-3.5 w-3.5" />
                {zh ? '挖開' : 'Dig'}
              </button>
              <button
                type="button"
                onClick={() => setTool('flag')}
                className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-extrabold transition ${
                  tool === 'flag' ? 'bg-rose-500 text-white shadow-sm' : 'text-slate-600'
                }`}
              >
                <Flag className="h-3.5 w-3.5" />
                {zh ? '插旗' : 'Flag'}
              </button>
            </div>

            <button
              type="button"
              onClick={handleHint}
              disabled={phase !== 'playing' || hintsLeft <= 0}
              className="inline-flex items-center gap-1 rounded-xl border border-amber-300 bg-amber-50 px-2.5 py-1.5 text-xs font-extrabold text-amber-900 hover:bg-amber-100 disabled:opacity-45"
            >
              <Lightbulb className="h-3.5 w-3.5" />
              {zh ? '提示' : 'Hint'} ({hintsLeft})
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

      {/* Scroll-safe board wrapper */}
      <div className="w-full max-w-full overflow-x-auto rounded-3xl border-2 border-slate-300 bg-slate-200/90 p-2.5 shadow-inner sm:p-4">
        <div
          className="mx-auto grid w-fit gap-0.5 rounded-xl bg-slate-300 p-1 shadow"
          style={{ gridTemplateColumns: `repeat(${cfg.cols}, ${cellPx}px)` }}
          role="grid"
          aria-label={zh ? '掃雷棋盤' : 'Minesweeper board'}
        >
          {board.map((row) =>
            row.map((cell) => {
              const isHint = hintCell !== null && hintCell.r === cell.r && hintCell.c === cell.c;
              return (
                <button
                  key={`${cell.r},${cell.c}`}
                  type="button"
                  data-testid={`mine-cell-${cell.r}-${cell.c}`}
                  data-revealed={cell.revealed ? 'true' : 'false'}
                  onClick={() => handleCellClick(cell.r, cell.c)}
                  onContextMenu={(e) => handleContextMenu(e, cell.r, cell.c)}
                  aria-label={`${zh ? '格子' : 'Cell'} (${cell.r + 1}, ${cell.c + 1})`}
                  style={{ width: cellPx, height: cellPx }}
                  className={[
                    'flex items-center justify-center rounded-md text-sm font-black transition select-none',
                    cell.revealed
                      ? cell.isMine
                        ? cell.exploded
                          ? 'bg-rose-500 text-white'
                          : 'bg-rose-100 text-slate-900'
                        : 'border border-slate-200/80 bg-slate-50'
                      : isHint
                        ? 'animate-pulse border-2 border-emerald-500 bg-emerald-100 shadow-sm'
                        : 'border-b-2 border-slate-400 bg-slate-200 hover:bg-slate-100 active:border-b-0',
                  ].join(' ')}
                >
                  {cell.revealed ? (
                    cell.isMine ? (
                      <Bomb className="h-4 w-4" />
                    ) : cell.adjacent > 0 ? (
                      <span className={NUM_COLORS[cell.adjacent] ?? 'text-slate-900'}>
                        {cell.adjacent}
                      </span>
                    ) : null
                  ) : cell.flagged ? (
                    <Flag className="h-4 w-4 fill-rose-500 text-rose-600" />
                  ) : null}
                </button>
              );
            }),
          )}
        </div>
      </div>

      {/* Outcome Banner */}
      {phase === 'won' || phase === 'lost' ? (
        <div
          className={`flex flex-wrap items-center justify-center gap-3 rounded-2xl border-2 px-5 py-3 shadow-sm ${
            phase === 'won'
              ? 'border-emerald-300 bg-emerald-50 text-emerald-950'
              : 'border-rose-300 bg-rose-50 text-rose-950'
          }`}
        >
          <span className="text-base font-black">
            {phase === 'won'
              ? zh ? `成功掃雷！耗時 ${elapsedSeconds} 秒` : `Cleared in ${elapsedSeconds}s!`
              : zh ? '踩到地雷了！' : 'Boom! Hit a mine!'}
          </span>
          {phase === 'lost' && undoAvailable && !shieldUsed ? (
            <button
              type="button"
              onClick={handleUndoMine}
              className="inline-flex items-center gap-1 rounded-xl border-b-2 border-amber-700 bg-amber-500 px-3.5 py-1.5 text-sm font-extrabold text-white hover:bg-amber-400"
            >
              <Shield className="h-4 w-4" />
              {zh ? '防爆撤銷 (1次)' : 'Undo Mine (1x)'}
            </button>
          ) : null}
          <button
            type="button"
            onClick={() => resetGame()}
            className="rounded-xl border-b-2 border-sky-700 bg-sky-500 px-4 py-1.5 text-sm font-extrabold text-white hover:bg-sky-400"
          >
            {zh ? '再玩一局' : 'Play Again'}
          </button>
        </div>
      ) : (
        <p className="text-center text-xs text-slate-500">
          {zh
            ? '首擊保證安全！桌機可右鍵插旗，點擊已揭開數字可自動展開周圍格。'
            : 'First click is always safe! Right-click to flag on desktop, tap revealed numbers to chord.'}
        </p>
      )}
    </main>
  );
}
export default MinesweeperGame;

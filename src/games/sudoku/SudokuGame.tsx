import { Suspense, lazy, useCallback, useEffect, useMemo, useState } from 'react';
import confetti from 'canvas-confetti';
import {
  Eraser,
  Lightbulb,
  Pencil,
  RotateCcw,
  Trophy,
  Undo2,
  Wifi,
} from 'lucide-react';
import {
  playHint,
  playMismatch,
  playSelect,
  playStageClear,
  unlockAudio,
} from '../../platform/audio';
import { useContainerSize } from '../../platform/layout/useContainerSize';
import { readRoomCodeFromUrl } from '../../platform/online/roomCode';
import type { GameShellProps } from '../../platform/types';
import {
  cloneSudokuGrid,
  findConflicts,
  findSudokuHintCell,
  generateSudokuPuzzle,
  isSudokuSolved,
  SUDOKU_CONFIGS,
  type SudokuDifficulty,
  type SudokuGrid,
} from './engine/sudoku';
import { readSudokuRecords, recordSudokuWin, type SudokuRecords } from './storage/records';

const SudokuOnlineView = lazy(() =>
  import('./online/SudokuOnlineView').then((m) => ({ default: m.SudokuOnlineView })),
);

interface SudokuUndoEntry {
  grid: SudokuGrid;
  notes: Record<string, number[]>;
}

function emptyNotes(): Record<string, number[]> {
  return {};
}

import { clearSavedSession, readSavedSession, useGameSessionSave } from '../../platform/sessionSave';

interface SavedSudoku {
  difficulty: SudokuDifficulty;
  initialState: ReturnType<typeof generateSudokuPuzzle>;
  grid: SudokuGrid;
  notes: Record<string, number[]>;
  hintsLeft: number;
  elapsedSeconds: number;
}

export function SudokuGame({ language, muted, isOnline = true }: GameShellProps) {
  const zh = language === 'zhTW';
  const [saved] = useState<SavedSudoku | null>(() => readSavedSession<SavedSudoku>('sudoku'));
  const [onlineOpen, setOnlineOpen] = useState<boolean>(() => Boolean(readRoomCodeFromUrl()) && isOnline);
  const [offlineWarn, setOfflineWarn] = useState<boolean>(false);
  const [difficulty, setDifficulty] = useState<SudokuDifficulty>(() => saved?.difficulty ?? 'easy');
  const [initialState, setInitialState] = useState(() => saved?.initialState ?? generateSudokuPuzzle('easy'));
  const [grid, setGrid] = useState<SudokuGrid>(() => saved?.grid ?? cloneSudokuGrid(initialState.puzzle));
  const [notes, setNotes] = useState<Record<string, number[]>>(() => saved?.notes ?? emptyNotes());
  const [notesMode, setNotesMode] = useState<boolean>(false);
  const [selected, setSelected] = useState<{ r: number; c: number } | null>(null);
  const [hintsLeft, setHintsLeft] = useState<number>(() => saved?.hintsLeft ?? SUDOKU_CONFIGS.easy.hints);
  const [undoStack, setUndoStack] = useState<SudokuUndoEntry[]>([]);
  const [elapsedSeconds, setElapsedSeconds] = useState<number>(() => saved?.elapsedSeconds ?? 0);
  const [won, setWon] = useState<boolean>(false);
  const [records, setRecords] = useState<SudokuRecords>(() => readSudokuRecords());
  const boardSize = useContainerSize<HTMLDivElement>(340, 340);

  useGameSessionSave<SavedSudoku>({
    gameId: 'sudoku',
    canSave: !onlineOpen && !won && (undoStack.length > 0 || elapsedSeconds >= 3),
    getSnapshot: () => ({ difficulty, initialState, grid, notes, hintsLeft, elapsedSeconds }),
  });

  useEffect(() => {
    if (won) clearSavedSession('sudoku');
  }, [won]);

  const startNewGame = useCallback(
    (nextDiff: SudokuDifficulty = difficulty) => {
      clearSavedSession('sudoku');
      const nextPuzzle = generateSudokuPuzzle(nextDiff);
      setDifficulty(nextDiff);
      setInitialState(nextPuzzle);
      setGrid(cloneSudokuGrid(nextPuzzle.puzzle));
      setNotes(emptyNotes());
      setNotesMode(false);
      setSelected(null);
      setHintsLeft(SUDOKU_CONFIGS[nextDiff].hints);
      setUndoStack([]);
      setElapsedSeconds(0);
      setWon(false);
    },
    [difficulty],
  );

  useEffect(() => {
    if (won) return;
    const id = window.setInterval(() => {
      if (typeof document !== 'undefined' && document.hidden) return;
      setElapsedSeconds((prev) => prev + 1);
    }, 1000);
    return () => window.clearInterval(id);
  }, [won]);

  const conflicts = useMemo(() => findConflicts(grid), [grid]);
  const digitCounts = useMemo(() => {
    const counts = Array<number>(10).fill(0);
    for (const row of grid) {
      for (const v of row) {
        if (v >= 1 && v <= 9) counts[v]++;
      }
    }
    return counts;
  }, [grid]);

  const placeDigit = useCallback(
    (digit: number) => {
      unlockAudio();
      if (won || !selected) return;
      const { r, c } = selected;
      if (initialState.puzzle[r][c] !== 0) return;

      const key = `${r},${c}`;
      setUndoStack((prev) => [...prev.slice(-19), { grid: cloneSudokuGrid(grid), notes: { ...notes } }]);

      if (digit === 0) {
        const nextGrid = cloneSudokuGrid(grid);
        nextGrid[r][c] = 0;
        const nextNotes = { ...notes };
        delete nextNotes[key];
        setGrid(nextGrid);
        setNotes(nextNotes);
        playSelect(muted);
        return;
      }

      if (notesMode) {
        const cur = notes[key] ?? [];
        const updated = cur.includes(digit)
          ? cur.filter((d) => d !== digit)
          : [...cur, digit].sort((a, b) => a - b);
        setNotes({ ...notes, [key]: updated });
        playSelect(muted);
        return;
      }

      const nextGrid = cloneSudokuGrid(grid);
      nextGrid[r][c] = digit;

      // Clear candidate notes in same row, col, and 3x3 box
      const nextNotes = { ...notes };
      delete nextNotes[key];
      const br = Math.floor(r / 3) * 3;
      const bc = Math.floor(c / 3) * 3;
      for (let i = 0; i < 9; i++) {
        const rk = `${r},${i}`;
        if (nextNotes[rk]) nextNotes[rk] = nextNotes[rk].filter((d) => d !== digit);
        const ck = `${i},${c}`;
        if (nextNotes[ck]) nextNotes[ck] = nextNotes[ck].filter((d) => d !== digit);
      }
      for (let dr = 0; dr < 3; dr++) {
        for (let dc = 0; dc < 3; dc++) {
          const bk = `${br + dr},${bc + dc}`;
          if (nextNotes[bk]) nextNotes[bk] = nextNotes[bk].filter((d) => d !== digit);
        }
      }

      setGrid(nextGrid);
      setNotes(nextNotes);

      const nextConflicts = findConflicts(nextGrid);
      if (nextConflicts.has(key)) {
        playMismatch(muted);
      } else {
        playSelect(muted);
      }

      if (isSudokuSolved(nextGrid, initialState.solution)) {
        setWon(true);
        setRecords(recordSudokuWin(difficulty, elapsedSeconds));
        playStageClear(muted);
        try {
          void confetti({ particleCount: 90, spread: 70, origin: { y: 0.6 } });
        } catch {}
      }
    },
    [won, selected, initialState, grid, notes, notesMode, muted, difficulty, elapsedSeconds],
  );

  const handleHint = () => {
    unlockAudio();
    if (won || hintsLeft <= 0) return;
    const hint = findSudokuHintCell(grid, initialState.solution, selected);
    if (!hint) return;
    setHintsLeft((prev) => Math.max(0, prev - 1));
    setSelected({ r: hint.r, c: hint.c });

    const nextGrid = cloneSudokuGrid(grid);
    nextGrid[hint.r][hint.c] = hint.value;
    const nextNotes = { ...notes };
    delete nextNotes[`${hint.r},${hint.c}`];
    setGrid(nextGrid);
    setNotes(nextNotes);
    playHint(muted);

    if (isSudokuSolved(nextGrid, initialState.solution)) {
      setWon(true);
      setRecords(recordSudokuWin(difficulty, elapsedSeconds));
      playStageClear(muted);
      try {
        void confetti({ particleCount: 90, spread: 70, origin: { y: 0.6 } });
      } catch {}
    }
  };

  const handleUndo = () => {
    unlockAudio();
    if (undoStack.length === 0 || won) return;
    const last = undoStack[undoStack.length - 1];
    setUndoStack((prev) => prev.slice(0, -1));
    setGrid(last.grid);
    setNotes(last.notes);
  };

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLSelectElement) return;
      if (e.key >= '1' && e.key <= '9') {
        placeDigit(Number(e.key));
      } else if (e.key === 'Backspace' || e.key === 'Delete' || e.key === '0') {
        placeDigit(0);
      } else if (e.key.toLowerCase() === 'n') {
        setNotesMode((m) => !m);
      } else if (selected) {
        if (e.key === 'ArrowUp') {
          e.preventDefault();
          setSelected({ r: (selected.r + 8) % 9, c: selected.c });
        } else if (e.key === 'ArrowDown') {
          e.preventDefault();
          setSelected({ r: (selected.r + 1) % 9, c: selected.c });
        } else if (e.key === 'ArrowLeft') {
          e.preventDefault();
          setSelected({ r: selected.r, c: (selected.c + 8) % 9 });
        } else if (e.key === 'ArrowRight') {
          e.preventDefault();
          setSelected({ r: selected.r, c: (selected.c + 1) % 9 });
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [placeDigit, selected]);

  const selectedVal = selected ? grid[selected.r][selected.c] : 0;
  const bestTime = records[difficulty].bestTimeSeconds;
  const diffLabel = (d: SudokuDifficulty) =>
    d === 'easy' ? (zh ? '簡單' : 'Easy') : d === 'normal' ? (zh ? '普通' : 'Normal') : zh ? '困難' : 'Hard';

  const boardSide = Math.max(210, Math.min(420, boardSize.width - 12, boardSize.height - 12));

  return (
    <main className="mx-auto flex h-full min-h-0 w-full max-w-3xl flex-col gap-1.5 overflow-hidden px-2 py-1.5 sm:gap-2 sm:px-4 sm:py-2">
      <section className="shrink-0 rounded-2xl border border-indigo-200 bg-white/95 p-2 shadow-sm sm:p-2.5">
        <div className="flex flex-wrap items-center justify-between gap-1.5">
          <div className="flex flex-wrap items-center gap-1">
            <button
              type="button"
              onClick={() => setOnlineOpen(false)}
              className={`rounded-lg px-2 py-0.5 text-[11px] font-extrabold transition sm:px-2.5 sm:py-1 sm:text-xs ${
                !onlineOpen ? 'bg-indigo-600 text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              {zh ? '單人' : 'Solo'}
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
              className={`inline-flex items-center gap-1 rounded-lg px-2 py-0.5 text-[11px] font-extrabold transition sm:px-2.5 sm:py-1 sm:text-xs ${
                onlineOpen ? 'bg-emerald-600 text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              <Wifi className="h-3 w-3" />
              {zh ? '線上 2P' : 'Online 2P'}
            </button>
            {!onlineOpen
              ? (['easy', 'normal', 'hard'] as SudokuDifficulty[]).map((d) => (
                  <button
                    key={d}
                    type="button"
                    onClick={() => startNewGame(d)}
                    className={`rounded-lg px-2 py-0.5 text-[11px] font-extrabold transition sm:px-2.5 sm:py-1 sm:text-xs ${
                      difficulty === d
                        ? 'bg-indigo-100 text-indigo-900 ring-1 ring-indigo-300'
                        : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                    }`}
                  >
                    {diffLabel(d)}
                  </button>
                ))
              : null}
          </div>

          {!onlineOpen ? (
            <div className="flex items-center gap-1.5 text-[11px] font-bold text-indigo-900 sm:text-xs">
              <span className="rounded-lg bg-indigo-50 px-2 py-0.5 tabular-nums">
                {Math.floor(elapsedSeconds / 60)}:{String(elapsedSeconds % 60).padStart(2, '0')}
              </span>
              <span className="inline-flex items-center gap-1">
                <Trophy className="h-3.5 w-3.5 text-amber-500" />
                {bestTime !== null ? `${bestTime}s` : '—'}
              </span>
            </div>
          ) : null}
        </div>
        {offlineWarn ? (
          <div className="mt-1 rounded-lg bg-amber-50 px-2 py-1 text-xs font-bold text-amber-900">
            {zh ? '離線模式下無法使用線上雙人。' : 'Online 2P requires internet.'}
          </div>
        ) : null}

        {!onlineOpen ? (
          <div className="mt-1.5 flex flex-wrap items-center justify-end gap-1 border-t border-slate-100 pt-1.5">
            <button
              type="button"
              onClick={() => setNotesMode((m) => !m)}
              className={`inline-flex items-center gap-1 rounded-lg border px-2 py-1 text-[11px] font-extrabold transition sm:text-xs ${
                notesMode
                  ? 'border-indigo-500 bg-indigo-600 text-white'
                  : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
              }`}
            >
              <Pencil className="h-3.5 w-3.5" />
              {zh ? `筆記 ${notesMode ? '開' : '關'}` : `Notes ${notesMode ? 'ON' : 'OFF'}`}
            </button>
            <button
              type="button"
              onClick={handleHint}
              disabled={won || hintsLeft <= 0}
              className="inline-flex items-center gap-1 rounded-lg border border-amber-300 bg-amber-50 px-2 py-1 text-[11px] font-extrabold text-amber-900 hover:bg-amber-100 active:brightness-95 disabled:opacity-45 sm:text-xs"
            >
              <Lightbulb className="h-3.5 w-3.5" />
              {zh ? '提示' : 'Hint'} ({hintsLeft})
            </button>
            <button
              type="button"
              onClick={handleUndo}
              disabled={undoStack.length === 0 || won}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-2 py-1 text-[11px] font-extrabold text-slate-700 hover:bg-slate-100 active:brightness-95 disabled:opacity-45 sm:text-xs"
            >
              <Undo2 className="h-3.5 w-3.5" />
              {zh ? '撤銷' : 'Undo'}
            </button>
            <button
              type="button"
              onClick={() => placeDigit(0)}
              disabled={won || !selected || initialState.puzzle[selected.r][selected.c] !== 0}
              className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-rose-50 px-2 py-1 text-[11px] font-extrabold text-rose-700 hover:bg-rose-100 active:brightness-95 disabled:opacity-45 sm:text-xs"
            >
              <Eraser className="h-3.5 w-3.5" />
              {zh ? '清除' : 'Erase'}
            </button>
            <button
              type="button"
              onClick={() => startNewGame()}
              className="inline-flex items-center gap-1 rounded-lg border border-sky-200 bg-sky-50 px-2 py-1 text-[11px] font-extrabold text-sky-800 hover:bg-sky-100 active:brightness-95 sm:text-xs"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              {zh ? '新題' : 'New'}
            </button>
          </div>
        ) : null}
      </section>

      {onlineOpen ? (
        <div className="min-h-0 flex-1 overflow-hidden">
          <Suspense
            fallback={
              <div className="rounded-2xl border bg-white p-8 text-center text-sm font-bold text-indigo-700">
                {zh ? '載入線上競速模組中…' : 'Loading Online 2P Race…'}
              </div>
            }
          >
            <SudokuOnlineView language={language} muted={muted} />
          </Suspense>
        </div>
      ) : (
        <>
          {/* 9x9 Sudoku Grid */}
          <div ref={boardSize.ref} className="relative flex min-h-0 w-full flex-1 items-center justify-center overflow-hidden">
        <div
          style={{ width: boardSide, height: boardSide }}
          className="rounded-2xl border-[3px] border-indigo-900 bg-indigo-900 p-1 shadow-xl"
        >
          <div
            className="grid h-full w-full grid-cols-9 grid-rows-9 bg-indigo-300"
            role="grid"
            aria-label={zh ? '數獨棋盤' : 'Sudoku board'}
          >
            {grid.map((row, r) =>
              row.map((val, c) => {
                const key = `${r},${c}`;
                const isGiven = initialState.puzzle[r][c] !== 0;
                const isSelected = selected !== null && selected.r === r && selected.c === c;
                const isPeer =
                  selected !== null &&
                  !isSelected &&
                  (selected.r === r ||
                    selected.c === c ||
                    (Math.floor(selected.r / 3) === Math.floor(r / 3) &&
                      Math.floor(selected.c / 3) === Math.floor(c / 3)));
                const isSameDigit = selectedVal > 0 && val === selectedVal && !isSelected;
                const isConflict = conflicts.has(key);
                const cellNotes = notes[key] ?? [];

                const borderR = c === 2 || c === 5 ? 'border-r-2 border-r-indigo-900' : c < 8 ? 'border-r border-r-indigo-200' : '';
                const borderB = r === 2 || r === 5 ? 'border-b-2 border-b-indigo-900' : r < 8 ? 'border-b border-b-indigo-200' : '';

                return (
                  <button
                    key={key}
                    type="button"
                    data-testid={`sudoku-cell-${r}-${c}`}
                    onClick={() => setSelected({ r, c })}
                    aria-label={`${zh ? '數獨格' : 'Cell'} (${r + 1}, ${c + 1}) ${val || (zh ? '空白' : 'empty')}`}
                    className={[
                      'relative flex h-full w-full items-center justify-center transition-colors focus:outline-none',
                      borderR,
                      borderB,
                      isConflict
                        ? 'bg-rose-100 text-rose-700'
                        : isSelected
                          ? 'bg-sky-200 shadow-[inset_0_0_0_2px_rgba(2,132,199,0.95)]'
                          : isSameDigit
                            ? 'bg-indigo-100'
                            : isPeer
                              ? 'bg-sky-50'
                              : 'bg-white',
                    ].join(' ')}
                  >
                    {val > 0 ? (
                      <span
                        className={`text-base font-black sm:text-xl ${
                          isConflict
                            ? 'text-rose-700'
                            : isGiven
                              ? 'text-slate-900'
                              : 'text-sky-700'
                        }`}
                      >
                        {val}
                      </span>
                    ) : cellNotes.length > 0 ? (
                      <span className="grid h-full w-full grid-cols-3 grid-rows-3 p-[1px] text-[7px] font-bold leading-none text-slate-500 sm:text-[9px]">
                        {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((d) => (
                          <span key={d} className="flex items-center justify-center">
                            {cellNotes.includes(d) ? d : ''}
                          </span>
                        ))}
                      </span>
                    ) : null}
                  </button>
                );
              }),
            )}
          </div>
        </div>

        {won ? (
          <div className="absolute inset-0 z-20 flex items-center justify-center p-4">
            <div className="flex flex-wrap items-center justify-center gap-3 rounded-2xl border-2 border-amber-300 bg-amber-50/95 px-5 py-3 shadow-xl backdrop-blur-sm">
              <span className="text-base font-black text-amber-950">
                {zh ? `數獨完成！耗時 ${elapsedSeconds} 秒` : `Solved in ${elapsedSeconds}s!`}
              </span>
              <button
                type="button"
                onClick={() => startNewGame()}
                className="rounded-xl border-2 border-indigo-800 bg-indigo-600 px-4 py-1.5 text-sm font-extrabold text-white active:brightness-95"
              >
                {zh ? '再玩一局' : 'Play Again'}
              </button>
            </div>
          </div>
        ) : null}
      </div>

      {/* Number Pad 1-9 */}
      <div className="mx-auto grid w-full max-w-[420px] shrink-0 grid-cols-9 gap-1 pb-0.5 sm:gap-1.5">
        {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((digit) => {
          const left = Math.max(0, 9 - digitCounts[digit]);
          return (
            <button
              key={digit}
              type="button"
              data-testid={`sudoku-num-${digit}`}
              onClick={() => placeDigit(digit)}
              disabled={won}
              className={`flex flex-col items-center justify-center rounded-xl border-2 py-1 shadow-sm transition-colors active:brightness-95 disabled:opacity-45 sm:py-1.5 ${
                left === 0
                  ? 'border-slate-200 bg-slate-100 text-slate-400'
                  : notesMode
                    ? 'border-indigo-300 bg-indigo-50 text-indigo-900 hover:bg-indigo-100'
                    : 'border-sky-300 bg-white text-sky-900 hover:bg-sky-50'
              }`}
            >
              <span className="text-base font-black leading-none sm:text-lg">{digit}</span>
              <span className="mt-0.5 text-[9px] font-bold leading-none text-slate-400">
                {left}
              </span>
            </button>
          );
        })}
      </div>
        </>
      )}
    </main>
  );
}
export default SudokuGame;

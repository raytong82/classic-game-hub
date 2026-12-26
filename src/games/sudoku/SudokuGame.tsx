import { useCallback, useEffect, useMemo, useState } from 'react';
import confetti from 'canvas-confetti';
import {
  Eraser,
  Lightbulb,
  Pencil,
  RotateCcw,
  Trophy,
  Undo2,
} from 'lucide-react';
import {
  playHint,
  playMismatch,
  playSelect,
  playStageClear,
  unlockAudio,
} from '../../platform/audio';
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

interface SudokuUndoEntry {
  grid: SudokuGrid;
  notes: Record<string, number[]>;
}

function emptyNotes(): Record<string, number[]> {
  return {};
}

export function SudokuGame({ language, muted }: GameShellProps) {
  const zh = language === 'zhTW';
  const [difficulty, setDifficulty] = useState<SudokuDifficulty>('easy');
  const [initialState, setInitialState] = useState(() => generateSudokuPuzzle('easy'));
  const [grid, setGrid] = useState<SudokuGrid>(() => cloneSudokuGrid(initialState.puzzle));
  const [notes, setNotes] = useState<Record<string, number[]>>(emptyNotes);
  const [notesMode, setNotesMode] = useState<boolean>(false);
  const [selected, setSelected] = useState<{ r: number; c: number } | null>(null);
  const [hintsLeft, setHintsLeft] = useState<number>(SUDOKU_CONFIGS.easy.hints);
  const [undoStack, setUndoStack] = useState<SudokuUndoEntry[]>([]);
  const [elapsedSeconds, setElapsedSeconds] = useState<number>(0);
  const [won, setWon] = useState<boolean>(false);
  const [records, setRecords] = useState<SudokuRecords>(() => readSudokuRecords());

  const startNewGame = useCallback(
    (nextDiff: SudokuDifficulty = difficulty) => {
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

  return (
    <main className="mx-auto flex w-full max-w-3xl flex-col gap-3 px-2.5 py-3 sm:gap-4 sm:px-5 sm:py-4">
      <section className="rounded-2xl border border-indigo-200 bg-white/95 p-3 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            {(['easy', 'normal', 'hard'] as SudokuDifficulty[]).map((d) => (
              <button
                key={d}
                type="button"
                onClick={() => startNewGame(d)}
                className={`rounded-xl px-2.5 py-1 text-xs font-extrabold transition ${
                  difficulty === d
                    ? 'bg-indigo-600 text-white'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                {diffLabel(d)}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2 text-xs font-bold text-indigo-900">
            <span className="rounded-lg bg-indigo-50 px-2.5 py-1 tabular-nums">
              {Math.floor(elapsedSeconds / 60)}:{String(elapsedSeconds % 60).padStart(2, '0')}
            </span>
            <span className="inline-flex items-center gap-1">
              <Trophy className="h-4 w-4 text-amber-500" />
              {bestTime !== null ? `${bestTime}s` : '—'}
            </span>
          </div>
        </div>

        <div className="mt-2.5 flex flex-wrap items-center justify-end gap-1.5 border-t border-slate-100 pt-2.5">
          <button
            type="button"
            onClick={() => setNotesMode((m) => !m)}
            className={`inline-flex items-center gap-1 rounded-xl border px-2.5 py-1.5 text-xs font-extrabold transition ${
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
            className="inline-flex items-center gap-1 rounded-xl border border-amber-300 bg-amber-50 px-2.5 py-1.5 text-xs font-extrabold text-amber-900 hover:bg-amber-100 disabled:opacity-45"
          >
            <Lightbulb className="h-3.5 w-3.5" />
            {zh ? '提示' : 'Hint'} ({hintsLeft})
          </button>
          <button
            type="button"
            onClick={handleUndo}
            disabled={undoStack.length === 0 || won}
            className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-extrabold text-slate-700 hover:bg-slate-100 disabled:opacity-45"
          >
            <Undo2 className="h-3.5 w-3.5" />
            {zh ? '撤銷' : 'Undo'}
          </button>
          <button
            type="button"
            onClick={() => placeDigit(0)}
            disabled={won || !selected || initialState.puzzle[selected.r][selected.c] !== 0}
            className="inline-flex items-center gap-1 rounded-xl border border-rose-200 bg-rose-50 px-2.5 py-1.5 text-xs font-extrabold text-rose-700 hover:bg-rose-100 disabled:opacity-45"
          >
            <Eraser className="h-3.5 w-3.5" />
            {zh ? '清除' : 'Erase'}
          </button>
          <button
            type="button"
            onClick={() => startNewGame()}
            className="inline-flex items-center gap-1 rounded-xl border border-sky-200 bg-sky-50 px-2.5 py-1.5 text-xs font-extrabold text-sky-800 hover:bg-sky-100"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            {zh ? '新題' : 'New'}
          </button>
        </div>
      </section>

      {/* 9x9 Sudoku Grid */}
      <div className="mx-auto w-full max-w-[460px] rounded-2xl border-[3px] border-indigo-900 bg-indigo-900 p-1 shadow-xl">
        <div
          className="grid aspect-square w-full grid-cols-9 bg-indigo-300"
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
                    'relative flex aspect-square items-center justify-center transition focus:outline-none',
                    borderR,
                    borderB,
                    isConflict
                      ? 'bg-rose-100 text-rose-700'
                      : isSelected
                        ? 'bg-sky-200 ring-2 ring-inset ring-sky-600'
                        : isSameDigit
                          ? 'bg-indigo-100'
                          : isPeer
                            ? 'bg-sky-50'
                            : 'bg-white',
                  ].join(' ')}
                >
                  {val > 0 ? (
                    <span
                      className={`text-lg font-black sm:text-2xl ${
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
                    <span className="grid h-full w-full grid-cols-3 grid-rows-3 p-[1px] text-[8px] font-bold leading-none text-slate-500 sm:text-[9px]">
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

      {/* Number Pad 1-9 */}
      <div className="mx-auto grid w-full max-w-[460px] grid-cols-9 gap-1 sm:gap-1.5">
        {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((digit) => {
          const left = Math.max(0, 9 - digitCounts[digit]);
          return (
            <button
              key={digit}
              type="button"
              data-testid={`sudoku-num-${digit}`}
              onClick={() => placeDigit(digit)}
              disabled={won}
              className={`flex flex-col items-center justify-center rounded-xl border-2 border-b-4 py-1.5 shadow-sm transition active:translate-y-0.5 disabled:opacity-45 sm:py-2 ${
                left === 0
                  ? 'border-slate-200 bg-slate-100 text-slate-400'
                  : notesMode
                    ? 'border-indigo-300 bg-indigo-50 text-indigo-900 hover:bg-indigo-100'
                    : 'border-sky-300 bg-white text-sky-900 hover:bg-sky-50'
              }`}
            >
              <span className="text-base font-black leading-none sm:text-xl">{digit}</span>
              <span className="mt-0.5 text-[9px] font-bold leading-none text-slate-400 sm:text-[10px]">
                {left}
              </span>
            </button>
          );
        })}
      </div>

      {won ? (
        <div className="flex flex-wrap items-center justify-center gap-3 rounded-2xl border-2 border-amber-300 bg-amber-50 px-5 py-3 shadow-sm">
          <span className="text-base font-black text-amber-950">
            {zh ? `數獨完成！耗時 ${elapsedSeconds} 秒` : `Solved in ${elapsedSeconds}s!`}
          </span>
          <button
            type="button"
            onClick={() => startNewGame()}
            className="rounded-xl border-b-2 border-indigo-800 bg-indigo-600 px-4 py-1.5 text-sm font-extrabold text-white"
          >
            {zh ? '再玩一局' : 'Play Again'}
          </button>
        </div>
      ) : (
        <p className="text-center text-xs text-slate-500">
          {zh ? '支援鍵盤 1–9、方向鍵、Backspace 清除、[N] 切換筆記模式。' : 'Use keys 1–9, arrows, Backspace, and [N] for Notes mode.'}
        </p>
      )}
    </main>
  );
}
export default SudokuGame;

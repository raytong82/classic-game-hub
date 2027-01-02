import { useCallback, useState } from 'react';
import confetti from 'canvas-confetti';
import { Lightbulb, RotateCcw, Shuffle, Square, Trophy, Undo2, X } from 'lucide-react';
import { playMatch, playSelect, playStageClear, unlockAudio } from '../../platform/audio';
import { useContainerSize } from '../../platform/layout/useContainerSize';
import type { GameShellProps } from '../../platform/types';
import {
  NONOGRAM_PUZZLES_10,
  NONOGRAM_PUZZLES_5,
  generateRandomNonogram,
  isLineSatisfied,
  isNonogramSolved,
  type CellMark,
  type NonogramPuzzle,
  type NonogramSize,
} from './engine/nonogram';
import { readNonogramRecords, saveNonogramWin, type NonogramRecords } from './storage/records';

function emptyGrid(size: NonogramSize): CellMark[][] {
  return Array.from({ length: size }, () => Array<CellMark>(size).fill(0));
}

import { clearSavedSession, readSavedSession, useGameSessionSave } from '../../platform/sessionSave';

interface SavedNonogram {
  size: NonogramSize;
  puzzleIdx: number;
  puzzle: NonogramPuzzle;
  grid: CellMark[][];
}

export function NonogramGame({ language, muted }: GameShellProps) {
  const zh = language === 'zhTW';
  const [saved] = useState<SavedNonogram | null>(() => readSavedSession<SavedNonogram>('nonogram'));
  const [size, setSize] = useState<NonogramSize>(() => saved?.size ?? 5);
  const [puzzleIdx, setPuzzleIdx] = useState(() => saved?.puzzleIdx ?? 0);
  const [puzzle, setPuzzle] = useState<NonogramPuzzle>(() => saved?.puzzle ?? NONOGRAM_PUZZLES_5[0]);
  const [grid, setGrid] = useState<CellMark[][]>(() => saved?.grid ?? emptyGrid(5));
  const [history, setHistory] = useState<CellMark[][][]>([]);
  const [tool, setTool] = useState<1 | 2>(1); // 1 = fill, 2 = cross
  const [won, setWon] = useState(false);
  const [records, setRecords] = useState<NonogramRecords>(() => readNonogramRecords());

  const { ref: areaRef, size: areaSize } = useContainerSize<HTMLDivElement>(320, 320);

  const hasMarks = grid.some((row) => row.some((v) => v !== 0));

  useGameSessionSave<SavedNonogram>({
    gameId: 'nonogram',
    canSave: !won && hasMarks,
    getSnapshot: () => ({ size, puzzleIdx, puzzle, grid }),
  });

  const loadPuzzle = useCallback((p: NonogramPuzzle, nextSize: NonogramSize, nextIdx: number) => {
    clearSavedSession('nonogram');
    setSize(nextSize);
    setPuzzleIdx(nextIdx);
    setPuzzle(p);
    setGrid(emptyGrid(p.size));
    setHistory([]);
    setWon(false);
  }, []);

  const switchSize = (nextSize: NonogramSize) => {
    const list = nextSize === 5 ? NONOGRAM_PUZZLES_5 : NONOGRAM_PUZZLES_10;
    loadPuzzle(list[0], nextSize, 0);
  };

  const nextPreset = () => {
    const list = size === 5 ? NONOGRAM_PUZZLES_5 : NONOGRAM_PUZZLES_10;
    const nextIdx = (puzzleIdx + 1) % list.length;
    loadPuzzle(list[nextIdx], size, nextIdx);
  };

  const randomPuzzle = () => {
    loadPuzzle(generateRandomNonogram(size), size, -1);
  };

  const toggleCell = (r: number, c: number, markTool: 1 | 2) => {
    if (won) return;
    unlockAudio();
    const cur = grid[r][c];
    const nextVal: CellMark = cur === markTool ? 0 : markTool;
    const nextGrid = grid.map((row, ri) => (ri === r ? row.map((v, ci) => (ci === c ? nextVal : v)) : row));
    setHistory((prev) => [...prev.slice(-30), grid]);
    setGrid(nextGrid);
    if (isNonogramSolved(nextGrid, puzzle)) {
      setWon(true);
      setRecords(saveNonogramWin());
      playStageClear(muted);
      try { void confetti({ particleCount: 80, spread: 70, origin: { y: 0.6 } }); } catch {}
    } else if (nextVal === 1) {
      playSelect(muted);
    } else {
      playSelect(muted);
    }
  };

  const handleUndo = () => {
    if (history.length === 0 || won) return;
    const last = history[history.length - 1];
    setHistory((prev) => prev.slice(0, -1));
    setGrid(last);
    playSelect(muted);
  };

  const handleHint = () => {
    if (won) return;
    unlockAudio();
    for (let r = 0; r < puzzle.size; r++) {
      for (let c = 0; c < puzzle.size; c++) {
        const expected: CellMark = puzzle.solution[r][c] === 1 ? 1 : 2;
        if (grid[r][c] !== expected && (puzzle.solution[r][c] === 1 || grid[r][c] === 1)) {
          const nextGrid = grid.map((row, ri) => (ri === r ? row.map((v, ci) => (ci === c ? expected : v)) : row));
          setHistory((prev) => [...prev.slice(-30), grid]);
          setGrid(nextGrid);
          playMatch(2, muted);
          if (isNonogramSolved(nextGrid, puzzle)) {
            setWon(true);
            setRecords(saveNonogramWin());
            playStageClear(muted);
            try { void confetti({ particleCount: 80, spread: 70, origin: { y: 0.6 } }); } catch {}
          }
          return;
        }
      }
    }
  };

  const cluePad = size === 5 ? 56 : 74;
  const maxCellW = Math.floor((areaSize.width - cluePad - 20) / size);
  const maxCellH = Math.floor((areaSize.height - cluePad - 20) / size);
  const cellPx = Math.max(18, Math.min(size === 5 ? 46 : 30, maxCellW, maxCellH));

  return (
    <main className="mx-auto flex h-full min-h-0 w-full max-w-3xl flex-col gap-1.5 overflow-hidden px-2 py-1.5 sm:gap-2 sm:px-4 sm:py-2">
      <section className="shrink-0 rounded-2xl border border-indigo-200 bg-white/95 p-2 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-1.5">
          <div className="flex flex-wrap items-center gap-1">
            {([5, 10] as NonogramSize[]).map((s) => (
              <button key={s} type="button" onClick={() => switchSize(s)} className={`rounded-lg px-2 py-0.5 text-xs font-extrabold ${size === s ? 'bg-indigo-600 text-white' : 'bg-slate-100 text-slate-600'}`}>
                {s}×{s}
              </button>
            ))}
            <button type="button" onClick={nextPreset} className="rounded-lg bg-sky-50 px-2 py-0.5 text-xs font-extrabold text-sky-800 ring-1 ring-sky-200">
              {zh ? puzzle.nameZh : puzzle.nameEn} ▸
            </button>
            <button type="button" onClick={randomPuzzle} className="inline-flex items-center gap-1 rounded-lg bg-slate-100 px-2 py-0.5 text-xs font-bold text-slate-700">
              <Shuffle className="h-3 w-3" />
              {zh ? '隨機' : 'Rand'}
            </button>
          </div>
          <div className="flex items-center gap-1.5 text-xs font-black">
            <span className="inline-flex items-center gap-0.5 text-amber-700"><Trophy className="h-3.5 w-3.5 text-amber-500" />{records.solved}</span>
            <button type="button" disabled={history.length === 0 || won} onClick={handleUndo} className="rounded-lg border border-slate-200 bg-slate-50 p-1 text-slate-700 disabled:opacity-40" aria-label={zh ? '悔步' : 'Undo'}><Undo2 className="h-3.5 w-3.5" /></button>
            <button type="button" disabled={won} onClick={handleHint} className="rounded-lg border border-amber-200 bg-amber-50 p-1 text-amber-700 disabled:opacity-40" aria-label={zh ? '提示' : 'Hint'}><Lightbulb className="h-3.5 w-3.5" /></button>
            <button type="button" onClick={() => loadPuzzle(puzzle, size, puzzleIdx)} className="rounded-lg border border-indigo-200 bg-indigo-50 p-1 text-indigo-800" aria-label={zh ? '重開' : 'Reset'}><RotateCcw className="h-3.5 w-3.5" /></button>
          </div>
        </div>
      </section>

      <div ref={areaRef} className="relative flex min-h-0 flex-1 items-center justify-center overflow-hidden">
        <div className="inline-flex flex-col rounded-2xl border-2 border-indigo-200 bg-white p-2 shadow-xl">
          {/* Column Clues */}
          <div className="flex">
            <div style={{ width: cluePad }} />
            <div className="flex">
              {puzzle.colClues.map((clue, c) => {
                const ok = isLineSatisfied(grid.map((r) => r[c]), clue);
                return (
                  <div
                    key={`cc-${c}`}
                    style={{ width: cellPx, minHeight: cluePad - 6 }}
                    className={`flex flex-col items-center justify-end pb-1 text-[10px] font-black leading-tight tabular-nums ${ok ? 'text-slate-300' : 'text-indigo-900'}`}
                  >
                    {clue.map((n, i) => <span key={i}>{n}</span>)}
                  </div>
                );
              })}
            </div>
          </div>

          {/* Rows */}
          {grid.map((row, r) => {
            const ok = isLineSatisfied(row, puzzle.rowClues[r]);
            return (
              <div key={`r-${r}`} className="flex items-center">
                <div
                  style={{ width: cluePad, height: cellPx }}
                  className={`flex items-center justify-end gap-1 pr-1.5 text-[10px] font-black tabular-nums ${ok ? 'text-slate-300' : 'text-indigo-900'}`}
                >
                  {puzzle.rowClues[r].map((n, i) => <span key={i}>{n}</span>)}
                </div>
                {row.map((val, c) => (
                  <button
                    key={`c-${r}-${c}`}
                    type="button"
                    data-testid={`nono-${r}-${c}`}
                    onClick={() => toggleCell(r, c, tool)}
                    onContextMenu={(e) => { e.preventDefault(); toggleCell(r, c, 2); }}
                    style={{ width: cellPx, height: cellPx }}
                    className={[
                      'flex items-center justify-center border border-slate-300 text-xs font-black transition-colors',
                      c % 5 === 4 && c < size - 1 ? 'border-r-2 border-r-indigo-700' : '',
                      r % 5 === 4 && r < size - 1 ? 'border-b-2 border-b-indigo-700' : '',
                      val === 1 ? 'bg-indigo-600 text-white' : 'bg-slate-50 text-rose-500 hover:bg-indigo-50',
                    ].join(' ')}
                  >
                    {val === 2 ? '×' : ''}
                  </button>
                ))}
              </div>
            );
          })}
        </div>

        {won ? (
          <div className="pointer-events-none absolute inset-0 z-20 flex items-center justify-center p-3">
            <div className="pointer-events-auto flex items-center gap-3 rounded-2xl border-2 border-amber-300 bg-amber-50/95 px-5 py-3 shadow-xl">
              <Trophy className="h-5 w-5 text-amber-500" />
              <span className="text-base font-black text-amber-950">
                {zh ? `完成「${puzzle.nameZh}」！` : `Solved "${puzzle.nameEn}"!`}
              </span>
              <button type="button" onClick={nextPreset} className="rounded-xl border-2 border-indigo-800 bg-indigo-600 px-4 py-1 text-sm font-black text-white">{zh ? '下一題' : 'Next'}</button>
            </div>
          </div>
        ) : null}
      </div>

      {/* Tool Toggle Bar */}
      <div className="flex shrink-0 items-center justify-center gap-2 pb-0.5">
        <button
          type="button"
          onClick={() => setTool(1)}
          className={`inline-flex items-center gap-1.5 rounded-xl border-2 px-4 py-1.5 text-xs font-black ${tool === 1 ? 'border-indigo-700 bg-indigo-600 text-white' : 'border-slate-200 bg-white text-slate-700'}`}
        >
          <Square className="h-3.5 w-3.5 fill-current" />
          {zh ? '填色 (■)' : 'Fill (■)'}
        </button>
        <button
          type="button"
          onClick={() => setTool(2)}
          className={`inline-flex items-center gap-1.5 rounded-xl border-2 px-4 py-1.5 text-xs font-black ${tool === 2 ? 'border-rose-600 bg-rose-600 text-white' : 'border-slate-200 bg-white text-slate-700'}`}
        >
          <X className="h-3.5 w-3.5" />
          {zh ? '標記空白 (×)' : 'Cross (×)'}
        </button>
      </div>
    </main>
  );
}
export default NonogramGame;

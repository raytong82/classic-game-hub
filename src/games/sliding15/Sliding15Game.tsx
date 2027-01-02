import { Suspense, lazy, useCallback, useEffect, useState } from 'react';
import confetti from 'canvas-confetti';
import { RotateCcw, Trophy, Wifi } from 'lucide-react';
import { playSelect, playStageClear, unlockAudio } from '../../platform/audio';
import { useContainerSize } from '../../platform/layout/useContainerSize';
import { readRoomCodeFromUrl } from '../../platform/online/roomCode';
import type { GameShellProps } from '../../platform/types';
import {
  createShuffledSliding,
  isSlidingSolved,
  slideTileAt,
  type SlidingSize,
} from './engine/sliding15';
import { readSliding15Records, saveSliding15Win, type Sliding15Records } from './storage/records';

const Sliding15OnlineView = lazy(() =>
  import('./online/Sliding15OnlineView').then((m) => ({ default: m.Sliding15OnlineView })),
);

import { clearSavedSession, readSavedSession, useGameSessionSave } from '../../platform/sessionSave';

interface SavedSliding15 {
  size: SlidingSize;
  board: number[];
  moves: number;
  elapsed: number;
}

export function Sliding15Game({ language, muted, isOnline = true }: GameShellProps) {
  const zh = language === 'zhTW';
  const [saved] = useState<SavedSliding15 | null>(() => readSavedSession<SavedSliding15>('sliding15'));
  const [onlineOpen, setOnlineOpen] = useState(() => Boolean(readRoomCodeFromUrl()) && isOnline);
  const [offlineWarn, setOfflineWarn] = useState(false);
  const [size, setSize] = useState<SlidingSize>(() => saved?.size ?? 4);
  const [board, setBoard] = useState<number[]>(() => saved?.board ?? createShuffledSliding(4));
  const [moves, setMoves] = useState(() => saved?.moves ?? 0);
  const [elapsed, setElapsed] = useState(() => saved?.elapsed ?? 0);
  const [won, setWon] = useState(false);
  const [records, setRecords] = useState<Sliding15Records>(() => readSliding15Records());

  const { ref: areaRef, size: areaSize } = useContainerSize<HTMLDivElement>(320, 320);
  const boardPx = Math.max(220, Math.min(420, areaSize.width - 12, areaSize.height - 12));

  useGameSessionSave<SavedSliding15>({
    gameId: 'sliding15',
    canSave: !onlineOpen && !won && moves > 0,
    getSnapshot: () => ({ size, board, moves, elapsed }),
  });

  useEffect(() => {
    if (won) clearSavedSession('sliding15');
  }, [won]);

  const resetGame = useCallback((nextSize: SlidingSize = size) => {
    clearSavedSession('sliding15');
    setSize(nextSize);
    setBoard(createShuffledSliding(nextSize));
    setMoves(0);
    setElapsed(0);
    setWon(false);
  }, [size]);

  useEffect(() => {
    if (won || onlineOpen) return;
    const id = window.setInterval(() => setElapsed((s) => s + 1), 1000);
    return () => window.clearInterval(id);
  }, [onlineOpen, won]);

  const handleSlide = useCallback((idx: number) => {
    if (won) return;
    const next = slideTileAt(board, size, idx);
    if (!next) return;
    unlockAudio();
    setBoard(next);
    setMoves((m) => m + 1);
    if (isSlidingSolved(next)) {
      setWon(true);
      setRecords(saveSliding15Win(size, elapsed));
      playStageClear(muted);
      try { void confetti({ particleCount: 80, spread: 65, origin: { y: 0.6 } }); } catch {}
    } else {
      playSelect(muted);
    }
  }, [board, elapsed, muted, size, won]);

  useEffect(() => {
    if (onlineOpen || won) return;
    const onKey = (e: KeyboardEvent) => {
      const blank = board.indexOf(0);
      if (blank === -1) return;
      const br = Math.floor(blank / size);
      const bc = blank % size;
      let target = -1;
      if (e.key === 'ArrowUp' && br < size - 1) target = (br + 1) * size + bc;
      else if (e.key === 'ArrowDown' && br > 0) target = (br - 1) * size + bc;
      else if (e.key === 'ArrowLeft' && bc < size - 1) target = br * size + (bc + 1);
      else if (e.key === 'ArrowRight' && bc > 0) target = br * size + (bc - 1);
      if (target !== -1) {
        e.preventDefault();
        handleSlide(target);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [board, handleSlide, onlineOpen, size, won]);

  return (
    <main className="mx-auto flex h-full min-h-0 w-full max-w-3xl flex-col gap-1.5 overflow-hidden px-2 py-1.5 sm:gap-2 sm:px-4 sm:py-2">
      <section className="shrink-0 rounded-2xl border border-amber-200 bg-white/95 p-2 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-1.5">
          <div className="flex flex-wrap items-center gap-1">
            <button type="button" onClick={() => setOnlineOpen(false)} className={`rounded-xl border-2 px-2 py-1 text-xs font-extrabold ${!onlineOpen ? 'border-amber-600 bg-amber-600 text-white' : 'border-slate-200 bg-white text-slate-700'}`}>{zh ? '單人' : 'Solo'}</button>
            <button type="button" onClick={() => { if (!isOnline) { setOfflineWarn(true); return; } setOfflineWarn(false); setOnlineOpen(true); }} className={`inline-flex items-center gap-1 rounded-xl border-2 px-2 py-1 text-xs font-extrabold ${onlineOpen ? 'border-emerald-600 bg-emerald-600 text-white' : 'border-slate-200 bg-white text-slate-700'}`}><Wifi className="h-3.5 w-3.5" />{zh ? '線上 2P' : 'Online 2P'}</button>
            {!onlineOpen ? ([3, 4, 5] as SlidingSize[]).map((s) => (
              <button key={s} type="button" onClick={() => resetGame(s)} className={`rounded-lg px-2 py-0.5 text-[11px] font-bold ${size === s ? 'bg-amber-400 text-amber-950' : 'bg-slate-100 text-slate-600'}`}>
                {s}×{s}
              </button>
            )) : null}
          </div>
          {!onlineOpen ? (
            <div className="flex items-center gap-2 text-xs font-black text-slate-700">
              <span>{zh ? '步' : 'Mv'} {moves}</span>
              <span className="tabular-nums">{elapsed}s</span>
              <span className="hidden items-center gap-0.5 text-amber-700 sm:inline-flex"><Trophy className="h-3.5 w-3.5 text-amber-500" />{records.bestTime[size] !== null ? `${records.bestTime[size]}s` : '—'}</span>
              <button type="button" onClick={() => resetGame()} className="rounded-lg border border-amber-200 bg-amber-50 p-1 text-amber-900" aria-label={zh ? '重開' : 'Restart'}><RotateCcw className="h-3.5 w-3.5" /></button>
            </div>
          ) : null}
        </div>
        {offlineWarn ? <div className="mt-1 rounded-xl border border-amber-200 bg-amber-50 px-2 py-1 text-xs font-bold text-amber-900">{zh ? '離線模式下無法使用線上雙人。' : 'Online 2P requires internet.'}</div> : null}
      </section>

      {onlineOpen ? (
        <div className="min-h-0 flex-1 overflow-hidden">
          <Suspense fallback={<div className="rounded-2xl border bg-white p-8 text-center text-sm font-bold text-amber-700">{zh ? '載入線上競速中…' : 'Loading Online 2P…'}</div>}>
            <Sliding15OnlineView language={language} muted={muted} />
          </Suspense>
        </div>
      ) : (
        <div ref={areaRef} className="relative flex min-h-0 flex-1 items-center justify-center overflow-hidden">
          <div
            className="grid gap-1.5 rounded-3xl border-4 border-amber-800 bg-amber-900 p-2.5 shadow-xl touch-none select-none"
            style={{ width: boardPx, height: boardPx, gridTemplateColumns: `repeat(${size}, 1fr)` }}
            role="grid"
            aria-label={zh ? '數字華容道棋盤' : '15 Puzzle board'}
            onPointerDown={(e) => {
              (e.currentTarget as HTMLDivElement).dataset.sx = String(e.clientX);
              (e.currentTarget as HTMLDivElement).dataset.sy = String(e.clientY);
            }}
            onPointerUp={(e) => {
              const sx = Number((e.currentTarget as HTMLDivElement).dataset.sx);
              const sy = Number((e.currentTarget as HTMLDivElement).dataset.sy);
              delete (e.currentTarget as HTMLDivElement).dataset.sx;
              delete (e.currentTarget as HTMLDivElement).dataset.sy;
              if (!Number.isFinite(sx) || !Number.isFinite(sy) || won) return;
              const dx = e.clientX - sx;
              const dy = e.clientY - sy;
              if (Math.max(Math.abs(dx), Math.abs(dy)) < 22) return;
              const blank = board.indexOf(0);
              const br = Math.floor(blank / size);
              const bc = blank % size;
              let target = -1;
              if (Math.abs(dx) > Math.abs(dy)) {
                if (dx < 0 && bc + 1 < size) target = br * size + (bc + 1);
                else if (dx > 0 && bc - 1 >= 0) target = br * size + (bc - 1);
              } else {
                if (dy < 0 && br + 1 < size) target = (br + 1) * size + bc;
                else if (dy > 0 && br - 1 >= 0) target = (br - 1) * size + bc;
              }
              if (target >= 0) handleSlide(target);
            }}
          >
            {board.map((val, i) => (
              <button
                key={i}
                type="button"
                disabled={val === 0 || won}
                data-testid={`s15-tile-${i}`}
                onClick={() => handleSlide(i)}
                className={
                  val === 0
                    ? 'rounded-xl bg-amber-950/50'
                    : val === i + 1
                      ? 'flex items-center justify-center rounded-xl border-2 border-emerald-400 bg-emerald-100 text-2xl font-black text-emerald-900 shadow-sm sm:text-3xl'
                      : 'flex items-center justify-center rounded-xl border-2 border-amber-300 bg-amber-100 text-2xl font-black text-amber-950 shadow-sm hover:bg-amber-200 sm:text-3xl'
                }
              >
                {val || ''}
              </button>
            ))}
          </div>
          {won ? (
            <div className="pointer-events-none absolute inset-0 z-20 flex items-center justify-center p-3">
              <div className="pointer-events-auto flex items-center gap-3 rounded-2xl border-2 border-amber-300 bg-amber-50/95 px-5 py-3 shadow-xl">
                <Trophy className="h-5 w-5 text-amber-500" />
                <span className="text-base font-black text-amber-950">
                  {zh ? `通關！${moves} 步 · ${elapsed}s` : `Solved in ${moves} moves · ${elapsed}s!`}
                </span>
                <button type="button" onClick={() => resetGame()} className="rounded-xl border-2 border-amber-800 bg-amber-600 px-4 py-1 text-sm font-black text-white">{zh ? '再玩' : 'Again'}</button>
              </div>
            </div>
          ) : null}
        </div>
      )}
    </main>
  );
}
export default Sliding15Game;

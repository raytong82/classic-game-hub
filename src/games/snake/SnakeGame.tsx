import { useCallback, useEffect, useRef, useState } from 'react';
import confetti from 'canvas-confetti';
import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp, Pause, Play, RotateCcw, Trophy } from 'lucide-react';
import { playGameOver, playMatch, playStageClear, unlockAudio } from '../../platform/audio';
import { useContainerSize } from '../../platform/layout/useContainerSize';
import type { GameShellProps } from '../../platform/types';
import {
  SNAKE_SPEED_MS,
  createSnakeState,
  isOppositeDir,
  stepSnake,
  type SnakeDir,
  type SnakeSpeed,
  type SnakeState,
} from './engine/snake';
import { readSnakeRecords, saveSnakeScore, type SnakeRecords } from './storage/records';

import { clearSavedSession, readSavedSession, useGameSessionSave } from '../../platform/sessionSave';

interface SavedSnake {
  speed: SnakeSpeed;
  wrap: boolean;
  state: SnakeState;
}

export function SnakeGame({ language, muted }: GameShellProps) {
  const zh = language === 'zhTW';
  const [saved] = useState<SavedSnake | null>(() => readSavedSession<SavedSnake>('snake'));
  const [speed, setSpeed] = useState<SnakeSpeed>(() => saved?.speed ?? 'normal');
  const [wrap, setWrap] = useState<boolean>(() => saved?.wrap ?? false);
  const [paused, setPaused] = useState<boolean>(() => Boolean(saved));
  const [state, setState] = useState<SnakeState>(() => saved?.state ?? createSnakeState(16, false));
  const [records, setRecords] = useState<SnakeRecords>(() => readSnakeRecords());

  const dirQueueRef = useRef<SnakeDir[]>([]);
  const stateRef = useRef<SnakeState>(state);
  stateRef.current = state;
  const recordedRef = useRef(false);
  const touchStartRef = useRef<{ x: number; y: number } | null>(null);

  const { ref: arenaRef, size: arenaSize } = useContainerSize<HTMLDivElement>(300, 300);
  const boardPx = Math.max(208, Math.min(416, arenaSize.width - 12, arenaSize.height - 12));

  useGameSessionSave<SavedSnake>({
    gameId: 'snake',
    canSave: state.alive && !state.won && state.score > 0,
    getSnapshot: () => ({ speed, wrap, state: stateRef.current }),
  });

  useEffect(() => {
    if (!state.alive || state.won) clearSavedSession('snake');
  }, [state.alive, state.won]);

  const resetGame = useCallback((nextWrap = wrap, nextSpeed = speed) => {
    clearSavedSession('snake');
    setWrap(nextWrap);
    setSpeed(nextSpeed);
    setPaused(false);
    dirQueueRef.current = [];
    recordedRef.current = false;
    setState(createSnakeState(16, nextWrap));
  }, [speed, wrap]);

  const queueDir = useCallback((dir: SnakeDir) => {
    unlockAudio();
    const cur = dirQueueRef.current.length > 0 ? dirQueueRef.current[dirQueueRef.current.length - 1] : stateRef.current.dir;
    if (dir === cur || isOppositeDir(cur, dir)) return;
    if (dirQueueRef.current.length < 2) dirQueueRef.current.push(dir);
  }, []);

  useEffect(() => {
    if (paused || !state.alive || state.won) return;
    const id = window.setInterval(() => {
      const nextDir = dirQueueRef.current.shift();
      const prev = stateRef.current;
      const next = stepSnake(prev, nextDir);
      if (next.score > prev.score) playMatch(Math.min(6, Math.ceil(next.score / 30)), muted);
      setState(next);
    }, SNAKE_SPEED_MS[speed]);
    return () => window.clearInterval(id);
  }, [muted, paused, speed, state.alive, state.won]);

  useEffect(() => {
    if ((state.alive && !state.won) || recordedRef.current) return;
    recordedRef.current = true;
    setRecords(saveSnakeScore(state.score));
    if (state.won) {
      playStageClear(muted);
      try { void confetti({ particleCount: 80, spread: 70, origin: { y: 0.6 } }); } catch {}
    } else {
      playGameOver(muted);
    }
  }, [muted, state.alive, state.score, state.won]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W') { e.preventDefault(); queueDir('U'); }
      else if (e.key === 'ArrowDown' || e.key === 's' || e.key === 'S') { e.preventDefault(); queueDir('D'); }
      else if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') { e.preventDefault(); queueDir('L'); }
      else if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') { e.preventDefault(); queueDir('R'); }
      else if (e.key === ' ' || e.key === 'p' || e.key === 'P') { e.preventDefault(); setPaused((p) => !p); }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [queueDir]);

  const cellPx = boardPx / state.size;

  return (
    <main className="mx-auto flex h-full min-h-0 w-full max-w-3xl flex-col gap-1.5 overflow-hidden px-2 py-1.5 sm:gap-2 sm:px-4 sm:py-2">
      <section className="shrink-0 rounded-2xl border border-emerald-200 bg-white/95 p-2 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-1.5">
          <div className="flex flex-wrap items-center gap-1">
            <button type="button" onClick={() => resetGame(false, speed)} className={`rounded-lg px-2 py-0.5 text-xs font-extrabold ${!wrap ? 'bg-emerald-600 text-white' : 'bg-slate-100 text-slate-600'}`}>{zh ? '經典撞牆' : 'Walls'}</button>
            <button type="button" onClick={() => resetGame(true, speed)} className={`rounded-lg px-2 py-0.5 text-xs font-extrabold ${wrap ? 'bg-emerald-600 text-white' : 'bg-slate-100 text-slate-600'}`}>{zh ? '穿牆循環' : 'Wrap'}</button>
            {(['slow', 'normal', 'fast'] as SnakeSpeed[]).map((sp) => (
              <button key={sp} type="button" onClick={() => resetGame(wrap, sp)} className={`rounded-lg px-2 py-0.5 text-[11px] font-bold ${speed === sp ? 'bg-amber-400 text-amber-950' : 'bg-slate-100 text-slate-600'}`}>
                {sp === 'slow' ? (zh ? '慢' : 'S') : sp === 'normal' ? (zh ? '中' : 'M') : zh ? '快' : 'F'}
              </button>
            ))}
          </div>
          <div className="flex items-center gap-2 text-xs font-black text-slate-700">
            <span className="text-emerald-700">{zh ? '分' : 'Pts'} {state.score}</span>
            <span className="inline-flex items-center gap-0.5 text-amber-700"><Trophy className="h-3.5 w-3.5 text-amber-500" />{records.bestScore}</span>
            <button type="button" onClick={() => setPaused((p) => !p)} className="rounded-lg border border-slate-200 bg-slate-50 p-1 text-slate-700" aria-label={paused ? (zh ? '繼續' : 'Resume') : zh ? '暫停' : 'Pause'}>
              {paused ? <Play className="h-3.5 w-3.5" /> : <Pause className="h-3.5 w-3.5" />}
            </button>
            <button type="button" onClick={() => resetGame()} className="rounded-lg border border-emerald-200 bg-emerald-50 p-1 text-emerald-800" aria-label={zh ? '重開' : 'Restart'}><RotateCcw className="h-3.5 w-3.5" /></button>
          </div>
        </div>
      </section>

      <div
        ref={arenaRef}
        className="relative flex min-h-0 flex-1 items-center justify-center overflow-hidden touch-none select-none"
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture?.(e.pointerId);
          touchStartRef.current = { x: e.clientX, y: e.clientY };
        }}
        onPointerMove={(e) => {
          const start = touchStartRef.current;
          if (!start) return;
          const dx = e.clientX - start.x;
          const dy = e.clientY - start.y;
          if (Math.hypot(dx, dy) < 20) return;
          if (Math.abs(dx) > Math.abs(dy)) queueDir(dx > 0 ? 'R' : 'L');
          else queueDir(dy > 0 ? 'D' : 'U');
          touchStartRef.current = { x: e.clientX, y: e.clientY };
        }}
        onPointerUp={() => { touchStartRef.current = null; }}
        onPointerCancel={() => { touchStartRef.current = null; }}
      >
        <svg
          width={boardPx}
          height={boardPx}
          viewBox={`0 0 ${boardPx} ${boardPx}`}
          className="rounded-2xl border-4 border-slate-800 bg-slate-900 shadow-xl"
          role="img"
          aria-label={zh ? '貪食蛇遊戲區' : 'Snake board'}
        >
          {/* Food */}
          <circle
            cx={state.food.c * cellPx + cellPx / 2}
            cy={state.food.r * cellPx + cellPx / 2}
            r={cellPx * 0.38}
            fill="#ef4444"
          />
          {/* Snake segments */}
          {state.body.map((seg, i) => (
            <rect
              key={`${seg.r}-${seg.c}-${i}`}
              x={seg.c * cellPx + 1}
              y={seg.r * cellPx + 1}
              width={Math.max(4, cellPx - 2)}
              height={Math.max(4, cellPx - 2)}
              rx={i === 0 ? 5 : 3}
              fill={i === 0 ? '#86efac' : i % 2 === 0 ? '#22c55e' : '#16a34a'}
            />
          ))}
        </svg>

        {!state.alive || state.won ? (
          <div className="pointer-events-none absolute inset-0 z-20 flex items-center justify-center p-3">
            <div className="pointer-events-auto flex items-center gap-3 rounded-2xl border-2 border-amber-300 bg-amber-50/95 px-5 py-3 shadow-xl">
              <Trophy className="h-5 w-5 text-amber-500" />
              <span className="text-base font-black text-amber-950">
                {state.won ? (zh ? '完美通關！' : 'Perfect Clear!') : zh ? `遊戲結束 · ${state.score} 分` : `Game Over · ${state.score}`}
              </span>
              <button type="button" onClick={() => resetGame()} className="rounded-xl border-2 border-emerald-800 bg-emerald-600 px-4 py-1 text-sm font-black text-white">{zh ? '再玩' : 'Again'}</button>
            </div>
          </div>
        ) : null}
      </div>

      {/* Compact Mobile D-Pad */}
      <div className="flex shrink-0 items-center justify-center gap-2 pb-0.5">
        <button type="button" onClick={() => queueDir('L')} aria-label="Left" className="flex h-10 w-12 items-center justify-center rounded-xl border-2 border-slate-300 bg-white text-slate-800 active:brightness-95"><ArrowLeft className="h-5 w-5" /></button>
        <div className="flex flex-col gap-1">
          <button type="button" onClick={() => queueDir('U')} aria-label="Up" className="flex h-9 w-12 items-center justify-center rounded-xl border-2 border-slate-300 bg-white text-slate-800 active:brightness-95"><ArrowUp className="h-5 w-5" /></button>
          <button type="button" onClick={() => queueDir('D')} aria-label="Down" className="flex h-9 w-12 items-center justify-center rounded-xl border-2 border-slate-300 bg-white text-slate-800 active:brightness-95"><ArrowDown className="h-5 w-5" /></button>
        </div>
        <button type="button" onClick={() => queueDir('R')} aria-label="Right" className="flex h-10 w-12 items-center justify-center rounded-xl border-2 border-slate-300 bg-white text-slate-800 active:brightness-95"><ArrowRight className="h-5 w-5" /></button>
      </div>
    </main>
  );
}
export default SnakeGame;

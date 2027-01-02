import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import confetti from 'canvas-confetti';
import { RefreshCw, RotateCcw, Trophy } from 'lucide-react';
import { playGameOver, playMatch, playSelect, playStageClear, unlockAudio } from '../../platform/audio';
import { useContainerSize } from '../../platform/layout/useContainerSize';
import type { GameShellProps } from '../../platform/types';
import {
  ARENA_HEIGHT,
  ARENA_WIDTH,
  BUBBLE_PALETTE,
  BUBBLE_RADIUS,
  CEILING_SHOT_THRESHOLD,
  DANGER_Y,
  LAUNCHER_X,
  LAUNCHER_Y,
  bubbleCenter,
  castAimRay,
  createBubbleGrid,
  getActiveColors,
  isBubbleBoardClear,
  isBubbleDangerLineHit,
  pushCeilingRow,
  resolveBubbleShot,
  type BubbleColor,
  type BubbleDifficulty,
  type BubbleGrid,
} from './engine/bubbleshooter';
import { readBubbleRecords, saveBubbleResult, type BubbleShooterRecords } from './storage/records';

function BubbleIcon({ cx, cy, color }: { cx: number; cy: number; color: BubbleColor }) {
  const s = 6;
  if (color === 0) return <circle cx={cx} cy={cy} r={s * 0.75} fill="rgba(255,255,255,0.85)" />;
  if (color === 1) return <polygon points={`${cx},${cy - s} ${cx + s},${cy} ${cx},${cy + s} ${cx - s},${cy}`} fill="rgba(255,255,255,0.85)" />;
  if (color === 2) return <polygon points={`${cx},${cy - s} ${cx + s},${cy + s * 0.8} ${cx - s},${cy + s * 0.8}`} fill="rgba(255,255,255,0.85)" />;
  if (color === 3) return <polygon points={`${cx},${cy - s} ${cx + 2},${cy - 2} ${cx + s},${cy - 1} ${cx + 3},${cy + 2} ${cx + 4},${cy + s} ${cx},${cy + 4} ${cx - 4},${cy + s} ${cx - 3},${cy + 2} ${cx - s},${cy - 1} ${cx - 2},${cy - 2}`} fill="rgba(255,255,255,0.9)" />;
  if (color === 4) return <rect x={cx - s * 0.7} y={cy - s * 0.7} width={s * 1.4} height={s * 1.4} rx={1.5} fill="rgba(255,255,255,0.85)" />;
  return (
    <g stroke="rgba(255,255,255,0.9)" strokeWidth="2.4" strokeLinecap="round">
      <line x1={cx - s * 0.8} y1={cy} x2={cx + s * 0.8} y2={cy} />
      <line x1={cx} y1={cy - s * 0.8} x2={cx} y2={cy + s * 0.8} />
    </g>
  );
}

import { clearSavedSession, readSavedSession, useGameSessionSave } from '../../platform/sessionSave';

interface SavedBubbleShooter {
  difficulty: BubbleDifficulty;
  grid: BubbleGrid;
  parityOffset: number;
  currentColor: BubbleColor;
  nextColor: BubbleColor;
  score: number;
  nonClearShots: number;
}

export function BubbleShooterGame({ language, muted }: GameShellProps) {
  const zh = language === 'zhTW';
  const [saved] = useState<SavedBubbleShooter | null>(() => readSavedSession<SavedBubbleShooter>('bubbleshooter'));
  const [difficulty, setDifficulty] = useState<BubbleDifficulty>(() => saved?.difficulty ?? 'normal');
  const [grid, setGrid] = useState<BubbleGrid>(() => saved?.grid ?? createBubbleGrid('normal'));
  const [parityOffset, setParityOffset] = useState(() => saved?.parityOffset ?? 0);
  const [currentColor, setCurrentColor] = useState<BubbleColor>(() => saved?.currentColor ?? 0);
  const [nextColor, setNextColor] = useState<BubbleColor>(() => saved?.nextColor ?? 1);
  const [aimDeg, setAimDeg] = useState(0);
  const [score, setScore] = useState(() => saved?.score ?? 0);
  const [nonClearShots, setNonClearShots] = useState(() => saved?.nonClearShots ?? 0);
  const [status, setStatus] = useState<'playing' | 'won' | 'lost'>('playing');
  const [records, setRecords] = useState<BubbleShooterRecords>(() => readBubbleRecords());

  const svgRef = useRef<SVGSVGElement | null>(null);
  const { ref: arenaRef, size: arenaSize } = useContainerSize<HTMLDivElement>(320, 420);
  const scale = Math.max(0.65, Math.min(1.25, Math.min((arenaSize.width - 16) / ARENA_WIDTH, (arenaSize.height - 16) / ARENA_HEIGHT)));

  const colorCount = difficulty === 'easy' ? 4 : difficulty === 'normal' ? 5 : 6;
  const ceilingThreshold = CEILING_SHOT_THRESHOLD[difficulty];

  useGameSessionSave<SavedBubbleShooter>({
    gameId: 'bubbleshooter',
    canSave: status === 'playing' && (score > 0 || nonClearShots > 0),
    getSnapshot: () => ({ difficulty, grid, parityOffset, currentColor, nextColor, score, nonClearShots }),
  });

  const pickNext = useCallback((g: BubbleGrid): BubbleColor => {
    const active = getActiveColors(g, colorCount);
    return active[Math.floor(Math.random() * active.length)] ?? 0;
  }, [colorCount]);

  const resetGame = useCallback((nextDiff: BubbleDifficulty = difficulty) => {
    clearSavedSession('bubbleshooter');
    setDifficulty(nextDiff);
    const g = createBubbleGrid(nextDiff);
    const cc = nextDiff === 'easy' ? 4 : nextDiff === 'normal' ? 5 : 6;
    const active = getActiveColors(g, cc);
    setGrid(g);
    setParityOffset(0);
    setCurrentColor(active[Math.floor(Math.random() * active.length)] ?? 0);
    setNextColor(active[Math.floor(Math.random() * active.length)] ?? 1);
    setAimDeg(0);
    setScore(0);
    setNonClearShots(0);
    setStatus('playing');
  }, [difficulty]);

  useEffect(() => {
    if (status === 'playing') return;
    clearSavedSession('bubbleshooter');
    setRecords(saveBubbleResult(score, status === 'won'));
  }, [score, status]);

  const aim = useMemo(() => castAimRay(grid, aimDeg, parityOffset), [aimDeg, grid, parityOffset]);

  const swapColors = useCallback(() => {
    if (status !== 'playing') return;
    unlockAudio();
    playSelect(muted);
    setCurrentColor(nextColor);
    setNextColor(currentColor);
  }, [currentColor, muted, nextColor, status]);

  const fireShot = useCallback(() => {
    if (status !== 'playing') return;
    unlockAudio();
    const res = resolveBubbleShot(grid, aim.snap, currentColor, parityOffset);
    let nextGrid = res.grid;
    let nextParity = parityOffset;
    let nextNonClear = res.popped > 0 ? 0 : nonClearShots + 1;
    const delta = res.popped * 100 + res.dropped * 200;
    setScore((s) => s + delta);

    if (res.popped > 0) playMatch(Math.min(6, Math.ceil((res.popped + res.dropped) / 2)), muted);
    else playSelect(muted);

    if (isBubbleBoardClear(nextGrid)) {
      setGrid(nextGrid);
      setStatus('won');
      playStageClear(muted);
      try { void confetti({ particleCount: 85, spread: 70, origin: { y: 0.6 } }); } catch {}
      return;
    }

    if (nextNonClear >= ceilingThreshold) {
      nextNonClear = 0;
      nextParity = (parityOffset + 1) % 2;
      const pushed = pushCeilingRow(nextGrid, nextParity, colorCount);
      nextGrid = pushed.grid;
      if (pushed.overflow) {
        setGrid(nextGrid);
        setParityOffset(nextParity);
        setStatus('lost');
        playGameOver(muted);
        return;
      }
    }

    if (isBubbleDangerLineHit(nextGrid)) {
      setGrid(nextGrid);
      setStatus('lost');
      playGameOver(muted);
      return;
    }

    setGrid(nextGrid);
    setParityOffset(nextParity);
    setNonClearShots(nextNonClear);
    const active = getActiveColors(nextGrid, colorCount);
    setCurrentColor(active.includes(nextColor) ? nextColor : pickNext(nextGrid));
    setNextColor(pickNext(nextGrid));
  }, [aim.snap, ceilingThreshold, colorCount, currentColor, grid, muted, nextColor, nonClearShots, parityOffset, pickNext, status]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (status !== 'playing') return;
      if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') {
        e.preventDefault();
        setAimDeg((d) => Math.max(-76, d - 5));
      } else if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') {
        e.preventDefault();
        setAimDeg((d) => Math.min(76, d + 5));
      } else if (e.key === ' ' || e.key === 'Enter' || e.key === 'ArrowUp') {
        e.preventDefault();
        fireShot();
      } else if (e.key === 's' || e.key === 'S' || e.key === 'Shift') {
        e.preventDefault();
        swapColors();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [fireShot, status, swapColors]);

  const updateAimFromPointer = (clientX: number, clientY: number) => {
    const el = svgRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const x = ((clientX - rect.left) / rect.width) * ARENA_WIDTH;
    const y = ((clientY - rect.top) / rect.height) * ARENA_HEIGHT;
    const dx = x - LAUNCHER_X;
    const dy = LAUNCHER_Y - Math.min(y, LAUNCHER_Y - 12);
    const deg = (Math.atan2(dx, dy) * 180) / Math.PI;
    setAimDeg(Math.max(-76, Math.min(76, deg)));
  };

  const pathD = aim.path.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(' ');

  return (
    <main className="mx-auto flex h-full min-h-0 w-full max-w-3xl flex-col gap-1.5 overflow-hidden px-2 py-1.5 sm:gap-2 sm:px-4 sm:py-2">
      <section className="shrink-0 rounded-2xl border border-indigo-200 bg-white/95 p-2 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-1.5">
          <div className="flex items-center gap-1">
            {(['easy', 'normal', 'hard'] as BubbleDifficulty[]).map((d) => (
              <button key={d} type="button" onClick={() => resetGame(d)} className={`rounded-lg px-2 py-0.5 text-xs font-extrabold ${difficulty === d ? 'bg-indigo-600 text-white' : 'bg-slate-100 text-slate-600'}`}>
                {d === 'easy' ? (zh ? '簡' : 'E') : d === 'normal' ? (zh ? '普' : 'M') : zh ? '難' : 'H'}
              </button>
            ))}
            <span className="ml-1 text-[11px] font-bold text-slate-600">
              {zh ? `下壓 ${ceilingThreshold - nonClearShots}` : `Drop ${ceilingThreshold - nonClearShots}`}
            </span>
          </div>
          <div className="flex items-center gap-2 text-xs font-black text-slate-700">
            <span className="text-indigo-700">{zh ? `分 ${score}` : `Pts ${score}`}</span>
            <span className="hidden items-center gap-0.5 text-amber-700 sm:inline-flex"><Trophy className="h-3.5 w-3.5 text-amber-500" />{records.bestScore}</span>
            <button
              type="button"
              onClick={() => {
                const tmp = currentColor;
                setCurrentColor(nextColor);
                setNextColor(tmp);
                playSelect(muted);
              }}
              className="inline-flex items-center gap-1 rounded-lg border border-indigo-200 bg-indigo-50 px-2 py-1 text-[11px] text-indigo-800"
              aria-label={zh ? '換色' : 'Swap'}
            >
              <RefreshCw className="h-3 w-3" />
              {zh ? '換' : 'Swap'}
            </button>
            <button type="button" onClick={() => resetGame()} className="rounded-lg border border-sky-200 bg-sky-50 p-1 text-sky-800" aria-label={zh ? '重開' : 'Restart'}><RotateCcw className="h-3.5 w-3.5" /></button>
          </div>
        </div>
      </section>

      <div ref={arenaRef} className="relative flex min-h-0 flex-1 items-center justify-center overflow-hidden">
        <svg
          ref={svgRef}
          width={Math.round(ARENA_WIDTH * scale)}
          height={Math.round(ARENA_HEIGHT * scale)}
          viewBox={`0 0 ${ARENA_WIDTH} ${ARENA_HEIGHT}`}
          className="cursor-crosshair touch-none select-none rounded-3xl border-4 border-indigo-900 bg-slate-950 shadow-xl"
          onPointerDown={(e) => {
            e.currentTarget.setPointerCapture?.(e.pointerId);
            updateAimFromPointer(e.clientX, e.clientY);
          }}
          onPointerMove={(e) => updateAimFromPointer(e.clientX, e.clientY)}
          onPointerUp={(e) => {
            updateAimFromPointer(e.clientX, e.clientY);
            fireShot();
          }}
          data-testid="bubble-arena"
        >
          {/* Danger line */}
          <line x1="0" y1={DANGER_Y} x2={ARENA_WIDTH} y2={DANGER_Y} stroke="#f43f5e" strokeWidth="2" strokeDasharray="6 6" opacity="0.7" />
          {/* Aim ray */}
          {status === 'playing' ? (
            <path d={pathD} fill="none" stroke="rgba(226,232,240,0.65)" strokeWidth="2.5" strokeDasharray="6 6" />
          ) : null}
          {/* Bubbles */}
          {grid.map((row, r) =>
            row.map((color, c) => {
              if (color === null) return null;
              const { x, y } = bubbleCenter(r, c, parityOffset);
              const pal = BUBBLE_PALETTE[color];
              return (
                <g key={`${r}-${c}`}>
                  <circle cx={x} cy={y} r={BUBBLE_RADIUS - 1} fill={pal.fill} stroke={pal.stroke} strokeWidth="2.5" />
                  <BubbleIcon cx={x} cy={y} color={color} />
                </g>
              );
            }),
          )}
          {/* Next bubble preview */}
          <g transform={`translate(34, ${LAUNCHER_Y})`}>
            <circle cx="0" cy="0" r={13} fill={BUBBLE_PALETTE[nextColor].fill} stroke={BUBBLE_PALETTE[nextColor].stroke} strokeWidth="2" />
            <BubbleIcon cx={0} cy={0} color={nextColor} />
          </g>
          {/* Active shooter bubble */}
          <g transform={`translate(${LAUNCHER_X}, ${LAUNCHER_Y})`}>
            <circle cx="0" cy="0" r={BUBBLE_RADIUS - 1} fill={BUBBLE_PALETTE[currentColor].fill} stroke="#ffffff" strokeWidth="2.5" />
            <BubbleIcon cx={0} cy={0} color={currentColor} />
          </g>
        </svg>

        {status !== 'playing' ? (
          <div className="pointer-events-none absolute inset-0 z-20 flex items-center justify-center p-3">
            <div className="pointer-events-auto flex flex-wrap items-center gap-3 rounded-2xl border-2 border-amber-300 bg-amber-50/95 px-5 py-3 text-sm font-black shadow-xl">
              <Trophy className="h-5 w-5 text-amber-500" />
              <span>{status === 'won' ? (zh ? `全數消除！${score} 分` : `Cleared! ${score} pts`) : zh ? `泡泡觸底 · ${score} 分` : `Game Over · ${score} pts`}</span>
              <button type="button" onClick={() => resetGame()} className="rounded-xl border-2 border-indigo-800 bg-indigo-600 px-4 py-1 text-xs font-black text-white">{zh ? '再玩一局' : 'Play Again'}</button>
            </div>
          </div>
        ) : null}
      </div>
    </main>
  );
}
export default BubbleShooterGame;

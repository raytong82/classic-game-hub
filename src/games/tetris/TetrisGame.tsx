import { Suspense, lazy, useCallback, useEffect, useRef, useState } from 'react';
import confetti from 'canvas-confetti';
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ChevronDown,
  Pause,
  Play,
  RotateCcw,
  RotateCw,
  Square,
  Trophy,
  Wifi,
} from 'lucide-react';
import { playGameOver, playMatch, playSelect, playStageClear, unlockAudio } from '../../platform/audio';
import { useContainerSize } from '../../platform/layout/useContainerSize';
import { readRoomCodeFromUrl } from '../../platform/online/roomCode';
import { createSeededRng } from '../../platform/rng';
import type { GameShellProps } from '../../platform/types';
import {
  PIECE_COLORS,
  TETRIS_COLS,
  TETRIS_GRAVITY_MS,
  TETRIS_ROWS,
  applyHold,
  canPlacePiece,
  createInitialTetrisState,
  getGhostRow,
  getPieceCells,
  lockCurrentPiece,
  tryRotatePiece,
  type PieceType,
  type TetrisDifficulty,
  type TetrisState,
} from './engine/tetris';
import { readTetrisRecords, saveTetrisResult, type TetrisRecords } from './storage/records';

const TetrisOnlineView = lazy(() =>
  import('./online/TetrisOnlineView').then((m) => ({ default: m.TetrisOnlineView })),
);

function MiniPiece({ type }: { type: PieceType | null }) {
  if (!type) return <div className="h-7 w-10 rounded bg-slate-800/40" />;
  const col = PIECE_COLORS[type];
  const cells = getPieceCells(type, 0, 0, 0);
  const minR = Math.min(...cells.map((c) => c[0]));
  const maxR = Math.max(...cells.map((c) => c[0]));
  const minC = Math.min(...cells.map((c) => c[1]));
  const maxC = Math.max(...cells.map((c) => c[1]));
  const rows = maxR - minR + 1;
  const cols = maxC - minC + 1;
  const set = new Set(cells.map(([r, c]) => `${r - minR},${c - minC}`));
  return (
    <div
      className="grid gap-[1px]"
      style={{ gridTemplateColumns: `repeat(${cols}, 8px)`, gridTemplateRows: `repeat(${rows}, 8px)` }}
    >
      {Array.from({ length: rows }, (_, r) =>
        Array.from({ length: cols }, (_, c) => (
          <span
            key={`${r},${c}`}
            style={set.has(`${r},${c}`) ? { backgroundColor: col.fill, borderColor: col.border } : undefined}
            className={set.has(`${r},${c}`) ? 'h-2 w-2 rounded-[2px] border' : 'h-2 w-2'}
          />
        )),
      )}
    </div>
  );
}

import { clearSavedSession, readSavedSession, useGameSessionSave } from '../../platform/sessionSave';

interface SavedTetris {
  difficulty: TetrisDifficulty;
  state: TetrisState;
}

export function TetrisGame({ language, muted, isOnline = true }: GameShellProps) {
  const zh = language === 'zhTW';
  const [saved] = useState<SavedTetris | null>(() => readSavedSession<SavedTetris>('tetris'));
  const [onlineOpen, setOnlineOpen] = useState<boolean>(
    () => Boolean(readRoomCodeFromUrl()) && isOnline,
  );
  const [offlineWarn, setOfflineWarn] = useState(false);
  const [difficulty, setDifficulty] = useState<TetrisDifficulty>(() => saved?.difficulty ?? 'normal');
  const [paused, setPaused] = useState(false);
  const [records, setRecords] = useState<TetrisRecords>(() => readTetrisRecords());

  const rngRef = useRef<() => number>(createSeededRng(Date.now() & 0x7fffffff));
  const [state, setState] = useState<TetrisState>(() => saved?.state ?? createInitialTetrisState(rngRef.current));
  const savedRef = useRef(false);
  const gestureRef = useRef<{
    startX: number;
    startY: number;
    lastX: number;
    lastY: number;
    startTime: number;
    acted: boolean;
  } | null>(null);

  const { ref: arenaRef, size: arenaSize } = useContainerSize<HTMLDivElement>(320, 420);
  const sidePanelW = 68;
  const maxBoardW = Math.max(150, arenaSize.width - sidePanelW - 22);
  const maxBoardH = Math.max(240, arenaSize.height - 12);
  const cellPx = Math.max(12, Math.min(26, Math.floor(Math.min(maxBoardW / TETRIS_COLS, maxBoardH / TETRIS_ROWS))));
  const boardW = cellPx * TETRIS_COLS;
  const boardH = cellPx * TETRIS_ROWS;

  useGameSessionSave<SavedTetris>({
    gameId: 'tetris',
    canSave: !onlineOpen && !state.gameOver && (state.score > 0 || state.lines > 0 || state.board.some((r) => r.some(Boolean))),
    getSnapshot: () => ({ difficulty, state }),
  });

  useEffect(() => {
    if (state.gameOver) clearSavedSession('tetris');
  }, [state.gameOver]);

  const resetGame = useCallback((nextDiff: TetrisDifficulty = difficulty) => {
    clearSavedSession('tetris');
    setDifficulty(nextDiff);
    setPaused(false);
    savedRef.current = false;
    rngRef.current = createSeededRng((Date.now() ^ Math.floor(Math.random() * 1e9)) >>> 0 || 1);
    setState(createInitialTetrisState(rngRef.current));
  }, [difficulty]);

  useEffect(() => {
    if (!state.gameOver || savedRef.current || onlineOpen) return;
    savedRef.current = true;
    const prevBest = readTetrisRecords().bestScore;
    setRecords(saveTetrisResult(state.score, state.lines));
    if (state.score > prevBest && state.score > 0) {
      playStageClear(muted);
      try { void confetti({ particleCount: 70, spread: 60, origin: { y: 0.6 } }); } catch {}
    } else {
      playGameOver(muted);
    }
  }, [muted, onlineOpen, state.gameOver, state.lines, state.score]);

  const moveX = useCallback((dc: -1 | 1) => {
    setState((prev) => {
      if (prev.gameOver || paused) return prev;
      if (!canPlacePiece(prev.board, prev.current.type, prev.current.rot, prev.current.row, prev.current.col + dc)) {
        return prev;
      }
      return { ...prev, current: { ...prev.current, col: prev.current.col + dc } };
    });
  }, [paused]);

  const rotate = useCallback((dir: 1 | -1) => {
    setState((prev) => {
      if (prev.gameOver || paused) return prev;
      const rot = tryRotatePiece(prev.board, prev.current, dir);
      if (!rot) return prev;
      playSelect(muted);
      return { ...prev, current: rot };
    });
  }, [muted, paused]);

  const softDrop = useCallback(() => {
    setState((prev) => {
      if (prev.gameOver || paused) return prev;
      if (canPlacePiece(prev.board, prev.current.type, prev.current.rot, prev.current.row + 1, prev.current.col)) {
        return { ...prev, current: { ...prev.current, row: prev.current.row + 1 } };
      }
      const locked = lockCurrentPiece(prev, prev.current, rngRef.current);
      if (locked.lines > prev.lines) playMatch(Math.min(locked.combo, 6), muted);
      else playSelect(muted);
      return locked;
    });
  }, [muted, paused]);

  const hardDrop = useCallback(() => {
    unlockAudio();
    setState((prev) => {
      if (prev.gameOver || paused) return prev;
      const row = getGhostRow(prev.board, prev.current);
      const locked = lockCurrentPiece(prev, { ...prev.current, row }, rngRef.current);
      if (locked.lines > prev.lines) playMatch(Math.min(locked.combo, 6), muted);
      else playSelect(muted);
      return locked;
    });
  }, [muted, paused]);

  const holdPiece = useCallback(() => {
    unlockAudio();
    setState((prev) => {
      if (prev.gameOver || paused || prev.holdUsed) return prev;
      playSelect(muted);
      return applyHold(prev, rngRef.current);
    });
  }, [muted, paused]);

  // Gravity timer
  useEffect(() => {
    if (onlineOpen || paused || state.gameOver) return;
    const baseMs = TETRIS_GRAVITY_MS[difficulty];
    const interval = Math.max(110, baseMs - (state.level - 1) * 45);
    const id = window.setInterval(() => softDrop(), interval);
    return () => window.clearInterval(id);
  }, [difficulty, onlineOpen, paused, softDrop, state.gameOver, state.level]);

  // Keyboard controls
  useEffect(() => {
    if (onlineOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') { e.preventDefault(); moveX(-1); }
      else if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') { e.preventDefault(); moveX(1); }
      else if (e.key === 'ArrowDown' || e.key === 's' || e.key === 'S') { e.preventDefault(); softDrop(); }
      else if (e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W' || e.key === 'x' || e.key === 'X') { e.preventDefault(); rotate(1); }
      else if (e.key === 'z' || e.key === 'Z') { e.preventDefault(); rotate(-1); }
      else if (e.key === ' ') { e.preventDefault(); hardDrop(); }
      else if (e.key === 'c' || e.key === 'C' || e.key === 'Shift') { e.preventDefault(); holdPiece(); }
      else if (e.key === 'p' || e.key === 'P') { e.preventDefault(); setPaused((v) => !v); }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [hardDrop, holdPiece, moveX, onlineOpen, rotate, softDrop]);

  const activeCells = new Set(
    getPieceCells(state.current.type, state.current.rot, state.current.row, state.current.col).map(([r, c]) => `${r},${c}`),
  );
  const ghostRow = getGhostRow(state.board, state.current);
  const ghostCells = new Set(
    getPieceCells(state.current.type, state.current.rot, ghostRow, state.current.col).map(([r, c]) => `${r},${c}`),
  );

  return (
    <main className="mx-auto flex h-full min-h-0 w-full max-w-3xl flex-col gap-1.5 overflow-hidden px-2 py-1.5 sm:gap-2 sm:px-4 sm:py-2">
      <section className="shrink-0 rounded-2xl border border-cyan-200 bg-white/95 p-2 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-1.5">
          <div className="flex flex-wrap items-center gap-1">
            <button
              type="button"
              onClick={() => { setOnlineOpen(false); setOfflineWarn(false); }}
              className={`inline-flex items-center gap-1 rounded-xl border-2 px-2 py-1 text-xs font-extrabold ${!onlineOpen ? 'border-cyan-600 bg-cyan-600 text-white' : 'border-slate-200 bg-white text-slate-700'}`}
            >
              <Play className="h-3.5 w-3.5" />
              {zh ? '單機挑戰' : 'Solo'}
            </button>
            <button
              type="button"
              onClick={() => {
                if (!isOnline) { setOfflineWarn(true); return; }
                setOfflineWarn(false);
                setOnlineOpen(true);
              }}
              className={`inline-flex items-center gap-1 rounded-xl border-2 px-2 py-1 text-xs font-extrabold ${onlineOpen ? 'border-emerald-600 bg-emerald-600 text-white' : 'border-slate-200 bg-white text-slate-700'}`}
            >
              <Wifi className="h-3.5 w-3.5" />
              {zh ? '線上競速' : 'Online 2P'}
            </button>
            {!onlineOpen ? (
              (['easy', 'normal', 'hard'] as TetrisDifficulty[]).map((d) => (
                <button
                  key={d}
                  type="button"
                  onClick={() => resetGame(d)}
                  className={`rounded-lg px-2 py-0.5 text-[11px] font-bold ${difficulty === d ? 'bg-amber-400 text-amber-950' : 'bg-slate-100 text-slate-600'}`}
                >
                  {d === 'easy' ? (zh ? '簡' : 'E') : d === 'normal' ? (zh ? '普' : 'M') : zh ? '難' : 'H'}
                </button>
              ))
            ) : null}
          </div>

          {!onlineOpen ? (
            <div className="flex items-center gap-2 text-[11px] font-black text-slate-700 sm:text-xs">
              <span>{zh ? `分數 ${state.score}` : `Score ${state.score}`}</span>
              <span className="text-cyan-700">{zh ? `行 ${state.lines}` : `L ${state.lines}`}</span>
              <span className="hidden items-center gap-0.5 text-amber-700 sm:inline-flex">
                <Trophy className="h-3.5 w-3.5 text-amber-500" />
                {records.bestScore}
              </span>
              <button
                type="button"
                onClick={() => setPaused((v) => !v)}
                className="rounded-lg border border-slate-200 bg-slate-50 p-1 text-slate-700"
                aria-label={paused ? (zh ? '繼續' : 'Resume') : zh ? '暫停' : 'Pause'}
              >
                {paused ? <Play className="h-3.5 w-3.5" /> : <Pause className="h-3.5 w-3.5" />}
              </button>
              <button
                type="button"
                onClick={() => resetGame()}
                className="rounded-lg border border-cyan-200 bg-cyan-50 p-1 text-cyan-800"
                aria-label={zh ? '重開' : 'Restart'}
              >
                <RotateCcw className="h-3.5 w-3.5" />
              </button>
            </div>
          ) : null}
        </div>
        {offlineWarn ? (
          <div className="mt-1 rounded-xl border border-amber-200 bg-amber-50 px-2 py-1 text-xs font-bold text-amber-900">
            {zh ? '目前為離線模式，線上雙人需要網路。' : 'Offline — Online 2P requires internet.'}
          </div>
        ) : null}
      </section>

      {onlineOpen ? (
        <div className="min-h-0 flex-1 overflow-hidden">
          <Suspense fallback={<div className="rounded-2xl border bg-white p-8 text-center text-sm font-bold text-sky-700">{zh ? '載入線上競速模組中…' : 'Loading Online Race…'}</div>}>
            <TetrisOnlineView language={language} muted={muted} />
          </Suspense>
        </div>
      ) : (
        <div className="flex min-h-0 flex-1 flex-col gap-1.5 overflow-hidden">
          <div ref={arenaRef} className="relative flex min-h-0 flex-1 items-center justify-center gap-2 overflow-hidden">
            {/* Playfield */}
            <div
              className="relative overflow-hidden rounded-2xl border-4 border-slate-700 bg-slate-950 shadow-xl touch-none select-none"
              style={{ width: boardW + 8, height: boardH + 8, padding: 0 }}
              data-testid="tetris-board"
              onPointerDown={(e) => {
                e.currentTarget.setPointerCapture?.(e.pointerId);
                gestureRef.current = {
                  startX: e.clientX,
                  startY: e.clientY,
                  lastX: e.clientX,
                  lastY: e.clientY,
                  startTime: Date.now(),
                  acted: false,
                };
              }}
              onPointerMove={(e) => {
                const g = gestureRef.current;
                if (!g) return;
                const step = Math.max(18, cellPx);
                while (e.clientX - g.lastX >= step) { moveX(1); g.lastX += step; g.acted = true; }
                while (g.lastX - e.clientX >= step) { moveX(-1); g.lastX -= step; g.acted = true; }
                while (e.clientY - g.lastY >= step + 4) { softDrop(); g.lastY += step + 4; g.acted = true; }
              }}
              onPointerUp={(e) => {
                const g = gestureRef.current;
                gestureRef.current = null;
                if (!g) return;
                const dx = e.clientX - g.startX;
                const dy = e.clientY - g.startY;
                const dt = Date.now() - g.startTime;
                if (dy > 56 && dt < 230 && Math.abs(dx) < 40) { hardDrop(); return; }
                if (!g.acted && dy < -40 && Math.abs(dy) > Math.abs(dx) * 1.4) { holdPiece(); return; }
                if (!g.acted && Math.hypot(dx, dy) < 14) { rotate(1); }
              }}
              onPointerCancel={() => { gestureRef.current = null; }}
            >
              <div
                className="grid"
                style={{
                  gridTemplateColumns: `repeat(${TETRIS_COLS}, ${cellPx}px)`,
                  gridTemplateRows: `repeat(${TETRIS_ROWS}, ${cellPx}px)`,
                }}
                data-testid="tetris-board"
              >
                {state.board.map((row, r) =>
                  row.map((val, c) => {
                    const key = `${r},${c}`;
                    const isActive = activeCells.has(key);
                    const isGhost = !isActive && ghostCells.has(key);
                    const pieceType: PieceType | 0 = isActive ? state.current.type : val;
                    const color = pieceType ? PIECE_COLORS[pieceType] : null;
                    return (
                      <div
                        key={key}
                        style={{
                          width: cellPx,
                          height: cellPx,
                          backgroundColor: color
                            ? color.fill
                            : isGhost
                              ? 'rgba(148,163,184,0.18)'
                              : 'rgba(15,23,42,0.9)',
                          borderColor: color
                            ? color.border
                            : isGhost
                              ? PIECE_COLORS[state.current.type].light
                              : 'rgba(51,65,85,0.45)',
                        }}
                        className="border"
                      />
                    );
                  }),
                )}
              </div>

              {(paused || state.gameOver) ? (
                <div className="absolute inset-0 z-10 flex items-center justify-center bg-slate-950/75 p-2 text-center backdrop-blur-xs">
                  <div className="flex flex-col items-center gap-2 rounded-2xl border-2 border-cyan-400 bg-slate-900 px-4 py-3 text-white shadow-xl">
                    <span className="text-sm font-black">
                      {state.gameOver ? (zh ? '遊戲結束' : 'Game Over') : zh ? '暫停中' : 'Paused'}
                    </span>
                    <span className="text-xs font-bold text-cyan-200">
                      {zh ? `分數 ${state.score} · ${state.lines} 行` : `Score ${state.score} · ${state.lines} lines`}
                    </span>
                    <button
                      type="button"
                      onClick={() => (state.gameOver ? resetGame() : setPaused(false))}
                      className="rounded-xl border-2 border-cyan-300 bg-cyan-600 px-3 py-1 text-xs font-black text-white"
                    >
                      {state.gameOver ? (zh ? '再玩一局' : 'Play Again') : zh ? '繼續' : 'Resume'}
                    </button>
                  </div>
                </div>
              ) : null}
            </div>

            {/* Side info */}
            <div className="flex shrink-0 flex-col gap-2 rounded-2xl border border-slate-200 bg-white/95 p-2 shadow-sm" style={{ width: sidePanelW }}>
              <div className="flex flex-col items-center gap-1">
                <span className="text-[9px] font-black uppercase text-slate-500">HOLD</span>
                <div className="flex h-10 w-full items-center justify-center rounded-lg bg-slate-900 p-1">
                  <MiniPiece type={state.hold} />
                </div>
              </div>
              <div className="flex flex-col items-center gap-1">
                <span className="text-[9px] font-black uppercase text-slate-500">NEXT</span>
                <div className="flex flex-col items-center gap-1.5 rounded-lg bg-slate-900 p-1.5 w-full">
                  {state.next.slice(0, 3).map((t, i) => (
                    <MiniPiece key={i} type={t} />
                  ))}
                </div>
              </div>
              <div className="text-center text-[10px] font-black text-slate-600">
                LV {state.level}
              </div>
            </div>
          </div>

          {/* Mobile Touch Controls */}
          <div className="grid shrink-0 grid-cols-6 gap-1.5 px-1 pb-0.5 sm:mx-auto sm:w-full sm:max-w-md">
            <button type="button" onClick={() => { unlockAudio(); moveX(-1); }} className="flex h-10 items-center justify-center rounded-xl border-2 border-slate-300 bg-white text-slate-800 active:brightness-95" aria-label={zh ? '向左' : 'Left'}>
              <ArrowLeft className="h-5 w-5" />
            </button>
            <button type="button" onClick={() => { unlockAudio(); moveX(1); }} className="flex h-10 items-center justify-center rounded-xl border-2 border-slate-300 bg-white text-slate-800 active:brightness-95" aria-label={zh ? '向右' : 'Right'}>
              <ArrowRight className="h-5 w-5" />
            </button>
            <button type="button" onClick={() => { unlockAudio(); softDrop(); }} className="flex h-10 items-center justify-center rounded-xl border-2 border-slate-300 bg-white text-slate-800 active:brightness-95" aria-label={zh ? '緩降' : 'Soft Drop'}>
              <ChevronDown className="h-5 w-5" />
            </button>
            <button type="button" onClick={() => { unlockAudio(); rotate(1); }} className="flex h-10 items-center justify-center rounded-xl border-2 border-cyan-400 bg-cyan-50 text-cyan-900 active:brightness-95" aria-label={zh ? '旋轉' : 'Rotate'}>
              <RotateCw className="h-5 w-5" />
            </button>
            <button type="button" onClick={hardDrop} className="flex h-10 items-center justify-center rounded-xl border-2 border-amber-500 bg-amber-400 text-slate-950 active:brightness-95" aria-label={zh ? '直落' : 'Hard Drop'}>
              <ArrowDown className="h-5 w-5" />
            </button>
            <button type="button" onClick={holdPiece} disabled={state.holdUsed} className="flex h-10 items-center justify-center gap-0.5 rounded-xl border-2 border-violet-300 bg-violet-50 text-[10px] font-black text-violet-900 disabled:opacity-40 active:brightness-95" aria-label={zh ? '暫存' : 'Hold'}>
              <Square className="h-3 w-3" />
              H
            </button>
          </div>
        </div>
      )}
    </main>
  );
}
export default TetrisGame;

import { Suspense, lazy, useEffect, useMemo, useRef, useState } from 'react';
import confetti from 'canvas-confetti';
import { Bot, Lightbulb, RotateCcw, Trophy, Undo2, Users, Wifi } from 'lucide-react';
import { playGameOver, playMatch, playSelect, playStageClear, unlockAudio } from '../../platform/audio';
import { useContainerSize } from '../../platform/layout/useContainerSize';
import { readRoomCodeFromUrl } from '../../platform/online/roomCode';
import type { GameShellProps } from '../../platform/types';
import {
  applyDotsEdge,
  chooseDotsAiEdge,
  countDotsScores,
  createDotsBoxesState,
  getDotsBoxesWinner,
  type DotsBoxesDifficulty,
  type DotsBoxesState,
  type DotsBoxesVariant,
  type DotsEdge,
  type PlayerId,
} from './engine/dotsboxes';
import { readDotsBoxesRecords, saveDotsBoxesResult, type DotsBoxesRecords } from './storage/records';

const DotsBoxesOnlineView = lazy(() =>
  import('./online/DotsBoxesOnlineView').then((m) => ({ default: m.DotsBoxesOnlineView })),
);

export function DotsBoxesBoardSvg({
  state,
  side,
  disabled,
  hintEdge,
  onEdge,
  zh,
}: {
  state: DotsBoxesState;
  side: number;
  disabled: boolean;
  hintEdge?: DotsEdge | null;
  onEdge: (edge: DotsEdge) => void;
  zh: boolean;
}) {
  const s = state.size;
  const pad = 22;
  const step = (side - pad * 2) / s;

  return (
    <svg width={side} height={side} viewBox={`0 0 ${side} ${side}`} className="select-none rounded-3xl border-4 border-sky-200 bg-white shadow-xl" role="img" aria-label={zh ? '點格棋棋盤' : 'Dots and Boxes board'}>
      {/* Boxes */}
      {Array.from({ length: s }, (_, r) =>
        Array.from({ length: s }, (_, c) => {
          const b = state.boxes[r * s + c];
          if (b === 0) return null;
          const x = pad + c * step;
          const y = pad + r * step;
          return (
            <g key={`b-${r}-${c}`}>
              <rect x={x + 3} y={y + 3} width={step - 6} height={step - 6} rx={6} fill={b === 1 ? '#bae6fd' : '#fecdd3'} />
              <text x={x + step / 2} y={y + step / 2 + 6} textAnchor="middle" fontSize={Math.max(12, Math.floor(step * 0.36))} fontWeight="900" fill={b === 1 ? '#0369a1' : '#be123c'}>
                {b === 1 ? 'P1' : 'P2'}
              </text>
            </g>
          );
        }),
      )}
      {/* Horizontal edges */}
      {Array.from({ length: s + 1 }, (_, r) =>
        Array.from({ length: s }, (_, c) => {
          const val = state.h[r * s + c];
          const isHint = !val && hintEdge?.kind === 'h' && hintEdge.r === r && hintEdge.c === c;
          const x1 = pad + c * step;
          const y = pad + r * step;
          return (
            <g key={`h-${r}-${c}`}>
              <line
                x1={x1} y1={y} x2={x1 + step} y2={y}
                stroke={val === 1 ? '#0284c7' : val === 2 ? '#e11d48' : isHint ? '#f59e0b' : '#e2e8f0'}
                strokeWidth={val || isHint ? 6 : 4}
                strokeLinecap="round"
                strokeDasharray={val || isHint ? undefined : '4 6'}
              />
              {!val && !disabled ? (
                <rect
                  x={x1 + 6} y={y - 12} width={step - 12} height={24} fill="transparent" className="cursor-pointer"
                  data-testid={`dots-h-${r}-${c}`}
                  onClick={() => onEdge({ kind: 'h', r, c })}
                />
              ) : null}
            </g>
          );
        }),
      )}
      {/* Vertical edges */}
      {Array.from({ length: s }, (_, r) =>
        Array.from({ length: s + 1 }, (_, c) => {
          const val = state.v[r * (s + 1) + c];
          const isHint = !val && hintEdge?.kind === 'v' && hintEdge.r === r && hintEdge.c === c;
          const x = pad + c * step;
          const y1 = pad + r * step;
          return (
            <g key={`v-${r}-${c}`}>
              <line
                x1={x} y1={y1} x2={x} y2={y1 + step}
                stroke={val === 1 ? '#0284c7' : val === 2 ? '#e11d48' : isHint ? '#f59e0b' : '#e2e8f0'}
                strokeWidth={val || isHint ? 6 : 4}
                strokeLinecap="round"
                strokeDasharray={val || isHint ? undefined : '4 6'}
              />
              {!val && !disabled ? (
                <rect
                  x={x - 12} y={y1 + 6} width={24} height={step - 12} fill="transparent" className="cursor-pointer"
                  data-testid={`dots-v-${r}-${c}`}
                  onClick={() => onEdge({ kind: 'v', r, c })}
                />
              ) : null}
            </g>
          );
        }),
      )}
      {/* Dots */}
      {Array.from({ length: s + 1 }, (_, r) =>
        Array.from({ length: s + 1 }, (_, c) => (
          <circle key={`d-${r}-${c}`} cx={pad + c * step} cy={pad + r * step} r={5.5} fill="#0f172a" />
        )),
      )}
    </svg>
  );
}

import { clearSavedSession, readSavedSession, useGameSessionSave } from '../../platform/sessionSave';

interface SavedDotsBoxes {
  variant: DotsBoxesVariant;
  mode: 'ai' | 'local2p';
  difficulty: DotsBoxesDifficulty;
  state: DotsBoxesState;
  turn: PlayerId;
}

export function DotsBoxesGame({ language, muted, isOnline = true }: GameShellProps) {
  const zh = language === 'zhTW';
  const [saved] = useState<SavedDotsBoxes | null>(() => readSavedSession<SavedDotsBoxes>('dotsboxes'));
  const [variant, setVariant] = useState<DotsBoxesVariant>(() => saved?.variant ?? '4x4');
  const [mode, setMode] = useState<'ai' | 'local2p'>(() => saved?.mode ?? 'ai');
  const [onlineOpen, setOnlineOpen] = useState(() => Boolean(readRoomCodeFromUrl()) && isOnline);
  const [offlineWarn, setOfflineWarn] = useState(false);
  const [difficulty, setDifficulty] = useState<DotsBoxesDifficulty>(() => saved?.difficulty ?? 'normal');
  const [state, setState] = useState<DotsBoxesState>(() => saved?.state ?? createDotsBoxesState('4x4'));
  const [turn, setTurn] = useState<PlayerId>(() => saved?.turn ?? 1);
  const [history, setHistory] = useState<Array<{ state: DotsBoxesState; turn: PlayerId }>>([]);
  const [hintEdge, setHintEdge] = useState<DotsEdge | null>(null);
  const [records, setRecords] = useState<DotsBoxesRecords>(() => readDotsBoxesRecords());
  const recordedRef = useRef(false);
  const aiTimerRef = useRef<number | null>(null);

  const { ref: boardAreaRef, size: boardAreaSize } = useContainerSize<HTMLDivElement>(320, 320);
  const boardSide = Math.max(220, Math.min(440, boardAreaSize.width - 12, boardAreaSize.height - 12));

  const winner = useMemo(() => getDotsBoxesWinner(state), [state]);
  const scores = useMemo(() => countDotsScores(state), [state]);
  const isAiThinking = !onlineOpen && mode === 'ai' && !winner && turn === 2;

  useGameSessionSave<SavedDotsBoxes>({
    gameId: 'dotsboxes',
    canSave: !onlineOpen && !winner && (history.length > 0 || state.h.some(Boolean) || state.v.some(Boolean)),
    getSnapshot: () => ({ variant, mode, difficulty, state, turn }),
  });

  useEffect(() => {
    if (winner) clearSavedSession('dotsboxes');
  }, [winner]);

  useEffect(() => () => { if (aiTimerRef.current !== null) window.clearTimeout(aiTimerRef.current); }, []);

  const resetGame = (nextVar: DotsBoxesVariant = variant, nextMode = mode, nextDiff = difficulty) => {
    clearSavedSession('dotsboxes');
    if (aiTimerRef.current !== null) window.clearTimeout(aiTimerRef.current);
    setVariant(nextVar); setMode(nextMode); setDifficulty(nextDiff);
    setState(createDotsBoxesState(nextVar)); setTurn(1); setHistory([]); setHintEdge(null); recordedRef.current = false;
  };

  useEffect(() => {
    if (!winner || recordedRef.current) return;
    recordedRef.current = true;
    if (mode === 'local2p') { setRecords(saveDotsBoxesResult('local2p')); playStageClear(muted); }
    else if (winner === 'draw') { setRecords(saveDotsBoxesResult('draw')); }
    else if (winner === 1) {
      setRecords(saveDotsBoxesResult('win')); playStageClear(muted);
      try { void confetti({ particleCount: 70, spread: 60, origin: { y: 0.6 } }); } catch {}
    } else { setRecords(saveDotsBoxesResult('loss')); playGameOver(muted); }
  }, [mode, muted, winner]);

  useEffect(() => {
    if (!isAiThinking) return;
    aiTimerRef.current = window.setTimeout(() => {
      const edge = chooseDotsAiEdge(state, difficulty);
      if (!edge) return;
      const res = applyDotsEdge(state, edge, 2);
      if (!res) return;
      setState(res.state);
      if (res.completed > 0) { playMatch(res.completed, muted); }
      else { playSelect(muted); setTurn(1); }
    }, 300);
    return () => { if (aiTimerRef.current !== null) window.clearTimeout(aiTimerRef.current); };
  }, [difficulty, isAiThinking, muted, state]);

  const handleEdge = (edge: DotsEdge) => {
    if (winner || isAiThinking) return;
    unlockAudio();
    const res = applyDotsEdge(state, edge, turn);
    if (!res) return;
    setHistory((prev) => [...prev.slice(-24), { state, turn }]);
    setHintEdge(null);
    setState(res.state);
    if (res.completed > 0) playMatch(res.completed, muted);
    else { playSelect(muted); setTurn(turn === 1 ? 2 : 1); }
  };

  const handleUndo = () => {
    if (history.length === 0 || isAiThinking) return;
    if (aiTimerRef.current !== null) window.clearTimeout(aiTimerRef.current);
    const last = history[history.length - 1];
    setHistory((prev) => prev.slice(0, -1));
    setState(last.state);
    setTurn(last.turn);
    setHintEdge(null);
    recordedRef.current = false;
    playSelect(muted);
  };

  const handleHint = () => {
    if (winner || isAiThinking) return;
    unlockAudio();
    const best = chooseDotsAiEdge(state, 'hard');
    setHintEdge(best);
    playSelect(muted);
  };

  return (
    <main className="mx-auto flex h-full min-h-0 w-full max-w-3xl flex-col gap-1.5 overflow-hidden px-2 py-1.5 sm:gap-2 sm:px-4 sm:py-2">
      <section className="shrink-0 rounded-2xl border border-sky-200 bg-white/95 p-2 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-1.5">
          <div className="flex flex-wrap items-center gap-1">
            <button type="button" onClick={() => { setOnlineOpen(false); resetGame(variant, 'ai', difficulty); }} className={`inline-flex items-center gap-1 rounded-xl border-2 px-2 py-1 text-xs font-extrabold ${!onlineOpen && mode === 'ai' ? 'border-sky-600 bg-sky-600 text-white' : 'border-slate-200 bg-white text-slate-700'}`}><Bot className="h-3.5 w-3.5" />{zh ? '人機' : 'vs AI'}</button>
            <button type="button" onClick={() => { setOnlineOpen(false); resetGame(variant, 'local2p', difficulty); }} className={`inline-flex items-center gap-1 rounded-xl border-2 px-2 py-1 text-xs font-extrabold ${!onlineOpen && mode === 'local2p' ? 'border-sky-600 bg-sky-600 text-white' : 'border-slate-200 bg-white text-slate-700'}`}><Users className="h-3.5 w-3.5" />{zh ? '本機 2P' : 'Local 2P'}</button>
            <button type="button" onClick={() => { if (!isOnline) { setOfflineWarn(true); return; } setOfflineWarn(false); setOnlineOpen(true); }} className={`inline-flex items-center gap-1 rounded-xl border-2 px-2 py-1 text-xs font-extrabold ${onlineOpen ? 'border-emerald-600 bg-emerald-600 text-white' : 'border-slate-200 bg-white text-slate-700'}`}><Wifi className="h-3.5 w-3.5" />{zh ? '線上 2P' : 'Online 2P'}</button>
            {!onlineOpen ? (
              <>
                {(['4x4', '5x5'] as DotsBoxesVariant[]).map((v) => (
                  <button key={v} type="button" onClick={() => resetGame(v, mode, difficulty)} className={`rounded-lg px-2 py-0.5 text-[11px] font-bold ${variant === v ? 'bg-indigo-600 text-white' : 'bg-slate-100 text-slate-600'}`}>{v}</button>
                ))}
                {mode === 'ai' ? (['easy', 'normal', 'hard'] as DotsBoxesDifficulty[]).map((d) => (
                  <button key={d} type="button" onClick={() => resetGame(variant, 'ai', d)} className={`rounded-lg px-2 py-0.5 text-[11px] font-bold ${difficulty === d ? 'bg-amber-400 text-amber-950' : 'bg-slate-100 text-slate-600'}`}>
                    {d === 'easy' ? (zh ? '簡' : 'E') : d === 'normal' ? (zh ? '普' : 'M') : zh ? '難' : 'H'}
                  </button>
                )) : null}
              </>
            ) : null}
          </div>
          {!onlineOpen ? (
            <div className="flex items-center gap-1.5 text-xs font-black">
              <span className="text-sky-700">P1 {scores.p1}</span>
              <span className="text-rose-600">P2 {scores.p2}</span>
              <span className="hidden items-center gap-0.5 text-amber-700 sm:inline-flex"><Trophy className="h-3.5 w-3.5 text-amber-500" />{records.aiWins}</span>
              <button type="button" disabled={history.length === 0 || isAiThinking} onClick={handleUndo} className="rounded-lg border border-slate-200 bg-slate-50 p-1 text-slate-700 disabled:opacity-40" aria-label={zh ? '悔棋' : 'Undo'}><Undo2 className="h-3.5 w-3.5" /></button>
              <button type="button" disabled={Boolean(winner) || isAiThinking} onClick={handleHint} className="rounded-lg border border-amber-200 bg-amber-50 p-1 text-amber-700 disabled:opacity-40" aria-label={zh ? '提示' : 'Hint'}><Lightbulb className="h-3.5 w-3.5" /></button>
              <button type="button" onClick={() => resetGame()} className="rounded-lg border border-sky-200 bg-sky-50 p-1 text-sky-800" aria-label={zh ? '重開' : 'Restart'}><RotateCcw className="h-3.5 w-3.5" /></button>
            </div>
          ) : null}
        </div>
        {offlineWarn ? <div className="mt-1 rounded-xl border border-amber-200 bg-amber-50 px-2 py-1 text-xs font-bold text-amber-900">{zh ? '離線模式下無法使用線上雙人。' : 'Online 2P requires internet.'}</div> : null}
      </section>

      {onlineOpen ? (
        <div className="min-h-0 flex-1 overflow-hidden">
          <Suspense fallback={<div className="rounded-2xl border bg-white p-8 text-center text-sm font-bold text-sky-700">{zh ? '載入線上對戰中…' : 'Loading Online 2P…'}</div>}>
            <DotsBoxesOnlineView language={language} muted={muted} initialVariant={variant} />
          </Suspense>
        </div>
      ) : (
        <div ref={boardAreaRef} className="relative flex min-h-0 flex-1 items-center justify-center overflow-hidden">
          <DotsBoxesBoardSvg state={state} side={boardSide} disabled={Boolean(winner) || isAiThinking} hintEdge={hintEdge} onEdge={handleEdge} zh={zh} />
          {winner ? (
            <div className="pointer-events-none absolute inset-0 z-20 flex items-center justify-center p-3">
              <div className="pointer-events-auto flex flex-wrap items-center gap-3 rounded-2xl border-2 border-amber-300 bg-amber-50/95 px-5 py-3 shadow-xl">
                <Trophy className="h-5 w-5 text-amber-500" />
                <span className="text-base font-black text-amber-950">
                  {winner === 'draw' ? (zh ? '平手！' : 'Draw!') : winner === 1 ? (zh ? 'P1 獲勝！' : 'P1 Wins!') : zh ? 'P2 獲勝！' : 'P2 Wins!'} ({scores.p1} : {scores.p2})
                </span>
                <button type="button" onClick={() => resetGame()} className="rounded-xl border-2 border-sky-800 bg-sky-600 px-4 py-1 text-sm font-black text-white">{zh ? '再戰' : 'Again'}</button>
              </div>
            </div>
          ) : null}
        </div>
      )}
    </main>
  );
}
export default DotsBoxesGame;

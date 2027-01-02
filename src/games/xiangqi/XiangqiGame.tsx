import { Suspense, lazy, useEffect, useMemo, useRef, useState } from 'react';
import confetti from 'canvas-confetti';
import { Bot, Lightbulb, RotateCcw, Trophy, Undo2, Users, Wifi } from 'lucide-react';
import { playGameOver, playMatch, playSelect, playStageClear, unlockAudio } from '../../platform/audio';
import { useContainerSize } from '../../platform/layout/useContainerSize';
import { readRoomCodeFromUrl } from '../../platform/online/roomCode';
import type { GameShellProps } from '../../platform/types';
import {
  XIANGQI_LABELS,
  applyXiangqiMove,
  chooseXiangqiAiMove,
  createXiangqiState,
  getLegalXiangqiMoves,
  getXiangqiWinner,
  isXiangqiInCheck,
  type XiangqiDifficulty,
  type XiangqiMove,
  type XiangqiState,
} from './engine/xiangqi';
import { readXiangqiRecords, saveXiangqiResult, type XiangqiRecords } from './storage/records';

const XiangqiOnlineView = lazy(() =>
  import('./online/XiangqiOnlineView').then((m) => ({ default: m.XiangqiOnlineView })),
);

export function XiangqiBoardSvg({
  state,
  maxW,
  maxH,
  flipped,
  selectedSq,
  targetSet,
  hintMove,
  lastMove,
  disabled,
  onSquareClick,
  zh,
}: {
  state: XiangqiState;
  maxW: number;
  maxH: number;
  flipped?: boolean;
  selectedSq: number | null;
  targetSet: Set<number>;
  hintMove?: XiangqiMove | null;
  lastMove?: XiangqiMove | null;
  disabled: boolean;
  onSquareClick: (sq: number) => void;
  zh: boolean;
}) {
  const step = Math.max(24, Math.min(50, Math.floor(Math.min((maxW - 16) / 9, (maxH - 16) / 10))));
  const pad = Math.round(step * 0.58);
  const w = pad * 2 + step * 8;
  const h = pad * 2 + step * 9;
  const pieceR = Math.round(step * 0.44);

  const toXY = (sq: number) => {
    const r = Math.floor(sq / 9);
    const c = sq % 9;
    const dr = flipped ? 9 - r : r;
    const dc = flipped ? 8 - c : c;
    return { x: pad + dc * step, y: pad + dr * step };
  };

  return (
    <svg
      width={w}
      height={h}
      viewBox={`0 0 ${w} ${h}`}
      className="select-none rounded-2xl border-4 border-amber-900 bg-amber-100 shadow-xl"
      role="img"
      aria-label={zh ? '中國象棋棋盤' : 'Xiangqi board'}
    >
      <rect x={pad} y={pad} width={step * 8} height={step * 9} fill="#fef3c7" stroke="#78350f" strokeWidth="2.5" />
      {/* Horizontal lines */}
      {Array.from({ length: 10 }, (_, r) => (
        <line key={`hr-${r}`} x1={pad} y1={pad + r * step} x2={pad + step * 8} y2={pad + r * step} stroke="#92400e" strokeWidth="1.3" />
      ))}
      {/* Vertical lines (split by river) */}
      {Array.from({ length: 9 }, (_, c) => (
        <g key={`vc-${c}`}>
          <line x1={pad + c * step} y1={pad} x2={pad + c * step} y2={pad + step * 4} stroke="#92400e" strokeWidth="1.3" />
          <line x1={pad + c * step} y1={pad + step * 5} x2={pad + c * step} y2={pad + step * 9} stroke="#92400e" strokeWidth="1.3" />
        </g>
      ))}
      {/* Palaces */}
      <line x1={pad + 3 * step} y1={pad} x2={pad + 5 * step} y2={pad + 2 * step} stroke="#92400e" strokeWidth="1.3" />
      <line x1={pad + 5 * step} y1={pad} x2={pad + 3 * step} y2={pad + 2 * step} stroke="#92400e" strokeWidth="1.3" />
      <line x1={pad + 3 * step} y1={pad + 7 * step} x2={pad + 5 * step} y2={pad + 9 * step} stroke="#92400e" strokeWidth="1.3" />
      <line x1={pad + 5 * step} y1={pad + 7 * step} x2={pad + 3 * step} y2={pad + 9 * step} stroke="#92400e" strokeWidth="1.3" />
      {/* River text */}
      <text x={pad + step * 2} y={pad + step * 4.65} textAnchor="middle" fontSize={Math.max(12, Math.floor(step * 0.42))} fontWeight="900" fill="#92400e" opacity="0.65">楚 河</text>
      <text x={pad + step * 6} y={pad + step * 4.65} textAnchor="middle" fontSize={Math.max(12, Math.floor(step * 0.42))} fontWeight="900" fill="#92400e" opacity="0.65">漢 界</text>

      {/* Intersections & Pieces */}
      {state.board.map((p, sq) => {
        const { x, y } = toXY(sq);
        const isSel = selectedSq === sq;
        const isTarget = targetSet.has(sq);
        const isHint = hintMove && (hintMove.from === sq || hintMove.to === sq);
        const isLast = lastMove && (lastMove.from === sq || lastMove.to === sq);

        return (
          <g key={sq} className={disabled ? undefined : 'cursor-pointer'} onClick={() => { if (!disabled) onSquareClick(sq); }} data-testid={`xq-sq-${sq}`}>
            {isLast ? <circle cx={x} cy={y} r={pieceR + 2} fill="none" stroke="#84cc16" strokeWidth="2.5" /> : null}
            {isHint ? <circle cx={x} cy={y} r={pieceR + 2} fill="none" stroke="#f59e0b" strokeWidth="3" /> : null}
            {p ? (
              <>
                <circle
                  cx={x}
                  cy={y}
                  r={pieceR}
                  fill={isSel ? '#bae6fd' : '#fffbeb'}
                  stroke={isSel ? '#0284c7' : p.color === 'r' ? '#be123c' : '#0f172a'}
                  strokeWidth={isSel ? 3 : 2.2}
                />
                <circle cx={x} cy={y} r={pieceR - 3} fill="none" stroke={p.color === 'r' ? '#fda4af' : '#94a3b8'} strokeWidth="1" />
                <text
                  x={x}
                  y={y + Math.round(pieceR * 0.36)}
                  textAnchor="middle"
                  fontSize={Math.max(12, Math.floor(pieceR * 1.1))}
                  fontWeight="900"
                  fill={p.color === 'r' ? '#be123c' : '#0f172a'}
                >
                  {XIANGQI_LABELS[p.color][p.kind]}
                </text>
              </>
            ) : (
              <circle cx={x} cy={y} r={pieceR} fill="transparent" />
            )}
            {isTarget ? (
              <circle
                cx={x}
                cy={y}
                r={p ? pieceR + 2 : Math.max(5, Math.floor(step * 0.18))}
                fill={p ? 'none' : '#10b981'}
                stroke={p ? '#10b981' : 'none'}
                strokeWidth={p ? 3 : 0}
                opacity="0.9"
              />
            ) : null}
          </g>
        );
      })}
    </svg>
  );
}

import { clearSavedSession, readSavedSession, useGameSessionSave } from '../../platform/sessionSave';

interface SavedXiangqi {
  mode: 'ai' | 'local2p';
  difficulty: XiangqiDifficulty;
  state: XiangqiState;
}

export function XiangqiGame({ language, muted, isOnline = true }: GameShellProps) {
  const zh = language === 'zhTW';
  const [saved] = useState<SavedXiangqi | null>(() => readSavedSession<SavedXiangqi>('xiangqi'));
  const [mode, setMode] = useState<'ai' | 'local2p'>(() => saved?.mode ?? 'ai');
  const [onlineOpen, setOnlineOpen] = useState(() => Boolean(readRoomCodeFromUrl()) && isOnline);
  const [offlineWarn, setOfflineWarn] = useState(false);
  const [difficulty, setDifficulty] = useState<XiangqiDifficulty>(() => saved?.difficulty ?? 'normal');
  const [state, setState] = useState<XiangqiState>(() => saved?.state ?? createXiangqiState());
  const [history, setHistory] = useState<XiangqiState[]>([]);
  const [selectedSq, setSelectedSq] = useState<number | null>(null);
  const [hintMove, setHintMove] = useState<XiangqiMove | null>(null);
  const [lastMove, setLastMove] = useState<XiangqiMove | null>(null);
  const [records, setRecords] = useState<XiangqiRecords>(() => readXiangqiRecords());
  const recordedRef = useRef(false);
  const aiTimerRef = useRef<number | null>(null);

  const { ref: boardAreaRef, size: boardAreaSize } = useContainerSize<HTMLDivElement>(320, 420);

  const winner = useMemo(() => getXiangqiWinner(state), [state]);
  const legalMoves = useMemo(() => (winner ? [] : getLegalXiangqiMoves(state)), [state, winner]);
  const targetSet = useMemo(() => {
    if (selectedSq === null) return new Set<number>();
    return new Set(legalMoves.filter((m) => m.from === selectedSq).map((m) => m.to));
  }, [legalMoves, selectedSq]);

  const isAiThinking = !onlineOpen && mode === 'ai' && !winner && state.turn === 'b';

  useGameSessionSave<SavedXiangqi>({
    gameId: 'xiangqi',
    canSave: !onlineOpen && !winner && (history.length > 0 || state.turn === 'b'),
    getSnapshot: () => ({ mode, difficulty, state }),
  });

  useEffect(() => {
    if (winner) clearSavedSession('xiangqi');
  }, [winner]);

  useEffect(() => () => { if (aiTimerRef.current !== null) window.clearTimeout(aiTimerRef.current); }, []);

  const resetGame = (nextMode = mode, nextDiff = difficulty) => {
    clearSavedSession('xiangqi');
    if (aiTimerRef.current !== null) window.clearTimeout(aiTimerRef.current);
    setMode(nextMode); setDifficulty(nextDiff);
    setState(createXiangqiState()); setHistory([]); setSelectedSq(null); setHintMove(null); setLastMove(null);
    recordedRef.current = false;
  };

  useEffect(() => {
    if (!winner || recordedRef.current) return;
    recordedRef.current = true;
    if (mode === 'local2p') { setRecords(saveXiangqiResult('local2p')); playStageClear(muted); }
    else if (winner === 'draw') setRecords(saveXiangqiResult('draw'));
    else if (winner === 'r') {
      setRecords(saveXiangqiResult('win')); playStageClear(muted);
      try { void confetti({ particleCount: 75, spread: 65, origin: { y: 0.6 } }); } catch {}
    } else { setRecords(saveXiangqiResult('loss')); playGameOver(muted); }
  }, [mode, muted, winner]);

  useEffect(() => {
    if (!isAiThinking) return;
    aiTimerRef.current = window.setTimeout(() => {
      const move = chooseXiangqiAiMove(state, difficulty);
      if (!move) return;
      const next = applyXiangqiMove(state, move);
      if (!next) return;
      if (state.board[move.to]) playMatch(2, muted);
      else playSelect(muted);
      setState(next); setLastMove(move); setHintMove(null);
    }, 320);
    return () => { if (aiTimerRef.current !== null) window.clearTimeout(aiTimerRef.current); };
  }, [difficulty, isAiThinking, muted, state]);

  const handleSquareClick = (sq: number) => {
    if (winner || isAiThinking) return;
    unlockAudio();
    if (selectedSq !== null && targetSet.has(sq)) {
      const next = applyXiangqiMove(state, { from: selectedSq, to: sq });
      if (next) {
        setHistory((prev) => [...prev.slice(-30), state]);
        if (state.board[sq]) playMatch(2, muted);
        else playSelect(muted);
        setState(next); setLastMove({ from: selectedSq, to: sq }); setSelectedSq(null); setHintMove(null);
        return;
      }
    }
    const p = state.board[sq];
    if (p && p.color === state.turn) { playSelect(muted); setSelectedSq(selectedSq === sq ? null : sq); }
    else setSelectedSq(null);
  };

  const handleUndo = () => {
    if (history.length === 0 || isAiThinking) return;
    const last = history[history.length - 1];
    setHistory((prev) => prev.slice(0, -1));
    setState(last); setSelectedSq(null); setHintMove(null); recordedRef.current = false;
    playSelect(muted);
  };

  const handleHint = () => {
    if (winner || isAiThinking) return;
    unlockAudio();
    setHintMove(chooseXiangqiAiMove(state, 'normal'));
    playSelect(muted);
  };

  const inCheck = !winner && isXiangqiInCheck(state.board, state.turn);

  return (
    <main className="mx-auto flex h-full min-h-0 w-full max-w-3xl flex-col gap-1.5 overflow-hidden px-2 py-1.5 sm:gap-2 sm:px-4 sm:py-2">
      <section className="shrink-0 rounded-2xl border border-amber-200 bg-white/95 p-2 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-1.5">
          <div className="flex flex-wrap items-center gap-1">
            <button type="button" onClick={() => { setOnlineOpen(false); resetGame('ai', difficulty); }} className={`inline-flex items-center gap-1 rounded-xl border-2 px-2 py-1 text-xs font-extrabold ${!onlineOpen && mode === 'ai' ? 'border-rose-700 bg-rose-700 text-white' : 'border-slate-200 bg-white text-slate-700'}`}><Bot className="h-3.5 w-3.5" />{zh ? '人機' : 'vs AI'}</button>
            <button type="button" onClick={() => { setOnlineOpen(false); resetGame('local2p', difficulty); }} className={`inline-flex items-center gap-1 rounded-xl border-2 px-2 py-1 text-xs font-extrabold ${!onlineOpen && mode === 'local2p' ? 'border-rose-700 bg-rose-700 text-white' : 'border-slate-200 bg-white text-slate-700'}`}><Users className="h-3.5 w-3.5" />{zh ? '本機 2P' : 'Local 2P'}</button>
            <button type="button" onClick={() => { if (!isOnline) { setOfflineWarn(true); return; } setOfflineWarn(false); setOnlineOpen(true); }} className={`inline-flex items-center gap-1 rounded-xl border-2 px-2 py-1 text-xs font-extrabold ${onlineOpen ? 'border-emerald-600 bg-emerald-600 text-white' : 'border-slate-200 bg-white text-slate-700'}`}><Wifi className="h-3.5 w-3.5" />{zh ? '線上 2P' : 'Online 2P'}</button>
            {!onlineOpen && mode === 'ai' ? (['easy', 'normal', 'hard'] as XiangqiDifficulty[]).map((d) => (
              <button key={d} type="button" onClick={() => resetGame('ai', d)} className={`rounded-lg px-2 py-0.5 text-[11px] font-bold ${difficulty === d ? 'bg-amber-400 text-amber-950' : 'bg-slate-100 text-slate-600'}`}>
                {d === 'easy' ? (zh ? '簡' : 'E') : d === 'normal' ? (zh ? '普' : 'M') : zh ? '難' : 'H'}
              </button>
            )) : null}
          </div>
          {!onlineOpen ? (
            <div className="flex items-center gap-1.5 text-xs font-black">
              <span className={`rounded-lg px-2 py-0.5 ${inCheck ? 'bg-rose-100 text-rose-700' : state.turn === 'r' ? 'bg-rose-50 text-rose-800' : 'bg-slate-100 text-slate-800'}`}>
                {state.turn === 'r' ? (zh ? '紅方' : 'Red') : zh ? '黑方' : 'Black'}
                {inCheck ? (zh ? ' · 將軍！' : ' · Check!') : ''}
              </span>
              <span className="hidden items-center gap-0.5 text-amber-700 sm:inline-flex"><Trophy className="h-3.5 w-3.5 text-amber-500" />{records.aiWins}</span>
              <button type="button" disabled={history.length === 0 || isAiThinking} onClick={handleUndo} className="rounded-lg border border-slate-200 bg-slate-50 p-1 text-slate-700 disabled:opacity-40" aria-label={zh ? '悔棋' : 'Undo'}><Undo2 className="h-3.5 w-3.5" /></button>
              <button type="button" disabled={Boolean(winner) || isAiThinking} onClick={handleHint} className="rounded-lg border border-amber-200 bg-amber-50 p-1 text-amber-700 disabled:opacity-40" aria-label={zh ? '提示' : 'Hint'}><Lightbulb className="h-3.5 w-3.5" /></button>
              <button type="button" onClick={() => resetGame()} className="rounded-lg border border-amber-200 bg-amber-50 p-1 text-amber-900" aria-label={zh ? '重開' : 'Restart'}><RotateCcw className="h-3.5 w-3.5" /></button>
            </div>
          ) : null}
        </div>
        {offlineWarn ? <div className="mt-1 rounded-xl border border-amber-200 bg-amber-50 px-2 py-1 text-xs font-bold text-amber-900">{zh ? '離線模式下無法使用線上雙人。' : 'Online 2P requires internet.'}</div> : null}
      </section>

      {onlineOpen ? (
        <div className="min-h-0 flex-1 overflow-hidden">
          <Suspense fallback={<div className="rounded-2xl border bg-white p-8 text-center text-sm font-bold text-rose-700">{zh ? '載入線上對戰中…' : 'Loading Online 2P…'}</div>}>
            <XiangqiOnlineView language={language} muted={muted} />
          </Suspense>
        </div>
      ) : (
        <div ref={boardAreaRef} className="relative flex min-h-0 flex-1 items-center justify-center overflow-hidden">
          <XiangqiBoardSvg
            state={state}
            maxW={boardAreaSize.width}
            maxH={boardAreaSize.height}
            selectedSq={selectedSq}
            targetSet={targetSet}
            hintMove={hintMove}
            lastMove={lastMove}
            disabled={Boolean(winner) || isAiThinking}
            onSquareClick={handleSquareClick}
            zh={zh}
          />
          {winner ? (
            <div className="pointer-events-none absolute inset-0 z-20 flex items-center justify-center p-3">
              <div className="pointer-events-auto flex items-center gap-3 rounded-2xl border-2 border-amber-300 bg-amber-50/95 px-5 py-3 shadow-xl">
                <Trophy className="h-5 w-5 text-amber-500" />
                <span className="text-base font-black text-amber-950">
                  {winner === 'draw' ? (zh ? '和局！' : 'Draw!') : winner === 'r' ? (zh ? '紅方勝出！' : 'Red Wins!') : zh ? '黑方勝出！' : 'Black Wins!'}
                </span>
                <button type="button" onClick={() => resetGame()} className="rounded-xl border-2 border-rose-800 bg-rose-700 px-4 py-1 text-sm font-black text-white">{zh ? '再戰' : 'Again'}</button>
              </div>
            </div>
          ) : null}
        </div>
      )}
    </main>
  );
}
export default XiangqiGame;

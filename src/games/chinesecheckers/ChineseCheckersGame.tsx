import { Suspense, lazy, useEffect, useMemo, useRef, useState } from 'react';
import confetti from 'canvas-confetti';
import { Bot, Lightbulb, RotateCcw, Trophy, Undo2, Users, Wifi } from 'lucide-react';
import { playGameOver, playMatch, playSelect, playStageClear, unlockAudio } from '../../platform/audio';
import { useContainerSize } from '../../platform/layout/useContainerSize';
import { readRoomCodeFromUrl } from '../../platform/online/roomCode';
import type { GameShellProps } from '../../platform/types';
import {
  CC_HOLES,
  P1_HOME_INDICES,
  P2_HOME_INDICES,
  applyCcMove,
  chooseCcAiMove,
  createCcState,
  getCcLegalTargetsFrom,
  getCcWinner,
  type CcDifficulty,
  type CcMove,
  type CcState,
} from './engine/chinesecheckers';
import { readCcRecords, saveCcResult, type CcRecords } from './storage/records';

const ChineseCheckersOnlineView = lazy(() =>
  import('./online/ChineseCheckersOnlineView').then((m) => ({ default: m.ChineseCheckersOnlineView })),
);

const P1_HOME_SET = new Set(P1_HOME_INDICES);
const P2_HOME_SET = new Set(P2_HOME_INDICES);

export function ChineseCheckersBoardSvg({
  state,
  side,
  flipped,
  selectedIdx,
  targetSet,
  hintMove,
  disabled,
  onHoleClick,
  zh,
}: {
  state: CcState;
  side: number;
  flipped?: boolean;
  selectedIdx: number | null;
  targetSet: Set<number>;
  hintMove?: CcMove | null;
  disabled: boolean;
  onHoleClick: (idx: number) => void;
  zh: boolean;
}) {
  return (
    <svg
      width={side}
      height={side}
      viewBox="-195 -205 390 410"
      className="select-none rounded-3xl border-4 border-amber-300 bg-amber-50 shadow-xl"
      role="img"
      aria-label={zh ? '中國跳棋棋盤' : 'Chinese Checkers board'}
    >
      {/* Subtle 6-point star backdrop */}
      <polygon points="0,-196 168,98 -168,98" fill="#fef3c7" stroke="#d97706" strokeWidth="2.5" opacity="0.7" />
      <polygon points="0,196 -168,-98 168,-98" fill="#fef3c7" stroke="#d97706" strokeWidth="2.5" opacity="0.7" />

      {CC_HOLES.map((h) => {
        const cx = flipped ? -h.px : h.px;
        const cy = flipped ? -h.py : h.py;
        const val = state.board[h.idx];
        const isSel = selectedIdx === h.idx;
        const isTarget = targetSet.has(h.idx);
        const isHint = hintMove && (hintMove.from === h.idx || hintMove.to === h.idx);
        const inP1Home = P1_HOME_SET.has(h.idx);
        const inP2Home = P2_HOME_SET.has(h.idx);

        const holeFill = inP1Home ? '#ffe4e6' : inP2Home ? '#dbeafe' : '#fde68a';
        return (
          <g
            key={h.idx}
            data-testid={`cc-hole-${h.idx}`}
            className={disabled ? undefined : 'cursor-pointer'}
            onClick={() => { if (!disabled) onHoleClick(h.idx); }}
          >
            <circle
              cx={cx}
              cy={cy}
              r={10.5}
              fill={holeFill}
              stroke={isHint ? '#f59e0b' : isTarget ? '#10b981' : '#b45309'}
              strokeWidth={isHint || isTarget ? 3 : 1.4}
            />
            {val === 1 ? (
              <circle
                cx={cx}
                cy={cy}
                r={8.5}
                fill="#e11d48"
                stroke={isSel ? '#0ea5e9' : '#881337'}
                strokeWidth={isSel ? 3 : 1.8}
              />
            ) : val === 2 ? (
              <circle
                cx={cx}
                cy={cy}
                r={8.5}
                fill="#2563eb"
                stroke={isSel ? '#f59e0b' : '#1e3a8a'}
                strokeWidth={isSel ? 3 : 1.8}
              />
            ) : isTarget ? (
              <circle cx={cx} cy={cy} r={4.5} fill="#10b981" />
            ) : null}
          </g>
        );
      })}
    </svg>
  );
}

import { clearSavedSession, readSavedSession, useGameSessionSave } from '../../platform/sessionSave';

interface SavedCc {
  mode: 'ai' | 'local2p';
  difficulty: CcDifficulty;
  state: CcState;
}

export function ChineseCheckersGame({ language, muted, isOnline = true }: GameShellProps) {
  const zh = language === 'zhTW';
  const [saved] = useState<SavedCc | null>(() => readSavedSession<SavedCc>('chinesecheckers'));
  const [mode, setMode] = useState<'ai' | 'local2p'>(() => saved?.mode ?? 'ai');
  const [onlineOpen, setOnlineOpen] = useState(() => Boolean(readRoomCodeFromUrl()) && isOnline);
  const [offlineWarn, setOfflineWarn] = useState(false);
  const [difficulty, setDifficulty] = useState<CcDifficulty>(() => saved?.difficulty ?? 'normal');
  const [state, setState] = useState<CcState>(() => saved?.state ?? createCcState());
  const [history, setHistory] = useState<CcState[]>([]);
  const [selectedIdx, setSelectedIdx] = useState<number | null>(null);
  const [hintMove, setHintMove] = useState<CcMove | null>(null);
  const [records, setRecords] = useState<CcRecords>(() => readCcRecords());
  const recordedRef = useRef(false);
  const aiTimerRef = useRef<number | null>(null);

  const { ref: boardAreaRef, size: boardAreaSize } = useContainerSize<HTMLDivElement>(320, 360);
  const boardSide = Math.max(240, Math.min(460, boardAreaSize.width - 12, boardAreaSize.height - 12));

  const winner = useMemo(() => getCcWinner(state), [state]);
  const targetSet = useMemo(
    () => (selectedIdx === null ? new Set<number>() : new Set(getCcLegalTargetsFrom(state, selectedIdx))),
    [selectedIdx, state],
  );
  const isAiThinking = !onlineOpen && mode === 'ai' && !winner && state.turn === 2;

  useGameSessionSave<SavedCc>({
    gameId: 'chinesecheckers',
    canSave: !onlineOpen && !winner && (history.length > 0 || state.turn === 2),
    getSnapshot: () => ({ mode, difficulty, state }),
  });

  useEffect(() => {
    if (winner) clearSavedSession('chinesecheckers');
  }, [winner]);

  useEffect(() => () => { if (aiTimerRef.current !== null) window.clearTimeout(aiTimerRef.current); }, []);

  const resetGame = (nextMode = mode, nextDiff = difficulty) => {
    clearSavedSession('chinesecheckers');
    if (aiTimerRef.current !== null) window.clearTimeout(aiTimerRef.current);
    setMode(nextMode); setDifficulty(nextDiff);
    setState(createCcState()); setHistory([]); setSelectedIdx(null); setHintMove(null); recordedRef.current = false;
  };

  useEffect(() => {
    if (!winner || recordedRef.current) return;
    recordedRef.current = true;
    if (mode === 'local2p') { setRecords(saveCcResult('local2p')); playStageClear(muted); }
    else if (winner === 1) {
      setRecords(saveCcResult('win')); playStageClear(muted);
      try { void confetti({ particleCount: 75, spread: 65, origin: { y: 0.6 } }); } catch {}
    } else { setRecords(saveCcResult('loss')); playGameOver(muted); }
  }, [mode, muted, winner]);

  useEffect(() => {
    if (!isAiThinking) return;
    aiTimerRef.current = window.setTimeout(() => {
      const move = chooseCcAiMove(state, difficulty);
      if (!move) return;
      const next = applyCcMove(state, move);
      if (!next) return;
      playSelect(muted);
      setState(next); setHintMove(null);
    }, 320);
    return () => { if (aiTimerRef.current !== null) window.clearTimeout(aiTimerRef.current); };
  }, [difficulty, isAiThinking, muted, state]);

  const handleHoleClick = (idx: number) => {
    if (winner || isAiThinking) return;
    unlockAudio();
    if (selectedIdx !== null && targetSet.has(idx)) {
      const next = applyCcMove(state, { from: selectedIdx, to: idx });
      if (next) {
        setHistory((prev) => [...prev.slice(-30), state]);
        const dist = Math.abs(CC_HOLES[idx].r - CC_HOLES[selectedIdx].r);
        if (dist >= 2) playMatch(Math.min(5, dist), muted);
        else playSelect(muted);
        setState(next); setSelectedIdx(null); setHintMove(null);
        return;
      }
    }
    if (state.board[idx] === state.turn) {
      playSelect(muted);
      setSelectedIdx(selectedIdx === idx ? null : idx);
    } else {
      setSelectedIdx(null);
    }
  };

  const handleUndo = () => {
    if (history.length === 0 || isAiThinking) return;
    const last = history[history.length - 1];
    setHistory((prev) => prev.slice(0, -1));
    setState(last); setSelectedIdx(null); setHintMove(null); recordedRef.current = false;
    playSelect(muted);
  };

  const handleHint = () => {
    if (winner || isAiThinking) return;
    unlockAudio();
    setHintMove(chooseCcAiMove(state, 'hard'));
    playSelect(muted);
  };

  const p1InGoal = P2_HOME_INDICES.filter((i) => state.board[i] === 1).length;
  const p2InGoal = P1_HOME_INDICES.filter((i) => state.board[i] === 2).length;

  return (
    <main className="mx-auto flex h-full min-h-0 w-full max-w-3xl flex-col gap-1.5 overflow-hidden px-2 py-1.5 sm:gap-2 sm:px-4 sm:py-2">
      <section className="shrink-0 rounded-2xl border border-emerald-200 bg-white/95 p-2 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-1.5">
          <div className="flex flex-wrap items-center gap-1">
            <button type="button" onClick={() => { setOnlineOpen(false); resetGame('ai', difficulty); }} className={`inline-flex items-center gap-1 rounded-xl border-2 px-2 py-1 text-xs font-extrabold ${!onlineOpen && mode === 'ai' ? 'border-emerald-600 bg-emerald-600 text-white' : 'border-slate-200 bg-white text-slate-700'}`}><Bot className="h-3.5 w-3.5" />{zh ? '人機' : 'vs AI'}</button>
            <button type="button" onClick={() => { setOnlineOpen(false); resetGame('local2p', difficulty); }} className={`inline-flex items-center gap-1 rounded-xl border-2 px-2 py-1 text-xs font-extrabold ${!onlineOpen && mode === 'local2p' ? 'border-emerald-600 bg-emerald-600 text-white' : 'border-slate-200 bg-white text-slate-700'}`}><Users className="h-3.5 w-3.5" />{zh ? '本機 2P' : 'Local 2P'}</button>
            <button type="button" onClick={() => { if (!isOnline) { setOfflineWarn(true); return; } setOfflineWarn(false); setOnlineOpen(true); }} className={`inline-flex items-center gap-1 rounded-xl border-2 px-2 py-1 text-xs font-extrabold ${onlineOpen ? 'border-emerald-600 bg-emerald-600 text-white' : 'border-slate-200 bg-white text-slate-700'}`}><Wifi className="h-3.5 w-3.5" />{zh ? '線上 2P' : 'Online 2P'}</button>
            {!onlineOpen && mode === 'ai' ? (['easy', 'normal', 'hard'] as CcDifficulty[]).map((d) => (
              <button key={d} type="button" onClick={() => resetGame('ai', d)} className={`rounded-lg px-2 py-0.5 text-[11px] font-bold ${difficulty === d ? 'bg-amber-400 text-amber-950' : 'bg-slate-100 text-slate-600'}`}>
                {d === 'easy' ? (zh ? '簡' : 'E') : d === 'normal' ? (zh ? '普' : 'M') : zh ? '難' : 'H'}
              </button>
            )) : null}
          </div>
          {!onlineOpen ? (
            <div className="flex items-center gap-1.5 text-xs font-black">
              <span className="text-rose-600">{zh ? `紅 ${p1InGoal}/10` : `R ${p1InGoal}/10`}</span>
              <span className="text-blue-600">{zh ? `藍 ${p2InGoal}/10` : `B ${p2InGoal}/10`}</span>
              <span className="hidden items-center gap-0.5 text-amber-700 sm:inline-flex"><Trophy className="h-3.5 w-3.5 text-amber-500" />{records.aiWins}</span>
              <button type="button" disabled={history.length === 0 || isAiThinking} onClick={handleUndo} className="rounded-lg border border-slate-200 bg-slate-50 p-1 text-slate-700 disabled:opacity-40" aria-label={zh ? '悔棋' : 'Undo'}><Undo2 className="h-3.5 w-3.5" /></button>
              <button type="button" disabled={Boolean(winner) || isAiThinking} onClick={handleHint} className="rounded-lg border border-amber-200 bg-amber-50 p-1 text-amber-700 disabled:opacity-40" aria-label={zh ? '提示' : 'Hint'}><Lightbulb className="h-3.5 w-3.5" /></button>
              <button type="button" onClick={() => resetGame()} className="rounded-lg border border-emerald-200 bg-emerald-50 p-1 text-emerald-800" aria-label={zh ? '重開' : 'Restart'}><RotateCcw className="h-3.5 w-3.5" /></button>
            </div>
          ) : null}
        </div>
        {offlineWarn ? <div className="mt-1 rounded-xl border border-amber-200 bg-amber-50 px-2 py-1 text-xs font-bold text-amber-900">{zh ? '離線模式下無法使用線上雙人。' : 'Online 2P requires internet.'}</div> : null}
      </section>

      {onlineOpen ? (
        <div className="min-h-0 flex-1 overflow-hidden">
          <Suspense fallback={<div className="rounded-2xl border bg-white p-8 text-center text-sm font-bold text-emerald-700">{zh ? '載入線上對戰中…' : 'Loading Online 2P…'}</div>}>
            <ChineseCheckersOnlineView language={language} muted={muted} />
          </Suspense>
        </div>
      ) : (
        <div ref={boardAreaRef} className="relative flex min-h-0 flex-1 items-center justify-center overflow-hidden">
          <ChineseCheckersBoardSvg
            state={state}
            side={boardSide}
            selectedIdx={selectedIdx}
            targetSet={targetSet}
            hintMove={hintMove}
            disabled={Boolean(winner) || isAiThinking}
            onHoleClick={handleHoleClick}
            zh={zh}
          />
          {winner ? (
            <div className="pointer-events-none absolute inset-0 z-20 flex items-center justify-center p-3">
              <div className="pointer-events-auto flex items-center gap-3 rounded-2xl border-2 border-amber-300 bg-amber-50/95 px-5 py-3 shadow-xl">
                <Trophy className="h-5 w-5 text-amber-500" />
                <span className="text-base font-black text-amber-950">
                  {winner === 1 ? (zh ? '紅方率先抵達獲勝！' : 'Red Wins!') : zh ? '藍方率先抵達獲勝！' : 'Blue Wins!'}
                </span>
                <button type="button" onClick={() => resetGame()} className="rounded-xl border-2 border-emerald-800 bg-emerald-600 px-4 py-1 text-sm font-black text-white">{zh ? '再戰' : 'Again'}</button>
              </div>
            </div>
          ) : null}
        </div>
      )}
    </main>
  );
}
export default ChineseCheckersGame;

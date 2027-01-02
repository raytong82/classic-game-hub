import { Suspense, lazy, useEffect, useMemo, useRef, useState } from 'react';
import confetti from 'canvas-confetti';
import { Bot, Infinity as InfinityIcon, Lightbulb, RotateCcw, Trophy, Undo2, Users, Wifi } from 'lucide-react';
import { playGameOver, playHint, playSelect, playStageClear, unlockAudio } from '../../platform/audio';
import { useContainerSize } from '../../platform/layout/useContainerSize';
import type { GameShellProps } from '../../platform/types';
import {
  applyTttMove,
  checkTttWinner,
  chooseTttAiMove,
  createTttState,
  getExpiringCell,
  type TttDifficulty,
  type TttState,
  type TttVariant,
} from './engine/tictactoe';
import { readTttRecords, saveTttResult, type TttRecords } from './storage/records';

import { clearSavedSession, readSavedSession, useGameSessionSave } from '../../platform/sessionSave';

const TicTacToeOnlineView = lazy(() => import('./online/TicTacToeOnlineView'));

export function TicTacToeGame({ language, muted, isOnline = true }: GameShellProps) {
  const zh = language === 'zhTW';
  const [saved] = useState<{ variant: TttVariant; mode: 'ai' | 'local2p'; difficulty: TttDifficulty; playerSide: 1 | 2; state: TttState; turn: 1 | 2 } | null>(
    () => readSavedSession('tictactoe'),
  );
  const [variant, setVariant] = useState<TttVariant>(() => saved?.variant ?? 'infinity');
  const [mode, setMode] = useState<'ai' | 'local2p'>(() => saved?.mode ?? 'local2p');
  const [onlineOpen, setOnlineOpen] = useState(false);
  const [offlineWarn, setOfflineWarn] = useState(false);
  const [difficulty, setDifficulty] = useState<TttDifficulty>(() => saved?.difficulty ?? 'normal');
  const [playerSide, setPlayerSide] = useState<1 | 2>(() => saved?.playerSide ?? 1);

  const [state, setState] = useState<TttState>(() => saved?.state ?? createTttState('infinity'));
  const [turn, setTurn] = useState<1 | 2>(() => saved?.turn ?? 1);
  const [history, setHistory] = useState<Array<{ state: TttState; turn: 1 | 2 }>>([]);
  const [hintIdx, setHintIdx] = useState<number | null>(null);
  const [records, setRecords] = useState<TttRecords>(() => readTttRecords());

  const recordedRef = useRef(false);
  const aiTimerRef = useRef<number | null>(null);
  const { ref: boardAreaRef, size: boardAreaSize } = useContainerSize<HTMLDivElement>(320, 320);
  const boardSide = Math.max(180, Math.min(360, boardAreaSize.width - 16, boardAreaSize.height - 16));
  const winResult = useMemo(() => checkTttWinner(state), [state]);
  const winSet = useMemo(() => new Set(winResult?.line ?? []), [winResult]);
  const expiringIdx = useMemo(() => (winResult ? null : getExpiringCell(state, turn)), [state, turn, winResult]);
  const isAiThinking = !onlineOpen && mode === 'ai' && !winResult && turn !== playerSide;

  useGameSessionSave({
    gameId: 'tictactoe',
    canSave: !onlineOpen && !winResult && history.length > 0,
    getSnapshot: () => ({ variant, mode, difficulty, playerSide, state, turn }),
  });

  useEffect(() => {
    if (winResult) clearSavedSession('tictactoe');
  }, [winResult]);

  useEffect(() => () => {
    if (aiTimerRef.current !== null) window.clearTimeout(aiTimerRef.current);
  }, []);

  const resetGame = (nextVariant = variant, nextMode = mode, nextDiff = difficulty, nextSide = playerSide) => {
    clearSavedSession('tictactoe');
    if (aiTimerRef.current !== null) window.clearTimeout(aiTimerRef.current);
    setOnlineOpen(false);
    setOfflineWarn(false);
    setVariant(nextVariant);
    setMode(nextMode);
    setDifficulty(nextDiff);
    setPlayerSide(nextSide);
    setState(createTttState(nextVariant));
    setTurn(1);
    setHistory([]);
    setHintIdx(null);
    recordedRef.current = false;
  };

  useEffect(() => {
    if (!winResult || recordedRef.current) return;
    recordedRef.current = true;
    if (mode === 'local2p') {
      setRecords(saveTttResult('local2p'));
      playStageClear(muted);
    } else if (winResult.winner === playerSide) {
      setRecords(saveTttResult(variant === 'infinity' ? 'infinityWin' : 'classicWin'));
      playStageClear(muted);
      try { void confetti({ particleCount: 65, spread: 60, origin: { y: 0.65 } }); } catch {}
    } else if (winResult.winner !== 'draw') {
      setRecords(saveTttResult('loss'));
      playGameOver(muted);
    }
  }, [mode, muted, playerSide, variant, winResult]);

  useEffect(() => {
    if (!isAiThinking) return;
    aiTimerRef.current = window.setTimeout(() => {
      const idx = chooseTttAiMove(state, turn, difficulty);
      if (idx === null) return;
      const next = applyTttMove(state, idx, turn);
      if (!next) return;
      setHistory((prev) => [...prev, { state, turn }]);
      setState(next);
      setHintIdx(null);
      setTurn(turn === 1 ? 2 : 1);
      playSelect(muted);
    }, 240);
    return () => {
      if (aiTimerRef.current !== null) window.clearTimeout(aiTimerRef.current);
    };
  }, [difficulty, isAiThinking, muted, state, turn]);

  const handlePlace = (idx: number) => {
    if (winResult || isAiThinking || state.cells[idx] !== 0) return;
    unlockAudio();
    const next = applyTttMove(state, idx, turn);
    if (!next) return;
    setHistory((prev) => [...prev, { state, turn }]);
    setState(next);
    setHintIdx(null);
    setTurn(turn === 1 ? 2 : 1);
    playSelect(muted);
  };

  const handleUndo = () => {
    if (history.length === 0 || isAiThinking) return;
    const stepsBack = mode === 'ai' && history.length >= 2 && turn === playerSide ? 2 : 1;
    const targetIdx = Math.max(0, history.length - stepsBack);
    const snap = history[targetIdx];
    setState(snap.state);
    setTurn(snap.turn);
    setHistory((prev) => prev.slice(0, targetIdx));
    setHintIdx(null);
    recordedRef.current = false;
  };

  const handleHint = () => {
    if (winResult || isAiThinking) return;
    const idx = chooseTttAiMove(state, turn, 'hard');
    if (idx === null) return;
    setHintIdx(idx);
    playHint(muted);
  };

  const statusText = winResult
    ? winResult.winner === 'draw'
      ? zh ? '和局！' : 'Draw!'
      : winResult.winner === 1
        ? zh ? 'X（藍方）獲勝！' : 'X (Blue) Wins!'
        : zh ? 'O（紅方）獲勝！' : 'O (Red) Wins!'
    : isAiThinking
      ? zh ? '電腦思考中…' : 'AI Thinking…'
      : turn === 1
        ? zh ? '輪到 X（藍方）' : 'X (Blue) Turn'
        : zh ? '輪到 O（紅方）' : 'O (Red) Turn';

  return (
    <main className="mx-auto flex h-full min-h-0 w-full max-w-2xl flex-col gap-1.5 overflow-hidden px-2 py-1.5 sm:gap-2 sm:px-4 sm:py-2">
      <section className="shrink-0 rounded-2xl border border-indigo-200 bg-white/95 p-2 shadow-sm sm:p-2.5">
        <div className="flex flex-wrap items-center justify-between gap-1.5">
          <div className="flex flex-wrap items-center gap-1">
            <button
              type="button"
              onClick={() => resetGame(variant, 'ai', difficulty, playerSide)}
              className={`inline-flex items-center gap-1 rounded-xl border-2 px-2 py-1 text-xs font-extrabold ${
                !onlineOpen && mode === 'ai' ? 'border-indigo-600 bg-indigo-600 text-white' : 'border-slate-200 bg-white text-slate-700'
              }`}
            >
              <Bot className="h-3.5 w-3.5" />
              {zh ? '人機對戰' : 'vs AI'}
            </button>
            <button
              type="button"
              onClick={() => resetGame(variant, 'local2p', difficulty, 1)}
              className={`inline-flex items-center gap-1 rounded-xl border-2 px-2 py-1 text-xs font-extrabold ${
                !onlineOpen && mode === 'local2p' ? 'border-indigo-600 bg-indigo-600 text-white' : 'border-slate-200 bg-white text-slate-700'
              }`}
            >
              <Users className="h-3.5 w-3.5" />
              {zh ? '本機雙人' : 'Local 2P'}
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
              className={`inline-flex items-center gap-1 rounded-xl border-2 px-2 py-1 text-xs font-extrabold ${
                onlineOpen ? 'border-emerald-600 bg-emerald-600 text-white' : 'border-slate-200 bg-white text-slate-700'
              }`}
            >
              <Wifi className="h-3.5 w-3.5" />
              {zh ? '線上雙人' : 'Online 2P'}
            </button>
          </div>
          {!onlineOpen ? (
            <span className="inline-flex items-center gap-1 text-xs font-bold text-amber-800">
              <Trophy className="h-3.5 w-3.5 text-amber-500" />
              {zh ? `勝場 ${records.aiWins}` : `Wins ${records.aiWins}`}
            </span>
          ) : null}
        </div>

        {/* Variant Switcher */}
        {!onlineOpen ? (
          <>
            <div className="mt-1.5 flex flex-wrap items-center gap-1 border-t border-slate-100 pt-1.5">
              <button
                type="button"
                data-testid="ttt-variant-classic"
                onClick={() => resetGame('classic', mode, difficulty, playerSide)}
                className={`rounded-lg px-2 py-0.5 text-xs font-extrabold ${
                  variant === 'classic' ? 'bg-sky-600 text-white' : 'bg-slate-100 text-slate-600'
                }`}
              >
                {zh ? '經典 3×3' : 'Classic 3×3'}
              </button>
              <button
                type="button"
                data-testid="ttt-variant-infinity"
                onClick={() => resetGame('infinity', mode, difficulty, playerSide)}
                className={`inline-flex items-center gap-1 rounded-lg px-2 py-0.5 text-xs font-extrabold ${
                  variant === 'infinity' ? 'bg-violet-600 text-white' : 'bg-slate-100 text-slate-600'
                }`}
              >
                <InfinityIcon className="h-3.5 w-3.5" />
                {zh ? '無限（最多3子）' : 'Infinity (3-Max)'}
              </button>
              {mode === 'ai' ? (
                <div className="ml-auto flex gap-1">
                  {(['easy', 'normal', 'hard'] as TttDifficulty[]).map((d) => (
                    <button
                      key={d}
                      type="button"
                      onClick={() => resetGame(variant, 'ai', d, playerSide)}
                      className={`rounded-lg px-2 py-0.5 text-[11px] font-bold ${
                        difficulty === d ? 'bg-amber-400 text-amber-950' : 'bg-slate-100 text-slate-600'
                      }`}
                    >
                      {d === 'easy' ? (zh ? '簡' : 'E') : d === 'normal' ? (zh ? '普' : 'M') : zh ? '難' : 'H'}
                    </button>
                  ))}
                </div>
              ) : null}
            </div>

            <div className="mt-1.5 flex flex-wrap items-center justify-between gap-1.5 border-t border-slate-100 pt-1.5">
              <span data-testid="ttt-status" className="text-xs font-black text-slate-800 sm:text-sm">{statusText}</span>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  data-tool-ready={!(Boolean(winResult) || isAiThinking) ? 'true' : 'false'}
                  disabled={Boolean(winResult) || isAiThinking}
                  onClick={handleHint}
                  className={[
                    'rounded-xl border border-amber-300 bg-amber-50 px-2 py-1 text-xs font-extrabold text-amber-900 inline-flex items-center gap-1 disabled:opacity-40',
                    mode === 'local2p' && !winResult ? 'tool-ready-amber' : '',
                  ].join(' ')}
                >
                  <Lightbulb className="h-3.5 w-3.5" />
                  {zh ? '建議' : 'Hint'}
                </button>
                <button
                  type="button"
                  data-tool-ready={history.length > 0 && !isAiThinking ? 'true' : 'false'}
                  disabled={history.length === 0 || isAiThinking}
                  onClick={handleUndo}
                  className={[
                    'rounded-xl border border-slate-200 bg-slate-50 px-2 py-1 text-xs font-extrabold text-slate-700 inline-flex items-center gap-1 disabled:opacity-40',
                    mode === 'local2p' && history.length > 0 ? 'tool-ready-sky border-sky-300 bg-sky-50 text-sky-900' : '',
                  ].join(' ')}
                >
                  <Undo2 className="h-3.5 w-3.5" />
                  {zh ? '悔棋' : 'Undo'}
                </button>
                <button
                  type="button"
                  onClick={() => resetGame()}
                  className="inline-flex items-center gap-1 rounded-xl border border-sky-200 bg-sky-50 px-2 py-1 text-xs font-extrabold text-sky-800"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  {zh ? '重開' : 'Restart'}
                </button>
              </div>
            </div>
          </>
        ) : null}

        {offlineWarn ? (
          <div className="mt-1.5 rounded-xl border border-amber-200 bg-amber-50 px-2.5 py-1 text-xs font-bold text-amber-900">
            {zh ? '目前為離線模式，線上雙人需要網路。' : 'Offline — Online 2P requires internet.'}
          </div>
        ) : null}
      </section>

      {onlineOpen ? (
        <div className="min-h-0 flex-1 overflow-hidden">
          <Suspense
            fallback={<div className="rounded-2xl border bg-white p-8 text-center text-sm font-bold text-sky-700">{zh ? '載入線上對戰模組中…' : 'Loading Online 2P…'}</div>}
          >
            <TicTacToeOnlineView language={language} muted={muted} initialVariant={variant} />
          </Suspense>
        </div>
      ) : (
        <div ref={boardAreaRef} className="relative flex min-h-0 w-full flex-1 items-center justify-center overflow-hidden">
          <div
            className="grid grid-cols-3 gap-2 rounded-3xl border-4 border-indigo-200 bg-indigo-100/80 p-2.5 shadow-lg"
            style={{ width: boardSide, height: boardSide }}
          >
            {state.cells.map((mark, idx) => {
              const isWin = winSet.has(idx);
              const isExpiring = expiringIdx === idx;
              const isHint = hintIdx === idx;
              return (
                <button
                  key={idx}
                  type="button"
                  data-testid={`ttt-cell-${idx}`}
                  data-expiring={isExpiring ? 'true' : undefined}
                  disabled={Boolean(winResult) || isAiThinking || mark !== 0}
                  onClick={() => handlePlace(idx)}
                  aria-label={`${zh ? '格子' : 'Cell'} ${idx + 1}`}
                  className={[
                    'relative flex aspect-square items-center justify-center rounded-2xl border-2 text-4xl font-black transition select-none sm:text-5xl',
                    isWin
                      ? 'border-amber-400 bg-amber-100 shadow-md'
                      : isHint
                        ? 'tool-ready-amber border-amber-400 bg-amber-50'
                        : isExpiring
                          ? 'border-dashed border-violet-500 bg-white/75 opacity-60 motion-safe:animate-pulse'
                          : 'border-slate-200 bg-white hover:bg-sky-50',
                  ].join(' ')}
                >
                  {mark === 1 ? (
                    <span className="text-sky-600">X</span>
                  ) : mark === 2 ? (
                    <span className="text-rose-500">O</span>
                  ) : null}
                  {isExpiring ? (
                    <span className="absolute bottom-1 rounded bg-violet-600 px-1.5 py-0.5 text-[9px] font-black leading-none text-white">
                      {zh ? '即將消失' : 'Next Out'}
                    </span>
                  ) : null}
                </button>
              );
            })}
          </div>

          {winResult ? (
            <div className="pointer-events-none absolute inset-0 z-20 flex items-center justify-center p-3">
              <div className="pointer-events-auto flex flex-wrap items-center justify-center gap-3 rounded-2xl border-2 border-amber-300 bg-amber-50/95 px-5 py-3 shadow-xl backdrop-blur-sm">
                <Trophy className="h-5 w-5 text-amber-500" />
                <span className="text-base font-black text-amber-950">{statusText}</span>
                <button type="button" onClick={() => resetGame()} className="rounded-xl border-2 border-indigo-800 bg-indigo-600 px-4 py-1.5 text-sm font-extrabold text-white">
                  {zh ? '再戰一局' : 'Play Again'}
                </button>
              </div>
            </div>
          ) : null}
        </div>
      )}
    </main>
  );
}

export default TicTacToeGame;

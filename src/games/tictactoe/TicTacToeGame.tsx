import { Suspense, lazy, useEffect, useMemo, useRef, useState } from 'react';
import confetti from 'canvas-confetti';
import { Bot, Infinity as InfinityIcon, Lightbulb, RotateCcw, Trophy, Undo2, Users, Wifi } from 'lucide-react';
import { playGameOver, playHint, playSelect, playStageClear, unlockAudio } from '../../platform/audio';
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

const TicTacToeOnlineView = lazy(() => import('./online/TicTacToeOnlineView'));

export function TicTacToeGame({ language, muted, isOnline = true }: GameShellProps) {
  const zh = language === 'zhTW';
  const [variant, setVariant] = useState<TttVariant>('infinity');
  const [mode, setMode] = useState<'ai' | 'local2p'>('local2p');
  const [onlineOpen, setOnlineOpen] = useState(false);
  const [offlineWarn, setOfflineWarn] = useState(false);
  const [difficulty, setDifficulty] = useState<TttDifficulty>('normal');
  const [playerSide, setPlayerSide] = useState<1 | 2>(1);

  const [state, setState] = useState<TttState>(() => createTttState('infinity'));
  const [turn, setTurn] = useState<1 | 2>(1);
  const [history, setHistory] = useState<Array<{ state: TttState; turn: 1 | 2 }>>([]);
  const [hintIdx, setHintIdx] = useState<number | null>(null);
  const [records, setRecords] = useState<TttRecords>(() => readTttRecords());

  const recordedRef = useRef(false);
  const aiTimerRef = useRef<number | null>(null);
  const winResult = useMemo(() => checkTttWinner(state), [state]);
  const winSet = useMemo(() => new Set(winResult?.line ?? []), [winResult]);
  const expiringIdx = useMemo(() => (winResult ? null : getExpiringCell(state, turn)), [state, turn, winResult]);
  const isAiThinking = !onlineOpen && mode === 'ai' && !winResult && turn !== playerSide;

  useEffect(() => () => {
    if (aiTimerRef.current !== null) window.clearTimeout(aiTimerRef.current);
  }, []);

  const resetGame = (nextVariant = variant, nextMode = mode, nextDiff = difficulty, nextSide = playerSide) => {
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
    <main className="mx-auto flex w-full max-w-2xl flex-col gap-3 px-2.5 py-3 sm:gap-4 sm:px-5 sm:py-4">
      <section className="rounded-2xl border border-indigo-200 bg-white/95 p-3 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => resetGame(variant, 'ai', difficulty, playerSide)}
              className={`inline-flex items-center gap-1 rounded-xl border-2 px-2.5 py-1 text-xs font-extrabold ${
                !onlineOpen && mode === 'ai' ? 'border-indigo-600 bg-indigo-600 text-white' : 'border-slate-200 bg-white text-slate-700'
              }`}
            >
              <Bot className="h-3.5 w-3.5" />
              {zh ? '人機對戰' : 'vs AI'}
            </button>
            <button
              type="button"
              onClick={() => resetGame(variant, 'local2p', difficulty, 1)}
              className={`inline-flex items-center gap-1 rounded-xl border-2 px-2.5 py-1 text-xs font-extrabold ${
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
              className={`inline-flex items-center gap-1 rounded-xl border-2 px-2.5 py-1 text-xs font-extrabold ${
                onlineOpen ? 'border-emerald-600 bg-emerald-600 text-white' : 'border-slate-200 bg-white text-slate-700'
              }`}
            >
              <Wifi className="h-3.5 w-3.5" />
              {zh ? '線上雙人' : 'Online 2P'}
            </button>
          </div>
          {!onlineOpen ? (
            <span className="inline-flex items-center gap-1 text-xs font-bold text-amber-800">
              <Trophy className="h-4 w-4 text-amber-500" />
              {zh ? `勝場 ${records.aiWins}` : `Wins ${records.aiWins}`}
            </span>
          ) : null}
        </div>

        {/* Variant Switcher */}
        {!onlineOpen ? (
          <>
            <div className="mt-2 flex flex-wrap items-center gap-1.5 border-t border-slate-100 pt-2">
              <button
                type="button"
                data-testid="ttt-variant-classic"
                onClick={() => resetGame('classic', mode, difficulty, playerSide)}
                className={`rounded-lg px-2.5 py-1 text-xs font-extrabold ${
                  variant === 'classic' ? 'bg-sky-600 text-white' : 'bg-slate-100 text-slate-600'
                }`}
              >
                {zh ? '經典 3×3' : 'Classic 3×3'}
              </button>
              <button
                type="button"
                data-testid="ttt-variant-infinity"
                onClick={() => resetGame('infinity', mode, difficulty, playerSide)}
                className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-extrabold ${
                  variant === 'infinity' ? 'bg-violet-600 text-white' : 'bg-slate-100 text-slate-600'
                }`}
              >
                <InfinityIcon className="h-3.5 w-3.5" />
                {zh ? '無限過三關（防和局）' : 'Infinity (3-Piece)'}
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
                      {d === 'easy' ? (zh ? '簡單' : 'Easy') : d === 'normal' ? (zh ? '普通' : 'Normal') : zh ? '困難' : 'Hard'}
                    </button>
                  ))}
                </div>
              ) : null}
            </div>

            <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-2.5">
              <span data-testid="ttt-status" className="text-sm font-black text-slate-800">{statusText}</span>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  data-tool-ready={!(Boolean(winResult) || isAiThinking) ? 'true' : 'false'}
                  disabled={Boolean(winResult) || isAiThinking}
                  onClick={handleHint}
                  className={[
                    'rounded-xl border border-amber-300 bg-amber-50 px-2.5 py-1 text-xs font-extrabold text-amber-900 inline-flex items-center gap-1 disabled:opacity-40',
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
                    'rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-extrabold text-slate-700 inline-flex items-center gap-1 disabled:opacity-40',
                    mode === 'local2p' && history.length > 0 ? 'tool-ready-sky border-sky-300 bg-sky-50 text-sky-900' : '',
                  ].join(' ')}
                >
                  <Undo2 className="h-3.5 w-3.5" />
                  {zh ? '悔棋' : 'Undo'}
                </button>
                <button
                  type="button"
                  onClick={() => resetGame()}
                  className="inline-flex items-center gap-1 rounded-xl border border-sky-200 bg-sky-50 px-2.5 py-1 text-xs font-extrabold text-sky-800"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  {zh ? '重開' : 'Restart'}
                </button>
              </div>
            </div>
          </>
        ) : null}

        {offlineWarn ? (
          <div className="mt-2 rounded-xl border border-amber-200 bg-amber-50 px-3 py-1.5 text-xs font-bold text-amber-900">
            {zh ? '目前為離線模式，線上雙人需要網路。' : 'Offline — Online 2P requires internet.'}
          </div>
        ) : null}
      </section>

      {onlineOpen ? (
        <Suspense
          fallback={<div className="rounded-2xl border bg-white p-8 text-center text-sm font-bold text-sky-700">{zh ? '載入線上對戰模組中…' : 'Loading Online 2P…'}</div>}
        >
          <TicTacToeOnlineView language={language} muted={muted} initialVariant={variant} />
        </Suspense>
      ) : (
        <div className="flex flex-col items-center gap-2">
          {variant === 'infinity' ? (
            <p className="text-center text-xs font-bold text-violet-700">
              {zh
                ? '無限過三關規則：每人最多保留 3 顆棋子！閃爍虛線的棋子將於下回合自動消失。'
                : 'Infinity Rule: Max 3 marks per player! The pulsing mark vanishes on your next move.'}
            </p>
          ) : null}

          <div className="grid aspect-square w-full max-w-[360px] grid-cols-3 gap-2.5 rounded-3xl border-4 border-indigo-200 bg-indigo-100/80 p-3 shadow-lg">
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
                    'relative flex aspect-square items-center justify-center rounded-2xl border-2 border-b-4 text-5xl font-black transition select-none',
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
        </div>
      )}
    </main>
  );
}

export default TicTacToeGame;

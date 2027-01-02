import { Suspense, lazy, useEffect, useMemo, useRef, useState } from 'react';
import confetti from 'canvas-confetti';
import { Bot, Lightbulb, RotateCcw, Trophy, Undo2, Users, Wifi } from 'lucide-react';
import { playGameOver, playHint, playSelect, playStageClear, unlockAudio } from '../../platform/audio';
import { useContainerSize } from '../../platform/layout/useContainerSize';
import type { GameShellProps } from '../../platform/types';
import {
  C4_COLS,
  C4_ROWS,
  applyC4Move,
  checkC4Winner,
  chooseC4AiMove,
  createC4Board,
  type C4Board,
  type C4Difficulty,
} from './engine/connect4';
import { readConnect4Records, saveConnect4Result, type Connect4Records } from './storage/records';

import { clearSavedSession, readSavedSession, useGameSessionSave } from '../../platform/sessionSave';

const Connect4OnlineView = lazy(() => import('./online/Connect4OnlineView'));

export function Connect4Game({ language, muted, isOnline = true }: GameShellProps) {
  const zh = language === 'zhTW';
  const [saved] = useState<{ mode: 'ai' | 'local2p'; difficulty: C4Difficulty; playerSide: 1 | 2; board: C4Board; turn: 1 | 2; lastMove: { r: number; c: number } | null } | null>(
    () => readSavedSession('connect4'),
  );
  const [mode, setMode] = useState<'ai' | 'local2p'>(() => saved?.mode ?? 'ai');
  const [onlineOpen, setOnlineOpen] = useState(false);
  const [offlineWarn, setOfflineWarn] = useState(false);
  const [difficulty, setDifficulty] = useState<C4Difficulty>(() => saved?.difficulty ?? 'normal');
  const [playerSide, setPlayerSide] = useState<1 | 2>(() => saved?.playerSide ?? 1);

  const [board, setBoard] = useState<C4Board>(() => saved?.board ?? createC4Board());
  const [turn, setTurn] = useState<1 | 2>(() => saved?.turn ?? 1);
  const [history, setHistory] = useState<Array<{ board: C4Board; turn: 1 | 2; last: { r: number; c: number } | null }>>([]);
  const [lastMove, setLastMove] = useState<{ r: number; c: number } | null>(() => saved?.lastMove ?? null);
  const [hintCol, setHintCol] = useState<number | null>(null);
  const [hoverCol, setHoverCol] = useState<number | null>(null);
  const [records, setRecords] = useState<Connect4Records>(() => readConnect4Records());

  const recordedRef = useRef(false);
  const aiTimerRef = useRef<number | null>(null);
  const { ref: boardAreaRef, size: boardAreaSize } = useContainerSize<HTMLDivElement>(340, 320);
  const boardWidth = Math.max(210, Math.min(460, boardAreaSize.width - 12, ((boardAreaSize.height - 46) * 7) / 6));
  const winResult = useMemo(() => checkC4Winner(board), [board]);
  const winSet = useMemo(() => new Set((winResult?.line ?? []).map((p) => `${p.r},${p.c}`)), [winResult]);
  const isAiThinking = !onlineOpen && mode === 'ai' && !winResult && turn !== playerSide;

  useGameSessionSave({
    gameId: 'connect4',
    canSave: !onlineOpen && !winResult && history.length > 0,
    getSnapshot: () => ({ mode, difficulty, playerSide, board, turn, lastMove }),
  });

  useEffect(() => {
    if (winResult) clearSavedSession('connect4');
  }, [winResult]);

  useEffect(() => () => {
    if (aiTimerRef.current !== null) window.clearTimeout(aiTimerRef.current);
  }, []);

  const resetGame = (nextMode = mode, nextDiff = difficulty, nextSide = playerSide) => {
    clearSavedSession('connect4');
    if (aiTimerRef.current !== null) window.clearTimeout(aiTimerRef.current);
    setOnlineOpen(false);
    setOfflineWarn(false);
    setMode(nextMode);
    setDifficulty(nextDiff);
    setPlayerSide(nextSide);
    setBoard(createC4Board());
    setTurn(1);
    setHistory([]);
    setLastMove(null);
    setHintCol(null);
    recordedRef.current = false;
  };

  useEffect(() => {
    if (!winResult || recordedRef.current) return;
    recordedRef.current = true;
    if (mode === 'local2p') {
      setRecords(saveConnect4Result('local2p'));
      playStageClear(muted);
    } else if (winResult.winner === 'draw') {
      setRecords(saveConnect4Result('draw'));
    } else if (winResult.winner === playerSide) {
      setRecords(saveConnect4Result('win'));
      playStageClear(muted);
      try {
        void confetti({ particleCount: 70, spread: 60, origin: { y: 0.65 } });
      } catch {}
    } else {
      setRecords(saveConnect4Result('loss'));
      playGameOver(muted);
    }
  }, [mode, muted, playerSide, winResult]);

  useEffect(() => {
    if (!isAiThinking) return;
    aiTimerRef.current = window.setTimeout(() => {
      const col = chooseC4AiMove(board, turn, difficulty);
      if (col === null) return;
      const moved = applyC4Move(board, col, turn);
      if (!moved) return;
      setHistory((prev) => [...prev, { board, turn, last: lastMove }]);
      setBoard(moved.board);
      setLastMove({ r: moved.row, c: col });
      setHintCol(null);
      setTurn(turn === 1 ? 2 : 1);
      playSelect(muted);
    }, 260);
    return () => {
      if (aiTimerRef.current !== null) window.clearTimeout(aiTimerRef.current);
    };
  }, [board, difficulty, isAiThinking, lastMove, muted, turn]);

  const handleDrop = (col: number) => {
    if (winResult || isAiThinking) return;
    unlockAudio();
    const moved = applyC4Move(board, col, turn);
    if (!moved) return;
    setHistory((prev) => [...prev, { board, turn, last: lastMove }]);
    setBoard(moved.board);
    setLastMove({ r: moved.row, c: col });
    setHintCol(null);
    setTurn(turn === 1 ? 2 : 1);
    playSelect(muted);
  };

  const handleUndo = () => {
    if (history.length === 0 || isAiThinking) return;
    const stepsBack = mode === 'ai' && history.length >= 2 && turn === playerSide ? 2 : 1;
    const targetIdx = Math.max(0, history.length - stepsBack);
    const snap = history[targetIdx];
    setBoard(snap.board);
    setTurn(snap.turn);
    setLastMove(snap.last);
    setHistory((prev) => prev.slice(0, targetIdx));
    setHintCol(null);
    recordedRef.current = false;
  };

  const handleHint = () => {
    if (winResult || isAiThinking) return;
    const col = chooseC4AiMove(board, turn, 'hard');
    if (col === null) return;
    setHintCol(col);
    playHint(muted);
  };

  const statusText = winResult
    ? winResult.winner === 'draw'
      ? zh ? '和局！棋盤已滿' : 'Draw!'
      : winResult.winner === 1
        ? zh ? '紅方獲勝！' : 'Red Wins!'
        : zh ? '黃方獲勝！' : 'Yellow Wins!'
    : isAiThinking
      ? zh ? '電腦思考中…' : 'AI Thinking…'
      : turn === 1
        ? zh ? '輪到紅方投子' : 'Red Turn'
        : zh ? '輪到黃方投子' : 'Yellow Turn';

  return (
    <main className="mx-auto flex h-full min-h-0 w-full max-w-3xl flex-col gap-1.5 overflow-hidden px-2 py-1.5 sm:gap-2 sm:px-4 sm:py-2">
      <section className="shrink-0 rounded-2xl border border-blue-200 bg-white/95 p-2 shadow-sm sm:p-2.5">
        <div className="flex flex-wrap items-center justify-between gap-1.5">
          <div className="flex flex-wrap items-center gap-1">
            <button
              type="button"
              onClick={() => resetGame('ai', difficulty, playerSide)}
              className={`inline-flex items-center gap-1 rounded-xl border-2 px-2 py-1 text-xs font-extrabold transition ${
                !onlineOpen && mode === 'ai'
                  ? 'border-blue-600 bg-blue-600 text-white'
                  : 'border-slate-200 bg-white text-slate-700'
              }`}
            >
              <Bot className="h-3.5 w-3.5" />
              {zh ? '人機對戰' : 'vs AI'}
            </button>
            <button
              type="button"
              onClick={() => resetGame('local2p', difficulty, 1)}
              className={`inline-flex items-center gap-1 rounded-xl border-2 px-2 py-1 text-xs font-extrabold transition ${
                !onlineOpen && mode === 'local2p'
                  ? 'border-blue-600 bg-blue-600 text-white'
                  : 'border-slate-200 bg-white text-slate-700'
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
              className={`inline-flex items-center gap-1 rounded-xl border-2 px-2 py-1 text-xs font-extrabold transition ${
                onlineOpen
                  ? 'border-emerald-600 bg-emerald-600 text-white'
                  : 'border-slate-200 bg-white text-slate-700 hover:border-emerald-300'
              }`}
            >
              <Wifi className="h-3.5 w-3.5" />
              {zh ? '線上雙人' : 'Online 2P'}
            </button>
          </div>
          {!onlineOpen ? (
            <span className="inline-flex items-center gap-1 text-xs font-bold text-amber-800">
              <Trophy className="h-3.5 w-3.5 text-amber-500" />
              {zh ? `AI 勝場 ${records.aiWins}` : `AI Wins ${records.aiWins}`}
            </span>
          ) : null}
        </div>

        {offlineWarn ? (
          <div className="mt-1.5 rounded-xl border border-amber-200 bg-amber-50 px-2.5 py-1 text-xs font-bold text-amber-900">
            {zh
              ? '目前為離線模式，線上雙人需要網路；人機與本機雙人可離線遊玩。'
              : 'Offline mode — Online 2P needs internet (AI & Local 2P remain offline).'}
          </div>
        ) : null}

        {!onlineOpen ? (
          <>
            {mode === 'ai' ? (
              <div className="mt-1.5 flex flex-wrap items-center gap-1 border-t border-slate-100 pt-1.5">
                {(['easy', 'normal', 'hard'] as C4Difficulty[]).map((d) => (
                  <button
                    key={d}
                    type="button"
                    onClick={() => resetGame('ai', d, playerSide)}
                    className={`rounded-lg px-2 py-0.5 text-xs font-bold ${
                      difficulty === d ? 'bg-amber-400 text-amber-950' : 'bg-slate-100 text-slate-600'
                    }`}
                  >
                    {d === 'easy' ? (zh ? '簡單' : 'Easy') : d === 'normal' ? (zh ? '普通' : 'Normal') : zh ? '困難' : 'Hard'}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => resetGame('ai', difficulty, playerSide === 1 ? 2 : 1)}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-2 py-0.5 text-xs font-bold text-slate-700"
                >
                  <span className={`h-2.5 w-2.5 rounded-full ${playerSide === 1 ? 'bg-rose-500' : 'bg-amber-400'}`} />
                  {playerSide === 1 ? (zh ? '紅方先手' : 'Red First') : zh ? '黃方後手' : 'Yellow 2nd'}
                </button>
              </div>
            ) : null}

            <div className="mt-1.5 flex flex-wrap items-center justify-between gap-1.5 border-t border-slate-100 pt-1.5">
              <div className="flex items-center gap-1.5">
                <span className={`h-3.5 w-3.5 rounded-full border-2 ${turn === 1 ? 'border-rose-700 bg-rose-500' : 'border-amber-600 bg-amber-400'}`} />
                <span data-testid="connect4-status" className="text-xs font-black text-slate-800 sm:text-sm">
                  {statusText}
                </span>
              </div>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  data-testid="connect4-tool-hint"
                  data-tool-ready={!(Boolean(winResult) || isAiThinking) ? 'true' : 'false'}
                  disabled={Boolean(winResult) || isAiThinking}
                  onClick={handleHint}
                  className={[
                    'relative inline-flex items-center gap-1 rounded-xl border border-amber-300 bg-amber-50 px-2 py-1 text-xs font-extrabold text-amber-900 transition hover:bg-amber-100 disabled:opacity-40',
                    mode === 'local2p' && !winResult && !isAiThinking ? 'tool-ready-amber' : '',
                  ].join(' ')}
                >
                  <Lightbulb className="h-3.5 w-3.5" />
                  {zh ? '建議' : 'Hint'}
                </button>
                <button
                  type="button"
                  data-testid="connect4-tool-undo"
                  data-tool-ready={history.length > 0 && !isAiThinking ? 'true' : 'false'}
                  disabled={history.length === 0 || isAiThinking}
                  onClick={handleUndo}
                  className={[
                    'relative inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-slate-50 px-2 py-1 text-xs font-extrabold text-slate-700 transition hover:bg-slate-100 disabled:opacity-40',
                    mode === 'local2p' && history.length > 0 ? 'tool-ready-sky border-sky-300 bg-sky-50 text-sky-900' : '',
                  ].join(' ')}
                >
                  <Undo2 className="h-3.5 w-3.5" />
                  {zh ? '悔棋' : 'Undo'}
                </button>
                <button
                  type="button"
                  onClick={() => resetGame()}
                  className="inline-flex items-center gap-1 rounded-xl border border-sky-200 bg-sky-50 px-2 py-1 text-xs font-extrabold text-sky-800 hover:bg-sky-100"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  {zh ? '重開' : 'Restart'}
                </button>
              </div>
            </div>
          </>
        ) : null}
      </section>

      {onlineOpen ? (
        <div className="min-h-0 flex-1 overflow-hidden">
          <Suspense
            fallback={
              <div className="rounded-2xl border border-sky-200 bg-white p-8 text-center text-sm font-bold text-sky-700">
                {zh ? '載入線上對戰模組中…' : 'Loading Online 2P…'}
              </div>
            }
          >
            <Connect4OnlineView language={language} muted={muted} />
          </Suspense>
        </div>
      ) : (
        <div ref={boardAreaRef} className="relative flex min-h-0 w-full flex-1 items-center justify-center overflow-hidden">
          <div className="rounded-3xl border-4 border-blue-900 bg-gradient-to-b from-blue-600 to-blue-800 p-2 shadow-xl sm:p-2.5" style={{ width: boardWidth }}>
            {/* Column drop buttons */}
            <div className="mb-1 grid grid-cols-7 gap-1">
              {Array.from({ length: C4_COLS }, (_, c) => {
                const colFull = board[0][c] !== 0;
                const isHint = hintCol === c;
                return (
                  <button
                    key={c}
                    type="button"
                    data-testid={`connect4-col-${c}`}
                    disabled={Boolean(winResult) || isAiThinking || colFull}
                    onMouseEnter={() => setHoverCol(c)}
                    onMouseLeave={() => setHoverCol(null)}
                    onClick={() => handleDrop(c)}
                    aria-label={`${zh ? '投入第' : 'Drop column'} ${c + 1}`}
                    className={[
                      'flex h-6 items-center justify-center rounded-lg text-[11px] font-black transition disabled:opacity-30',
                      isHint
                        ? 'tool-ready-amber bg-amber-300 text-slate-950'
                        : hoverCol === c
                          ? 'bg-white/30 text-white'
                          : 'bg-blue-900/40 text-blue-100 hover:bg-white/25',
                    ].join(' ')}
                  >
                    ↓
                  </button>
                );
              })}
            </div>

            <div
              className="grid gap-1 rounded-2xl bg-blue-900/45 p-1"
              style={{ gridTemplateColumns: `repeat(${C4_COLS}, minmax(0, 1fr))` }}
              role="grid"
              aria-label={zh ? '四子棋棋盤' : 'Connect Four board'}
            >
              {Array.from({ length: C4_ROWS }, (_, r) =>
                Array.from({ length: C4_COLS }, (_, c) => {
                  const cell = board[r][c];
                  const isWin = winSet.has(`${r},${c}`);
                  const isLast = lastMove?.r === r && lastMove?.c === c;
                  return (
                    <button
                      key={`${r}-${c}`}
                      type="button"
                      disabled={Boolean(winResult) || isAiThinking || board[0][c] !== 0}
                      onClick={() => handleDrop(c)}
                      data-testid={`connect4-cell-${r}-${c}`}
                      aria-label={`${zh ? '列' : 'Row'} ${r + 1} ${zh ? '行' : 'Col'} ${c + 1}`}
                      className={[
                        'relative flex aspect-square items-center justify-center rounded-full border-2 transition',
                        cell === 0
                          ? 'border-blue-950/60 bg-sky-50/95 shadow-inner hover:bg-white'
                          : cell === 1
                            ? 'border-rose-800 bg-gradient-to-br from-rose-400 via-rose-500 to-rose-700 shadow-md'
                            : 'border-amber-700 bg-gradient-to-br from-yellow-200 via-amber-400 to-amber-500 shadow-md',
                        isWin ? 'ring-4 ring-white' : '',
                        isLast && !isWin ? 'ring-2 ring-cyan-200' : '',
                      ].join(' ')}
                    >
                      {isLast ? <span className="h-2 w-2 rounded-full bg-white/85" /> : null}
                    </button>
                  );
                }),
              )}
            </div>
          </div>

          {winResult ? (
            <div className="pointer-events-none absolute inset-0 z-20 flex items-center justify-center p-3">
              <div className="pointer-events-auto flex flex-wrap items-center justify-center gap-3 rounded-2xl border-2 border-amber-300 bg-amber-50/95 px-5 py-3 shadow-xl backdrop-blur-sm">
                <Trophy className="h-5 w-5 text-amber-500" />
                <span className="text-base font-black text-amber-950">{statusText}</span>
                <button type="button" onClick={() => resetGame()} className="rounded-xl border-2 border-blue-800 bg-blue-600 px-4 py-1.5 text-sm font-extrabold text-white">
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

export default Connect4Game;

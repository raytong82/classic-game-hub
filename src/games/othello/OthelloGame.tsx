import { Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import confetti from 'canvas-confetti';
import { Bot, Eye, Lightbulb, RotateCcw, Trophy, Undo2, Users, Wifi } from 'lucide-react';
import { playGameOver, playHint, playSelect, playStageClear, unlockAudio } from '../../platform/audio';
import { useContainerSize } from '../../platform/layout/useContainerSize';
import { readRoomCodeFromUrl } from '../../platform/online/roomCode';
import type { GameShellProps } from '../../platform/types';
import {
  applyOthelloMove,
  cloneOthelloBoard,
  countDiscs,
  createInitialOthelloBoard,
  findBestOthelloMove,
  getValidOthelloMoves,
  isOthelloGameOver,
  OTHELLO_SIZE,
  type Disc,
  type OthelloBoard,
  type OthelloDifficulty,
  type OthelloMode,
  type OthelloPos,
} from './engine/othello';
import {
  readOthelloRecords,
  recordOthelloAiResult,
  recordOthelloLocalGame,
  type OthelloRecords,
} from './storage/records';

const OthelloOnlineView = lazy(() =>
  import('./online/OthelloOnlineView').then((m) => ({ default: m.OthelloOnlineView })),
);

interface Snap {
  board: OthelloBoard;
  turn: Disc;
}

import { clearSavedSession, readSavedSession, useGameSessionSave } from '../../platform/sessionSave';

interface SavedOthello {
  mode: OthelloMode;
  difficulty: OthelloDifficulty;
  playerSide: Disc;
  board: OthelloBoard;
  turn: Disc;
}

export function OthelloGame({ language, muted, isOnline = true }: GameShellProps) {
  const zh = language === 'zhTW';
  const [saved] = useState<SavedOthello | null>(() => readSavedSession<SavedOthello>('othello'));
  const [mode, setMode] = useState<OthelloMode>(() => saved?.mode ?? 'ai');
  const [onlineOpen, setOnlineOpen] = useState<boolean>(
    () => Boolean(readRoomCodeFromUrl()) && isOnline,
  );
  const [offlineWarn, setOfflineWarn] = useState<boolean>(false);
  const [difficulty, setDifficulty] = useState<OthelloDifficulty>(() => saved?.difficulty ?? 'normal');
  const [playerSide, setPlayerSide] = useState<Disc>(() => saved?.playerSide ?? 1);
  const [showGuides, setShowGuides] = useState<boolean>(true);

  const [board, setBoard] = useState<OthelloBoard>(() => saved?.board ?? createInitialOthelloBoard());
  const [turn, setTurn] = useState<Disc>(() => saved?.turn ?? 1);
  const [history, setHistory] = useState<Snap[]>([]);
  const [lastMove, setLastMove] = useState<OthelloPos | null>(null);
  const [hintPos, setHintPos] = useState<OthelloPos | null>(null);
  const [passNotice, setPassNotice] = useState<string | null>(null);
  const [gameOver, setGameOver] = useState<boolean>(false);
  const [records, setRecords] = useState<OthelloRecords>(() => readOthelloRecords());

  const aiTimerRef = useRef<number | null>(null);
  const noticeTimerRef = useRef<number | null>(null);
  const { ref: boardAreaRef, size: boardAreaSize } = useContainerSize<HTMLDivElement>(340, 340);
  const boardSide = Math.max(200, Math.min(460, boardAreaSize.width - 12, boardAreaSize.height - 12));

  const aiSide: Disc = playerSide === 1 ? 2 : 1;
  const isAiThinking = !onlineOpen && mode === 'ai' && !gameOver && turn === aiSide;

  useGameSessionSave<SavedOthello>({
    gameId: 'othello',
    canSave: !onlineOpen && !gameOver && (history.length > 0 || lastMove !== null),
    getSnapshot: () => ({ mode, difficulty, playerSide, board, turn }),
  });

  useEffect(() => {
    if (gameOver) clearSavedSession('othello');
  }, [gameOver]);

  const clearTimers = useCallback(() => {
    if (aiTimerRef.current !== null) window.clearTimeout(aiTimerRef.current);
    if (noticeTimerRef.current !== null) window.clearTimeout(noticeTimerRef.current);
    aiTimerRef.current = null;
    noticeTimerRef.current = null;
  }, []);

  useEffect(() => () => clearTimers(), [clearTimers]);

  const showPassToast = useCallback((text: string) => {
    setPassNotice(text);
    if (noticeTimerRef.current !== null) window.clearTimeout(noticeTimerRef.current);
    noticeTimerRef.current = window.setTimeout(() => setPassNotice(null), 2000);
  }, []);

  const resetGame = useCallback(
    (nextMode: OthelloMode = mode, nextDiff: OthelloDifficulty = difficulty, nextSide: Disc = playerSide) => {
      clearSavedSession('othello');
      clearTimers();
      setOnlineOpen(false);
      setOfflineWarn(false);
      setMode(nextMode);
      setDifficulty(nextDiff);
      setPlayerSide(nextSide);
      setBoard(createInitialOthelloBoard());
      setTurn(1);
      setHistory([]);
      setLastMove(null);
      setHintPos(null);
      setPassNotice(null);
      setGameOver(false);
    },
    [clearTimers, mode, difficulty, playerSide],
  );

  const handleOpenOnline = () => {
    unlockAudio();
    if (!isOnline) {
      setOfflineWarn(true);
      return;
    }
    clearTimers();
    setOfflineWarn(false);
    setOnlineOpen(true);
  };

  const commitMove = useCallback(
    (curBoard: OthelloBoard, r: number, c: number, actor: Disc) => {
      const res = applyOthelloMove(curBoard, r, c, actor);
      if (!res) return;

      setHistory((prev) => [...prev, { board: cloneOthelloBoard(curBoard), turn: actor }]);
      setBoard(res.board);
      setLastMove({ r, c });
      setHintPos(null);

      if (isOthelloGameOver(res.board)) {
        setGameOver(true);
        const { black, white } = countDiscs(res.board);
        if (mode === 'local2p') {
          setRecords(recordOthelloLocalGame());
          playStageClear(muted);
          if (black !== white) {
            try {
              void confetti({ particleCount: 75, spread: 65, origin: { y: 0.6 } });
            } catch {}
          }
        } else {
          const myDiscs = playerSide === 1 ? black : white;
          const oppDiscs = playerSide === 1 ? white : black;
          if (myDiscs > oppDiscs) {
            setRecords(recordOthelloAiResult(difficulty, 'win'));
            playStageClear(muted);
            try {
              void confetti({ particleCount: 85, spread: 70, origin: { y: 0.6 } });
            } catch {}
          } else if (myDiscs < oppDiscs) {
            setRecords(recordOthelloAiResult(difficulty, 'loss'));
            playGameOver(muted);
          } else {
            setRecords(recordOthelloAiResult(difficulty, 'draw'));
            playGameOver(muted);
          }
        }
        return;
      }

      playSelect(muted);
      const nextPlayer: Disc = actor === 1 ? 2 : 1;
      if (getValidOthelloMoves(res.board, nextPlayer).length === 0) {
        showPassToast(
          nextPlayer === 1
            ? zh ? '黑棋無合法步數，自動跳過！' : 'Black has no moves — passed!'
            : zh ? '白棋無合法步數，自動跳過！' : 'White has no moves — passed!',
        );
        setTurn(actor);
      } else {
        setTurn(nextPlayer);
      }
    },
    [mode, playerSide, difficulty, muted, showPassToast, zh],
  );

  useEffect(() => {
    if (!isAiThinking) return;
    aiTimerRef.current = window.setTimeout(() => {
      aiTimerRef.current = null;
      const move = findBestOthelloMove(board, aiSide, difficulty);
      if (!move) {
        setTurn(playerSide);
        return;
      }
      commitMove(board, move.r, move.c, aiSide);
    }, 300);
    return () => {
      if (aiTimerRef.current !== null) window.clearTimeout(aiTimerRef.current);
    };
  }, [isAiThinking, board, aiSide, difficulty, playerSide, commitMove]);

  const validMoves = useMemo(() => getValidOthelloMoves(board, turn), [board, turn]);
  const validSet = useMemo(() => new Set(validMoves.map((m) => `${m.r},${m.c}`)), [validMoves]);
  const counts = useMemo(() => countDiscs(board), [board]);
  const totalDiscs = counts.black + counts.white;
  const blackPct = totalDiscs > 0 ? Math.round((counts.black / totalDiscs) * 100) : 50;

  const handleCellClick = (r: number, c: number) => {
    unlockAudio();
    if (gameOver || isAiThinking || !validSet.has(`${r},${c}`)) return;
    commitMove(board, r, c, turn);
  };

  const handleUndo = () => {
    unlockAudio();
    if (history.length === 0) return;
    clearTimers();
    const steps = mode === 'ai' && history.length >= 2 && !isAiThinking ? 2 : 1;
    const target = history[Math.max(0, history.length - steps)];
    setHistory((prev) => prev.slice(0, Math.max(0, prev.length - steps)));
    setBoard(target.board);
    setTurn(target.turn);
    setLastMove(null);
    setHintPos(null);
    setGameOver(false);
  };

  const handleHint = () => {
    unlockAudio();
    if (gameOver || isAiThinking) return;
    const move = findBestOthelloMove(board, turn, 'hard');
    if (!move) return;
    setHintPos(move);
    playHint(muted);
  };

  const totalAiWins = records.ai.easy.wins + records.ai.normal.wins + records.ai.hard.wins;
  const statusText = gameOver
    ? counts.black === counts.white
      ? zh ? `平手！(${counts.black} : ${counts.white})` : `Draw! (${counts.black} : ${counts.white})`
      : counts.black > counts.white
        ? zh ? `黑棋獲勝！(${counts.black} : ${counts.white})` : `Black Wins! (${counts.black} : ${counts.white})`
        : zh ? `白棋獲勝！(${counts.white} : ${counts.black})` : `White Wins! (${counts.white} : ${counts.black})`
    : isAiThinking
      ? zh ? '電腦思考中…' : 'AI thinking…'
      : turn === 1
        ? zh ? '輪到黑棋' : 'Black Turn'
        : zh ? '輪到白棋' : 'White Turn';

  return (
    <main className="mx-auto flex h-full min-h-0 w-full max-w-3xl flex-col gap-1.5 overflow-hidden px-2 py-1.5 sm:gap-2 sm:px-4 sm:py-2">
      <section className="shrink-0 rounded-2xl border border-emerald-200 bg-white/95 p-2 shadow-sm sm:p-2.5">
        <div className="flex flex-wrap items-center justify-between gap-1.5">
          <div className="flex flex-wrap items-center gap-1">
            <button
              type="button"
              onClick={() => resetGame('ai', difficulty, playerSide)}
              className={`inline-flex items-center gap-1 rounded-xl border-2 px-2 py-1 text-xs font-extrabold ${
                !onlineOpen && mode === 'ai' ? 'border-emerald-600 bg-emerald-600 text-white' : 'border-slate-200 bg-white text-slate-700'
              }`}
            >
              <Bot className="h-3.5 w-3.5" />
              {zh ? '人機對弈' : 'vs AI'}
            </button>
            <button
              type="button"
              onClick={() => resetGame('local2p', difficulty, playerSide)}
              className={`inline-flex items-center gap-1 rounded-xl border-2 px-2 py-1 text-xs font-extrabold ${
                !onlineOpen && mode === 'local2p' ? 'border-emerald-600 bg-emerald-600 text-white' : 'border-slate-200 bg-white text-slate-700'
              }`}
            >
              <Users className="h-3.5 w-3.5" />
              {zh ? '本機雙人' : 'Local 2P'}
            </button>
            <button
              type="button"
              onClick={handleOpenOnline}
              className={`inline-flex items-center gap-1 rounded-xl border-2 px-2 py-1 text-xs font-extrabold ${
                onlineOpen ? 'border-sky-600 bg-sky-600 text-white' : 'border-slate-200 bg-white text-slate-700 hover:border-sky-300'
              }`}
            >
              <Wifi className="h-3.5 w-3.5" />
              {zh ? '線上雙人' : 'Online 2P'}
            </button>
            {!onlineOpen && mode === 'ai' ? (
              <>
                {(['easy', 'normal', 'hard'] as OthelloDifficulty[]).map((d) => (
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
                  <span className={`h-2.5 w-2.5 rounded-full border ${playerSide === 1 ? 'border-slate-900 bg-slate-900' : 'border-slate-400 bg-white'}`} />
                  {playerSide === 1 ? (zh ? '執黑' : 'Black') : zh ? '執白' : 'White'}
                </button>
              </>
            ) : null}
          </div>

          {!onlineOpen && mode === 'ai' ? (
            <span className="inline-flex items-center gap-1 text-xs font-bold text-emerald-900">
              <Trophy className="h-3.5 w-3.5 text-amber-500" />
              {zh ? `AI 勝場 ${totalAiWins}` : `AI Wins ${totalAiWins}`}
            </span>
          ) : null}
        </div>

        {offlineWarn ? (
          <div className="mt-1.5 rounded-xl border border-amber-200 bg-amber-50 px-2.5 py-1 text-xs font-bold text-amber-900">
            {zh
              ? '目前為離線狀態，無法使用線上雙人對戰；仍可離線玩人機與本機雙人模式！'
              : 'You are offline. Online 2P requires an internet connection — vs AI and Local 2P work offline.'}
          </div>
        ) : null}

        {!onlineOpen ? (
          <>
            {/* Disc Score Bar */}
            <div className="mt-1.5 flex items-center gap-2 text-xs font-black">
              <span className="inline-flex items-center gap-1 text-slate-900">
                <span className="h-3 w-3 rounded-full bg-slate-900" />
                <span data-testid="othello-black">{counts.black}</span>
              </span>
              <div className="flex h-2.5 flex-1 overflow-hidden rounded-full border border-slate-300 bg-white shadow-inner">
                <div className="h-full bg-slate-900 transition-[width] duration-300" style={{ width: `${blackPct}%` }} />
              </div>
              <span className="inline-flex items-center gap-1 text-slate-700">
                <span data-testid="othello-white">{counts.white}</span>
                <span className="h-3 w-3 rounded-full border border-slate-400 bg-white" />
              </span>
            </div>

            <div className="mt-1.5 flex flex-wrap items-center justify-between gap-1.5 border-t border-slate-100 pt-1.5">
              <span className="text-xs font-black text-slate-800 sm:text-sm" data-testid="othello-status">
                {statusText}
              </span>
              <div className="flex flex-wrap items-center gap-1">
                <button
                  type="button"
                  onClick={() => setShowGuides((v) => !v)}
                  className={`inline-flex items-center gap-1 rounded-xl border px-2 py-1 text-xs font-bold ${
                    showGuides ? 'border-emerald-300 bg-emerald-50 text-emerald-900' : 'border-slate-200 bg-slate-50 text-slate-500'
                  }`}
                >
                  <Eye className="h-3.5 w-3.5" />
                  {zh ? '提示點' : 'Guides'}
                </button>
                <button
                  type="button"
                  data-testid="othello-tool-hint"
                  data-tool-ready={!(gameOver || isAiThinking) ? 'true' : 'false'}
                  onClick={handleHint}
                  disabled={gameOver || isAiThinking}
                  className={[
                    'relative inline-flex items-center gap-1 rounded-xl border border-amber-300 bg-amber-50 px-2 py-1 text-xs font-extrabold text-amber-900 transition hover:bg-amber-100 disabled:cursor-not-allowed disabled:opacity-40 disabled:grayscale-[40%]',
                    mode === 'local2p' && !gameOver && !isAiThinking
                      ? 'tool-ready-amber ring-1 ring-amber-300/80'
                      : '',
                  ].join(' ')}
                >
                  {mode === 'local2p' && !gameOver && !isAiThinking ? (
                    <>
                      <span
                        aria-hidden="true"
                        className="tool-ready-sheen-layer pointer-events-none absolute inset-0 overflow-hidden rounded-[inherit]"
                      />
                      <span className="absolute -right-1 -top-1 flex h-2.5 w-2.5" aria-hidden="true">
                        <span className="absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-80 motion-safe:animate-pulse" />
                        <span className="relative inline-flex h-2.5 w-2.5 rounded-full border border-white bg-emerald-500" />
                      </span>
                    </>
                  ) : null}
                  <Lightbulb className="relative h-3.5 w-3.5" />
                  <span className="relative">{zh ? '建議' : 'Hint'}</span>
                </button>
                <button
                  type="button"
                  data-testid="othello-tool-undo"
                  data-tool-ready={history.length > 0 ? 'true' : 'false'}
                  onClick={handleUndo}
                  disabled={history.length === 0}
                  className={[
                    'relative inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-slate-50 px-2 py-1 text-xs font-extrabold text-slate-700 transition hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-40 disabled:grayscale-[40%]',
                    mode === 'local2p' && history.length > 0
                      ? 'tool-ready-sky border-sky-300 bg-sky-50 text-sky-900 ring-1 ring-sky-300/80 hover:bg-sky-100'
                      : '',
                  ].join(' ')}
                >
                  {mode === 'local2p' && history.length > 0 ? (
                    <>
                      <span
                        aria-hidden="true"
                        className="tool-ready-sheen-layer pointer-events-none absolute inset-0 overflow-hidden rounded-[inherit]"
                      />
                      <span className="absolute -right-1 -top-1 flex h-2.5 w-2.5" aria-hidden="true">
                        <span className="absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-80 motion-safe:animate-pulse" />
                        <span className="relative inline-flex h-2.5 w-2.5 rounded-full border border-white bg-emerald-500" />
                      </span>
                    </>
                  ) : null}
                  <Undo2 className="relative h-3.5 w-3.5" />
                  <span className="relative">{zh ? '悔棋' : 'Undo'}</span>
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
      </section>

      {onlineOpen ? (
        <div className="min-h-0 flex-1 overflow-hidden">
          <Suspense
            fallback={
              <div className="rounded-2xl border border-sky-200 bg-white p-6 text-center text-xs font-bold text-sky-700">
                {zh ? '載入線上對戰模組中…' : 'Loading online multiplayer…'}
              </div>
            }
          >
            <OthelloOnlineView language={language} muted={muted} />
          </Suspense>
        </div>
      ) : (
        <div
          ref={boardAreaRef}
          className="relative flex min-h-0 w-full flex-1 items-center justify-center overflow-hidden"
        >
          {/* 8x8 Board */}
          <div
            className="relative rounded-3xl border-4 border-emerald-900 bg-emerald-900 p-2 shadow-xl sm:p-2.5"
            style={{ width: boardSide, height: boardSide }}
          >
            <div
              className="grid h-full w-full gap-[2px] bg-emerald-950/60"
              style={{ gridTemplateColumns: `repeat(${OTHELLO_SIZE}, minmax(0, 1fr))` }}
              role="grid"
              aria-label={zh ? '黑白棋棋盤' : 'Othello board'}
            >
              {board.map((row, r) =>
                row.map((cell, c) => {
                  const isValid = !isAiThinking && !gameOver && validSet.has(`${r},${c}`);
                  const isLast = lastMove !== null && lastMove.r === r && lastMove.c === c;
                  const isHint = hintPos !== null && hintPos.r === r && hintPos.c === c;

                  return (
                    <button
                      key={`${r},${c}`}
                      type="button"
                      data-testid={`othello-cell-${r}-${c}`}
                      data-disc={cell}
                      data-valid={isValid ? 'true' : undefined}
                      onClick={() => handleCellClick(r, c)}
                      aria-label={`${zh ? '格子' : 'Cell'} (${r + 1}, ${c + 1})`}
                      className={`relative flex aspect-square items-center justify-center bg-emerald-600 transition hover:bg-emerald-500 ${
                        isHint ? 'ring-2 ring-inset ring-amber-300' : ''
                      }`}
                    >
                      {cell !== 0 ? (
                        <span
                          className={`flex h-[82%] w-[82%] items-center justify-center rounded-full shadow-md ${
                            cell === 1
                              ? 'border border-slate-950 bg-gradient-to-br from-slate-600 via-slate-900 to-black'
                              : 'border border-slate-300 bg-gradient-to-br from-white via-slate-50 to-slate-200'
                          }`}
                        >
                          {isLast ? <span className="h-2 w-2 rounded-full bg-rose-500" /> : null}
                        </span>
                      ) : isHint ? (
                        <span className="h-[46%] w-[46%] animate-pulse rounded-full bg-amber-300/90 ring-2 ring-white" />
                      ) : showGuides && isValid ? (
                        <span className="h-[28%] w-[28%] rounded-full bg-amber-200/75" />
                      ) : null}
                    </button>
                  );
                }),
              )}
            </div>

            {passNotice ? (
              <div role="status" className="animate-toast-in pointer-events-none absolute left-1/2 top-3 z-20 whitespace-nowrap rounded-full bg-amber-600 px-4 py-1 text-xs font-extrabold text-white shadow-lg">
                {passNotice}
              </div>
            ) : null}
          </div>

          {gameOver ? (
            <div className="pointer-events-none absolute inset-0 z-20 flex items-center justify-center p-3">
              <div className="pointer-events-auto flex flex-wrap items-center justify-center gap-3 rounded-2xl border-2 border-amber-300 bg-amber-50/95 px-5 py-3 shadow-xl backdrop-blur-sm">
                <span className="text-base font-black text-amber-950">{statusText}</span>
                <button
                  type="button"
                  onClick={() => resetGame()}
                  className="rounded-xl border-2 border-emerald-800 bg-emerald-600 px-4 py-1.5 text-sm font-extrabold text-white"
                >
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
export default OthelloGame;

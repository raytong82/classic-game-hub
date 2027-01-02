import { Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import confetti from 'canvas-confetti';
import { Lightbulb, RotateCcw, Undo2, Users, Bot, Trophy, Wifi } from 'lucide-react';
import {
  playGameOver,
  playHint,
  playSelect,
  playStageClear,
  unlockAudio,
} from '../../platform/audio';
import { useContainerSize } from '../../platform/layout/useContainerSize';
import { readRoomCodeFromUrl } from '../../platform/online/roomCode';
import type { GameShellProps } from '../../platform/types';
import {
  BOARD_SIZE,
  checkWinner,
  cloneBoard,
  createEmptyBoard,
  findBestMove,
  type GomokuBoard,
  type GomokuDifficulty,
  type GomokuMode,
  type Pos,
  type Stone,
  type WinResult,
} from './engine/gomoku';
import {
  readGomokuRecords,
  recordGomokuAiResult,
  recordGomokuLocalGame,
  type GomokuRecords,
} from './storage/records';

const GomokuOnlineView = lazy(() =>
  import('./online/GomokuOnlineView').then((m) => ({ default: m.GomokuOnlineView })),
);

interface MoveEntry {
  r: number;
  c: number;
  stone: Stone;
}

const STAR_POINTS = new Set(['3,3', '3,11', '7,7', '11,3', '11,11']);

import { clearSavedSession, readSavedSession, useGameSessionSave } from '../../platform/sessionSave';

interface SavedGomoku {
  mode: GomokuMode;
  difficulty: GomokuDifficulty;
  playerSide: Stone;
  board: GomokuBoard;
  history: MoveEntry[];
  turn: Stone;
}

export function GomokuGame({ language, muted, isOnline = true }: GameShellProps) {
  const zh = language === 'zhTW';
  const [saved] = useState<SavedGomoku | null>(() => readSavedSession<SavedGomoku>('gomoku'));
  const [mode, setMode] = useState<GomokuMode>(() => saved?.mode ?? 'ai');
  const [onlineOpen, setOnlineOpen] = useState<boolean>(
    () => Boolean(readRoomCodeFromUrl()) && isOnline,
  );
  const [offlineWarn, setOfflineWarn] = useState<boolean>(false);
  const [difficulty, setDifficulty] = useState<GomokuDifficulty>(() => saved?.difficulty ?? 'normal');
  const [playerSide, setPlayerSide] = useState<Stone>(() => saved?.playerSide ?? 1); // 1 = Black first

  const [board, setBoard] = useState<GomokuBoard>(() => saved?.board ?? createEmptyBoard());
  const [history, setHistory] = useState<MoveEntry[]>(() => saved?.history ?? []);
  const [turn, setTurn] = useState<Stone>(() => saved?.turn ?? 1);
  const [winResult, setWinResult] = useState<WinResult | null>(null);
  const [hintPos, setHintPos] = useState<Pos | null>(null);
  const [records, setRecords] = useState<GomokuRecords>(() => readGomokuRecords());
  const aiTimerRef = useRef<number | null>(null);
  const { ref: boardAreaRef, size: boardAreaSize } = useContainerSize<HTMLDivElement>(340, 340);
  const boardSide = Math.max(200, Math.min(540, boardAreaSize.width - 12, boardAreaSize.height - 12));

  const aiStone: Stone = playerSide === 1 ? 2 : 1;
  const isAiThinking = !onlineOpen && mode === 'ai' && !winResult && turn === aiStone;

  useGameSessionSave<SavedGomoku>({
    gameId: 'gomoku',
    canSave: !onlineOpen && !winResult && history.length > 0,
    getSnapshot: () => ({ mode, difficulty, playerSide, board, history, turn }),
  });

  useEffect(() => {
    if (winResult) clearSavedSession('gomoku');
  }, [winResult]);

  const clearAiTimer = useCallback(() => {
    if (aiTimerRef.current !== null) {
      window.clearTimeout(aiTimerRef.current);
      aiTimerRef.current = null;
    }
  }, []);

  useEffect(() => () => clearAiTimer(), [clearAiTimer]);

  const resetGame = useCallback(
    (nextMode?: GomokuMode, nextDiff?: GomokuDifficulty, nextSide?: Stone) => {
      clearSavedSession('gomoku');
      clearAiTimer();
      setMode(nextMode ?? mode);
      setDifficulty(nextDiff ?? difficulty);
      setPlayerSide(nextSide ?? playerSide);
      setBoard(createEmptyBoard());
      setHistory([]);
      setTurn(1);
      setWinResult(null);
      setHintPos(null);
    },
    [clearAiTimer, mode, difficulty, playerSide],
  );

  const applyMove = useCallback(
    (currentBoard: GomokuBoard, r: number, c: number, stone: Stone, prevHistory: MoveEntry[]) => {
      const nextBoard = cloneBoard(currentBoard);
      nextBoard[r][c] = stone;
      const nextHistory = [...prevHistory, { r, c, stone }];
      setBoard(nextBoard);
      setHistory(nextHistory);
      setHintPos(null);

      const result = checkWinner(nextBoard);
      if (result) {
        setWinResult(result);
        if (mode === 'local2p') {
          setRecords(recordGomokuLocalGame());
          if (result.winner !== 'draw') {
            playStageClear(muted);
            try {
              void confetti({ particleCount: 70, spread: 60, origin: { y: 0.65 } });
            } catch {}
          } else {
            playGameOver(muted);
          }
        } else {
          if (result.winner === 'draw') {
            setRecords(recordGomokuAiResult(difficulty, 'draw'));
            playGameOver(muted);
          } else if (result.winner === playerSide) {
            setRecords(recordGomokuAiResult(difficulty, 'win'));
            playStageClear(muted);
            try {
              void confetti({ particleCount: 80, spread: 70, origin: { y: 0.6 } });
            } catch {}
          } else {
            setRecords(recordGomokuAiResult(difficulty, 'loss'));
            playGameOver(muted);
          }
        }
        return;
      }

      playSelect(muted);
      setTurn(stone === 1 ? 2 : 1);
    },
    [mode, difficulty, playerSide, muted],
  );

  // Trigger AI move when it's AI's turn
  useEffect(() => {
    if (!isAiThinking) return;
    aiTimerRef.current = window.setTimeout(() => {
      aiTimerRef.current = null;
      const move = findBestMove(board, aiStone, difficulty);
      applyMove(board, move.r, move.c, aiStone, history);
    }, 240);
    return () => clearAiTimer();
  }, [isAiThinking, board, aiStone, difficulty, history, applyMove, clearAiTimer]);

  const handleCellClick = (r: number, c: number) => {
    unlockAudio();
    if (winResult || isAiThinking || board[r][c] !== 0) return;
    applyMove(board, r, c, turn, history);
  };

  const handleUndo = () => {
    unlockAudio();
    if (history.length === 0) return;
    clearAiTimer();
    const steps = mode === 'ai' && !isAiThinking && history.length >= 2 && winResult?.winner !== playerSide ? 2 : 1;
    const nextHistory = history.slice(0, Math.max(0, history.length - steps));
    const nextBoard = createEmptyBoard();
    for (const m of nextHistory) {
      nextBoard[m.r][m.c] = m.stone;
    }
    setBoard(nextBoard);
    setHistory(nextHistory);
    setTurn(nextHistory.length % 2 === 0 ? 1 : 2);
    setWinResult(null);
    setHintPos(null);
  };

  const handleHint = () => {
    unlockAudio();
    if (winResult || isAiThinking) return;
    const suggestion = findBestMove(board, turn, 'hard');
    setHintPos(suggestion);
    playHint(muted);
  };

  const winningSet = useMemo(() => {
    const s = new Set<string>();
    if (winResult) {
      for (const p of winResult.line) s.add(`${p.r},${p.c}`);
    }
    return s;
  }, [winResult]);

  const lastMove = history.length > 0 ? history[history.length - 1] : null;
  const totalAiWins = records.ai.easy.wins + records.ai.normal.wins + records.ai.hard.wins;
  const diffLabel = (d: GomokuDifficulty) =>
    d === 'easy' ? (zh ? '簡單' : 'Easy') : d === 'normal' ? (zh ? '普通' : 'Normal') : zh ? '困難' : 'Hard';

  const statusText = winResult
    ? winResult.winner === 'draw'
      ? zh ? '和局！' : 'Draw!'
      : winResult.winner === 1
        ? zh ? '黑棋獲勝！' : 'Black Wins!'
        : zh ? '白棋獲勝！' : 'White Wins!'
    : isAiThinking
      ? zh ? '電腦思考中…' : 'AI thinking…'
      : turn === 1
        ? zh ? '輪到黑棋' : 'Black Turn'
        : zh ? '輪到白棋' : 'White Turn';

  return (
    <main className="mx-auto flex h-full min-h-0 w-full max-w-4xl flex-col gap-1.5 overflow-hidden px-2 py-1.5 sm:gap-2 sm:px-4 sm:py-2">
      {/* Control Bar */}
      <section className="shrink-0 rounded-2xl border border-amber-200 bg-white/95 p-2 shadow-sm sm:p-2.5">
        <div className="flex flex-wrap items-center justify-between gap-1.5">
          <div className="flex flex-wrap items-center gap-1">
            <button
              type="button"
              onClick={() => {
                setOnlineOpen(false);
                setOfflineWarn(false);
                resetGame('ai', difficulty, playerSide);
              }}
              className={`inline-flex items-center gap-1 rounded-xl border-2 px-2 py-1 text-xs font-extrabold transition ${
                !onlineOpen && mode === 'ai'
                  ? 'border-sky-500 bg-sky-500 text-white'
                  : 'border-slate-200 bg-white text-slate-700 hover:border-sky-300'
              }`}
            >
              <Bot className="h-3.5 w-3.5" />
              {zh ? '人機對弈' : 'vs AI'}
            </button>
            <button
              type="button"
              onClick={() => {
                setOnlineOpen(false);
                setOfflineWarn(false);
                resetGame('local2p', difficulty, playerSide);
              }}
              className={`inline-flex items-center gap-1 rounded-xl border-2 px-2 py-1 text-xs font-extrabold transition ${
                !onlineOpen && mode === 'local2p'
                  ? 'border-sky-500 bg-sky-500 text-white'
                  : 'border-slate-200 bg-white text-slate-700 hover:border-sky-300'
              }`}
            >
              <Users className="h-3.5 w-3.5" />
              {zh ? '本機雙人' : 'Local 2P'}
            </button>
            <button
              type="button"
              onClick={() => {
                unlockAudio();
                if (!isOnline) {
                  setOfflineWarn(true);
                  return;
                }
                clearAiTimer();
                setOfflineWarn(false);
                setOnlineOpen(true);
              }}
              className={`inline-flex items-center gap-1 rounded-xl border-2 px-2 py-1 text-xs font-extrabold transition ${
                onlineOpen
                  ? 'border-emerald-500 bg-emerald-600 text-white'
                  : isOnline
                    ? 'border-emerald-200 bg-emerald-50 text-emerald-800 hover:border-emerald-400'
                    : 'border-slate-200 bg-slate-100 text-slate-400'
              }`}
            >
              <Wifi className="h-3.5 w-3.5" />
              {zh ? '線上雙人' : 'Online 2P'}
            </button>

            {!onlineOpen && mode === 'ai' && (
              <>
                <span className="mx-0.5 text-slate-300">|</span>
                {(['easy', 'normal', 'hard'] as GomokuDifficulty[]).map((d) => (
                  <button
                    key={d}
                    type="button"
                    onClick={() => resetGame('ai', d, playerSide)}
                    className={`rounded-lg px-2 py-0.5 text-xs font-bold transition ${
                      difficulty === d
                        ? 'bg-amber-400 text-amber-950'
                        : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                    }`}
                  >
                    {diffLabel(d)}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => resetGame('ai', difficulty, playerSide === 1 ? 2 : 1)}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-2 py-0.5 text-xs font-bold text-slate-700 hover:bg-slate-100"
                >
                  <span
                    className={`h-2.5 w-2.5 rounded-full border ${
                      playerSide === 1 ? 'border-slate-900 bg-slate-900' : 'border-slate-400 bg-white'
                    }`}
                  />
                  {playerSide === 1 ? (zh ? '執黑' : 'Black') : zh ? '執白' : 'White'}
                </button>
              </>
            )}
          </div>

          <div className="flex items-center gap-1 text-xs font-bold text-amber-900">
            <Trophy className="h-3.5 w-3.5 text-amber-500" />
            <span>
              {zh ? `AI 勝場 ${totalAiWins}` : `AI Wins ${totalAiWins}`}
            </span>
          </div>
        </div>

        {offlineWarn ? (
          <div className="mt-1.5 rounded-xl border border-amber-200 bg-amber-50 px-2.5 py-1 text-xs font-bold text-amber-900">
            {zh
              ? '目前為離線模式，線上雙人對戰需要網際網路連線（單機 AI 與本機雙人可離線遊玩）。'
              : 'You are offline. Online 2P requires internet (vs AI and Local 2P remain fully offline).'}
          </div>
        ) : null}

        {!onlineOpen ? (
          <div className="mt-1.5 flex flex-wrap items-center justify-between gap-1.5 border-t border-slate-100 pt-1.5">
            <div className="flex items-center gap-1.5">
              <span
                className={`h-3.5 w-3.5 rounded-full border-2 shadow-sm ${
                  turn === 1 ? 'border-slate-900 bg-slate-800' : 'border-slate-400 bg-white'
                }`}
              />
              <span className="text-xs font-black text-slate-800 sm:text-sm" data-testid="gomoku-status">
                {statusText}
              </span>
              <span className="rounded-lg bg-slate-100 px-1.5 py-0.5 text-[11px] font-bold text-slate-600">
                {zh ? `第 ${history.length} 手` : `Move ${history.length}`}
              </span>
            </div>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                data-testid="gomoku-tool-hint"
                data-tool-ready={!(Boolean(winResult) || isAiThinking) ? 'true' : 'false'}
                onClick={handleHint}
                disabled={Boolean(winResult) || isAiThinking}
                className={[
                  'relative inline-flex items-center gap-1 rounded-xl border border-amber-300 bg-amber-50 px-2 py-1 text-xs font-extrabold text-amber-900 transition hover:bg-amber-100 disabled:cursor-not-allowed disabled:opacity-40 disabled:grayscale-[40%]',
                  mode === 'local2p' && !winResult && !isAiThinking
                    ? 'tool-ready-amber ring-1 ring-amber-300/80'
                    : '',
                ].join(' ')}
              >
                {mode === 'local2p' && !winResult && !isAiThinking ? (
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
                data-testid="gomoku-tool-undo"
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
                className="inline-flex items-center gap-1 rounded-xl border border-sky-200 bg-sky-50 px-2 py-1 text-xs font-extrabold text-sky-800 transition hover:bg-sky-100"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                {zh ? '重開' : 'Restart'}
              </button>
            </div>
          </div>
        ) : null}
      </section>

      {onlineOpen ? (
        <div className="min-h-0 flex-1 overflow-hidden">
          <Suspense
            fallback={
              <div className="rounded-2xl border border-sky-200 bg-white p-8 text-center text-sm font-bold text-sky-700 shadow-sm">
                {zh ? '載入線上對戰模組中…' : 'Loading Online 2P…'}
              </div>
            }
          >
            <GomokuOnlineView language={language} muted={muted} />
          </Suspense>
        </div>
      ) : (
        <div
          ref={boardAreaRef}
          className="relative flex min-h-0 w-full flex-1 items-center justify-center overflow-hidden"
        >
          {/* 15x15 Wood Board */}
          <div
            className="rounded-3xl border-4 border-amber-800/40 bg-gradient-to-br from-amber-200 via-amber-300/90 to-amber-400/80 p-1.5 shadow-xl sm:p-2.5"
            style={{ width: boardSide, height: boardSide }}
          >
            <div
              className="grid h-full w-full"
              style={{ gridTemplateColumns: `repeat(${BOARD_SIZE}, minmax(0, 1fr))` }}
              role="grid"
              aria-label={zh ? '五子棋棋盤' : 'Gomoku board'}
            >
              {board.map((row, r) =>
                row.map((cell, c) => {
                  const key = `${r},${c}`;
                  const isLast = lastMove !== null && lastMove.r === r && lastMove.c === c;
                  const isWin = winningSet.has(key);
                  const isHint = hintPos !== null && hintPos.r === r && hintPos.c === c;
                  const isStar = STAR_POINTS.has(key);

                  return (
                    <button
                      key={key}
                      type="button"
                      data-testid={`gomoku-cell-${r}-${c}`}
                      data-stone={cell}
                      onClick={() => handleCellClick(r, c)}
                      aria-label={`${zh ? '位置' : 'Cell'} (${r + 1}, ${c + 1})`}
                      className="relative flex aspect-square items-center justify-center focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-500"
                    >
                      {/* Grid crosshair lines */}
                      <span
                        className="pointer-events-none absolute top-1/2 h-[1.5px] -translate-y-1/2 bg-amber-900/65"
                        style={{
                          left: c === 0 ? '50%' : '0',
                          right: c === BOARD_SIZE - 1 ? '50%' : '0',
                        }}
                      />
                      <span
                        className="pointer-events-none absolute left-1/2 w-[1.5px] -translate-x-1/2 bg-amber-900/65"
                        style={{
                          top: r === 0 ? '50%' : '0',
                          bottom: r === BOARD_SIZE - 1 ? '50%' : '0',
                        }}
                      />

                      {/* Star point */}
                      {isStar && cell === 0 ? (
                        <span className="pointer-events-none h-1.5 w-1.5 rounded-full bg-amber-950/80 sm:h-2 sm:w-2" />
                      ) : null}

                      {/* Hint ring */}
                      {isHint && cell === 0 ? (
                        <span className="pointer-events-none absolute h-[74%] w-[74%] animate-pulse rounded-full border-2 border-emerald-600 bg-emerald-400/35" />
                      ) : null}
                      {isHint && cell === 0 ? (
                        <span className="pointer-events-none absolute h-[58%] w-[58%] rounded-full border-2 border-emerald-700 bg-emerald-300/60" />
                      ) : null}

                      {/* Stone */}
                      {cell !== 0 ? (
                        <span
                          className={[
                            'relative z-10 flex h-[86%] w-[86%] items-center justify-center rounded-full shadow-md',
                            cell === 1
                              ? 'border border-slate-950 bg-gradient-to-br from-slate-600 via-slate-900 to-black'
                              : 'border border-slate-400 bg-gradient-to-br from-white via-slate-50 to-slate-300',
                            isWin ? 'ring-2 ring-amber-400 ring-offset-1 ring-offset-amber-200' : '',
                          ].join(' ')}
                        >
                          {isLast ? (
                            <span className="h-2 w-2 rounded-full bg-rose-500 shadow-sm sm:h-2.5 sm:w-2.5" />
                          ) : null}
                        </span>
                      ) : null}
                    </button>
                  );
                }),
              )}
            </div>
          </div>

          {/* Win overlay */}
          {winResult ? (
            <div className="pointer-events-none absolute inset-0 z-20 flex items-center justify-center p-3">
              <div className="pointer-events-auto flex flex-wrap items-center justify-center gap-3 rounded-2xl border-2 border-amber-300 bg-amber-50/95 px-5 py-3 shadow-xl backdrop-blur-sm">
                <span className="text-base font-black text-amber-950">{statusText}</span>
                <button
                  type="button"
                  onClick={() => resetGame()}
                  className="rounded-xl border-2 border-sky-700 bg-sky-500 px-4 py-1.5 text-sm font-extrabold text-white hover:bg-sky-400"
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
export default GomokuGame;

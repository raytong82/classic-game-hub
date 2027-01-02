import { Suspense, lazy, useCallback, useEffect, useState } from 'react';
import confetti from 'canvas-confetti';
import { Bomb, Flag, Lightbulb, Pickaxe, RotateCcw, Shield, Trophy, User, Users, Wifi } from 'lucide-react';
import {
  playGameOver,
  playHint,
  playMatch,
  playSelect,
  playStageClear,
  unlockAudio,
} from '../../platform/audio';
import { LandscapeHintBar } from '../../platform/layout/LandscapeHintBar';
import { useContainerSize } from '../../platform/layout/useContainerSize';
import { readRoomCodeFromUrl } from '../../platform/online/roomCode';
import type { GameShellProps } from '../../platform/types';
import {
  MINE_FLAGS_CONFIGS,
  applyMineFlagsClick,
  countMineFlagsScores,
  createMineFlagsBoard,
  type MineFlagsBoard,
  type MineFlagsPreset,
} from './engine/mineFlags';
import {
  checkMineWin,
  chordReveal,
  countFlags,
  createEmptyMineBoard,
  findSafeHintCell,
  MINE_CONFIGS,
  placeMinesSafe,
  revealAllMines,
  revealCell,
  toggleFlag,
  type MineBoard,
  type MineDifficulty,
} from './engine/minesweeper';
import { readMineRecords, recordMineOutcome, type MineRecords } from './storage/records';

const MineFlagsOnlineView = lazy(() =>
  import('./online/MineFlagsOnlineView').then((m) => ({ default: m.MineFlagsOnlineView })),
);

const NUM_COLORS: Record<number, string> = {
  1: 'text-blue-600',
  2: 'text-emerald-600',
  3: 'text-rose-600',
  4: 'text-indigo-700',
  5: 'text-amber-800',
  6: 'text-cyan-700',
  7: 'text-slate-900',
  8: 'text-slate-600',
};

type MinePhase = 'ready' | 'playing' | 'won' | 'lost';
type MineMode = 'solo' | 'flagsLocal';

function randomSeed(): number {
  return Math.floor(Math.random() * 2147483646) + 1;
}

import { clearSavedSession, readSavedSession, useGameSessionSave } from '../../platform/sessionSave';

interface SavedMinesweeper {
  mode: MineMode;
  difficulty: MineDifficulty;
  board: MineBoard;
  phase: MinePhase;
  hintsLeft: number;
  shieldUsed: boolean;
  elapsedSeconds: number;
  flagsPreset: MineFlagsPreset;
  flagsBoard: MineFlagsBoard;
  flagsTurn: 1 | 2;
}

export function MinesweeperGame({ language, muted, isOnline = true }: GameShellProps) {
  const zh = language === 'zhTW';
  const [saved] = useState<SavedMinesweeper | null>(() => readSavedSession<SavedMinesweeper>('minesweeper'));
  const [mode, setMode] = useState<MineMode>(() => saved?.mode ?? 'solo');
  const [onlineOpen, setOnlineOpen] = useState<boolean>(
    () => Boolean(readRoomCodeFromUrl()) && isOnline,
  );
  const [offlineWarn, setOfflineWarn] = useState<boolean>(false);

  // Solo state
  const [difficulty, setDifficulty] = useState<MineDifficulty>(() => saved?.difficulty ?? 'easy');
  const [board, setBoard] = useState<MineBoard>(() =>
    saved?.board ?? createEmptyMineBoard(MINE_CONFIGS.easy.rows, MINE_CONFIGS.easy.cols),
  );
  const [phase, setPhase] = useState<MinePhase>(() => saved?.phase ?? 'ready');
  const [tool, setTool] = useState<'dig' | 'flag'>('dig');
  const [hintsLeft, setHintsLeft] = useState<number>(() => saved?.hintsLeft ?? MINE_CONFIGS.easy.hints);
  const [hintCell, setHintCell] = useState<{ r: number; c: number } | null>(null);
  const [undoAvailable, setUndoAvailable] = useState<MineBoard | null>(null);
  const [shieldUsed, setShieldUsed] = useState<boolean>(() => saved?.shieldUsed ?? false);
  const [elapsedSeconds, setElapsedSeconds] = useState<number>(() => saved?.elapsedSeconds ?? 0);
  const [records, setRecords] = useState<MineRecords>(() => readMineRecords());

  // Local 2P Minesweeper Flags state
  const [flagsPreset, setFlagsPreset] = useState<MineFlagsPreset>(() => saved?.flagsPreset ?? 'compact');
  const [flagsBoard, setFlagsBoard] = useState<MineFlagsBoard>(() =>
    saved?.flagsBoard ?? createMineFlagsBoard('compact', randomSeed()),
  );
  const [flagsTurn, setFlagsTurn] = useState<1 | 2>(() => saved?.flagsTurn ?? 1);
  const [flagsWinner, setFlagsWinner] = useState<0 | 1 | 2>(0);
  const [flagsLastPos, setFlagsLastPos] = useState<{ r: number; c: number } | null>(null);
  const [flagsToast, setFlagsToast] = useState<string | null>(null);

  const cfg = MINE_CONFIGS[difficulty];
  const flagsCfg = MINE_FLAGS_CONFIGS[flagsPreset];
  const flagsScores = countMineFlagsScores(flagsBoard);

  useGameSessionSave<SavedMinesweeper>({
    gameId: 'minesweeper',
    canSave:
      !onlineOpen &&
      ((mode === 'solo' && phase === 'playing') ||
        (mode === 'flagsLocal' && flagsWinner === 0 && (flagsScores.p1 > 0 || flagsScores.p2 > 0))),
    getSnapshot: () => ({
      mode,
      difficulty,
      board,
      phase,
      hintsLeft,
      shieldUsed,
      elapsedSeconds,
      flagsPreset,
      flagsBoard,
      flagsTurn,
    }),
  });

  useEffect(() => {
    if (phase === 'won' || phase === 'lost' || flagsWinner !== 0) {
      clearSavedSession('minesweeper');
    }
  }, [phase, flagsWinner]);
  const boardSize = useContainerSize<HTMLDivElement>(340, 340);

  const resetGame = useCallback(
    (nextDiff: MineDifficulty = difficulty) => {
      const nextCfg = MINE_CONFIGS[nextDiff];
      setOnlineOpen(false);
      setOfflineWarn(false);
      setMode('solo');
      setDifficulty(nextDiff);
      setBoard(createEmptyMineBoard(nextCfg.rows, nextCfg.cols));
      setPhase('ready');
      setTool('dig');
      setHintsLeft(nextCfg.hints);
      setHintCell(null);
      setUndoAvailable(null);
      setShieldUsed(false);
      setElapsedSeconds(0);
    },
    [difficulty],
  );

  const resetFlagsLocal = useCallback(
    (nextPreset: MineFlagsPreset = flagsPreset) => {
      setOnlineOpen(false);
      setOfflineWarn(false);
      setMode('flagsLocal');
      setFlagsPreset(nextPreset);
      setFlagsBoard(createMineFlagsBoard(nextPreset, randomSeed()));
      setFlagsTurn(1);
      setFlagsWinner(0);
      setFlagsLastPos(null);
      setFlagsToast(null);
    },
    [flagsPreset],
  );

  const handleOpenOnline = () => {
    unlockAudio();
    if (!isOnline) {
      setOfflineWarn(true);
      return;
    }
    setOfflineWarn(false);
    setOnlineOpen(true);
  };

  useEffect(() => {
    if (onlineOpen || mode !== 'solo' || phase !== 'playing') return;
    const id = window.setInterval(() => {
      if (typeof document !== 'undefined' && document.hidden) return;
      setElapsedSeconds((prev) => prev + 1);
    }, 1000);
    return () => window.clearInterval(id);
  }, [onlineOpen, mode, phase]);

  const finishOutcome = useCallback(
    (nextBoard: MineBoard, won: boolean) => {
      if (won) {
        setBoard(nextBoard);
        setPhase('won');
        setUndoAvailable(null);
        setRecords(recordMineOutcome(difficulty, true, elapsedSeconds));
        playStageClear(muted);
        try {
          void confetti({ particleCount: 85, spread: 70, origin: { y: 0.6 } });
        } catch {}
      } else {
        setBoard(revealAllMines(nextBoard));
        setPhase('lost');
        setRecords(recordMineOutcome(difficulty, false, elapsedSeconds));
        playGameOver(muted);
      }
    },
    [difficulty, elapsedSeconds, muted],
  );

  const handleDig = (r: number, c: number) => {
    if (phase === 'won' || phase === 'lost') return;
    setHintCell(null);

    if (phase === 'ready') {
      const populated = placeMinesSafe(board, cfg.mines, r, c);
      const outcome = revealCell(populated, r, c);
      setPhase('playing');
      playSelect(muted);
      if (checkMineWin(outcome.board)) {
        finishOutcome(outcome.board, true);
      } else {
        setBoard(outcome.board);
      }
      return;
    }

    const cell = board[r][c];
    if (cell.flagged) return;

    const prevSnapshot = board;
    const outcome = cell.revealed ? chordReveal(board, r, c) : revealCell(board, r, c);
    if (outcome.revealedCount === 0) return;

    if (outcome.hitMine) {
      if (!shieldUsed) {
        setUndoAvailable(prevSnapshot);
      }
      finishOutcome(outcome.board, false);
      return;
    }

    playSelect(muted);
    if (checkMineWin(outcome.board)) {
      finishOutcome(outcome.board, true);
    } else {
      setBoard(outcome.board);
    }
  };

  const handleCellClick = (r: number, c: number) => {
    unlockAudio();
    if (phase === 'won' || phase === 'lost') return;
    if (tool === 'flag') {
      if (board[r][c].revealed) {
        handleDig(r, c);
      } else {
        setBoard(toggleFlag(board, r, c));
        playSelect(muted);
      }
      return;
    }
    handleDig(r, c);
  };

  const handleContextMenu = (e: React.MouseEvent, r: number, c: number) => {
    e.preventDefault();
    unlockAudio();
    if (phase === 'won' || phase === 'lost' || board[r][c].revealed) return;
    setBoard(toggleFlag(board, r, c));
    playSelect(muted);
  };

  const handleHint = () => {
    unlockAudio();
    if (phase !== 'playing' || hintsLeft <= 0) return;
    const safe = findSafeHintCell(board);
    if (!safe) return;
    setHintsLeft((prev) => Math.max(0, prev - 1));
    setHintCell(safe);
    playHint(muted);
  };

  const handleUndoMine = () => {
    unlockAudio();
    if (!undoAvailable || shieldUsed || phase !== 'lost') return;
    setBoard(undoAvailable);
    setUndoAvailable(null);
    setShieldUsed(true);
    setPhase('playing');
    playHint(muted);
  };

  const handleFlagsCellClick = (r: number, c: number) => {
    unlockAudio();
    if (flagsWinner !== 0) return;
    const res = applyMineFlagsClick(flagsBoard, r, c, flagsTurn);
    if (!res.valid) return;
    setFlagsBoard(res.board);
    setFlagsLastPos({ r, c });

    const nextScores = countMineFlagsScores(res.board);
    if (res.hitMine) {
      const actorScore = flagsTurn === 1 ? nextScores.p1 : nextScores.p2;
      if (actorScore >= flagsCfg.target) {
        setFlagsWinner(flagsTurn);
        playStageClear(muted);
        try {
          void confetti({ particleCount: 90, spread: 70, origin: { y: 0.6 } });
        } catch {}
      } else {
        playMatch(2, muted);
        const msg = zh
          ? `P${flagsTurn} 找到地雷！+1 分並繼續行動`
          : `P${flagsTurn} found a mine! +1 & bonus turn!`;
        setFlagsToast(msg);
        window.setTimeout(() => setFlagsToast((cur) => (cur === msg ? null : cur)), 1400);
      }
    } else {
      playSelect(muted);
      setFlagsTurn((t) => (t === 1 ? 2 : 1));
    }
  };

  const minesRemaining = cfg.mines - countFlags(board);
  const bestTime = records[difficulty].bestTimeSeconds;
  const calcCellPx = (rows: number, cols: number) => {
    const gap = 2;
    const availW = Math.max(180, boardSize.width - 20);
    const availH = Math.max(180, boardSize.height - 20);
    return Math.max(16, Math.min(38, Math.floor(Math.min((availW - (cols - 1) * gap) / cols, (availH - (rows - 1) * gap) / rows))));
  };
  const cellPx = calcCellPx(cfg.rows, cfg.cols);
  const flagsCellPx = calcCellPx(flagsCfg.rows, flagsCfg.cols);
  const diffLabel = (d: MineDifficulty) =>
    d === 'easy' ? (zh ? '簡單' : 'Easy') : d === 'normal' ? (zh ? '普通' : 'Normal') : zh ? '困難' : 'Hard';
  const showWideHint = !onlineOpen && ((mode === 'solo' && difficulty === 'hard') || (mode === 'flagsLocal' && flagsPreset === 'classic'));

  return (
    <main className="mx-auto flex h-full min-h-0 w-full max-w-4xl flex-col gap-1.5 overflow-hidden px-2 py-1.5 sm:gap-2 sm:px-4 sm:py-2">
      {showWideHint ? <LandscapeHintBar gameId="minesweeper-16" language={language} /> : null}

      <section className="shrink-0 rounded-2xl border border-slate-200 bg-white/95 p-2 shadow-sm sm:p-2.5">
        <div className="flex flex-wrap items-center justify-between gap-1.5">
          <div className="flex flex-wrap items-center gap-1">
            <button
              type="button"
              onClick={() => resetGame(difficulty)}
              className={`inline-flex items-center gap-1 rounded-xl border-2 px-2 py-1 text-[11px] font-extrabold transition sm:px-2.5 sm:text-xs ${
                !onlineOpen && mode === 'solo'
                  ? 'border-slate-800 bg-slate-800 text-white'
                  : 'border-slate-200 bg-white text-slate-700'
              }`}
            >
              <User className="h-3.5 w-3.5" />
              {zh ? '經典單機' : 'Solo'}
            </button>
            <button
              type="button"
              onClick={() => resetFlagsLocal(flagsPreset)}
              className={`inline-flex items-center gap-1 rounded-xl border-2 px-2 py-1 text-[11px] font-extrabold transition sm:px-2.5 sm:text-xs ${
                !onlineOpen && mode === 'flagsLocal'
                  ? 'border-slate-800 bg-slate-800 text-white'
                  : 'border-slate-200 bg-white text-slate-700'
              }`}
            >
              <Users className="h-3.5 w-3.5" />
              {zh ? '雙人搶旗 (本機)' : 'Flags Local 2P'}
            </button>
            <button
              type="button"
              onClick={handleOpenOnline}
              className={`inline-flex items-center gap-1 rounded-xl border-2 px-2 py-1 text-[11px] font-extrabold transition sm:px-2.5 sm:text-xs ${
                onlineOpen
                  ? 'border-sky-600 bg-sky-600 text-white'
                  : 'border-slate-200 bg-white text-slate-700 hover:border-sky-300'
              }`}
            >
              <Wifi className="h-3.5 w-3.5" />
              {zh ? '雙人搶旗 (線上)' : 'Flags Online 2P'}
            </button>
          </div>

          {!onlineOpen && mode === 'solo' ? (
            <div className="flex items-center gap-1 text-[11px] font-bold text-slate-700 sm:text-xs">
              <Trophy className="h-3.5 w-3.5 text-amber-500" />
              <span>
                {bestTime !== null
                  ? zh ? `最快 ${bestTime}s` : `Best ${bestTime}s`
                  : zh ? '尚無紀錄' : 'No record'}
              </span>
            </div>
          ) : null}
        </div>

        {offlineWarn ? (
          <div className="mt-1.5 rounded-xl border border-amber-200 bg-amber-50 px-2.5 py-1 text-[11px] font-bold text-amber-900">
            {zh
              ? '目前為離線狀態，無法使用線上雙人對戰；仍可離線玩經典單機與本機雙人搶旗！'
              : 'You are offline. Online 2P requires an internet connection — Solo and Flags Local 2P work offline.'}
          </div>
        ) : null}

        {!onlineOpen && mode === 'solo' ? (
          <>
            <div className="mt-1.5 flex flex-wrap items-center gap-1 border-t border-slate-100 pt-1.5">
              {(['easy', 'normal', 'hard'] as MineDifficulty[]).map((d) => (
                <button
                  key={d}
                  type="button"
                  onClick={() => resetGame(d)}
                  className={`rounded-lg px-2 py-0.5 text-[11px] font-extrabold transition sm:px-2.5 sm:py-1 sm:text-xs ${
                    difficulty === d
                      ? 'bg-slate-800 text-white'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                  }`}
                >
                  {diffLabel(d)} ({MINE_CONFIGS[d].rows}×{MINE_CONFIGS[d].cols})
                </button>
              ))}
            </div>

            <div className="mt-1.5 flex flex-wrap items-center justify-between gap-1.5 border-t border-slate-100 pt-1.5">
              <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-black sm:text-xs">
                <span className="inline-flex items-center gap-1 rounded-lg bg-rose-50 px-2 py-0.5 text-rose-700">
                  <Bomb className="h-3.5 w-3.5" />
                  <span data-testid="mine-remaining">{minesRemaining}</span>
                </span>
                <span className="rounded-lg bg-sky-50 px-2 py-0.5 text-sky-800 tabular-nums">
                  {Math.floor(elapsedSeconds / 60)}:{String(elapsedSeconds % 60).padStart(2, '0')}
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-1">
                <div className="inline-flex overflow-hidden rounded-lg border border-slate-200 bg-slate-100 p-0.5">
                  <button
                    type="button"
                    onClick={() => setTool('dig')}
                    className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[11px] font-extrabold transition sm:text-xs ${
                      tool === 'dig' ? 'bg-sky-500 text-white shadow-sm' : 'text-slate-600'
                    }`}
                  >
                    <Pickaxe className="h-3.5 w-3.5" />
                    {zh ? '挖開' : 'Dig'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setTool('flag')}
                    className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[11px] font-extrabold transition sm:text-xs ${
                      tool === 'flag' ? 'bg-rose-500 text-white shadow-sm' : 'text-slate-600'
                    }`}
                  >
                    <Flag className="h-3.5 w-3.5" />
                    {zh ? '插旗' : 'Flag'}
                  </button>
                </div>

                <button
                  type="button"
                  onClick={handleHint}
                  disabled={phase !== 'playing' || hintsLeft <= 0}
                  className="inline-flex items-center gap-1 rounded-lg border border-amber-300 bg-amber-50 px-2 py-1 text-[11px] font-extrabold text-amber-900 hover:bg-amber-100 active:brightness-95 disabled:opacity-45 sm:text-xs"
                >
                  <Lightbulb className="h-3.5 w-3.5" />
                  {zh ? '提示' : 'Hint'} ({hintsLeft})
                </button>

                <button
                  type="button"
                  onClick={() => resetGame()}
                  className="inline-flex items-center gap-1 rounded-lg border border-sky-200 bg-sky-50 px-2 py-1 text-[11px] font-extrabold text-sky-800 hover:bg-sky-100 active:brightness-95 sm:text-xs"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  {zh ? '重開' : 'Restart'}
                </button>
              </div>
            </div>
          </>
        ) : null}

        {!onlineOpen && mode === 'flagsLocal' ? (
          <>
            <div className="mt-1.5 flex flex-wrap items-center justify-between gap-1.5 border-t border-slate-100 pt-1.5">
              <div className="flex flex-wrap items-center gap-1">
                {(['compact', 'classic'] as MineFlagsPreset[]).map((p) => (
                  <button
                    key={p}
                    type="button"
                    onClick={() => resetFlagsLocal(p)}
                    className={`rounded-lg px-2 py-0.5 text-[11px] font-extrabold transition sm:px-2.5 sm:py-1 sm:text-xs ${
                      flagsPreset === p ? 'bg-slate-800 text-white' : 'bg-slate-100 text-slate-600'
                    }`}
                  >
                    {p === 'compact'
                      ? zh ? '10×10（先搶 10 雷）' : '10×10 (First to 10)'
                      : zh ? '16×16（先搶 26 雷）' : '16×16 (First to 26)'}
                  </button>
                ))}
              </div>
              <button
                type="button"
                onClick={() => resetFlagsLocal(flagsPreset)}
                className="inline-flex items-center gap-1 rounded-lg border border-sky-200 bg-sky-50 px-2 py-1 text-[11px] font-extrabold text-sky-800 active:brightness-95 sm:text-xs"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                {zh ? '重開' : 'Restart'}
              </button>
            </div>

            <div className="mt-1.5 grid grid-cols-2 gap-1.5 text-[11px] font-black sm:text-xs">
              <div
                className={`flex items-center justify-between rounded-xl border-2 px-2.5 py-1 ${
                  flagsWinner === 0 && flagsTurn === 1
                    ? 'border-sky-500 bg-sky-50 text-sky-900'
                    : 'border-slate-200 bg-slate-50 text-slate-600'
                }`}
              >
                <span className="inline-flex items-center gap-1">
                  <Flag className="h-3 w-3 fill-sky-500 text-sky-600" />
                  {zh ? '藍旗 P1' : 'Blue P1'}
                </span>
                <span data-testid="mine-flags-p1" className="tabular-nums">
                  {flagsScores.p1}/{flagsCfg.target}
                </span>
              </div>
              <div
                className={`flex items-center justify-between rounded-xl border-2 px-2.5 py-1 ${
                  flagsWinner === 0 && flagsTurn === 2
                    ? 'border-rose-500 bg-rose-50 text-rose-900'
                    : 'border-slate-200 bg-slate-50 text-slate-600'
                }`}
              >
                <span className="inline-flex items-center gap-1">
                  <Flag className="h-3 w-3 fill-rose-500 text-rose-600" />
                  {zh ? '紅旗 P2' : 'Red P2'}
                </span>
                <span data-testid="mine-flags-p2" className="tabular-nums">
                  {flagsScores.p2}/{flagsCfg.target}
                </span>
              </div>
            </div>

            <div className="mt-1 text-center text-[11px] font-bold text-slate-500">
              <span data-testid="mine-flags-turn">
                {flagsWinner !== 0
                  ? zh ? `P${flagsWinner} 獲勝！` : `P${flagsWinner} Wins!`
                  : zh
                    ? `輪到 ${flagsTurn === 1 ? '藍旗 P1' : '紅旗 P2'} · 剩 ${flagsScores.minesLeft} 顆雷`
                    : `P${flagsTurn} Turn · ${flagsScores.minesLeft} mines left`}
              </span>
            </div>
          </>
        ) : null}
      </section>

      {onlineOpen ? (
        <div className="flex min-h-0 flex-1 flex-col overflow-y-auto">
          <Suspense
            fallback={
              <div className="rounded-2xl border border-sky-200 bg-white p-6 text-center text-xs font-bold text-sky-700">
                {zh ? '載入線上對戰模組中…' : 'Loading online multiplayer…'}
              </div>
            }
          >
            <MineFlagsOnlineView language={language} muted={muted} />
          </Suspense>
        </div>
      ) : mode === 'flagsLocal' ? (
        <div ref={boardSize.ref} className="relative flex min-h-0 w-full flex-1 items-center justify-center overflow-hidden">
          {flagsToast ? (
            <div className="animate-toast-in pointer-events-none absolute left-1/2 top-2 z-30 whitespace-nowrap rounded-full bg-amber-500 px-3.5 py-1 text-xs font-black text-slate-950 shadow-lg">
              {flagsToast}
            </div>
          ) : null}

          <div className="rounded-2xl border-2 border-slate-300 bg-slate-200/90 p-1.5 shadow-inner sm:p-2.5">
            <div
              className="mx-auto grid w-fit gap-0.5 rounded-xl bg-slate-300 p-0.5 shadow"
              style={{ gridTemplateColumns: `repeat(${flagsCfg.cols}, ${flagsCellPx}px)` }}
              role="grid"
              aria-label={zh ? '雙人掃雷搶旗棋盤' : 'Minesweeper Flags board'}
            >
              {flagsBoard.map((row) =>
                row.map((cell) => {
                  const isLast = flagsLastPos !== null && flagsLastPos.r === cell.r && flagsLastPos.c === cell.c;
                  const iconSize = flagsCellPx < 22 ? 'h-3 w-3' : 'h-4 w-4';
                  return (
                    <button
                      key={`${cell.r},${cell.c}`}
                      type="button"
                      data-testid={`mine-flags-cell-${cell.r}-${cell.c}`}
                      onClick={() => handleFlagsCellClick(cell.r, cell.c)}
                      aria-label={`${zh ? '格子' : 'Cell'} (${cell.r + 1}, ${cell.c + 1})`}
                      style={{ width: flagsCellPx, height: flagsCellPx }}
                      className={[
                        'flex items-center justify-center rounded-[4px] border font-black transition-colors select-none',
                        flagsCellPx < 22 ? 'text-[10px]' : 'text-xs',
                        cell.state === 'mine1'
                          ? 'border-sky-500 bg-sky-200'
                          : cell.state === 'mine2'
                            ? 'border-rose-500 bg-rose-200'
                            : cell.state === 'safe'
                              ? 'border-slate-200/80 bg-slate-50'
                              : 'border-slate-400 bg-slate-200 hover:bg-slate-100',
                        isLast ? 'shadow-[inset_0_0_0_2px_rgba(245,158,11,0.9)]' : '',
                      ].join(' ')}
                    >
                      {cell.state === 'mine1' ? (
                        <Flag className={`${iconSize} fill-sky-600 text-sky-700`} />
                      ) : cell.state === 'mine2' ? (
                        <Flag className={`${iconSize} fill-rose-600 text-rose-700`} />
                      ) : cell.state === 'safe' && cell.adjacent > 0 ? (
                        <span className={NUM_COLORS[cell.adjacent] ?? 'text-slate-900'}>
                          {cell.adjacent}
                        </span>
                      ) : null}
                    </button>
                  );
                }),
              )}
            </div>
          </div>

          {flagsWinner !== 0 ? (
            <div className="absolute inset-0 z-30 flex items-center justify-center p-4">
              <div className="flex flex-wrap items-center justify-center gap-3 rounded-2xl border-2 border-amber-300 bg-amber-50/95 px-5 py-3 shadow-xl backdrop-blur-sm">
                <Trophy className="h-5 w-5 text-amber-500" />
                <span className="text-base font-black text-amber-950">
                  {zh
                    ? `${flagsWinner === 1 ? '藍旗 P1' : '紅旗 P2'} 獲勝！(${flagsScores.p1} : ${flagsScores.p2})`
                    : `${flagsWinner === 1 ? 'Blue P1' : 'Red P2'} Wins! (${flagsScores.p1} : ${flagsScores.p2})`}
                </span>
                <button
                  type="button"
                  onClick={() => resetFlagsLocal(flagsPreset)}
                  className="rounded-xl border-2 border-slate-900 bg-slate-800 px-4 py-1.5 text-sm font-extrabold text-white active:brightness-95"
                >
                  {zh ? '再戰一局' : 'Play Again'}
                </button>
              </div>
            </div>
          ) : null}
        </div>
      ) : (
        <div ref={boardSize.ref} className="relative flex min-h-0 w-full flex-1 items-center justify-center overflow-hidden">
          {/* Solo Minesweeper Board */}
          <div className="rounded-2xl border-2 border-slate-300 bg-slate-200/90 p-1.5 shadow-inner sm:p-2.5">
            <div
              className="mx-auto grid w-fit gap-0.5 rounded-xl bg-slate-300 p-0.5 shadow"
              style={{ gridTemplateColumns: `repeat(${cfg.cols}, ${cellPx}px)` }}
              role="grid"
              aria-label={zh ? '掃雷棋盤' : 'Minesweeper board'}
            >
              {board.map((row) =>
                row.map((cell) => {
                  const isHint = hintCell !== null && hintCell.r === cell.r && hintCell.c === cell.c;
                  const iconSize = cellPx < 22 ? 'h-3 w-3' : 'h-4 w-4';
                  return (
                    <button
                      key={`${cell.r},${cell.c}`}
                      type="button"
                      data-testid={`mine-cell-${cell.r}-${cell.c}`}
                      data-revealed={cell.revealed ? 'true' : 'false'}
                      onClick={() => handleCellClick(cell.r, cell.c)}
                      onContextMenu={(e) => handleContextMenu(e, cell.r, cell.c)}
                      aria-label={`${zh ? '格子' : 'Cell'} (${cell.r + 1}, ${cell.c + 1})`}
                      style={{ width: cellPx, height: cellPx }}
                      className={[
                        'flex items-center justify-center rounded-[4px] border font-black transition-colors select-none',
                        cellPx < 22 ? 'text-[10px]' : 'text-xs sm:text-sm',
                        cell.revealed
                          ? cell.isMine
                            ? cell.exploded
                              ? 'border-rose-600 bg-rose-500 text-white'
                              : 'border-rose-300 bg-rose-100 text-slate-900'
                            : 'border-slate-200/80 bg-slate-50'
                          : isHint
                            ? 'animate-tile-hint border-emerald-500 bg-emerald-100'
                            : 'border-slate-400 bg-slate-200 hover:bg-slate-100 active:brightness-95',
                      ].join(' ')}
                    >
                      {cell.revealed ? (
                        cell.isMine ? (
                          <Bomb className={iconSize} />
                        ) : cell.adjacent > 0 ? (
                          <span className={NUM_COLORS[cell.adjacent] ?? 'text-slate-900'}>
                            {cell.adjacent}
                          </span>
                        ) : null
                      ) : cell.flagged ? (
                        <Flag className={`${iconSize} fill-rose-500 text-rose-600`} />
                      ) : null}
                    </button>
                  );
                }),
              )}
            </div>
          </div>

          {phase === 'won' || phase === 'lost' ? (
            <div className="absolute inset-0 z-30 flex items-center justify-center p-4">
              <div
                className={`flex flex-wrap items-center justify-center gap-3 rounded-2xl border-2 px-5 py-3 shadow-xl backdrop-blur-sm ${
                  phase === 'won'
                    ? 'border-emerald-300 bg-emerald-50/95 text-emerald-950'
                    : 'border-rose-300 bg-rose-50/95 text-rose-950'
                }`}
              >
                <span className="text-base font-black">
                  {phase === 'won'
                    ? zh ? `成功掃雷！耗時 ${elapsedSeconds} 秒` : `Cleared in ${elapsedSeconds}s!`
                    : zh ? '踩到地雷了！' : 'Boom! Hit a mine!'}
                </span>
                {phase === 'lost' && undoAvailable && !shieldUsed ? (
                  <button
                    type="button"
                    onClick={handleUndoMine}
                    className="inline-flex items-center gap-1 rounded-xl border-2 border-amber-700 bg-amber-500 px-3.5 py-1.5 text-sm font-extrabold text-white active:brightness-95"
                  >
                    <Shield className="h-4 w-4" />
                    {zh ? '防爆撤銷 (1次)' : 'Undo Mine (1x)'}
                  </button>
                ) : null}
                <button
                  type="button"
                  onClick={() => resetGame()}
                  className="rounded-xl border-2 border-sky-700 bg-sky-500 px-4 py-1.5 text-sm font-extrabold text-white active:brightness-95"
                >
                  {zh ? '再玩一局' : 'Play Again'}
                </button>
              </div>
            </div>
          ) : null}
        </div>
      )}
    </main>
  );
}
export default MinesweeperGame;

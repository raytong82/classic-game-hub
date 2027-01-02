import { Suspense, lazy, useEffect, useMemo, useRef, useState } from 'react';
import confetti from 'canvas-confetti';
import { Bot, Crown, RotateCcw, Trophy, Undo2, Users, Wifi } from 'lucide-react';
import { playGameOver, playSelect, playStageClear, unlockAudio } from '../../platform/audio';
import { useContainerSize } from '../../platform/layout/useContainerSize';
import type { GameShellProps } from '../../platform/types';
import {
  CHECKERS_SIZE,
  applyCheckersTurn,
  checkCheckersWinner,
  chooseCheckersAiTurn,
  createCheckersState,
  getLegalCheckersTurns,
  isKing,
  ownerOf,
  type CheckersDifficulty,
  type CheckersPlayer,
  type CheckersPos,
  type CheckersState,
  type CheckersTurn,
} from './engine/checkers';
import { readCheckersRecords, saveCheckersResult, type CheckersRecords } from './storage/records';

import { clearSavedSession, readSavedSession, useGameSessionSave } from '../../platform/sessionSave';

const CheckersOnlineView = lazy(() => import('./online/CheckersOnlineView'));

export function CheckersGame({ language, muted, isOnline = true }: GameShellProps) {
  const zh = language === 'zhTW';
  const [saved] = useState<{ mode: 'ai' | 'local2p'; difficulty: CheckersDifficulty; state: CheckersState; turn: CheckersPlayer } | null>(
    () => readSavedSession('checkers'),
  );
  const [mode, setMode] = useState<'ai' | 'local2p'>(() => saved?.mode ?? 'ai');
  const [onlineOpen, setOnlineOpen] = useState(false);
  const [offlineWarn, setOfflineWarn] = useState(false);
  const [difficulty, setDifficulty] = useState<CheckersDifficulty>(() => saved?.difficulty ?? 'normal');

  const [state, setState] = useState<CheckersState>(() => saved?.state ?? createCheckersState());
  const [turn, setTurn] = useState<CheckersPlayer>(() => saved?.turn ?? 1);
  const [pathSoFar, setPathSoFar] = useState<CheckersPos[]>([]);
  const [history, setHistory] = useState<Array<{ state: CheckersState; turn: CheckersPlayer }>>([]);
  const [records, setRecords] = useState<CheckersRecords>(() => readCheckersRecords());

  const recordedRef = useRef(false);
  const aiTimerRef = useRef<number | null>(null);
  const { ref: boardAreaRef, size: boardAreaSize } = useContainerSize<HTMLDivElement>(340, 340);
  const boardSide = Math.max(200, Math.min(460, boardAreaSize.width - 12, boardAreaSize.height - 12));

  const winner = useMemo(() => checkCheckersWinner(state, turn), [state, turn]);
  const legalTurns = useMemo(() => (winner ? [] : getLegalCheckersTurns(state, turn)), [state, turn, winner]);
  const hasCapture = legalTurns.some((t) => t.captures.length > 0);
  const isAiThinking = !onlineOpen && mode === 'ai' && !winner && turn === 2;

  useGameSessionSave({
    gameId: 'checkers',
    canSave: !onlineOpen && !winner && history.length > 0,
    getSnapshot: () => ({ mode, difficulty, state, turn }),
  });

  useEffect(() => {
    if (winner) clearSavedSession('checkers');
  }, [winner]);

  const candidateTurns = useMemo<CheckersTurn[]>(() => {
    if (pathSoFar.length === 0) return legalTurns;
    return legalTurns.filter(
      (t) =>
        t.path.length > pathSoFar.length &&
        pathSoFar.every((p, i) => t.path[i].r === p.r && t.path[i].c === p.c),
    );
  }, [legalTurns, pathSoFar]);

  const selectableStartKeys = useMemo(
    () => new Set(legalTurns.map((t) => `${t.path[0].r},${t.path[0].c}`)),
    [legalTurns],
  );
  const nextStepKeys = useMemo(() => {
    if (pathSoFar.length === 0) return new Set<string>();
    return new Set(candidateTurns.map((t) => `${t.path[pathSoFar.length].r},${t.path[pathSoFar.length].c}`));
  }, [candidateTurns, pathSoFar]);

  useEffect(() => () => {
    if (aiTimerRef.current !== null) window.clearTimeout(aiTimerRef.current);
  }, []);

  const resetGame = (nextMode = mode, nextDiff = difficulty) => {
    clearSavedSession('checkers');
    if (aiTimerRef.current !== null) window.clearTimeout(aiTimerRef.current);
    setOnlineOpen(false);
    setOfflineWarn(false);
    setMode(nextMode);
    setDifficulty(nextDiff);
    setState(createCheckersState());
    setTurn(1);
    setPathSoFar([]);
    setHistory([]);
    recordedRef.current = false;
  };

  useEffect(() => {
    if (!winner || recordedRef.current) return;
    recordedRef.current = true;
    if (mode === 'local2p') {
      setRecords(saveCheckersResult('local2p'));
      playStageClear(muted);
    } else if (winner === 'draw') {
      setRecords(saveCheckersResult('draw'));
    } else if (winner === 1) {
      setRecords(saveCheckersResult('win'));
      playStageClear(muted);
      try { void confetti({ particleCount: 75, spread: 65, origin: { y: 0.65 } }); } catch {}
    } else {
      setRecords(saveCheckersResult('loss'));
      playGameOver(muted);
    }
  }, [mode, muted, winner]);

  useEffect(() => {
    if (!isAiThinking) return;
    aiTimerRef.current = window.setTimeout(() => {
      const chosen = chooseCheckersAiTurn(state, 2, difficulty);
      if (!chosen) return;
      const next = applyCheckersTurn(state, chosen, 2);
      if (!next) return;
      setHistory((prev) => [...prev, { state, turn }]);
      setState(next);
      setTurn(1);
      setPathSoFar([]);
      playSelect(muted);
    }, 340);
    return () => {
      if (aiTimerRef.current !== null) window.clearTimeout(aiTimerRef.current);
    };
  }, [difficulty, isAiThinking, muted, state, turn]);

  const handleCellClick = (r: number, c: number) => {
    if (winner || isAiThinking) return;
    unlockAudio();
    const key = `${r},${c}`;

    if (pathSoFar.length > 0 && nextStepKeys.has(key)) {
      const extended = [...pathSoFar, { r, c }];
      const matching = candidateTurns.filter(
        (t) =>
          t.path.length >= extended.length &&
          extended.every((p, i) => t.path[i].r === p.r && t.path[i].c === p.c),
      );
      if (matching.length === 1 && matching[0].path.length === extended.length) {
        const next = applyCheckersTurn(state, matching[0], turn);
        if (next) {
          setHistory((prev) => [...prev, { state, turn }]);
          setState(next);
          setTurn(turn === 1 ? 2 : 1);
          setPathSoFar([]);
          playSelect(muted);
        }
        return;
      }
      // Continue multi-jump chain
      setPathSoFar(extended);
      playSelect(muted);
      return;
    }

    if (selectableStartKeys.has(key)) {
      playSelect(muted);
      setPathSoFar([{ r, c }]);
    } else {
      setPathSoFar([]);
    }
  };

  const handleUndo = () => {
    if (history.length === 0 || isAiThinking) return;
    const stepsBack = mode === 'ai' && history.length >= 2 && turn === 1 ? 2 : 1;
    const targetIdx = Math.max(0, history.length - stepsBack);
    const snap = history[targetIdx];
    setState(snap.state);
    setTurn(snap.turn);
    setHistory((prev) => prev.slice(0, targetIdx));
    setPathSoFar([]);
    recordedRef.current = false;
  };

  const activeHead = pathSoFar.length > 0 ? pathSoFar[pathSoFar.length - 1] : null;

  return (
    <main className="mx-auto flex h-full min-h-0 w-full max-w-2xl flex-col gap-1.5 overflow-hidden px-2 py-1.5 sm:gap-2 sm:px-4 sm:py-2">
      <section className="shrink-0 rounded-2xl border border-amber-200 bg-white/95 p-2 shadow-sm sm:p-2.5">
        <div className="flex flex-wrap items-center justify-between gap-1.5">
          <div className="flex flex-wrap items-center gap-1">
            <button type="button" onClick={() => resetGame('ai', difficulty)} className={`inline-flex items-center gap-1 rounded-xl border-2 px-2 py-1 text-xs font-extrabold ${!onlineOpen && mode === 'ai' ? 'border-amber-700 bg-amber-700 text-white' : 'border-slate-200 bg-white text-slate-700'}`}>
              <Bot className="h-3.5 w-3.5" />
              {zh ? '人機對戰' : 'vs AI'}
            </button>
            <button type="button" onClick={() => resetGame('local2p', difficulty)} className={`inline-flex items-center gap-1 rounded-xl border-2 px-2 py-1 text-xs font-extrabold ${!onlineOpen && mode === 'local2p' ? 'border-amber-700 bg-amber-700 text-white' : 'border-slate-200 bg-white text-slate-700'}`}>
              <Users className="h-3.5 w-3.5" />
              {zh ? '本機雙人' : 'Local 2P'}
            </button>
            <button type="button" onClick={() => { if (!isOnline) { setOfflineWarn(true); return; } setOfflineWarn(false); setOnlineOpen(true); }} className={`inline-flex items-center gap-1 rounded-xl border-2 px-2 py-1 text-xs font-extrabold ${onlineOpen ? 'border-emerald-600 bg-emerald-600 text-white' : 'border-slate-200 bg-white text-slate-700'}`}>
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

        {!onlineOpen ? (
          <div className="mt-1.5 flex flex-wrap items-center justify-between gap-1.5 border-t border-slate-100 pt-1.5">
            <div className="flex items-center gap-1.5">
              <span data-testid="checkers-status" className="text-xs font-black text-slate-800 sm:text-sm">
                {winner
                  ? winner === 'draw' ? (zh ? '和局（40 步無吃子）' : 'Draw') : winner === 1 ? (zh ? '紅方獲勝！' : 'Red Wins!') : zh ? '黑方獲勝！' : 'Black Wins!'
                  : isAiThinking ? (zh ? '電腦思考中…' : 'AI Thinking…') : turn === 1 ? (zh ? '輪到紅方' : 'Red Turn') : zh ? '輪到黑方' : 'Black Turn'}
              </span>
              {hasCapture && !winner ? (
                <span className="rounded-full bg-rose-100 px-2 py-0.5 text-[10px] font-black text-rose-700">
                  {zh ? '必吃！' : 'Must Jump!'}
                </span>
              ) : null}
            </div>
            <div className="flex items-center gap-1">
              {mode === 'ai' ? (
                (['easy', 'normal', 'hard'] as CheckersDifficulty[]).map((d) => (
                  <button key={d} type="button" onClick={() => resetGame('ai', d)} className={`rounded-lg px-2 py-0.5 text-[11px] font-bold ${difficulty === d ? 'bg-amber-400 text-amber-950' : 'bg-slate-100 text-slate-600'}`}>
                    {d === 'easy' ? (zh ? '簡' : 'E') : d === 'normal' ? (zh ? '普' : 'M') : zh ? '難' : 'H'}
                  </button>
                ))
              ) : null}
              <button type="button" disabled={history.length === 0 || isAiThinking} onClick={handleUndo} className={`inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-slate-50 px-2 py-1 text-xs font-extrabold text-slate-700 disabled:opacity-40 ${mode === 'local2p' && history.length > 0 ? 'tool-ready-sky border-sky-300 bg-sky-50 text-sky-900' : ''}`}>
                <Undo2 className="h-3.5 w-3.5" />
                {zh ? '悔棋' : 'Undo'}
              </button>
              <button type="button" onClick={() => resetGame()} className="inline-flex items-center gap-1 rounded-xl border border-sky-200 bg-sky-50 px-2 py-1 text-xs font-extrabold text-sky-800">
                <RotateCcw className="h-3.5 w-3.5" />
                {zh ? '重開' : 'Restart'}
              </button>
            </div>
          </div>
        ) : null}

        {offlineWarn ? (
          <div className="mt-1.5 rounded-xl border border-amber-200 bg-amber-50 px-2.5 py-1 text-xs font-bold text-amber-900">
            {zh ? '目前為離線模式，線上雙人需要網路。' : 'Offline — Online 2P requires internet.'}
          </div>
        ) : null}
      </section>

      {onlineOpen ? (
        <div className="min-h-0 flex-1 overflow-hidden">
          <Suspense fallback={<div className="rounded-2xl border bg-white p-8 text-center text-sm font-bold text-sky-700">{zh ? '載入線上對戰模組中…' : 'Loading Online 2P…'}</div>}>
            <CheckersOnlineView language={language} muted={muted} />
          </Suspense>
        </div>
      ) : (
        <div ref={boardAreaRef} className="relative flex min-h-0 w-full flex-1 items-center justify-center overflow-hidden">
          <div className="rounded-3xl border-4 border-amber-950 bg-amber-900 p-2 shadow-xl sm:p-2.5" style={{ width: boardSide, height: boardSide }}>
            <div className="grid h-full w-full overflow-hidden rounded-xl" style={{ gridTemplateColumns: `repeat(${CHECKERS_SIZE}, minmax(0, 1fr))` }} role="grid" aria-label={zh ? '西洋跳棋棋盤' : 'Checkers board'}>
              {state.board.map((row, r) =>
                row.map((cell, c) => {
                  const dark = (r + c) % 2 === 1;
                  const key = `${r},${c}`;
                  const isSelected = pathSoFar[0]?.r === r && pathSoFar[0]?.c === c;
                  const isNextStep = nextStepKeys.has(key);
                  const isHead = activeHead?.r === r && activeHead?.c === c;
                  const mustJumpHere = hasCapture && pathSoFar.length === 0 && selectableStartKeys.has(key);
                  const o = ownerOf(cell);
                  return (
                    <button
                      key={key}
                      type="button"
                      data-testid={`checkers-cell-${r}-${c}`}
                      data-selectable={selectableStartKeys.has(key) || isNextStep ? 'true' : undefined}
                      onClick={() => handleCellClick(r, c)}
                      className={[
                        'relative flex aspect-square items-center justify-center transition',
                        dark ? 'bg-amber-800' : 'bg-amber-100',
                        isNextStep ? 'ring-4 ring-inset ring-emerald-400' : '',
                        mustJumpHere ? 'ring-2 ring-inset ring-amber-300' : '',
                        isSelected || isHead ? 'ring-4 ring-inset ring-sky-400' : '',
                      ].join(' ')}
                    >
                      {cell !== 0 ? (
                        <span className={[
                          'flex h-[78%] w-[78%] items-center justify-center rounded-full border-2 shadow-md',
                          o === 1
                            ? 'border-rose-900 bg-gradient-to-b from-rose-400 to-rose-600 text-amber-200'
                            : 'border-slate-950 bg-gradient-to-b from-slate-600 to-slate-900 text-amber-300',
                        ].join(' ')}>
                          {isKing(cell) ? <Crown className="h-4 w-4 sm:h-5 sm:w-5" /> : null}
                        </span>
                      ) : isNextStep ? (
                        <span className="h-3.5 w-3.5 rounded-full bg-emerald-400 shadow" />
                      ) : null}
                    </button>
                  );
                }),
              )}
            </div>
          </div>

          {winner ? (
            <div className="pointer-events-none absolute inset-0 z-20 flex items-center justify-center p-3">
              <div className="pointer-events-auto flex flex-wrap items-center justify-center gap-3 rounded-2xl border-2 border-amber-300 bg-amber-50/95 px-5 py-3 shadow-xl backdrop-blur-sm">
                <Trophy className="h-5 w-5 text-amber-500" />
                <span className="text-base font-black text-amber-950">
                  {winner === 'draw' ? (zh ? '和局（40 步無吃子）' : 'Draw!') : winner === 1 ? (zh ? '紅方獲勝！' : 'Red Wins!') : zh ? '黑方獲勝！' : 'Black Wins!'}
                </span>
                <button type="button" onClick={() => resetGame()} className="rounded-xl border-2 border-amber-800 bg-amber-700 px-4 py-1.5 text-sm font-extrabold text-white">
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

export default CheckersGame;

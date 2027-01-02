import { Suspense, lazy, useEffect, useMemo, useRef, useState } from 'react';
import confetti from 'canvas-confetti';
import { Bot, Lightbulb, RotateCcw, Trophy, Undo2, Users, Wifi } from 'lucide-react';
import { playGameOver, playMatch, playSelect, playStageClear, unlockAudio } from '../../platform/audio';
import { useContainerSize } from '../../platform/layout/useContainerSize';
import { readRoomCodeFromUrl } from '../../platform/online/roomCode';
import type { GameShellProps } from '../../platform/types';
import {
  CHESS_GLYPHS,
  applyChessMove,
  chooseChessAiMove,
  createChessState,
  findKingSquare,
  getChessWinner,
  getLegalChessMoves,
  isInCheck,
  type ChessDifficulty,
  type ChessMove,
  type ChessState,
} from './engine/chess';
import { readChessRecords, saveChessResult, type ChessRecords } from './storage/records';

const ChessOnlineView = lazy(() =>
  import('./online/ChessOnlineView').then((m) => ({ default: m.ChessOnlineView })),
);

export function ChessBoardGrid({
  state,
  side,
  flipped,
  selectedSq,
  targetSet,
  hintMove,
  lastMove,
  disabled,
  onSquareClick,
  zh,
}: {
  state: ChessState;
  side: number;
  flipped?: boolean;
  selectedSq: number | null;
  targetSet: Set<number>;
  hintMove?: ChessMove | null;
  lastMove?: ChessMove | null;
  disabled: boolean;
  onSquareClick: (sq: number) => void;
  zh: boolean;
}) {
  const checkedKingSq = isInCheck(state.board, state.turn) ? findKingSquare(state.board, state.turn) : -1;
  const order = Array.from({ length: 64 }, (_, i) => (flipped ? 63 - i : i));
  const cellPx = Math.floor(side / 8);

  return (
    <div
      className="grid grid-cols-8 grid-rows-8 overflow-hidden rounded-2xl border-4 border-amber-900 bg-amber-900 shadow-xl"
      style={{ width: cellPx * 8, height: cellPx * 8 }}
      role="grid"
      aria-label={zh ? '西洋棋棋盤' : 'Chess board'}
    >
      {order.map((sq) => {
        const r = Math.floor(sq / 8);
        const c = sq % 8;
        const light = (r + c) % 2 === 0;
        const p = state.board[sq];
        const isSel = selectedSq === sq;
        const isTarget = targetSet.has(sq);
        const isCheck = sq === checkedKingSq;
        const isHint = hintMove && (hintMove.from === sq || hintMove.to === sq);
        const isLast = lastMove && (lastMove.from === sq || lastMove.to === sq);

        let bg = light ? 'bg-amber-100' : 'bg-amber-700';
        if (isCheck) bg = 'bg-rose-500';
        else if (isSel) bg = 'bg-sky-400';
        else if (isHint) bg = 'bg-amber-400';
        else if (isLast) bg = light ? 'bg-lime-200' : 'bg-lime-600';

        return (
          <button
            key={sq}
            type="button"
            disabled={disabled}
            data-testid={`chess-sq-${sq}`}
            onClick={() => onSquareClick(sq)}
            className={`relative flex items-center justify-center transition-colors ${bg}`}
            style={{ width: cellPx, height: cellPx }}
          >
            {p ? (
              <span
                className={
                  p.color === 'w'
                    ? 'select-none font-black leading-none text-white [text-shadow:0_1px_2px_rgba(15,23,42,0.95),0_0_2px_rgba(15,23,42,0.95)]'
                    : 'select-none font-black leading-none text-slate-950 [text-shadow:0_1px_1px_rgba(255,255,255,0.45)]'
                }
                style={{ fontSize: Math.max(18, Math.floor(cellPx * 0.72)) }}
              >
                {CHESS_GLYPHS[p.color][p.kind]}
              </span>
            ) : null}
            {isTarget ? (
              <span
                className={
                  p
                    ? 'pointer-events-none absolute inset-1 rounded-full border-[3px] border-emerald-400/90'
                    : 'pointer-events-none h-3 w-3 rounded-full bg-emerald-500/80'
                }
              />
            ) : null}
          </button>
        );
      })}
    </div>
  );
}

import { clearSavedSession, readSavedSession, useGameSessionSave } from '../../platform/sessionSave';

interface SavedChess {
  mode: 'ai' | 'local2p';
  difficulty: ChessDifficulty;
  state: ChessState;
}

export function ChessGame({ language, muted, isOnline = true }: GameShellProps) {
  const zh = language === 'zhTW';
  const [saved] = useState<SavedChess | null>(() => readSavedSession<SavedChess>('chess'));
  const [mode, setMode] = useState<'ai' | 'local2p'>(() => saved?.mode ?? 'ai');
  const [onlineOpen, setOnlineOpen] = useState(() => Boolean(readRoomCodeFromUrl()) && isOnline);
  const [offlineWarn, setOfflineWarn] = useState(false);
  const [difficulty, setDifficulty] = useState<ChessDifficulty>(() => saved?.difficulty ?? 'normal');
  const [state, setState] = useState<ChessState>(() => saved?.state ?? createChessState());
  const [history, setHistory] = useState<ChessState[]>([]);
  const [selectedSq, setSelectedSq] = useState<number | null>(null);
  const [pendingPromo, setPendingPromo] = useState<{ from: number; to: number } | null>(null);
  const [hintMove, setHintMove] = useState<ChessMove | null>(null);
  const [lastMove, setLastMove] = useState<ChessMove | null>(null);
  const [records, setRecords] = useState<ChessRecords>(() => readChessRecords());
  const recordedRef = useRef(false);
  const aiTimerRef = useRef<number | null>(null);

  const { ref: boardAreaRef, size: boardAreaSize } = useContainerSize<HTMLDivElement>(320, 320);
  const boardSide = Math.max(224, Math.min(460, boardAreaSize.width - 12, boardAreaSize.height - 12));

  const winner = useMemo(() => getChessWinner(state), [state]);
  const legalMoves = useMemo(() => (winner ? [] : getLegalChessMoves(state)), [state, winner]);
  const targetSet = useMemo(() => {
    if (selectedSq === null) return new Set<number>();
    return new Set(legalMoves.filter((m) => m.from === selectedSq).map((m) => m.to));
  }, [legalMoves, selectedSq]);

  const isAiThinking = !onlineOpen && mode === 'ai' && !winner && state.turn === 'b';

  useGameSessionSave<SavedChess>({
    gameId: 'chess',
    canSave: !onlineOpen && !winner && (history.length > 0 || state.fullmove > 1 || state.turn === 'b'),
    getSnapshot: () => ({ mode, difficulty, state }),
  });

  useEffect(() => {
    if (winner) clearSavedSession('chess');
  }, [winner]);

  useEffect(() => () => { if (aiTimerRef.current !== null) window.clearTimeout(aiTimerRef.current); }, []);

  const resetGame = (nextMode = mode, nextDiff = difficulty) => {
    clearSavedSession('chess');
    if (aiTimerRef.current !== null) window.clearTimeout(aiTimerRef.current);
    setMode(nextMode);
    setDifficulty(nextDiff);
    setState(createChessState());
    setHistory([]);
    setSelectedSq(null);
    setPendingPromo(null);
    setHintMove(null);
    setLastMove(null);
    recordedRef.current = false;
  };

  useEffect(() => {
    if (!winner || recordedRef.current) return;
    recordedRef.current = true;
    if (mode === 'local2p') { setRecords(saveChessResult('local2p')); playStageClear(muted); }
    else if (winner === 'draw') setRecords(saveChessResult('draw'));
    else if (winner === 'w') {
      setRecords(saveChessResult('win'));
      playStageClear(muted);
      try { void confetti({ particleCount: 75, spread: 65, origin: { y: 0.6 } }); } catch {}
    } else {
      setRecords(saveChessResult('loss'));
      playGameOver(muted);
    }
  }, [mode, muted, winner]);

  useEffect(() => {
    if (!isAiThinking) return;
    aiTimerRef.current = window.setTimeout(() => {
      const move = chooseChessAiMove(state, difficulty);
      if (!move) return;
      const next = applyChessMove(state, move);
      if (!next) return;
      if (state.board[move.to]) playMatch(2, muted);
      else playSelect(muted);
      setState(next);
      setLastMove(move);
      setHintMove(null);
    }, 320);
    return () => { if (aiTimerRef.current !== null) window.clearTimeout(aiTimerRef.current); };
  }, [difficulty, isAiThinking, muted, state]);

  const commitMove = (move: ChessMove) => {
    const next = applyChessMove(state, move);
    if (!next) return;
    setHistory((prev) => [...prev.slice(-30), state]);
    if (state.board[move.to]) playMatch(2, muted);
    else playSelect(muted);
    setState(next);
    setLastMove(move);
    setSelectedSq(null);
    setPendingPromo(null);
    setHintMove(null);
  };

  const handleSquareClick = (sq: number) => {
    if (winner || isAiThinking || pendingPromo) return;
    unlockAudio();
    if (selectedSq !== null && targetSet.has(sq)) {
      const matching = legalMoves.filter((m) => m.from === selectedSq && m.to === sq);
      if (matching.length > 1) {
        setPendingPromo({ from: selectedSq, to: sq });
        return;
      }
      if (matching[0]) {
        commitMove(matching[0]);
        return;
      }
    }
    const p = state.board[sq];
    if (p && p.color === state.turn) {
      playSelect(muted);
      setSelectedSq(selectedSq === sq ? null : sq);
    } else {
      setSelectedSq(null);
    }
  };

  const handleUndo = () => {
    if (history.length === 0 || isAiThinking) return;
    const last = history[history.length - 1];
    setHistory((prev) => prev.slice(0, -1));
    setState(last);
    setSelectedSq(null);
    setPendingPromo(null);
    setHintMove(null);
    recordedRef.current = false;
    playSelect(muted);
  };

  const handleHint = () => {
    if (winner || isAiThinking) return;
    unlockAudio();
    const best = chooseChessAiMove(state, 'normal');
    setHintMove(best);
    playSelect(muted);
  };

  const inCheck = !winner && isInCheck(state.board, state.turn);

  return (
    <main className="mx-auto flex h-full min-h-0 w-full max-w-3xl flex-col gap-1.5 overflow-hidden px-2 py-1.5 sm:gap-2 sm:px-4 sm:py-2">
      <section className="shrink-0 rounded-2xl border border-sky-200 bg-white/95 p-2 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-1.5">
          <div className="flex flex-wrap items-center gap-1">
            <button type="button" onClick={() => { setOnlineOpen(false); resetGame('ai', difficulty); }} className={`inline-flex items-center gap-1 rounded-xl border-2 px-2 py-1 text-xs font-extrabold ${!onlineOpen && mode === 'ai' ? 'border-sky-600 bg-sky-600 text-white' : 'border-slate-200 bg-white text-slate-700'}`}><Bot className="h-3.5 w-3.5" />{zh ? '人機' : 'vs AI'}</button>
            <button type="button" onClick={() => { setOnlineOpen(false); resetGame('local2p', difficulty); }} className={`inline-flex items-center gap-1 rounded-xl border-2 px-2 py-1 text-xs font-extrabold ${!onlineOpen && mode === 'local2p' ? 'border-sky-600 bg-sky-600 text-white' : 'border-slate-200 bg-white text-slate-700'}`}><Users className="h-3.5 w-3.5" />{zh ? '本機 2P' : 'Local 2P'}</button>
            <button type="button" onClick={() => { if (!isOnline) { setOfflineWarn(true); return; } setOfflineWarn(false); setOnlineOpen(true); }} className={`inline-flex items-center gap-1 rounded-xl border-2 px-2 py-1 text-xs font-extrabold ${onlineOpen ? 'border-emerald-600 bg-emerald-600 text-white' : 'border-slate-200 bg-white text-slate-700'}`}><Wifi className="h-3.5 w-3.5" />{zh ? '線上 2P' : 'Online 2P'}</button>
            {!onlineOpen && mode === 'ai' ? (['easy', 'normal', 'hard'] as ChessDifficulty[]).map((d) => (
              <button key={d} type="button" onClick={() => resetGame('ai', d)} className={`rounded-lg px-2 py-0.5 text-[11px] font-bold ${difficulty === d ? 'bg-amber-400 text-amber-950' : 'bg-slate-100 text-slate-600'}`}>
                {d === 'easy' ? (zh ? '簡' : 'E') : d === 'normal' ? (zh ? '普' : 'M') : zh ? '難' : 'H'}
              </button>
            )) : null}
          </div>
          {!onlineOpen ? (
            <div className="flex items-center gap-1.5 text-xs font-black">
              <span className={`rounded-lg px-2 py-0.5 ${inCheck ? 'bg-rose-100 text-rose-700' : 'bg-slate-100 text-slate-700'}`}>
                {state.turn === 'w' ? (zh ? '白方回合' : 'White') : zh ? '黑方回合' : 'Black'}
                {inCheck ? (zh ? ' · 將軍！' : ' · Check!') : ''}
              </span>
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
            <ChessOnlineView language={language} muted={muted} />
          </Suspense>
        </div>
      ) : (
        <div ref={boardAreaRef} className="relative flex min-h-0 flex-1 items-center justify-center overflow-hidden">
          <ChessBoardGrid
            state={state}
            side={boardSide}
            selectedSq={selectedSq}
            targetSet={targetSet}
            hintMove={hintMove}
            lastMove={lastMove}
            disabled={Boolean(winner) || isAiThinking}
            onSquareClick={handleSquareClick}
            zh={zh}
          />
          {pendingPromo ? (
            <div className="absolute inset-0 z-30 flex items-center justify-center bg-slate-900/45 p-3">
              <div className="rounded-2xl border-2 border-sky-300 bg-white p-4 text-center shadow-xl">
                <div className="mb-2 text-xs font-black text-slate-700">{zh ? '選擇兵升變棋子' : 'Promote Pawn To'}</div>
                <div className="flex gap-2">
                  {(['q', 'r', 'b', 'n'] as const).map((k) => (
                    <button
                      key={k}
                      type="button"
                      onClick={() => commitMove({ from: pendingPromo.from, to: pendingPromo.to, promo: k })}
                      className="flex h-12 w-12 items-center justify-center rounded-xl border-2 border-amber-300 bg-amber-50 text-3xl hover:bg-amber-100"
                    >
                      {CHESS_GLYPHS[state.turn][k]}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          ) : null}
          {winner ? (
            <div className="pointer-events-none absolute inset-0 z-20 flex items-center justify-center p-3">
              <div className="pointer-events-auto flex items-center gap-3 rounded-2xl border-2 border-amber-300 bg-amber-50/95 px-5 py-3 shadow-xl">
                <Trophy className="h-5 w-5 text-amber-500" />
                <span className="text-base font-black text-amber-950">
                  {winner === 'draw' ? (zh ? '和局！' : 'Draw!') : winner === 'w' ? (zh ? '白方將死獲勝！' : 'White Wins!') : zh ? '黑方將死獲勝！' : 'Black Wins!'}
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
export default ChessGame;

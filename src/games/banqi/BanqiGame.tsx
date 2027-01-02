import { Suspense, lazy, useEffect, useMemo, useRef, useState } from 'react';
import confetti from 'canvas-confetti';
import { Bot, Lightbulb, RotateCcw, Trophy, Undo2, Users, Wifi } from 'lucide-react';
import { playGameOver, playMatch, playSelect, playStageClear, unlockAudio } from '../../platform/audio';
import { useContainerSize } from '../../platform/layout/useContainerSize';
import { readRoomCodeFromUrl } from '../../platform/online/roomCode';
import type { GameShellProps } from '../../platform/types';
import {
  BANQI_COLS,
  BANQI_ROWS,
  applyBanqiAction,
  checkBanqiWinner,
  chooseBanqiAiAction,
  countBanqiPieces,
  createBanqiState,
  getLegalTargetsFrom,
  pieceLabel,
  playerColor,
  type BanqiDifficulty,
  type BanqiPlayer,
  type BanqiState,
} from './engine/banqi';
import { readBanqiRecords, saveBanqiResult, type BanqiRecords } from './storage/records';

const BanqiOnlineView = lazy(() =>
  import('./online/BanqiOnlineView').then((m) => ({ default: m.BanqiOnlineView })),
);

export function BanqiBoardGrid({
  state,
  selectedIdx,
  targetSet,
  hintSet,
  disabled,
  onCellClick,
  zh,
  landscape,
  maxW,
  maxH,
}: {
  state: BanqiState;
  selectedIdx: number | null;
  targetSet: Set<number>;
  hintSet?: Set<number>;
  disabled: boolean;
  onCellClick: (idx: number) => void;
  zh: boolean;
  landscape: boolean;
  maxW: number;
  maxH: number;
}) {
  const cols = landscape ? BANQI_ROWS : BANQI_COLS; // 8x4 or 4x8
  const rows = landscape ? BANQI_COLS : BANQI_ROWS;
  const cell = Math.max(32, Math.min(68, Math.floor(Math.min((maxW - 24) / cols, (maxH - 24) / rows))));

  return (
    <div
      className="grid gap-1 rounded-2xl border-4 border-amber-950 bg-amber-800 p-2 shadow-xl"
      style={{
        gridTemplateColumns: `repeat(${cols}, ${cell}px)`,
        gridTemplateRows: `repeat(${rows}, ${cell}px)`,
      }}
      role="grid"
      aria-label={zh ? '暗棋棋盤' : 'Banqi board'}
    >
      {Array.from({ length: 32 }, (_, idx) => {
        const c = state.cells[idx];
        const isSel = selectedIdx === idx;
        const isTarget = targetSet.has(idx);
        const isHint = Boolean(hintSet?.has(idx));
        return (
          <button
            key={idx}
            type="button"
            disabled={disabled}
            data-testid={`banqi-cell-${idx}`}
            onClick={() => onCellClick(idx)}
            className={[
              'relative flex items-center justify-center rounded-lg border transition',
              isTarget
                ? 'border-emerald-300 bg-emerald-600/80 ring-2 ring-inset ring-emerald-200'
                : isSel
                  ? 'border-sky-300 bg-amber-600 ring-2 ring-inset ring-sky-300'
                  : isHint
                    ? 'border-amber-200 bg-amber-500 ring-2 ring-inset ring-amber-200'
                    : 'border-amber-950/60 bg-amber-600 hover:bg-amber-500',
            ].join(' ')}
          >
            {c.piece ? (
              !c.revealed ? (
                <span className="flex h-[84%] w-[84%] items-center justify-center rounded-full border-2 border-emerald-950 bg-emerald-700 text-[10px] font-black text-emerald-100 shadow-inner">
                  暗
                </span>
              ) : (
                <span
                  className={[
                    'flex h-[86%] w-[86%] items-center justify-center rounded-full border-2 bg-amber-50 font-black shadow',
                    c.piece.color === 'R' ? 'border-rose-700 text-rose-700' : 'border-slate-900 text-slate-900',
                  ].join(' ')}
                  style={{ fontSize: Math.max(13, Math.floor(cell * 0.44)) }}
                >
                  {pieceLabel(c.piece, zh)}
                </span>
              )
            ) : isTarget ? (
              <span className="h-3 w-3 rounded-full bg-emerald-200" />
            ) : null}
          </button>
        );
      })}
    </div>
  );
}

import { clearSavedSession, readSavedSession, useGameSessionSave } from '../../platform/sessionSave';

interface SavedBanqi {
  mode: 'ai' | 'local2p';
  difficulty: BanqiDifficulty;
  state: BanqiState;
  turn: BanqiPlayer;
}

export function BanqiGame({ language, muted, isOnline = true }: GameShellProps) {
  const zh = language === 'zhTW';
  const [saved] = useState<SavedBanqi | null>(() => readSavedSession<SavedBanqi>('banqi'));
  const [mode, setMode] = useState<'ai' | 'local2p'>(() => saved?.mode ?? 'ai');
  const [onlineOpen, setOnlineOpen] = useState(() => Boolean(readRoomCodeFromUrl()) && isOnline);
  const [offlineWarn, setOfflineWarn] = useState(false);
  const [difficulty, setDifficulty] = useState<BanqiDifficulty>(() => saved?.difficulty ?? 'normal');
  const [state, setState] = useState<BanqiState>(() => saved?.state ?? createBanqiState((Date.now() & 0x7fffffff) || 1));
  const [turn, setTurn] = useState<BanqiPlayer>(() => saved?.turn ?? 1);
  const [selectedIdx, setSelectedIdx] = useState<number | null>(null);
  const [history, setHistory] = useState<Array<{ state: BanqiState; turn: BanqiPlayer }>>([]);
  const [hintSet, setHintSet] = useState<Set<number>>(() => new Set());
  const [records, setRecords] = useState<BanqiRecords>(() => readBanqiRecords());
  const recordedRef = useRef(false);
  const aiTimerRef = useRef<number | null>(null);

  const { ref: boardAreaRef, size: boardAreaSize } = useContainerSize<HTMLDivElement>(320, 420);
  const isLandscape = boardAreaSize.width > boardAreaSize.height * 1.15;

  const winner = useMemo(() => checkBanqiWinner(state, turn), [state, turn]);
  const counts = useMemo(() => countBanqiPieces(state), [state]);
  const myCol = playerColor(state, turn);
  const targetSet = useMemo(() => {
    if (selectedIdx === null || !myCol) return new Set<number>();
    return new Set(getLegalTargetsFrom(state, selectedIdx, myCol));
  }, [myCol, selectedIdx, state]);
  const isAiThinking = !onlineOpen && mode === 'ai' && !winner && turn === 2;

  useGameSessionSave<SavedBanqi>({
    gameId: 'banqi',
    canSave: !onlineOpen && !winner && (history.length > 0 || state.cells.some((c) => c.revealed || !c.piece)),
    getSnapshot: () => ({ mode, difficulty, state, turn }),
  });

  useEffect(() => {
    if (winner) clearSavedSession('banqi');
  }, [winner]);

  useEffect(() => () => { if (aiTimerRef.current !== null) window.clearTimeout(aiTimerRef.current); }, []);

  const resetGame = (nextMode = mode, nextDiff = difficulty) => {
    clearSavedSession('banqi');
    if (aiTimerRef.current !== null) window.clearTimeout(aiTimerRef.current);
    setMode(nextMode); setDifficulty(nextDiff);
    setState(createBanqiState(((Date.now() ^ Math.floor(Math.random() * 1e9)) >>> 0) || 1));
    setTurn(1); setSelectedIdx(null); setHistory([]); setHintSet(new Set()); recordedRef.current = false;
  };

  useEffect(() => {
    if (!winner || recordedRef.current) return;
    recordedRef.current = true;
    if (mode === 'local2p') { setRecords(saveBanqiResult('local2p')); playStageClear(muted); }
    else if (winner === 'draw') setRecords(saveBanqiResult('draw'));
    else if (winner === 1) {
      setRecords(saveBanqiResult('win')); playStageClear(muted);
      try { void confetti({ particleCount: 70, spread: 60, origin: { y: 0.6 } }); } catch {}
    } else { setRecords(saveBanqiResult('loss')); playGameOver(muted); }
  }, [mode, muted, winner]);

  useEffect(() => {
    if (!isAiThinking) return;
    aiTimerRef.current = window.setTimeout(() => {
      const act = chooseBanqiAiAction(state, 2, difficulty);
      if (!act) return;
      const next = applyBanqiAction(state, act, 2);
      if (!next) return;
      if (act.type === 'move' && state.cells[act.to].piece) playMatch(2, muted);
      else playSelect(muted);
      setState(next); setTurn(1); setSelectedIdx(null); setHintSet(new Set());
    }, 360);
    return () => { if (aiTimerRef.current !== null) window.clearTimeout(aiTimerRef.current); };
  }, [difficulty, isAiThinking, muted, state]);

  const handleCellClick = (idx: number) => {
    if (winner || isAiThinking) return;
    unlockAudio();
    const cell = state.cells[idx];
    if (selectedIdx !== null && targetSet.has(idx)) {
      const next = applyBanqiAction(state, { type: 'move', from: selectedIdx, to: idx }, turn);
      if (next) {
        if (cell.piece) playMatch(2, muted);
        else playSelect(muted);
        setHistory((prev) => [...prev.slice(-24), { state, turn }]);
        setHintSet(new Set());
        setState(next); setTurn(turn === 1 ? 2 : 1); setSelectedIdx(null);
        return;
      }
    }
    if (cell.piece && !cell.revealed) {
      const next = applyBanqiAction(state, { type: 'flip', idx }, turn);
      if (next) {
        playSelect(muted);
        setHistory((prev) => [...prev.slice(-24), { state, turn }]);
        setHintSet(new Set());
        setState(next); setTurn(turn === 1 ? 2 : 1); setSelectedIdx(null);
      }
      return;
    }
    if (cell.piece && cell.revealed && myCol && cell.piece.color === myCol) {
      playSelect(muted);
      setSelectedIdx(selectedIdx === idx ? null : idx);
    } else {
      setSelectedIdx(null);
    }
  };

  const handleUndo = () => {
    if (history.length === 0 || isAiThinking) return;
    if (aiTimerRef.current !== null) window.clearTimeout(aiTimerRef.current);
    const last = history[history.length - 1];
    setHistory((prev) => prev.slice(0, -1));
    setState(last.state);
    setTurn(last.turn);
    setSelectedIdx(null);
    setHintSet(new Set());
    recordedRef.current = false;
    playSelect(muted);
  };

  const handleHint = () => {
    if (winner || isAiThinking) return;
    unlockAudio();
    const act = chooseBanqiAiAction(state, turn, 'hard');
    if (!act) return;
    if (act.type === 'flip') {
      setHintSet(new Set([act.idx]));
    } else {
      setHintSet(new Set([act.from, act.to]));
    }
    playSelect(muted);
  };

  const p1Col = playerColor(state, 1);

  return (
    <main className="mx-auto flex h-full min-h-0 w-full max-w-3xl flex-col gap-1.5 overflow-hidden px-2 py-1.5 sm:gap-2 sm:px-4 sm:py-2">
      <section className="shrink-0 rounded-2xl border border-amber-200 bg-white/95 p-2 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-1.5">
          <div className="flex flex-wrap items-center gap-1">
            <button type="button" onClick={() => { setOnlineOpen(false); resetGame('ai', difficulty); }} className={`inline-flex items-center gap-1 rounded-xl border-2 px-2 py-1 text-xs font-extrabold ${!onlineOpen && mode === 'ai' ? 'border-amber-700 bg-amber-700 text-white' : 'border-slate-200 bg-white text-slate-700'}`}><Bot className="h-3.5 w-3.5" />{zh ? '人機' : 'vs AI'}</button>
            <button type="button" onClick={() => { setOnlineOpen(false); resetGame('local2p', difficulty); }} className={`inline-flex items-center gap-1 rounded-xl border-2 px-2 py-1 text-xs font-extrabold ${!onlineOpen && mode === 'local2p' ? 'border-amber-700 bg-amber-700 text-white' : 'border-slate-200 bg-white text-slate-700'}`}><Users className="h-3.5 w-3.5" />{zh ? '本機 2P' : 'Local 2P'}</button>
            <button type="button" onClick={() => { if (!isOnline) { setOfflineWarn(true); return; } setOfflineWarn(false); setOnlineOpen(true); }} className={`inline-flex items-center gap-1 rounded-xl border-2 px-2 py-1 text-xs font-extrabold ${onlineOpen ? 'border-emerald-600 bg-emerald-600 text-white' : 'border-slate-200 bg-white text-slate-700'}`}><Wifi className="h-3.5 w-3.5" />{zh ? '線上 2P' : 'Online 2P'}</button>
            {!onlineOpen && mode === 'ai' ? (['easy', 'normal', 'hard'] as BanqiDifficulty[]).map((d) => (
              <button key={d} type="button" onClick={() => resetGame('ai', d)} className={`rounded-lg px-2 py-0.5 text-[11px] font-bold ${difficulty === d ? 'bg-amber-400 text-amber-950' : 'bg-slate-100 text-slate-600'}`}>
                {d === 'easy' ? (zh ? '簡' : 'E') : d === 'normal' ? (zh ? '普' : 'M') : zh ? '難' : 'H'}
              </button>
            )) : null}
          </div>
          {!onlineOpen ? (
            <div className="flex items-center gap-1.5 text-xs font-black">
              <span className="text-rose-700">{zh ? `紅 ${counts.R}` : `R ${counts.R}`}</span>
              <span className="text-slate-800">{zh ? `黑 ${counts.B}` : `B ${counts.B}`}</span>
              <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] text-slate-700">
                {p1Col ? (turn === 1 ? `P1(${p1Col === 'R' ? (zh ? '紅' : 'R') : zh ? '黑' : 'B'})` : `P2(${p1Col === 'R' ? (zh ? '黑' : 'B') : zh ? '紅' : 'R'})`) : zh ? '首翻定色' : 'Flip to assign'}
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
          <Suspense fallback={<div className="rounded-2xl border bg-white p-8 text-center text-sm font-bold text-sky-700">{zh ? '載入線上對戰中…' : 'Loading Online 2P…'}</div>}>
            <BanqiOnlineView language={language} muted={muted} />
          </Suspense>
        </div>
      ) : (
        <div ref={boardAreaRef} className="relative flex min-h-0 flex-1 items-center justify-center overflow-hidden">
          <BanqiBoardGrid
            state={state}
            selectedIdx={selectedIdx}
            targetSet={targetSet}
            hintSet={hintSet}
            disabled={Boolean(winner) || isAiThinking}
            onCellClick={handleCellClick}
            zh={zh}
            landscape={isLandscape}
            maxW={boardAreaSize.width}
            maxH={boardAreaSize.height}
          />
          {winner ? (
            <div className="pointer-events-none absolute inset-0 z-20 flex items-center justify-center p-3">
              <div className="pointer-events-auto flex items-center gap-3 rounded-2xl border-2 border-amber-300 bg-amber-50/95 px-5 py-3 shadow-xl">
                <Trophy className="h-5 w-5 text-amber-500" />
                <span className="text-base font-black text-amber-950">
                  {winner === 'draw' ? (zh ? '和局（50 步無翻吃）' : 'Draw!') : winner === 1 ? (zh ? 'P1 獲勝！' : 'P1 Wins!') : zh ? 'P2 獲勝！' : 'P2 Wins!'}
                </span>
                <button type="button" onClick={() => resetGame()} className="rounded-xl border-2 border-amber-800 bg-amber-700 px-4 py-1 text-sm font-black text-white">{zh ? '再戰' : 'Again'}</button>
              </div>
            </div>
          ) : null}
        </div>
      )}
    </main>
  );
}
export default BanqiGame;

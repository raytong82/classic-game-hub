import { Suspense, lazy, useEffect, useMemo, useRef, useState } from 'react';
import confetti from 'canvas-confetti';
import { Bot, Lightbulb, RotateCcw, Trophy, Undo2, Users, Wifi } from 'lucide-react';
import { playGameOver, playHint, playSelect, playStageClear, unlockAudio } from '../../platform/audio';
import { useContainerSize } from '../../platform/layout/useContainerSize';
import type { GameShellProps } from '../../platform/types';
import { ChickenIcon } from './GobbletThumbnail';
import {
  applyGobbletMove,
  checkGobbletWinner,
  chooseGobbletAiMove,
  createGobbletState,
  getTopPiece,
  type GobbletDifficulty,
  type GobbletMove,
  type GobbletPlayer,
  type GobbletSize,
  type GobbletState,
} from './engine/gobblet';
import { readGobbletRecords, saveGobbletResult, type GobbletRecords } from './storage/records';

import { clearSavedSession, readSavedSession, useGameSessionSave } from '../../platform/sessionSave';

const GobbletOnlineView = lazy(() => import('./online/GobbletOnlineView'));

export function GobbletGame({ language, muted, isOnline = true }: GameShellProps) {
  const zh = language === 'zhTW';
  const [saved] = useState<{ mode: 'ai' | 'local2p'; difficulty: GobbletDifficulty; playerSide: GobbletPlayer; state: GobbletState; turn: GobbletPlayer; lastMover?: GobbletPlayer } | null>(
    () => readSavedSession('gobblet'),
  );
  const [mode, setMode] = useState<'ai' | 'local2p'>(() => saved?.mode ?? 'local2p');
  const [onlineOpen, setOnlineOpen] = useState(false);
  const [offlineWarn, setOfflineWarn] = useState(false);
  const [difficulty, setDifficulty] = useState<GobbletDifficulty>(() => saved?.difficulty ?? 'normal');
  const [playerSide, setPlayerSide] = useState<GobbletPlayer>(() => saved?.playerSide ?? 1);

  const [state, setState] = useState<GobbletState>(() => saved?.state ?? createGobbletState());
  const [turn, setTurn] = useState<GobbletPlayer>(() => saved?.turn ?? 1);
  const [lastMover, setLastMover] = useState<GobbletPlayer | undefined>(() => saved?.lastMover);
  const [selected, setSelected] = useState<{ source: 'reserve' | number; size: GobbletSize } | null>(null);
  const [hintMove, setHintMove] = useState<GobbletMove | null>(null);
  const [history, setHistory] = useState<Array<{ state: GobbletState; turn: GobbletPlayer; lastMover?: GobbletPlayer }>>([]);
  const [records, setRecords] = useState<GobbletRecords>(() => readGobbletRecords());

  const recordedRef = useRef(false);
  const aiTimerRef = useRef<number | null>(null);
  const { ref: boardAreaRef, size: boardAreaSize } = useContainerSize<HTMLDivElement>(300, 300);
  const boardSide = Math.max(168, Math.min(330, boardAreaSize.width - 12, boardAreaSize.height - 12));
  const winResult = useMemo(() => (lastMover ? checkGobbletWinner(state, lastMover) : null), [lastMover, state]);
  const winSet = useMemo(() => new Set(winResult?.line ?? []), [winResult]);
  const isAiThinking = !onlineOpen && mode === 'ai' && !winResult && turn !== playerSide;

  useGameSessionSave({
    gameId: 'gobblet',
    canSave: !onlineOpen && !winResult && history.length > 0,
    getSnapshot: () => ({ mode, difficulty, playerSide, state, turn, lastMover }),
  });

  useEffect(() => {
    if (winResult) clearSavedSession('gobblet');
  }, [winResult]);

  useEffect(() => () => {
    if (aiTimerRef.current !== null) window.clearTimeout(aiTimerRef.current);
  }, []);

  const resetGame = (nextMode = mode, nextDiff = difficulty, nextSide = playerSide) => {
    clearSavedSession('gobblet');
    if (aiTimerRef.current !== null) window.clearTimeout(aiTimerRef.current);
    setOnlineOpen(false);
    setOfflineWarn(false);
    setMode(nextMode);
    setDifficulty(nextDiff);
    setPlayerSide(nextSide);
    setState(createGobbletState());
    setTurn(1);
    setLastMover(undefined);
    setSelected(null);
    setHintMove(null);
    setHistory([]);
    recordedRef.current = false;
  };

  useEffect(() => {
    if (!winResult || recordedRef.current) return;
    recordedRef.current = true;
    if (mode === 'local2p') {
      setRecords(saveGobbletResult('local2p'));
      playStageClear(muted);
    } else if (winResult.winner === playerSide) {
      setRecords(saveGobbletResult('win'));
      playStageClear(muted);
      try { void confetti({ particleCount: 70, spread: 65, origin: { y: 0.65 } }); } catch {}
    } else {
      setRecords(saveGobbletResult('loss'));
      playGameOver(muted);
    }
  }, [mode, muted, playerSide, winResult]);

  useEffect(() => {
    if (!isAiThinking) return;
    aiTimerRef.current = window.setTimeout(() => {
      const move = chooseGobbletAiMove(state, turn, difficulty);
      if (!move) return;
      const next = applyGobbletMove(state, move, turn);
      if (!next) return;
      setHistory((prev) => [...prev, { state, turn, lastMover }]);
      setState(next);
      setLastMover(turn);
      setTurn(turn === 1 ? 2 : 1);
      setSelected(null);
      setHintMove(null);
      playSelect(muted);
    }, 320);
    return () => {
      if (aiTimerRef.current !== null) window.clearTimeout(aiTimerRef.current);
    };
  }, [difficulty, isAiThinking, lastMover, muted, state, turn]);

  const handleReserveClick = (player: GobbletPlayer, size: GobbletSize) => {
    if (winResult || isAiThinking || player !== turn || state.reserves[player][size] <= 0) return;
    unlockAudio();
    playSelect(muted);
    setSelected((prev) => (prev?.source === 'reserve' && prev.size === size ? null : { source: 'reserve', size }));
  };

  const handleCellClick = (idx: number) => {
    if (winResult || isAiThinking) return;
    unlockAudio();
    const top = getTopPiece(state, idx);
    if (selected) {
      if (selected.source === idx) {
        setSelected(null);
        return;
      }
      const next = applyGobbletMove(state, { source: selected.source, size: selected.size, target: idx }, turn);
      if (next) {
        setHistory((prev) => [...prev, { state, turn, lastMover }]);
        setState(next);
        setLastMover(turn);
        setTurn(turn === 1 ? 2 : 1);
        setSelected(null);
        setHintMove(null);
        playSelect(muted);
        return;
      }
    }
    if (top && top.player === turn) {
      playSelect(muted);
      setSelected({ source: idx, size: top.size });
    }
  };

  const handleUndo = () => {
    if (history.length === 0 || isAiThinking) return;
    const stepsBack = mode === 'ai' && history.length >= 2 && turn === playerSide ? 2 : 1;
    const targetIdx = Math.max(0, history.length - stepsBack);
    const snap = history[targetIdx];
    setState(snap.state);
    setTurn(snap.turn);
    setLastMover(snap.lastMover);
    setHistory((prev) => prev.slice(0, targetIdx));
    setSelected(null);
    setHintMove(null);
    recordedRef.current = false;
  };

  const handleHint = () => {
    if (winResult || isAiThinking) return;
    const mv = chooseGobbletAiMove(state, turn, 'hard');
    if (!mv) return;
    setHintMove(mv);
    playHint(muted);
  };

  const sizeLabel = (sz: GobbletSize) => (sz === 1 ? (zh ? '小' : 'S') : sz === 2 ? (zh ? '中' : 'M') : zh ? '大' : 'L');

  const renderTray = (player: GobbletPlayer) => (
    <div className={`flex shrink-0 items-center justify-between gap-2 rounded-2xl border-2 px-2.5 py-1.5 ${
      turn === player && !winResult
        ? player === 1 ? 'border-sky-400 bg-sky-50' : 'border-amber-400 bg-amber-50'
        : 'border-slate-200 bg-slate-50 opacity-75'
    }`}>
      <span className={`text-xs font-black ${player === 1 ? 'text-sky-900' : 'text-amber-900'}`}>
        {player === 1 ? (zh ? '藍雞 P1' : 'Blue P1') : zh ? '橘雞 P2' : 'Amber P2'}
      </span>
      <div className="flex items-center gap-1.5">
        {([1, 2, 3] as GobbletSize[]).map((sz) => {
          const count = state.reserves[player][sz];
          const isSel = turn === player && selected?.source === 'reserve' && selected.size === sz;
          const isHint = turn === player && hintMove?.source === 'reserve' && hintMove.size === sz;
          return (
            <button
              key={sz}
              type="button"
              data-testid={`gobblet-res-${player}-${sz}`}
              disabled={turn !== player || count <= 0 || Boolean(winResult) || isAiThinking}
              onClick={() => handleReserveClick(player, sz)}
              className={[
                'relative flex h-10 w-10 items-center justify-center rounded-xl border-2 bg-white transition disabled:opacity-30 sm:h-11 sm:w-11',
                isSel ? 'border-emerald-500 ring-2 ring-emerald-300' : isHint ? 'tool-ready-amber border-amber-500' : 'border-slate-200',
              ].join(' ')}
            >
              <ChickenIcon player={player} size={sz} className="h-8 w-8" />
              <span className="absolute -right-1 -top-1 rounded-full bg-slate-800 px-1 text-[9px] font-black leading-tight text-white">
                {count}
              </span>
              <span className="absolute bottom-0 left-0.5 text-[8px] font-bold text-slate-500">{sizeLabel(sz)}</span>
            </button>
          );
        })}
      </div>
    </div>
  );

  return (
    <main className="mx-auto flex h-full min-h-0 w-full max-w-2xl flex-col gap-1.5 overflow-hidden px-2 py-1.5 sm:gap-2 sm:px-4 sm:py-2">
      <section className="shrink-0 rounded-2xl border border-amber-200 bg-white/95 p-2 shadow-sm sm:p-2.5">
        <div className="flex flex-wrap items-center justify-between gap-1.5">
          <div className="flex flex-wrap items-center gap-1">
            <button type="button" onClick={() => resetGame('ai', difficulty, playerSide)} className={`inline-flex items-center gap-1 rounded-xl border-2 px-2 py-1 text-xs font-extrabold ${!onlineOpen && mode === 'ai' ? 'border-amber-500 bg-amber-500 text-slate-950' : 'border-slate-200 bg-white text-slate-700'}`}>
              <Bot className="h-3.5 w-3.5" />
              {zh ? '人機對戰' : 'vs AI'}
            </button>
            <button type="button" onClick={() => resetGame('local2p', difficulty, 1)} className={`inline-flex items-center gap-1 rounded-xl border-2 px-2 py-1 text-xs font-extrabold ${!onlineOpen && mode === 'local2p' ? 'border-amber-500 bg-amber-500 text-slate-950' : 'border-slate-200 bg-white text-slate-700'}`}>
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
            <span data-testid="gobblet-status" className="text-xs font-black text-slate-800 sm:text-sm">
              {winResult
                ? winResult.winner === 1 ? (zh ? '藍雞 P1 獲勝！' : 'Blue P1 Wins!') : zh ? '橘雞 P2 獲勝！' : 'Amber P2 Wins!'
                : isAiThinking ? (zh ? 'AI 思考中…' : 'AI Thinking…') : turn === 1 ? (zh ? '輪到藍雞 P1' : 'Blue P1 Turn') : zh ? '輪到橘雞 P2' : 'Amber P2 Turn'}
            </span>
            <div className="flex items-center gap-1">
              {mode === 'ai' ? (
                (['easy', 'normal', 'hard'] as GobbletDifficulty[]).map((d) => (
                  <button key={d} type="button" onClick={() => resetGame('ai', d, playerSide)} className={`rounded-lg px-2 py-0.5 text-[11px] font-bold ${difficulty === d ? 'bg-amber-400 text-amber-950' : 'bg-slate-100 text-slate-600'}`}>
                    {d === 'easy' ? (zh ? '簡' : 'E') : d === 'normal' ? (zh ? '普' : 'M') : zh ? '難' : 'H'}
                  </button>
                ))
              ) : null}
              <button type="button" disabled={Boolean(winResult) || isAiThinking} onClick={handleHint} className={`inline-flex items-center gap-1 rounded-xl border border-amber-300 bg-amber-50 px-2 py-1 text-xs font-extrabold text-amber-900 disabled:opacity-40 ${mode === 'local2p' && !winResult ? 'tool-ready-amber' : ''}`}>
                <Lightbulb className="h-3.5 w-3.5" />
                {zh ? '建議' : 'Hint'}
              </button>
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
            <GobbletOnlineView language={language} muted={muted} />
          </Suspense>
        </div>
      ) : (
        <div className="relative flex min-h-0 flex-1 flex-col gap-1.5 overflow-hidden">
          {renderTray(2)}
          <div ref={boardAreaRef} className="relative flex min-h-0 w-full flex-1 items-center justify-center overflow-hidden">
            <div
              className="grid grid-cols-3 gap-2 rounded-3xl border-4 border-amber-300 bg-amber-100/90 p-2 shadow-lg"
              style={{ width: boardSide, height: boardSide }}
            >
              {state.cells.map((stack, idx) => {
                const top = stack.length > 0 ? stack[stack.length - 1] : null;
                const canDrop = selected !== null && selected.source !== idx && (!top || top.size < selected.size);
                const isSel = selected?.source === idx;
                const isWin = winSet.has(idx);
                const isHintTarget = hintMove?.target === idx;
                return (
                  <button
                    key={idx}
                    type="button"
                    data-testid={`gobblet-cell-${idx}`}
                    disabled={Boolean(winResult) || isAiThinking}
                    onClick={() => handleCellClick(idx)}
                    className={[
                      'relative flex aspect-square items-center justify-center rounded-2xl border-2 transition',
                      isWin
                        ? 'border-emerald-500 bg-emerald-100'
                        : isSel
                          ? 'border-sky-500 bg-sky-100 ring-2 ring-sky-300'
                          : isHintTarget
                            ? 'tool-ready-amber border-amber-500 bg-amber-50'
                            : canDrop
                              ? 'border-emerald-300 bg-emerald-50/70 hover:bg-emerald-50'
                              : 'border-amber-200 bg-white hover:bg-amber-50',
                    ].join(' ')}
                  >
                    {top ? <ChickenIcon player={top.player} size={top.size} className="h-[82%] w-[82%]" /> : null}
                    {stack.length > 1 ? (
                      <span className="absolute bottom-1 right-1.5 flex gap-0.5" aria-hidden="true">
                        {stack.slice(0, -1).map((p, k) => (
                          <span key={k} className={`h-2 w-2 rounded-full border border-white ${p.player === 1 ? 'bg-sky-500' : 'bg-amber-500'}`} />
                        ))}
                      </span>
                    ) : null}
                  </button>
                );
              })}
            </div>
          </div>
          {renderTray(1)}

          {winResult ? (
            <div className="pointer-events-none absolute inset-0 z-20 flex items-center justify-center p-3">
              <div className="pointer-events-auto flex flex-wrap items-center justify-center gap-3 rounded-2xl border-2 border-amber-300 bg-amber-50/95 px-5 py-3 shadow-xl backdrop-blur-sm">
                <Trophy className="h-5 w-5 text-amber-500" />
                <span className="text-base font-black text-amber-950">
                  {winResult.winner === 1 ? (zh ? '藍雞 P1 獲勝！' : 'Blue P1 Wins!') : zh ? '橘雞 P2 獲勝！' : 'Amber P2 Wins!'}
                </span>
                <button type="button" onClick={() => resetGame()} className="rounded-xl border-2 border-amber-700 bg-amber-500 px-4 py-1.5 text-sm font-extrabold text-slate-950">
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

export default GobbletGame;

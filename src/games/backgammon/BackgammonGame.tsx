import { Suspense, lazy, useEffect, useMemo, useRef, useState } from 'react';
import confetti from 'canvas-confetti';
import { Bot, Check, RotateCcw, Trophy, Undo2, Users, Wifi } from 'lucide-react';
import { playGameOver, playSelect, playStageClear, unlockAudio } from '../../platform/audio';
import { LandscapeHintBar } from '../../platform/layout/LandscapeHintBar';
import { useContainerSize } from '../../platform/layout/useContainerSize';
import { generateSeed } from '../../platform/online/roomCode';
import type { GameShellProps } from '../../platform/types';
import { BackgammonBoard } from './BackgammonBoard';
import {
  applyBgStep,
  checkBgWinner,
  chooseBgAiTurn,
  createBgState,
  deriveBackgammonDice,
  getLegalBgTurns,
  type BgDifficulty,
  type BgPlayer,
  type BgState,
  type BgStep,
} from './engine/backgammon';
import { readBgRecords, saveBgResult, type BgRecords } from './storage/records';

const BackgammonOnlineView = lazy(() => import('./online/BackgammonOnlineView'));

import { clearSavedSession, readSavedSession, useGameSessionSave } from '../../platform/sessionSave';

interface SavedBackgammon {
  mode: 'ai' | 'local2p';
  difficulty: BgDifficulty;
  seed: number;
  turnIndex: number;
  turnBaseState: BgState;
}

export function BackgammonGame({ language, muted, isOnline = true }: GameShellProps) {
  const zh = language === 'zhTW';
  const [saved] = useState<SavedBackgammon | null>(() => readSavedSession<SavedBackgammon>('backgammon'));
  const [mode, setMode] = useState<'ai' | 'local2p'>(() => saved?.mode ?? 'ai');
  const [onlineOpen, setOnlineOpen] = useState(false);
  const [offlineWarn, setOfflineWarn] = useState(false);
  const [difficulty, setDifficulty] = useState<BgDifficulty>(() => saved?.difficulty ?? 'normal');
  const [seed, setSeed] = useState<number>(() => saved?.seed ?? generateSeed());
  const [turnIndex, setTurnIndex] = useState<number>(() => saved?.turnIndex ?? 0);

  const [turnBaseState, setTurnBaseState] = useState<BgState>(() => saved?.turnBaseState ?? createBgState());
  const [stepsTaken, setStepsTaken] = useState<BgStep[]>([]);
  const [selectedFrom, setSelectedFrom] = useState<number | null>(null);
  const [records, setRecords] = useState<BgRecords>(() => readBgRecords());
  const boardSize = useContainerSize<HTMLDivElement>(340, 320);

  const recordedRef = useRef(false);
  const aiTimerRef = useRef<number | null>(null);

  const turn: BgPlayer = turnIndex % 2 === 0 ? 1 : 2;
  const fullDice = useMemo(() => deriveBackgammonDice(seed, turnIndex), [seed, turnIndex]);

  const currentState = useMemo(() => {
    let cur = turnBaseState;
    for (const st of stepsTaken) cur = applyBgStep(cur, st, turn) ?? cur;
    return cur;
  }, [stepsTaken, turn, turnBaseState]);

  const remainingDice = useMemo(() => {
    const rem = fullDice.slice();
    for (const st of stepsTaken) {
      const idx = rem.indexOf(st.die);
      if (idx >= 0) rem.splice(idx, 1);
    }
    return rem;
  }, [fullDice, stepsTaken]);

  const winner = useMemo(() => checkBgWinner(currentState), [currentState]);
  const isAiThinking = !onlineOpen && mode === 'ai' && !winner && turn === 2;

  useGameSessionSave<SavedBackgammon>({
    gameId: 'backgammon',
    canSave: !onlineOpen && !winner && (turnIndex > 0 || stepsTaken.length > 0),
    getSnapshot: () => ({ mode, difficulty, seed, turnIndex, turnBaseState }),
  });

  useEffect(() => {
    if (winner) clearSavedSession('backgammon');
  }, [winner]);

  const legalFullTurns = useMemo(() => getLegalBgTurns(turnBaseState, fullDice, turn), [fullDice, turn, turnBaseState]);
  const matchingTurns = useMemo(
    () =>
      legalFullTurns.filter(
        (seq) =>
          seq.length >= stepsTaken.length &&
          stepsTaken.every((st, i) => seq[i].from === st.from && seq[i].to === st.to && seq[i].die === st.die),
      ),
    [legalFullTurns, stepsTaken],
  );
  const nextLegalSteps = useMemo(
    () => matchingTurns.filter((seq) => seq.length > stepsTaken.length).map((seq) => seq[stepsTaken.length]),
    [matchingTurns, stepsTaken],
  );
  const selectableFroms = useMemo(() => new Set(nextLegalSteps.map((s) => s.from)), [nextLegalSteps]);
  const validTargets = useMemo(() => {
    if (selectedFrom === null) return new Set<number>();
    return new Set(nextLegalSteps.filter((s) => s.from === selectedFrom).map((s) => s.to));
  }, [nextLegalSteps, selectedFrom]);
  const turnComplete = !winner && nextLegalSteps.length === 0;

  useEffect(() => () => { if (aiTimerRef.current !== null) window.clearTimeout(aiTimerRef.current); }, []);

  const resetGame = (nextMode = mode, nextDiff = difficulty) => {
    if (aiTimerRef.current !== null) window.clearTimeout(aiTimerRef.current);
    setOnlineOpen(false);
    setOfflineWarn(false);
    setMode(nextMode);
    setDifficulty(nextDiff);
    setSeed(generateSeed());
    setTurnIndex(0);
    setTurnBaseState(createBgState());
    setStepsTaken([]);
    setSelectedFrom(null);
    recordedRef.current = false;
  };

  useEffect(() => {
    if (!winner || recordedRef.current) return;
    recordedRef.current = true;
    if (mode === 'local2p') {
      setRecords(saveBgResult('local2p'));
      playStageClear(muted);
    } else if (winner === 1) {
      setRecords(saveBgResult('win'));
      playStageClear(muted);
      try { void confetti({ particleCount: 80, spread: 70, origin: { y: 0.65 } }); } catch {}
    } else {
      setRecords(saveBgResult('loss'));
      playGameOver(muted);
    }
  }, [mode, muted, winner]);

  useEffect(() => {
    if (!isAiThinking) return;
    aiTimerRef.current = window.setTimeout(() => {
      const seq = chooseBgAiTurn(turnBaseState, fullDice, 2, difficulty);
      let next = turnBaseState;
      for (const st of seq) next = applyBgStep(next, st, 2) ?? next;
      setTurnBaseState(next);
      setStepsTaken([]);
      setSelectedFrom(null);
      setTurnIndex((t) => t + 1);
      playSelect(muted);
    }, 450);
    return () => { if (aiTimerRef.current !== null) window.clearTimeout(aiTimerRef.current); };
  }, [difficulty, fullDice, isAiThinking, muted, turnBaseState]);

  const handleSelectPoint = (pt: number) => {
    if (winner || isAiThinking) return;
    unlockAudio();
    if (selectedFrom !== null && validTargets.has(pt)) {
      const step = nextLegalSteps.find((s) => s.from === selectedFrom && s.to === pt);
      if (step) {
        setStepsTaken((prev) => [...prev, step]);
        setSelectedFrom(null);
        playSelect(muted);
        return;
      }
    }
    if (selectableFroms.has(pt)) {
      playSelect(muted);
      setSelectedFrom((prev) => (prev === pt ? null : pt));
    } else {
      setSelectedFrom(null);
    }
  };

  const handleBearOff = () => {
    if (selectedFrom === null) return;
    const step = nextLegalSteps.find((s) => s.from === selectedFrom && s.to === 24);
    if (!step) return;
    setStepsTaken((prev) => [...prev, step]);
    setSelectedFrom(null);
    playSelect(muted);
  };

  const handleConfirmTurn = () => {
    if (!turnComplete || isAiThinking) return;
    setTurnBaseState(currentState);
    setStepsTaken([]);
    setSelectedFrom(null);
    setTurnIndex((t) => t + 1);
    playSelect(muted);
  };

  const halfHeight = Math.max(96, Math.min(180, Math.floor((boardSize.height - 64) / 2)));

  return (
    <main className="mx-auto flex h-full min-h-0 w-full max-w-3xl flex-col gap-1.5 overflow-hidden px-2 py-1.5 sm:gap-2 sm:px-4 sm:py-2">
      {!onlineOpen ? <LandscapeHintBar gameId="backgammon" language={language} /> : null}
      <section className="shrink-0 rounded-2xl border border-amber-200 bg-white/95 p-2 shadow-sm sm:p-2.5">
        <div className="flex flex-wrap items-center justify-between gap-1.5">
          <div className="flex flex-wrap items-center gap-1">
            <button type="button" onClick={() => resetGame('ai', difficulty)} className={`inline-flex items-center gap-1 rounded-xl border-2 px-2 py-1 text-[11px] font-extrabold sm:px-2.5 sm:text-xs ${!onlineOpen && mode === 'ai' ? 'border-amber-800 bg-amber-800 text-white' : 'border-slate-200 bg-white text-slate-700'}`}>
              <Bot className="h-3.5 w-3.5" />
              {zh ? '人機對戰' : 'vs AI'}
            </button>
            <button type="button" onClick={() => resetGame('local2p', difficulty)} className={`inline-flex items-center gap-1 rounded-xl border-2 px-2 py-1 text-[11px] font-extrabold sm:px-2.5 sm:text-xs ${!onlineOpen && mode === 'local2p' ? 'border-amber-800 bg-amber-800 text-white' : 'border-slate-200 bg-white text-slate-700'}`}>
              <Users className="h-3.5 w-3.5" />
              {zh ? '本機雙人' : 'Local 2P'}
            </button>
            <button type="button" onClick={() => { if (!isOnline) { setOfflineWarn(true); return; } setOfflineWarn(false); setOnlineOpen(true); }} className={`inline-flex items-center gap-1 rounded-xl border-2 px-2 py-1 text-[11px] font-extrabold sm:px-2.5 sm:text-xs ${onlineOpen ? 'border-emerald-600 bg-emerald-600 text-white' : 'border-slate-200 bg-white text-slate-700'}`}>
              <Wifi className="h-3.5 w-3.5" />
              {zh ? '線上雙人' : 'Online 2P'}
            </button>
          </div>
          {!onlineOpen ? (
            <span className="inline-flex items-center gap-1 text-[11px] font-bold text-amber-800 sm:text-xs">
              <Trophy className="h-3.5 w-3.5 text-amber-500" />
              {zh ? `勝場 ${records.aiWins}` : `Wins ${records.aiWins}`}
            </span>
          ) : null}
        </div>

        {!onlineOpen ? (
          <div className="mt-1.5 flex flex-wrap items-center justify-between gap-1.5 border-t border-slate-100 pt-1.5">
            <span data-testid="backgammon-status" className="text-xs font-black text-slate-800 sm:text-sm">
              {winner
                ? winner === 1 ? (zh ? '白方獲勝！' : 'White Wins!') : zh ? '黑方獲勝！' : 'Black Wins!'
                : isAiThinking ? (zh ? 'AI 擲骰思考中…' : 'AI Moving…') : turn === 1 ? (zh ? '輪到白方（往右下方收子）' : 'White Turn') : zh ? '輪到黑方（往右上方收子）' : 'Black Turn'}
            </span>
            <div className="flex flex-wrap items-center gap-1">
              {mode === 'ai' ? (['easy', 'normal', 'hard'] as BgDifficulty[]).map((d) => (
                <button key={d} type="button" onClick={() => resetGame('ai', d)} className={`rounded-lg px-2 py-0.5 text-[11px] font-bold ${difficulty === d ? 'bg-amber-400 text-amber-950' : 'bg-slate-100 text-slate-600'}`}>
                  {d === 'easy' ? (zh ? '簡' : 'E') : d === 'normal' ? (zh ? '普' : 'M') : zh ? '難' : 'H'}
                </button>
              )) : null}
              <button type="button" disabled={stepsTaken.length === 0 || isAiThinking} onClick={() => { setStepsTaken((p) => p.slice(0, -1)); setSelectedFrom(null); }} className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-2 py-1 text-[11px] font-extrabold text-slate-700 disabled:opacity-40 sm:text-xs">
                <Undo2 className="h-3.5 w-3.5" />
                {zh ? '退步' : 'Undo'}
              </button>
              <button type="button" data-testid="bg-confirm-turn" disabled={!turnComplete || isAiThinking} onClick={handleConfirmTurn} className={`inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-black text-white disabled:opacity-40 sm:text-xs ${turnComplete ? 'tool-ready-amber bg-emerald-600' : 'bg-slate-400'}`}>
                <Check className="h-3.5 w-3.5" />
                {nextLegalSteps.length === 0 && stepsTaken.length === 0 ? (zh ? '無步讓手' : 'Pass Turn') : zh ? '確認回合' : 'End Turn'}
              </button>
              <button type="button" onClick={() => resetGame()} className="inline-flex items-center gap-1 rounded-lg border border-sky-200 bg-sky-50 px-2 py-1 text-[11px] font-extrabold text-sky-800 sm:text-xs">
                <RotateCcw className="h-3.5 w-3.5" />
                {zh ? '重開' : 'Restart'}
              </button>
            </div>
          </div>
        ) : null}

        {offlineWarn ? <div className="mt-1.5 rounded-xl border border-amber-200 bg-amber-50 px-2.5 py-1 text-[11px] font-bold text-amber-900">{zh ? '目前為離線模式，線上雙人需要網路。' : 'Offline — Online 2P requires internet.'}</div> : null}
      </section>

      {onlineOpen ? (
        <div className="flex min-h-0 flex-1 flex-col overflow-y-auto">
          <Suspense fallback={<div className="rounded-2xl border bg-white p-8 text-center text-sm font-bold text-sky-700">{zh ? '載入線上對戰模組中…' : 'Loading Online 2P…'}</div>}>
            <BackgammonOnlineView language={language} muted={muted} />
          </Suspense>
        </div>
      ) : (
        <div ref={boardSize.ref} className="relative flex min-h-0 flex-1 items-center justify-center overflow-hidden">
          <BackgammonBoard
            state={currentState}
            dice={remainingDice}
            activePlayer={turn}
            selectedFrom={selectedFrom}
            selectableFroms={selectableFroms}
            validTargets={validTargets}
            disabled={Boolean(winner) || isAiThinking}
            zh={zh}
            halfHeight={halfHeight}
            onSelectPoint={handleSelectPoint}
            onBearOff={handleBearOff}
          />
        </div>
      )}
    </main>
  );
}

export default BackgammonGame;

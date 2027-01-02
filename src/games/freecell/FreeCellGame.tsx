import { Suspense, lazy, useCallback, useEffect, useState } from 'react';
import confetti from 'canvas-confetti';
import { Lightbulb, Palette, RotateCcw, Sparkles, Trophy, Undo2, Wifi } from 'lucide-react';
import { ALL_SUITS, suitSymbol, type Suit } from '../../platform/cards/deck';
import { PlayingCard } from '../../platform/cards/PlayingCard';
import { LandscapeHintBar } from '../../platform/layout/LandscapeHintBar';
import { useContainerSize } from '../../platform/layout/useContainerSize';
import { playHint, playMatch, playSelect, playStageClear, unlockAudio } from '../../platform/audio';
import { readRoomCodeFromUrl } from '../../platform/online/roomCode';
import type { GameShellProps } from '../../platform/types';
import {
  applyFreeCellMove,
  autoCollectSafeFoundations,
  cloneFreeCellState,
  dealFreeCell,
  findFreeCellHint,
  isFreeCellWon,
  trySmartMoveFreeCell,
  type FreeCellHint,
  type FreeCellSource,
  type FreeCellState,
  type FreeCellTarget,
} from './engine/freecell';
import { readFreeCellRecords, saveFreeCellWin, type FreeCellRecords } from './storage/records';

const FreeCellOnlineView = lazy(() =>
  import('./online/FreeCellOnlineView').then((m) => ({ default: m.FreeCellOnlineView })),
);

function sameSource(a: FreeCellSource | null, b: FreeCellSource): boolean {
  if (!a || a.kind !== b.kind) return false;
  if (a.kind === 'free' && b.kind === 'free') return a.index === b.index;
  if (a.kind === 'cascade' && b.kind === 'cascade') return a.col === b.col && a.index === b.index;
  return false;
}

import { clearSavedSession, readSavedSession, useGameSessionSave } from '../../platform/sessionSave';

interface SavedFreeCell {
  state: FreeCellState;
  elapsedSeconds: number;
}

export function FreeCellGame({ language, muted, isOnline = true }: GameShellProps) {
  const zh = language === 'zhTW';
  const [saved] = useState<SavedFreeCell | null>(() => readSavedSession<SavedFreeCell>('freecell'));
  const [onlineOpen, setOnlineOpen] = useState<boolean>(() => Boolean(readRoomCodeFromUrl()) && isOnline);
  const [offlineWarn, setOfflineWarn] = useState<boolean>(false);
  const [fourColor, setFourColor] = useState<boolean>(false);
  const [state, setState] = useState<FreeCellState>(() => saved?.state ?? dealFreeCell());
  const [history, setHistory] = useState<FreeCellState[]>([]);
  const [selected, setSelected] = useState<FreeCellSource | null>(null);
  const [hint, setHint] = useState<FreeCellHint | null>(null);
  const [elapsedSeconds, setElapsedSeconds] = useState<number>(() => saved?.elapsedSeconds ?? 0);
  const [won, setWon] = useState<boolean>(false);
  const [records, setRecords] = useState<FreeCellRecords>(() => readFreeCellRecords());
  const tableSize = useContainerSize<HTMLDivElement>(344, 340);

  useGameSessionSave<SavedFreeCell>({
    gameId: 'freecell',
    canSave: !onlineOpen && !won && (state.moves > 0 || history.length > 0),
    getSnapshot: () => ({ state, elapsedSeconds }),
  });

  useEffect(() => {
    if (won) clearSavedSession('freecell');
  }, [won]);

  const startNewGame = useCallback(() => {
    clearSavedSession('freecell');
    setState(dealFreeCell());
    setHistory([]);
    setSelected(null);
    setHint(null);
    setElapsedSeconds(0);
    setWon(false);
  }, []);

  useEffect(() => {
    if (won) return;
    const id = window.setInterval(() => {
      if (typeof document !== 'undefined' && document.hidden) return;
      setElapsedSeconds((p) => p + 1);
    }, 1000);
    return () => window.clearInterval(id);
  }, [won]);

  const commit = useCallback(
    (next: FreeCellState, autoFound = false) => {
      setHistory((prev) => [...prev.slice(-49), cloneFreeCellState(state)]);
      setState(next);
      setSelected(null);
      setHint(null);
      if (isFreeCellWon(next)) {
        setWon(true);
        setRecords(saveFreeCellWin(next.moves, elapsedSeconds));
        playStageClear(muted);
        try {
          void confetti({ particleCount: 95, spread: 75, origin: { y: 0.6 } });
        } catch {}
      } else if (autoFound) {
        playMatch(2, muted);
      } else {
        playSelect(muted);
      }
    },
    [state, elapsedSeconds, muted],
  );

  const handleSourceClick = (src: FreeCellSource) => {
    unlockAudio();
    if (won) return;

    if (sameSource(selected, src)) {
      const smart = trySmartMoveFreeCell(state, src);
      if (smart) commit(smart, true);
      else setSelected(null);
      return;
    }

    if (selected) {
      let target: FreeCellTarget | null = null;
      if (src.kind === 'cascade') target = { kind: 'cascade', col: src.col };
      else if (src.kind === 'free') target = { kind: 'free', index: src.index };
      if (target) {
        const moved = applyFreeCellMove(state, selected, target);
        if (moved) {
          commit(moved);
          return;
        }
      }
    }

    setSelected(src);
    playSelect(muted);
  };

  const handleDoubleClick = (src: FreeCellSource) => {
    unlockAudio();
    if (won) return;
    const smart = trySmartMoveFreeCell(state, src);
    if (smart) commit(smart, true);
  };

  const handleTargetClick = (target: FreeCellTarget) => {
    unlockAudio();
    if (!selected || won) return;
    const moved = applyFreeCellMove(state, selected, target);
    if (moved) commit(moved, target.kind === 'foundation');
  };

  const handleAutoCollect = () => {
    unlockAudio();
    if (won) return;
    const res = autoCollectSafeFoundations(state);
    if (res.movedCount > 0) commit(res.state, true);
  };

  const handleUndo = () => {
    unlockAudio();
    if (history.length === 0) return;
    const last = history[history.length - 1];
    setHistory((prev) => prev.slice(0, -1));
    setState(last);
    setSelected(null);
    setHint(null);
    setWon(false);
  };

  const handleHint = () => {
    unlockAudio();
    if (won) return;
    const h = findFreeCellHint(state);
    setHint(h);
    playHint(muted);
  };

  const isHintedSource = (src: FreeCellSource) => hint !== null && sameSource(hint.source, src);
  const isHintedFound = (suit: Suit) => hint?.target.kind === 'foundation' && hint.target.suit === suit;

  const gapPx = tableSize.width >= 640 ? 8 : 2;
  const colW = Math.max(32, Math.floor((tableSize.width - gapPx * 7) / 8));
  const isMicro = tableSize.width < 460;
  const cardH = Math.min(Math.round(colW * 1.4), Math.max(52, Math.floor(tableSize.height * 0.24)));
  const cardW = Math.min(colW, Math.round(cardH / 1.4));
  const baseStep = isMicro ? 17 : 24;
  const availCascadeH = Math.max(cardH + 24, tableSize.height - 6);

  return (
    <main className="mx-auto flex h-full w-full max-w-5xl flex-col gap-1.5 overflow-hidden px-1.5 py-1.5 sm:gap-2 sm:px-4 sm:py-2">
      <LandscapeHintBar language={language} gameId="freecell" />

      <section className="shrink-0 rounded-2xl border border-teal-200 bg-white/95 px-2.5 py-1.5 shadow-sm sm:px-3 sm:py-2">
        <div className="flex flex-wrap items-center justify-between gap-1.5">
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => setOnlineOpen(false)}
              className={`rounded-lg px-2 py-0.5 text-[11px] font-extrabold sm:text-xs ${
                !onlineOpen ? 'bg-teal-600 text-white' : 'bg-slate-100 text-slate-600'
              }`}
            >
              {zh ? '單人' : 'Solo'} #{state.dealNumber}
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
              className={`inline-flex items-center gap-1 rounded-lg px-2 py-0.5 text-[11px] font-extrabold sm:text-xs ${
                onlineOpen ? 'bg-emerald-600 text-white' : 'bg-slate-100 text-slate-600'
              }`}
            >
              <Wifi className="h-3 w-3" />
              {zh ? '線上 2P' : 'Online 2P'}
            </button>
            {!onlineOpen ? (
              <button
                type="button"
                onClick={() => setFourColor((v) => !v)}
                className={`inline-flex items-center gap-1 rounded-lg border px-1.5 py-0.5 text-[11px] font-bold sm:text-xs ${
                  fourColor ? 'border-sky-300 bg-sky-50 text-sky-900' : 'border-slate-200 bg-slate-50 text-slate-600'
                }`}
              >
                <Palette className="h-3 w-3" />
                {zh ? '四色' : '4-Color'}
              </button>
            ) : null}
          </div>

          {!onlineOpen ? (
            <div className="flex items-center gap-1.5 text-[11px] font-black text-slate-700 sm:text-xs">
              <span className="rounded-md bg-slate-100 px-1.5 py-0.5">
                {zh ? '步' : 'Mv'}: <span data-testid="freecell-moves">{state.moves}</span>
              </span>
              <span className="rounded-md bg-sky-50 px-1.5 py-0.5 text-sky-900 tabular-nums">
                {Math.floor(elapsedSeconds / 60)}:{String(elapsedSeconds % 60).padStart(2, '0')}
              </span>
              <span className="inline-flex items-center gap-1 text-amber-800">
                <Trophy className="h-3 w-3 text-amber-500" />
                {records.wins}
              </span>
            </div>
          ) : null}
        </div>
        {offlineWarn ? (
          <div className="mt-1 rounded-lg bg-amber-50 px-2 py-1 text-xs font-bold text-amber-900">
            {zh ? '離線模式下無法使用線上雙人。' : 'Online 2P requires internet.'}
          </div>
        ) : null}

        {!onlineOpen ? (
          <div className="mt-1.5 flex items-center justify-between gap-1.5 border-t border-slate-100 pt-1.5">
            <span className="truncate text-[11px] font-bold text-slate-600">
              {hint ? (zh ? hint.labelZh : hint.labelEn) : zh ? '全明牌！雙擊自動移位' : 'Open deck · Double-tap to move'}
            </span>
            <div className="flex shrink-0 items-center gap-1">
              <button
                type="button"
                onClick={handleAutoCollect}
                disabled={won}
                className="inline-flex items-center gap-1 rounded-lg border border-emerald-300 bg-emerald-50 px-2 py-0.5 text-[11px] font-extrabold text-emerald-900 disabled:opacity-45"
              >
                <Sparkles className="h-3 w-3" />
                {zh ? '收牌' : 'Auto'}
              </button>
              <button
                type="button"
                onClick={handleHint}
                disabled={won}
                className="inline-flex items-center gap-1 rounded-lg border border-amber-300 bg-amber-50 px-2 py-0.5 text-[11px] font-extrabold text-amber-900 disabled:opacity-45"
              >
                <Lightbulb className="h-3 w-3" />
                {zh ? '提示' : 'Hint'}
              </button>
              <button
                type="button"
                onClick={handleUndo}
                disabled={history.length === 0}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-2 py-0.5 text-[11px] font-extrabold text-slate-700 disabled:opacity-45"
              >
                <Undo2 className="h-3 w-3" />
                {zh ? '悔步' : 'Undo'}
              </button>
              <button
                type="button"
                onClick={startNewGame}
                className="inline-flex items-center gap-1 rounded-lg border border-sky-200 bg-sky-50 px-2 py-0.5 text-[11px] font-extrabold text-sky-800"
              >
                <RotateCcw className="h-3 w-3" />
                {zh ? '新局' : 'New'}
              </button>
            </div>
          </div>
        ) : null}
      </section>

      {onlineOpen ? (
        <div className="min-h-0 flex-1 overflow-hidden">
          <Suspense
            fallback={
              <div className="rounded-2xl border bg-white p-8 text-center text-sm font-bold text-teal-700">
                {zh ? '載入線上競速模組中…' : 'Loading Online 2P Race…'}
              </div>
            }
          >
            <FreeCellOnlineView language={language} muted={muted} />
          </Suspense>
        </div>
      ) : (
        /* Zero-scroll 8-column responsive table */
        <section className="relative flex min-h-0 flex-1 flex-col gap-2 overflow-hidden rounded-2xl border-[3px] border-teal-900/60 bg-gradient-to-b from-teal-700 via-emerald-800 to-emerald-900 p-1.5 shadow-xl sm:rounded-3xl sm:gap-3 sm:p-3">
        {/* Top Row: 4 FreeCells | 4 Foundations */}
        <div className="grid shrink-0 grid-cols-8 gap-0.5 sm:gap-2">
          {state.freeCells.map((card, i) => (
            <div key={`f-${i}`} className="flex justify-center">
              <div className="relative" style={{ width: cardW, height: cardH }}>
                {card ? (
                  <PlayingCard
                    card={card}
                    zh={zh}
                    fourColor={fourColor}
                    compact={!isMicro}
                    micro={isMicro}
                    selected={sameSource(selected, { kind: 'free', index: i })}
                    hinted={isHintedSource({ kind: 'free', index: i })}
                    onClick={() => handleSourceClick({ kind: 'free', index: i })}
                    onDoubleClick={() => handleDoubleClick({ kind: 'free', index: i })}
                    testId={`freecell-free-${i}`}
                  />
                ) : (
                  <button
                    type="button"
                    data-testid={`freecell-free-${i}`}
                    onClick={() => handleTargetClick({ kind: 'free', index: i })}
                    aria-label={`${zh ? '中轉格' : 'FreeCell'} ${i + 1}`}
                    className={`h-full w-full rounded-md border-2 border-dashed bg-teal-950/35 transition-[box-shadow,border-color] sm:rounded-lg ${
                      hint?.target.kind === 'free' && hint.target.index === i
                        ? 'border-amber-300 ring-2 ring-amber-300'
                        : 'border-teal-300/50'
                    }`}
                  />
                )}
              </div>
            </div>
          ))}

          {ALL_SUITS.map((suit) => {
            const pile = state.foundations[suit];
            const top = pile.length > 0 ? pile[pile.length - 1] : null;
            return (
              <div key={suit} className="flex justify-center">
                <div className="relative" style={{ width: cardW, height: cardH }}>
                  {top ? (
                    <PlayingCard
                      card={top}
                      zh={zh}
                      fourColor={fourColor}
                      compact={!isMicro}
                      micro={isMicro}
                      hinted={isHintedFound(suit)}
                      onClick={() => handleTargetClick({ kind: 'foundation', suit })}
                      testId={`freecell-foundation-${suit}`}
                    />
                  ) : (
                    <button
                      type="button"
                      data-testid={`freecell-foundation-${suit}`}
                      onClick={() => handleTargetClick({ kind: 'foundation', suit })}
                      aria-label={`${zh ? '收集區' : 'Foundation'} ${suitSymbol(suit)}`}
                      className={`flex h-full w-full items-center justify-center rounded-md border-2 border-dashed bg-teal-950/35 text-base font-black transition-[box-shadow,border-color] sm:rounded-lg sm:text-2xl ${
                        isHintedFound(suit) ? 'border-amber-300 text-amber-200 ring-2 ring-amber-300' : 'border-amber-200/45 text-amber-100/55'
                      }`}
                    >
                      {suitSymbol(suit)}
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        {/* 8 Open Cascades */}
        <div
          ref={tableSize.ref}
          className="grid min-h-0 flex-1 grid-cols-8 gap-0.5 overflow-hidden sm:gap-2"
        >
          {state.cascades.map((col, colIdx) => {
            const isTargetHint = hint?.target.kind === 'cascade' && hint.target.col === colIdx;
            const rawSum = Math.max(0, col.length - 1) * baseStep;
            const step =
              rawSum + cardH > availCascadeH
                ? Math.max(10, (availCascadeH - cardH) / Math.max(1, col.length - 1))
                : baseStep;

            return (
              <div key={colIdx} className="relative h-full w-full">
                {col.length === 0 ? (
                  <button
                    type="button"
                    onClick={() => handleTargetClick({ kind: 'cascade', col: colIdx })}
                    aria-label={`${zh ? '空欄' : 'Empty column'} ${colIdx + 1}`}
                    style={{ width: cardW, height: cardH }}
                    className="mx-auto block rounded-md border-2 border-dashed border-teal-300/35 bg-teal-950/25 sm:rounded-lg"
                  />
                ) : (
                  col.map((card, cardIdx) => {
                    const src: FreeCellSource = { kind: 'cascade', col: colIdx, index: cardIdx };
                    return (
                      <div
                        key={card.id}
                        style={{
                          top: `${cardIdx * step}px`,
                          zIndex: cardIdx + 1,
                          width: cardW,
                          height: cardH,
                          left: '50%',
                          transform: 'translateX(-50%)',
                        }}
                        className="absolute"
                      >
                        <PlayingCard
                          card={card}
                          zh={zh}
                          fourColor={fourColor}
                          compact={!isMicro}
                          micro={isMicro}
                          selected={sameSource(selected, src)}
                          hinted={isHintedSource(src) || (isTargetHint && cardIdx === col.length - 1)}
                          onClick={() => handleSourceClick(src)}
                          onDoubleClick={() => handleDoubleClick(src)}
                          testId={`freecell-c-${colIdx}-${cardIdx}`}
                        />
                      </div>
                    );
                  })
                )}
              </div>
            );
          })}
        </div>

        {won ? (
          <div className="absolute inset-0 z-30 flex items-center justify-center bg-slate-900/45 p-3 backdrop-blur-[1px]">
            <div className="flex flex-col items-center gap-3 rounded-2xl border-2 border-amber-300 bg-amber-50 px-6 py-4 text-center shadow-xl">
              <span className="text-base font-black text-amber-950">
                {zh ? `空當接龍通關！共 ${state.moves} 步` : `FreeCell Won in ${state.moves} moves!`}
              </span>
              <button
                type="button"
                onClick={startNewGame}
                className="rounded-xl border-2 border-teal-800 bg-teal-600 px-5 py-1.5 text-sm font-extrabold text-white"
              >
                {zh ? '再玩一局' : 'Play Again'}
              </button>
            </div>
          </div>
        ) : null}
      </section>
      )}
    </main>
  );
}
export default FreeCellGame;

import { useCallback, useEffect, useState } from 'react';
import confetti from 'canvas-confetti';
import { Lightbulb, Palette, RotateCcw, Sparkles, Trophy, Undo2 } from 'lucide-react';
import { ALL_SUITS, suitSymbol, type Suit } from '../../platform/cards/deck';
import { PlayingCard } from '../../platform/cards/PlayingCard';
import { playHint, playMatch, playSelect, playStageClear, unlockAudio } from '../../platform/audio';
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

function sameSource(a: FreeCellSource | null, b: FreeCellSource): boolean {
  if (!a || a.kind !== b.kind) return false;
  if (a.kind === 'free' && b.kind === 'free') return a.index === b.index;
  if (a.kind === 'cascade' && b.kind === 'cascade') return a.col === b.col && a.index === b.index;
  return false;
}

export function FreeCellGame({ language, muted }: GameShellProps) {
  const zh = language === 'zhTW';
  const [fourColor, setFourColor] = useState<boolean>(false);
  const [state, setState] = useState<FreeCellState>(() => dealFreeCell());
  const [history, setHistory] = useState<FreeCellState[]>([]);
  const [selected, setSelected] = useState<FreeCellSource | null>(null);
  const [hint, setHint] = useState<FreeCellHint | null>(null);
  const [elapsedSeconds, setElapsedSeconds] = useState<number>(0);
  const [won, setWon] = useState<boolean>(false);
  const [records, setRecords] = useState<FreeCellRecords>(() => readFreeCellRecords());

  const startNewGame = useCallback(() => {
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

  return (
    <main className="mx-auto flex w-full max-w-5xl flex-col gap-3 px-2 py-3 sm:gap-4 sm:px-5 sm:py-4">
      <section className="rounded-2xl border border-teal-200 bg-white/95 p-3 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="rounded-xl bg-teal-600 px-2.5 py-1 text-xs font-extrabold text-white">
              {zh ? `牌局 #${state.dealNumber}` : `Deal #${state.dealNumber}`}
            </span>
            <button
              type="button"
              onClick={() => setFourColor((v) => !v)}
              className={`inline-flex items-center gap-1 rounded-xl border px-2 py-1 text-xs font-bold ${
                fourColor ? 'border-sky-300 bg-sky-50 text-sky-900' : 'border-slate-200 bg-slate-50 text-slate-600'
              }`}
            >
              <Palette className="h-3.5 w-3.5" />
              {zh ? '四色' : '4-Color'}
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2 text-xs font-black text-slate-700">
            <span className="rounded-lg bg-slate-100 px-2 py-1">
              {zh ? '步數' : 'Moves'}: <span data-testid="freecell-moves">{state.moves}</span>
            </span>
            <span className="rounded-lg bg-sky-50 px-2 py-1 text-sky-900 tabular-nums">
              {Math.floor(elapsedSeconds / 60)}:{String(elapsedSeconds % 60).padStart(2, '0')}
            </span>
            <span className="inline-flex items-center gap-1 text-amber-800">
              <Trophy className="h-3.5 w-3.5 text-amber-500" />
              {records.wins}
            </span>
          </div>
        </div>

        <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-2.5">
          <span className="text-xs font-bold text-slate-600">
            {hint ? (zh ? hint.labelZh : hint.labelEn) : zh ? '全明牌策略接龍！雙擊卡牌自動移位。' : 'All cards visible! Double-click to smart-move.'}
          </span>
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={handleAutoCollect}
              disabled={won}
              className="inline-flex items-center gap-1 rounded-xl border border-emerald-300 bg-emerald-50 px-2.5 py-1 text-xs font-extrabold text-emerald-900 disabled:opacity-45"
            >
              <Sparkles className="h-3.5 w-3.5" />
              {zh ? '安全收牌' : 'Auto Collect'}
            </button>
            <button
              type="button"
              onClick={handleHint}
              disabled={won}
              className="inline-flex items-center gap-1 rounded-xl border border-amber-300 bg-amber-50 px-2.5 py-1 text-xs font-extrabold text-amber-900 disabled:opacity-45"
            >
              <Lightbulb className="h-3.5 w-3.5" />
              {zh ? '提示' : 'Hint'}
            </button>
            <button
              type="button"
              onClick={handleUndo}
              disabled={history.length === 0}
              className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-extrabold text-slate-700 disabled:opacity-45"
            >
              <Undo2 className="h-3.5 w-3.5" />
              {zh ? '悔步' : 'Undo'}
            </button>
            <button
              type="button"
              onClick={startNewGame}
              className="inline-flex items-center gap-1 rounded-xl border border-sky-200 bg-sky-50 px-2.5 py-1 text-xs font-extrabold text-sky-800"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              {zh ? '新局' : 'New'}
            </button>
          </div>
        </div>
      </section>

      {/* Scroll-safe 8-column table */}
      <div className="w-full max-w-full overflow-x-auto rounded-3xl border-4 border-teal-900/60 bg-gradient-to-b from-teal-700 via-emerald-800 to-emerald-900 p-2.5 shadow-xl sm:p-4">
        <div className="min-w-[460px]">
          {/* Top Row: 4 FreeCells | 4 Foundations */}
          <div className="grid grid-cols-8 gap-1.5 sm:gap-2">
            {state.freeCells.map((card, i) => (
              <div key={`f-${i}`} className="relative aspect-[5/7] w-full">
                {card ? (
                  <PlayingCard
                    card={card}
                    zh={zh}
                    fourColor={fourColor}
                    compact={true}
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
                    className={`h-full w-full rounded-lg border-2 border-dashed bg-teal-950/35 transition ${
                      hint?.target.kind === 'free' && hint.target.index === i
                        ? 'border-amber-300 ring-2 ring-amber-300'
                        : 'border-teal-300/50'
                    }`}
                  />
                )}
              </div>
            ))}

            {ALL_SUITS.map((suit) => {
              const pile = state.foundations[suit];
              const top = pile.length > 0 ? pile[pile.length - 1] : null;
              return (
                <div key={suit} className="relative aspect-[5/7] w-full">
                  {top ? (
                    <PlayingCard
                      card={top}
                      zh={zh}
                      fourColor={fourColor}
                      compact={true}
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
                      className={`flex h-full w-full items-center justify-center rounded-lg border-2 border-dashed bg-teal-950/35 text-xl font-black transition sm:text-3xl ${
                        isHintedFound(suit) ? 'border-amber-300 text-amber-200 ring-2 ring-amber-300' : 'border-amber-200/45 text-amber-100/55'
                      }`}
                    >
                      {suitSymbol(suit)}
                    </button>
                  )}
                </div>
              );
            })}
          </div>

          {/* 8 Open Cascades */}
          <div className="mt-4 grid grid-cols-8 gap-1.5 sm:gap-2">
            {state.cascades.map((col, colIdx) => {
              const minH = Math.max(150, 72 + col.length * 24);
              const isTargetHint = hint?.target.kind === 'cascade' && hint.target.col === colIdx;
              return (
                <div key={colIdx} className="relative w-full" style={{ minHeight: `${minH}px` }}>
                  {col.length === 0 ? (
                    <button
                      type="button"
                      onClick={() => handleTargetClick({ kind: 'cascade', col: colIdx })}
                      aria-label={`${zh ? '空欄' : 'Empty column'} ${colIdx + 1}`}
                      className="aspect-[5/7] w-full rounded-lg border-2 border-dashed border-teal-300/35 bg-teal-950/25"
                    />
                  ) : (
                    col.map((card, cardIdx) => {
                      const src: FreeCellSource = { kind: 'cascade', col: colIdx, index: cardIdx };
                      return (
                        <div
                          key={card.id}
                          style={{ top: `${cardIdx * 24}px`, zIndex: cardIdx + 1 }}
                          className="absolute left-0 right-0 aspect-[5/7]"
                        >
                          <PlayingCard
                            card={card}
                            zh={zh}
                            fourColor={fourColor}
                            compact={true}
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
        </div>
      </div>

      {won ? (
        <div className="flex flex-wrap items-center justify-center gap-3 rounded-2xl border-2 border-amber-300 bg-amber-50 px-5 py-3 shadow-sm">
          <span className="text-base font-black text-amber-950">
            {zh ? `空當接龍通關！共 ${state.moves} 步` : `FreeCell Won in ${state.moves} moves!`}
          </span>
          <button
            type="button"
            onClick={startNewGame}
            className="rounded-xl border-b-2 border-teal-800 bg-teal-600 px-4 py-1.5 text-sm font-extrabold text-white"
          >
            {zh ? '再玩一局' : 'Play Again'}
          </button>
        </div>
      ) : null}
    </main>
  );
}
export default FreeCellGame;

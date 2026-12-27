import { useCallback, useEffect, useState } from 'react';
import confetti from 'canvas-confetti';
import { Lightbulb, Palette, RotateCcw, Sparkles, Trophy, Undo2 } from 'lucide-react';
import { ALL_SUITS, suitSymbol, type Suit } from '../../platform/cards/deck';
import { PlayingCard } from '../../platform/cards/PlayingCard';
import { playHint, playMatch, playSelect, playStageClear, unlockAudio } from '../../platform/audio';
import type { GameShellProps } from '../../platform/types';
import {
  canAutoCompleteKlondike,
  cloneKlondikeState,
  dealKlondike,
  drawKlondikeStock,
  findKlondikeHint,
  isKlondikeWon,
  moveKlondikeCards,
  stepAutoCompleteKlondike,
  trySmartMoveKlondike,
  type KlondikeDrawMode,
  type KlondikeHint,
  type KlondikeSource,
  type KlondikeState,
  type KlondikeTarget,
} from './engine/solitaire';
import { readSolitaireRecords, saveSolitaireWin, type SolitaireRecords } from './storage/records';

function sourceMatches(a: KlondikeSource | null, b: KlondikeSource): boolean {
  if (!a || a.kind !== b.kind) return false;
  if (a.kind === 'waste') return true;
  if (a.kind === 'foundation' && b.kind === 'foundation') return a.suit === b.suit;
  if (a.kind === 'tableau' && b.kind === 'tableau') return a.col === b.col && a.index === b.index;
  return false;
}

export function SolitaireGame({ language, muted }: GameShellProps) {
  const zh = language === 'zhTW';
  const [drawMode, setDrawMode] = useState<KlondikeDrawMode>('draw1');
  const [fourColor, setFourColor] = useState<boolean>(false);
  const [state, setState] = useState<KlondikeState>(() => dealKlondike('draw1'));
  const [history, setHistory] = useState<KlondikeState[]>([]);
  const [selected, setSelected] = useState<KlondikeSource | null>(null);
  const [hint, setHint] = useState<KlondikeHint | null>(null);
  const [autoRunning, setAutoRunning] = useState<boolean>(false);
  const [elapsedSeconds, setElapsedSeconds] = useState<number>(0);
  const [won, setWon] = useState<boolean>(false);
  const [records, setRecords] = useState<SolitaireRecords>(() => readSolitaireRecords());

  const startNewGame = useCallback(
    (mode: KlondikeDrawMode = drawMode) => {
      setDrawMode(mode);
      setState(dealKlondike(mode));
      setHistory([]);
      setSelected(null);
      setHint(null);
      setAutoRunning(false);
      setElapsedSeconds(0);
      setWon(false);
    },
    [drawMode],
  );

  useEffect(() => {
    if (won) return;
    const id = window.setInterval(() => {
      if (typeof document !== 'undefined' && document.hidden) return;
      setElapsedSeconds((p) => p + 1);
    }, 1000);
    return () => window.clearInterval(id);
  }, [won]);

  const checkWin = useCallback(
    (next: KlondikeState) => {
      if (isKlondikeWon(next)) {
        setWon(true);
        setAutoRunning(false);
        setRecords(saveSolitaireWin(next.drawMode, next.score, elapsedSeconds));
        playStageClear(muted);
        try {
          void confetti({ particleCount: 95, spread: 75, origin: { y: 0.6 } });
        } catch {}
      }
    },
    [elapsedSeconds, muted],
  );

  // Auto-complete loop
  useEffect(() => {
    if (!autoRunning || won) return;
    const timer = window.setTimeout(() => {
      const next = stepAutoCompleteKlondike(state);
      if (!next) {
        setAutoRunning(false);
        return;
      }
      setState(next);
      playMatch(3, muted);
      checkWin(next);
    }, 90);
    return () => window.clearTimeout(timer);
  }, [autoRunning, won, state, muted, checkWin]);

  const commitState = useCallback(
    (next: KlondikeState, chime = false) => {
      setHistory((prev) => [...prev.slice(-49), cloneKlondikeState(state)]);
      setState(next);
      setSelected(null);
      setHint(null);
      if (chime) playMatch(2, muted);
      else playSelect(muted);
      checkWin(next);
    },
    [state, muted, checkWin],
  );

  const handleDrawStock = () => {
    unlockAudio();
    if (won || autoRunning) return;
    commitState(drawKlondikeStock(state));
  };

  const handleSelectOrMove = (source: KlondikeSource) => {
    unlockAudio();
    if (won || autoRunning) return;

    if (sourceMatches(selected, source)) {
      const smart = trySmartMoveKlondike(state, source);
      if (smart) {
        commitState(smart, true);
      } else {
        setSelected(null);
      }
      return;
    }

    if (selected) {
      let target: KlondikeTarget | null = null;
      if (source.kind === 'foundation') target = { kind: 'foundation', suit: source.suit };
      else if (source.kind === 'tableau') target = { kind: 'tableau', col: source.col };

      if (target) {
        const moved = moveKlondikeCards(state, selected, target);
        if (moved) {
          commitState(moved, target.kind === 'foundation');
          return;
        }
      }
    }

    setSelected(source);
    playSelect(muted);
  };

  const handleDoubleClickSource = (source: KlondikeSource) => {
    unlockAudio();
    if (won || autoRunning) return;
    const smart = trySmartMoveKlondike(state, source);
    if (smart) commitState(smart, true);
  };

  const handleEmptyTarget = (target: KlondikeTarget) => {
    unlockAudio();
    if (!selected || won || autoRunning) return;
    const moved = moveKlondikeCards(state, selected, target);
    if (moved) commitState(moved, target.kind === 'foundation');
  };

  const handleUndo = () => {
    unlockAudio();
    if (history.length === 0 || autoRunning) return;
    const last = history[history.length - 1];
    setHistory((prev) => prev.slice(0, -1));
    setState(last);
    setSelected(null);
    setHint(null);
    setWon(false);
  };

  const handleHint = () => {
    unlockAudio();
    if (won || autoRunning) return;
    const h = findKlondikeHint(state);
    setHint(h);
    playHint(muted);
  };

  const showAuto = !won && !autoRunning && canAutoCompleteKlondike(state);
  const wasteTop = state.waste.length > 0 ? state.waste[state.waste.length - 1] : null;
  const isHintedStock = hint?.source.kind === 'stock';
  const best = records[drawMode];

  const isHintedSource = (s: KlondikeSource) =>
    hint !== null && hint.source.kind !== 'stock' && sourceMatches(hint.source, s);

  const isHintedFoundation = (suit: Suit) =>
    (hint?.source.kind === 'foundation' && hint.source.suit === suit) ||
    (hint?.target?.kind === 'foundation' && hint.target.suit === suit);

  return (
    <main className="mx-auto flex w-full max-w-5xl flex-col gap-3 px-2 py-3 sm:gap-4 sm:px-5 sm:py-4">
      <section className="rounded-2xl border border-emerald-200 bg-white/95 p-3 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            {(['draw1', 'draw3'] as KlondikeDrawMode[]).map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => startNewGame(m)}
                className={`rounded-xl px-2.5 py-1 text-xs font-extrabold ${
                  drawMode === m ? 'bg-emerald-600 text-white' : 'bg-slate-100 text-slate-600'
                }`}
              >
                {m === 'draw1' ? (zh ? '翻 1 張' : 'Draw 1') : zh ? '翻 3 張' : 'Draw 3'}
              </button>
            ))}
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
            <span className="rounded-lg bg-emerald-50 px-2 py-1 text-emerald-900">
              {zh ? '分數' : 'Score'}: <span data-testid="solitaire-score">{state.score}</span>
            </span>
            <span className="rounded-lg bg-slate-100 px-2 py-1">
              {zh ? '步數' : 'Moves'}: <span data-testid="solitaire-moves">{state.moves}</span>
            </span>
            <span className="rounded-lg bg-sky-50 px-2 py-1 text-sky-900 tabular-nums">
              {Math.floor(elapsedSeconds / 60)}:{String(elapsedSeconds % 60).padStart(2, '0')}
            </span>
            <span className="hidden items-center gap-1 text-amber-800 sm:inline-flex">
              <Trophy className="h-3.5 w-3.5 text-amber-500" />
              {best.wins}
            </span>
          </div>
        </div>

        <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-2.5">
          <span className="text-xs font-bold text-slate-600">
            {hint ? (zh ? hint.labelZh : hint.labelEn) : zh ? '點擊或雙擊卡牌可自動收牌／移動！' : 'Tap twice or double-click to auto-move!'}
          </span>
          <div className="flex flex-wrap items-center gap-1.5">
            {showAuto ? (
              <button
                type="button"
                onClick={() => setAutoRunning(true)}
                className="inline-flex items-center gap-1 rounded-xl border-b-2 border-amber-700 bg-amber-500 px-2.5 py-1 text-xs font-extrabold text-white"
              >
                <Sparkles className="h-3.5 w-3.5" />
                {zh ? '自動收牌' : 'Auto Finish'}
              </button>
            ) : null}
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
              onClick={() => startNewGame()}
              className="inline-flex items-center gap-1 rounded-xl border border-sky-200 bg-sky-50 px-2.5 py-1 text-xs font-extrabold text-sky-800"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              {zh ? '新局' : 'New'}
            </button>
          </div>
        </div>
      </section>

      {/* Green Felt Table */}
      <section className="rounded-3xl border-4 border-emerald-900/60 bg-gradient-to-b from-emerald-700 via-emerald-800 to-teal-900 p-2 shadow-xl sm:p-4">
        {/* Top Row: Stock + Waste + Gap + 4 Foundations */}
        <div className="grid grid-cols-7 gap-1.5 sm:gap-2.5">
          {/* Stock */}
          <button
            type="button"
            data-testid="solitaire-stock"
            onClick={handleDrawStock}
            aria-label={zh ? '翻牌堆' : 'Stock pile'}
            className={`relative aspect-[5/7] w-full overflow-hidden rounded-lg border-2 shadow-sm transition active:scale-95 ${
              isHintedStock
                ? 'border-amber-400 ring-2 ring-amber-300'
                : 'border-emerald-300/60'
            } ${state.stock.length > 0 ? 'bg-gradient-to-br from-sky-600 to-indigo-600' : 'bg-emerald-900/50'}`}
          >
            {state.stock.length > 0 ? (
              <div className="flex h-full w-full flex-col items-center justify-center text-white">
                <div className="text-sm font-black sm:text-xl">{state.stock.length}</div>
              </div>
            ) : (
              <div className="flex h-full w-full items-center justify-center text-emerald-200/80">
                <RotateCcw className="h-5 w-5 sm:h-7 sm:w-7" />
              </div>
            )}
          </button>

          {/* Waste */}
          <div className="relative aspect-[5/7] w-full">
            {wasteTop ? (
              <PlayingCard
                card={wasteTop}
                zh={zh}
                fourColor={fourColor}
                selected={sourceMatches(selected, { kind: 'waste' })}
                hinted={isHintedSource({ kind: 'waste' })}
                onClick={() => handleSelectOrMove({ kind: 'waste' })}
                onDoubleClick={() => handleDoubleClickSource({ kind: 'waste' })}
                testId="solitaire-waste-top"
              />
            ) : (
              <div className="h-full w-full rounded-lg border-2 border-dashed border-emerald-400/40 bg-emerald-900/25" />
            )}
          </div>

          <div />

          {/* 4 Foundations */}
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
                    selected={sourceMatches(selected, { kind: 'foundation', suit })}
                    hinted={isHintedFoundation(suit)}
                    onClick={() => handleSelectOrMove({ kind: 'foundation', suit })}
                    testId={`solitaire-foundation-${suit}`}
                  />
                ) : (
                  <button
                    type="button"
                    data-testid={`solitaire-foundation-${suit}`}
                    onClick={() => handleEmptyTarget({ kind: 'foundation', suit })}
                    aria-label={`${zh ? '收集區' : 'Foundation'} ${suitSymbol(suit)}`}
                    className={`flex h-full w-full items-center justify-center rounded-lg border-2 border-dashed bg-emerald-900/35 text-xl font-black transition sm:text-3xl ${
                      isHintedFoundation(suit) ? 'border-amber-300 text-amber-200 ring-2 ring-amber-300' : 'border-emerald-300/45 text-emerald-200/60'
                    }`}
                  >
                    {suitSymbol(suit)}
                  </button>
                )}
              </div>
            );
          })}
        </div>

        {/* 7 Tableau Columns */}
        <div className="mt-4 grid grid-cols-7 gap-1 sm:mt-5 sm:gap-2.5">
          {state.tableau.map((col, colIdx) => {
            const isTargetHint = hint?.target?.kind === 'tableau' && hint.target.col === colIdx;
            const minHeightPx = Math.max(110, 68 + col.length * 22);
            return (
              <div key={colIdx} className="relative w-full" style={{ minHeight: `${minHeightPx}px` }}>
                {col.length === 0 ? (
                  <button
                    type="button"
                    onClick={() => handleEmptyTarget({ kind: 'tableau', col: colIdx })}
                    aria-label={`${zh ? '空欄' : 'Empty column'} ${colIdx + 1}`}
                    className={`aspect-[5/7] w-full rounded-lg border-2 border-dashed transition ${
                      isTargetHint ? 'border-amber-300 bg-amber-400/20' : 'border-emerald-300/35 bg-emerald-900/25'
                    }`}
                  />
                ) : (
                  col.map((card, cardIdx) => {
                    const topOffset = col
                      .slice(0, cardIdx)
                      .reduce((acc, c) => acc + (c.faceUp ? 22 : 10), 0);
                    const src: KlondikeSource = { kind: 'tableau', col: colIdx, index: cardIdx };
                    const isSelected = sourceMatches(selected, src);
                    const isHinted =
                      isHintedSource(src) || (isTargetHint && cardIdx === col.length - 1);

                    return (
                      <div
                        key={card.id}
                        style={{ top: `${topOffset}px`, zIndex: cardIdx + 1 }}
                        className="absolute left-0 right-0 aspect-[5/7]"
                      >
                        <PlayingCard
                          card={card}
                          zh={zh}
                          fourColor={fourColor}
                          compact={true}
                          selected={isSelected}
                          hinted={isHinted}
                          onClick={card.faceUp ? () => handleSelectOrMove(src) : undefined}
                          onDoubleClick={card.faceUp ? () => handleDoubleClickSource(src) : undefined}
                          testId={`solitaire-t-${colIdx}-${cardIdx}`}
                        />
                      </div>
                    );
                  })
                )}
              </div>
            );
          })}
        </div>
      </section>

      {won ? (
        <div className="flex flex-wrap items-center justify-center gap-3 rounded-2xl border-2 border-amber-300 bg-amber-50 px-5 py-3 shadow-sm">
          <span className="text-base font-black text-amber-950">
            {zh ? `新接龍通關！分數 ${state.score}` : `Solitaire Won! Score ${state.score}`}
          </span>
          <button
            type="button"
            onClick={() => startNewGame()}
            className="rounded-xl border-b-2 border-emerald-800 bg-emerald-600 px-4 py-1.5 text-sm font-extrabold text-white"
          >
            {zh ? '再玩一局' : 'Play Again'}
          </button>
        </div>
      ) : null}
    </main>
  );
}
export default SolitaireGame;

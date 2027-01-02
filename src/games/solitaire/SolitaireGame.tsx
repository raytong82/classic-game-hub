import { useCallback, useEffect, useState } from 'react';
import confetti from 'canvas-confetti';
import { Lightbulb, Palette, RotateCcw, Sparkles, Trophy, Undo2 } from 'lucide-react';
import { ALL_SUITS, suitSymbol, type Suit } from '../../platform/cards/deck';
import { PlayingCard } from '../../platform/cards/PlayingCard';
import { useContainerSize } from '../../platform/layout/useContainerSize';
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

import { clearSavedSession, readSavedSession, useGameSessionSave } from '../../platform/sessionSave';

interface SavedSolitaire {
  drawMode: KlondikeDrawMode;
  state: KlondikeState;
  elapsedSeconds: number;
}

export function SolitaireGame({ language, muted }: GameShellProps) {
  const zh = language === 'zhTW';
  const [saved] = useState<SavedSolitaire | null>(() => readSavedSession<SavedSolitaire>('solitaire'));
  const [drawMode, setDrawMode] = useState<KlondikeDrawMode>(() => saved?.drawMode ?? 'draw1');
  const [fourColor, setFourColor] = useState<boolean>(false);
  const [state, setState] = useState<KlondikeState>(() => saved?.state ?? dealKlondike('draw1'));
  const [history, setHistory] = useState<KlondikeState[]>([]);
  const [selected, setSelected] = useState<KlondikeSource | null>(null);
  const [hint, setHint] = useState<KlondikeHint | null>(null);
  const [autoRunning, setAutoRunning] = useState<boolean>(false);
  const [elapsedSeconds, setElapsedSeconds] = useState<number>(() => saved?.elapsedSeconds ?? 0);
  const [won, setWon] = useState<boolean>(false);
  const [records, setRecords] = useState<SolitaireRecords>(() => readSolitaireRecords());
  const tableauSize = useContainerSize<HTMLDivElement>(340, 290);

  useGameSessionSave<SavedSolitaire>({
    gameId: 'solitaire',
    canSave: !won && (state.moves > 0 || history.length > 0),
    getSnapshot: () => ({ drawMode, state, elapsedSeconds }),
  });

  useEffect(() => {
    if (won) clearSavedSession('solitaire');
  }, [won]);

  const startNewGame = useCallback(
    (mode: KlondikeDrawMode = drawMode) => {
      clearSavedSession('solitaire');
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

  const gapPx = tableauSize.width >= 640 ? 10 : 4;
  const colW = Math.max(36, Math.floor((tableauSize.width - gapPx * 6) / 7));
  const cardH = Math.min(Math.round(colW * 1.4), Math.max(58, Math.floor(tableauSize.height * 0.28)));
  const topCardW = Math.min(colW, Math.round(cardH / 1.4));
  const baseDown = tableauSize.width >= 640 ? 10 : 7;
  const baseUp = tableauSize.width >= 640 ? 22 : 18;
  const availCascadeH = Math.max(cardH + 24, tableauSize.height - 6);

  return (
    <main className="mx-auto flex h-full w-full max-w-5xl flex-col gap-1.5 overflow-hidden px-1.5 py-1.5 sm:gap-2 sm:px-4 sm:py-2">
      <section className="shrink-0 rounded-2xl border border-emerald-200 bg-white/95 px-2.5 py-1.5 shadow-sm sm:px-3 sm:py-2">
        <div className="flex flex-wrap items-center justify-between gap-1.5">
          <div className="flex flex-wrap items-center gap-1">
            {(['draw1', 'draw3'] as KlondikeDrawMode[]).map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => startNewGame(m)}
                className={`rounded-lg px-2 py-0.5 text-[11px] font-extrabold sm:text-xs ${
                  drawMode === m ? 'bg-emerald-600 text-white' : 'bg-slate-100 text-slate-600'
                }`}
              >
                {m === 'draw1' ? (zh ? '翻 1' : 'Draw 1') : zh ? '翻 3' : 'Draw 3'}
              </button>
            ))}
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
          </div>

          <div className="flex items-center gap-1.5 text-[11px] font-black text-slate-700 sm:text-xs">
            <span className="rounded-md bg-emerald-50 px-1.5 py-0.5 text-emerald-900">
              {zh ? '分' : 'Pts'}: <span data-testid="solitaire-score">{state.score}</span>
            </span>
            <span className="rounded-md bg-slate-100 px-1.5 py-0.5">
              {zh ? '步' : 'Mv'}: <span data-testid="solitaire-moves">{state.moves}</span>
            </span>
            <span className="rounded-md bg-sky-50 px-1.5 py-0.5 text-sky-900 tabular-nums">
              {Math.floor(elapsedSeconds / 60)}:{String(elapsedSeconds % 60).padStart(2, '0')}
            </span>
            <span className="hidden items-center gap-1 text-amber-800 sm:inline-flex">
              <Trophy className="h-3.5 w-3.5 text-amber-500" />
              {best.wins}
            </span>
          </div>
        </div>

        <div className="mt-1.5 flex items-center justify-between gap-1.5 border-t border-slate-100 pt-1.5">
          <span className="truncate text-[11px] font-bold text-slate-600">
            {hint ? (zh ? hint.labelZh : hint.labelEn) : zh ? '點擊或雙擊自動移牌' : 'Tap twice to auto-move'}
          </span>
          <div className="flex shrink-0 items-center gap-1">
            {showAuto ? (
              <button
                type="button"
                onClick={() => setAutoRunning(true)}
                className="inline-flex items-center gap-1 rounded-lg border border-amber-700 bg-amber-500 px-2 py-0.5 text-[11px] font-extrabold text-white"
              >
                <Sparkles className="h-3 w-3" />
                {zh ? '自動' : 'Auto'}
              </button>
            ) : null}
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
              onClick={() => startNewGame()}
              className="inline-flex items-center gap-1 rounded-lg border border-sky-200 bg-sky-50 px-2 py-0.5 text-[11px] font-extrabold text-sky-800"
            >
              <RotateCcw className="h-3 w-3" />
              {zh ? '新局' : 'New'}
            </button>
          </div>
        </div>
      </section>

      {/* Green Felt Table */}
      <section className="relative flex min-h-0 flex-1 flex-col gap-2 overflow-hidden rounded-2xl border-[3px] border-emerald-900/60 bg-gradient-to-b from-emerald-700 via-emerald-800 to-teal-900 p-1.5 shadow-xl sm:rounded-3xl sm:gap-3 sm:p-3">
        {/* Top Row: Stock + Waste + Gap + 4 Foundations */}
        <div className="grid shrink-0 grid-cols-7 gap-1 sm:gap-2.5">
          {/* Stock */}
          <div className="flex justify-center">
            <button
              type="button"
              data-testid="solitaire-stock"
              onClick={handleDrawStock}
              aria-label={zh ? '翻牌堆' : 'Stock pile'}
              style={{ width: topCardW, height: cardH }}
              className={`relative overflow-hidden rounded-md border-2 shadow-sm transition-[box-shadow,border-color] sm:rounded-lg ${
                isHintedStock
                  ? 'border-amber-400 ring-2 ring-amber-300'
                  : 'border-emerald-300/60'
              } ${state.stock.length > 0 ? 'bg-gradient-to-br from-sky-600 to-indigo-600' : 'bg-emerald-900/50'}`}
            >
              {state.stock.length > 0 ? (
                <div className="flex h-full w-full items-center justify-center text-sm font-black text-white sm:text-xl">
                  {state.stock.length}
                </div>
              ) : (
                <div className="flex h-full w-full items-center justify-center text-emerald-200/80">
                  <RotateCcw className="h-4 w-4 sm:h-6 sm:w-6" />
                </div>
              )}
            </button>
          </div>

          {/* Waste */}
          <div className="flex justify-center">
            <div className="relative" style={{ width: topCardW, height: cardH }}>
              {wasteTop ? (
                <PlayingCard
                  card={wasteTop}
                  zh={zh}
                  fourColor={fourColor}
                  compact={true}
                  selected={sourceMatches(selected, { kind: 'waste' })}
                  hinted={isHintedSource({ kind: 'waste' })}
                  onClick={() => handleSelectOrMove({ kind: 'waste' })}
                  onDoubleClick={() => handleDoubleClickSource({ kind: 'waste' })}
                  testId="solitaire-waste-top"
                />
              ) : (
                <div className="h-full w-full rounded-md border-2 border-dashed border-emerald-400/40 bg-emerald-900/25 sm:rounded-lg" />
              )}
            </div>
          </div>

          <div />

          {/* 4 Foundations */}
          {ALL_SUITS.map((suit) => {
            const pile = state.foundations[suit];
            const top = pile.length > 0 ? pile[pile.length - 1] : null;
            return (
              <div key={suit} className="flex justify-center">
                <div className="relative" style={{ width: topCardW, height: cardH }}>
                  {top ? (
                    <PlayingCard
                      card={top}
                      zh={zh}
                      fourColor={fourColor}
                      compact={true}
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
                      className={`flex h-full w-full items-center justify-center rounded-md border-2 border-dashed bg-emerald-900/35 text-lg font-black transition-[box-shadow,border-color] sm:rounded-lg sm:text-2xl ${
                        isHintedFoundation(suit) ? 'border-amber-300 text-amber-200 ring-2 ring-amber-300' : 'border-emerald-300/45 text-emerald-200/60'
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

        {/* 7 Tableau Columns — adaptively compressed inside remaining height */}
        <div
          ref={tableauSize.ref}
          className="grid min-h-0 flex-1 grid-cols-7 gap-1 overflow-hidden sm:gap-2.5"
        >
          {state.tableau.map((col, colIdx) => {
            const isTargetHint = hint?.target?.kind === 'tableau' && hint.target.col === colIdx;
            const rawSum = col.slice(0, -1).reduce((acc, c) => acc + (c.faceUp ? baseUp : baseDown), 0);
            const compress =
              rawSum + cardH > availCascadeH
                ? Math.max(0.28, (availCascadeH - cardH) / Math.max(1, rawSum))
                : 1;
            const offsets: number[] = [];
            let cur = 0;
            for (let i = 0; i < col.length; i++) {
              offsets.push(cur);
              cur += (col[i].faceUp ? baseUp : baseDown) * compress;
            }

            return (
              <div key={colIdx} className="relative h-full w-full">
                {col.length === 0 ? (
                  <button
                    type="button"
                    onClick={() => handleEmptyTarget({ kind: 'tableau', col: colIdx })}
                    aria-label={`${zh ? '空欄' : 'Empty column'} ${colIdx + 1}`}
                    style={{ width: topCardW, height: cardH }}
                    className={`mx-auto block rounded-md border-2 border-dashed transition-[border-color] sm:rounded-lg ${
                      isTargetHint ? 'border-amber-300 bg-amber-400/20' : 'border-emerald-300/35 bg-emerald-900/25'
                    }`}
                  />
                ) : (
                  col.map((card, cardIdx) => {
                    const src: KlondikeSource = { kind: 'tableau', col: colIdx, index: cardIdx };
                    const isSelected = sourceMatches(selected, src);
                    const isHinted =
                      isHintedSource(src) || (isTargetHint && cardIdx === col.length - 1);

                    return (
                      <div
                        key={card.id}
                        style={{
                          top: `${offsets[cardIdx]}px`,
                          zIndex: cardIdx + 1,
                          width: topCardW,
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

        {won ? (
          <div className="absolute inset-0 z-30 flex items-center justify-center bg-slate-900/45 p-3 backdrop-blur-[1px]">
            <div className="flex flex-col items-center gap-3 rounded-2xl border-2 border-amber-300 bg-amber-50 px-6 py-4 text-center shadow-xl">
              <span className="text-base font-black text-amber-950">
                {zh ? `新接龍通關！分數 ${state.score}` : `Solitaire Won! Score ${state.score}`}
              </span>
              <button
                type="button"
                onClick={() => startNewGame()}
                className="rounded-xl border-2 border-emerald-800 bg-emerald-600 px-5 py-1.5 text-sm font-extrabold text-white"
              >
                {zh ? '再玩一局' : 'Play Again'}
              </button>
            </div>
          </div>
        ) : null}
      </section>
    </main>
  );
}
export default SolitaireGame;

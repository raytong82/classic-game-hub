import { useCallback, useState } from 'react';
import confetti from 'canvas-confetti';
import { Layers, Lightbulb, Palette, RotateCcw, Trophy, Undo2 } from 'lucide-react';
import { suitSymbol } from '../../platform/cards/deck';
import { PlayingCard } from '../../platform/cards/PlayingCard';
import { LandscapeHintBar } from '../../platform/layout/LandscapeHintBar';
import { useContainerSize } from '../../platform/layout/useContainerSize';
import { playHint, playMatch, playMismatch, playSelect, playStageClear, unlockAudio } from '../../platform/audio';
import type { GameShellProps } from '../../platform/types';
import {
  cloneSpiderState,
  dealSpider,
  dealSpiderStockRow,
  findSpiderHint,
  isMovableSpiderRun,
  isSpiderWon,
  moveSpiderRun,
  type SpiderDifficulty,
  type SpiderHint,
  type SpiderState,
} from './engine/spider';
import { readSpiderRecords, saveSpiderWin, type SpiderRecords } from './storage/records';

import { clearSavedSession, readSavedSession, useGameSessionSave } from '../../platform/sessionSave';

interface SavedSpider {
  difficulty: SpiderDifficulty;
  state: SpiderState;
}

export function SpiderGame({ language, muted }: GameShellProps) {
  const zh = language === 'zhTW';
  const [saved] = useState<SavedSpider | null>(() => readSavedSession<SavedSpider>('spider'));
  const [difficulty, setDifficulty] = useState<SpiderDifficulty>(() => saved?.difficulty ?? '1suit');
  const [fourColor, setFourColor] = useState<boolean>(false);
  const [state, setState] = useState<SpiderState>(() => saved?.state ?? dealSpider('1suit'));
  const [history, setHistory] = useState<SpiderState[]>([]);
  const [selected, setSelected] = useState<{ col: number; index: number } | null>(null);
  const [hint, setHint] = useState<SpiderHint | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [won, setWon] = useState<boolean>(false);
  const [records, setRecords] = useState<SpiderRecords>(() => readSpiderRecords());
  const tableSize = useContainerSize<HTMLDivElement>(344, 360);

  useGameSessionSave<SavedSpider>({
    gameId: 'spider',
    canSave: !won && (state.moves > 0 || history.length > 0),
    getSnapshot: () => ({ difficulty, state }),
  });

  const startNewGame = useCallback(
    (diff: SpiderDifficulty = difficulty) => {
      clearSavedSession('spider');
      setDifficulty(diff);
      setState(dealSpider(diff));
      setHistory([]);
      setSelected(null);
      setHint(null);
      setToast(null);
      setWon(false);
    },
    [difficulty],
  );

  const showToast = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast((cur) => (cur === msg ? null : cur)), 2200);
  };

  const applyUpdate = (next: SpiderState, completedCount: number) => {
    setHistory((prev) => [...prev.slice(-49), cloneSpiderState(state)]);
    setState(next);
    setSelected(null);
    setHint(null);

    if (isSpiderWon(next)) {
      setWon(true);
      setRecords(saveSpiderWin(next.difficulty, next.score));
      playStageClear(muted);
      try {
        void confetti({ particleCount: 100, spread: 80, origin: { y: 0.6 } });
      } catch {}
    } else if (completedCount > 0) {
      playMatch(5, muted);
      showToast(zh ? '完成一整組 K→A！+100 分' : 'Completed a K→A run! +100');
    } else {
      playSelect(muted);
    }
  };

  const handleCardClick = (col: number, index: number) => {
    unlockAudio();
    if (won) return;

    if (selected && selected.col === col && selected.index === index) {
      setSelected(null);
      return;
    }

    if (selected) {
      const moved = moveSpiderRun(state, selected.col, selected.index, col);
      if (moved) {
        applyUpdate(moved.state, moved.completedCount);
        return;
      }
    }

    const stack = state.columns[col].slice(index);
    if (isMovableSpiderRun(stack)) {
      setSelected({ col, index });
      playSelect(muted);
    } else {
      playMismatch(muted);
      showToast(zh ? '只能整疊拖移「同花色遞減」的牌' : 'Only same-suit descending runs can move together');
    }
  };

  const handleEmptyColumnClick = (col: number) => {
    unlockAudio();
    if (!selected || won) return;
    const moved = moveSpiderRun(state, selected.col, selected.index, col);
    if (moved) applyUpdate(moved.state, moved.completedCount);
  };

  const handleDealRow = () => {
    unlockAudio();
    if (won || state.stock.length === 0) return;
    const res = dealSpiderStockRow(state);
    if (res.blockedByEmptyColumn) {
      playMismatch(muted);
      showToast(zh ? '發牌前請先將所有空欄放上至少一張牌！' : 'Fill all empty columns before dealing!');
      return;
    }
    applyUpdate(res.state, res.completedCount);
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
    const h = findSpiderHint(state);
    setHint(h);
    playHint(muted);
    if (!h) {
      showToast(
        state.stock.length > 0
          ? zh ? '暫無建議移動，可嘗試點擊發牌！' : 'No moves found — try dealing a row!'
          : zh ? '暫無明顯移動，可試著悔步調整。' : 'No obvious moves — try Undo.',
      );
    }
  };

  const dealsLeft = Math.ceil(state.stock.length / 10);
  const diffLabel = (d: SpiderDifficulty) =>
    d === '1suit' ? (zh ? '單花色' : '1-Suit') : d === '2suit' ? (zh ? '雙花色' : '2-Suit') : zh ? '四花色' : '4-Suit';

  const gapPx = tableSize.width >= 640 ? 6 : 2;
  const colW = Math.max(28, Math.floor((tableSize.width - gapPx * 9) / 10));
  const isMicro = tableSize.width < 540;
  const cardH = Math.min(Math.round(colW * 1.4), Math.max(46, Math.floor(tableSize.height * 0.22)));
  const cardW = Math.min(colW, Math.round(cardH / 1.4));
  const baseDown = isMicro ? 6 : 9;
  const baseUp = isMicro ? 16 : 22;
  const availCascadeH = Math.max(cardH + 24, tableSize.height - 6);

  return (
    <main className="mx-auto flex h-full w-full max-w-6xl flex-col gap-1.5 overflow-hidden px-1 py-1.5 sm:gap-2 sm:px-4 sm:py-2">
      <LandscapeHintBar language={language} gameId="spider" />

      <section className="shrink-0 rounded-2xl border border-cyan-200 bg-white/95 px-2.5 py-1.5 shadow-sm sm:px-3 sm:py-2">
        <div className="flex flex-wrap items-center justify-between gap-1.5">
          <div className="flex flex-wrap items-center gap-1">
            {(['1suit', '2suit', '4suit'] as SpiderDifficulty[]).map((d) => (
              <button
                key={d}
                type="button"
                onClick={() => startNewGame(d)}
                className={`rounded-lg px-2 py-0.5 text-[11px] font-extrabold sm:text-xs ${
                  difficulty === d ? 'bg-cyan-700 text-white' : 'bg-slate-100 text-slate-600'
                }`}
              >
                {diffLabel(d)}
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
            <span className="rounded-md bg-cyan-50 px-1.5 py-0.5 text-cyan-900">
              <span data-testid="spider-sets">{state.completedRuns.length}/8</span>
            </span>
            <span className="rounded-md bg-emerald-50 px-1.5 py-0.5 text-emerald-900">
              <span data-testid="spider-score">{state.score}</span>
            </span>
            <span className="hidden items-center gap-1 text-amber-800 sm:inline-flex">
              <Trophy className="h-3.5 w-3.5 text-amber-500" />
              {records[difficulty].wins}
            </span>
          </div>
        </div>

        <div className="mt-1.5 flex items-center justify-between gap-1.5 border-t border-slate-100 pt-1.5">
          <div className="flex min-w-0 items-center gap-1.5">
            <span className="truncate text-[11px] font-bold text-slate-600">
              {hint ? (zh ? hint.labelZh : hint.labelEn) : zh ? '湊齊同花色 K→A' : 'Build K→A runs'}
            </span>
            <div className="hidden items-center gap-0.5 sm:flex">
              {state.completedRuns.map((suit, i) => (
                <span key={i} className="rounded bg-amber-100 px-1 text-[10px] font-black text-slate-900">
                  {suitSymbol(suit)}
                </span>
              ))}
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-1">
            <button
              type="button"
              data-testid="spider-deal"
              onClick={handleDealRow}
              disabled={won || dealsLeft === 0}
              className="inline-flex items-center gap-1 rounded-lg border border-indigo-800 bg-indigo-600 px-2 py-0.5 text-[11px] font-extrabold text-white disabled:opacity-45"
            >
              <Layers className="h-3 w-3" />
              {zh ? `發牌(${dealsLeft})` : `Deal(${dealsLeft})`}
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
              onClick={() => startNewGame()}
              className="inline-flex items-center gap-1 rounded-lg border border-sky-200 bg-sky-50 px-2 py-0.5 text-[11px] font-extrabold text-sky-800"
            >
              <RotateCcw className="h-3 w-3" />
              {zh ? '新局' : 'New'}
            </button>
          </div>
        </div>
      </section>

      {/* Zero-scroll 10-column responsive tableau */}
      <section className="relative flex min-h-0 flex-1 flex-col overflow-hidden rounded-2xl border-[3px] border-cyan-900/60 bg-gradient-to-b from-cyan-800 via-teal-800 to-emerald-900 p-1 shadow-xl sm:rounded-3xl sm:p-3">
        <div
          ref={tableSize.ref}
          className="grid min-h-0 flex-1 grid-cols-10 gap-[2px] overflow-hidden sm:gap-1.5"
        >
          {state.columns.map((col, colIdx) => {
            const isTargetHint = hint?.toCol === colIdx;
            const rawSum = col.slice(0, -1).reduce((acc, c) => acc + (c.faceUp ? baseUp : baseDown), 0);
            const compress =
              rawSum + cardH > availCascadeH
                ? Math.max(0.25, (availCascadeH - cardH) / Math.max(1, rawSum))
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
                    onClick={() => handleEmptyColumnClick(colIdx)}
                    aria-label={`${zh ? '空欄' : 'Empty column'} ${colIdx + 1}`}
                    style={{ width: cardW, height: cardH }}
                    className={`mx-auto block rounded-md border-2 border-dashed sm:rounded-lg ${
                      isTargetHint ? 'border-amber-300 bg-amber-300/20' : 'border-cyan-200/40 bg-cyan-950/30'
                    }`}
                  />
                ) : (
                  col.map((card, cardIdx) => {
                    const isSelected = selected !== null && selected.col === colIdx && cardIdx >= selected.index;
                    const isHinted =
                      (hint?.fromCol === colIdx && cardIdx >= hint.startIndex) ||
                      (isTargetHint && cardIdx === col.length - 1);

                    return (
                      <div
                        key={card.id}
                        style={{
                          top: `${offsets[cardIdx]}px`,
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
                          selected={isSelected}
                          hinted={isHinted}
                          onClick={card.faceUp ? () => handleCardClick(colIdx, cardIdx) : undefined}
                          testId={`spider-c-${colIdx}-${cardIdx}`}
                        />
                      </div>
                    );
                  })
                )}
              </div>
            );
          })}
        </div>

        {toast ? (
          <div
            role="status"
            className="animate-toast-in pointer-events-none absolute left-1/2 top-2 z-30 max-w-[92%] whitespace-nowrap rounded-full bg-amber-600 px-3.5 py-1 text-xs font-extrabold text-white shadow-lg"
          >
            {toast}
          </div>
        ) : null}

        {won ? (
          <div className="absolute inset-0 z-30 flex items-center justify-center bg-slate-900/45 p-3 backdrop-blur-[1px]">
            <div className="flex flex-col items-center gap-3 rounded-2xl border-2 border-amber-300 bg-amber-50 px-6 py-4 text-center shadow-xl">
              <span className="text-base font-black text-amber-950">
                {zh ? `蜘蛛紙牌通關！總分 ${state.score}` : `Spider Won! Score ${state.score}`}
              </span>
              <button
                type="button"
                onClick={() => startNewGame()}
                className="rounded-xl border-2 border-cyan-800 bg-cyan-700 px-5 py-1.5 text-sm font-extrabold text-white"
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
export default SpiderGame;

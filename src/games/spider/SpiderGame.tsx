import { useCallback, useState } from 'react';
import confetti from 'canvas-confetti';
import { Layers, Lightbulb, Palette, RotateCcw, Trophy, Undo2 } from 'lucide-react';
import { suitSymbol } from '../../platform/cards/deck';
import { PlayingCard } from '../../platform/cards/PlayingCard';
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

export function SpiderGame({ language, muted }: GameShellProps) {
  const zh = language === 'zhTW';
  const [difficulty, setDifficulty] = useState<SpiderDifficulty>('1suit');
  const [fourColor, setFourColor] = useState<boolean>(false);
  const [state, setState] = useState<SpiderState>(() => dealSpider('1suit'));
  const [history, setHistory] = useState<SpiderState[]>([]);
  const [selected, setSelected] = useState<{ col: number; index: number } | null>(null);
  const [hint, setHint] = useState<SpiderHint | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [won, setWon] = useState<boolean>(false);
  const [records, setRecords] = useState<SpiderRecords>(() => readSpiderRecords());

  const startNewGame = useCallback(
    (diff: SpiderDifficulty = difficulty) => {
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

  return (
    <main className="mx-auto flex w-full max-w-6xl flex-col gap-3 px-2 py-3 sm:gap-4 sm:px-5 sm:py-4">
      <section className="rounded-2xl border border-cyan-200 bg-white/95 p-3 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            {(['1suit', '2suit', '4suit'] as SpiderDifficulty[]).map((d) => (
              <button
                key={d}
                type="button"
                onClick={() => startNewGame(d)}
                className={`rounded-xl px-2.5 py-1 text-xs font-extrabold ${
                  difficulty === d ? 'bg-cyan-700 text-white' : 'bg-slate-100 text-slate-600'
                }`}
              >
                {diffLabel(d)}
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
            <span className="rounded-lg bg-cyan-50 px-2 py-1 text-cyan-900">
              {zh ? '完成' : 'Sets'}: <span data-testid="spider-sets">{state.completedRuns.length}/8</span>
            </span>
            <span className="rounded-lg bg-emerald-50 px-2 py-1 text-emerald-900">
              {zh ? '分數' : 'Score'}: <span data-testid="spider-score">{state.score}</span>
            </span>
            <span className="hidden items-center gap-1 text-amber-800 sm:inline-flex">
              <Trophy className="h-3.5 w-3.5 text-amber-500" />
              {records[difficulty].wins}
            </span>
          </div>
        </div>

        <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-2.5">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-bold text-slate-600">
              {hint ? (zh ? hint.labelZh : hint.labelEn) : zh ? '湊齊同花色 K→A 自動收齊 8 組！' : 'Build K→A same-suit runs (8 sets)!'}
            </span>
            <div className="flex items-center gap-1">
              {state.completedRuns.map((suit, i) => (
                <span key={i} className="rounded bg-amber-100 px-1 text-xs font-black text-slate-900">
                  {suitSymbol(suit)}
                </span>
              ))}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              data-testid="spider-deal"
              onClick={handleDealRow}
              disabled={won || dealsLeft === 0}
              className="inline-flex items-center gap-1 rounded-xl border-b-2 border-indigo-800 bg-indigo-600 px-2.5 py-1 text-xs font-extrabold text-white disabled:opacity-45"
            >
              <Layers className="h-3.5 w-3.5" />
              {zh ? `發牌 (${dealsLeft})` : `Deal (${dealsLeft})`}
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
              onClick={() => startNewGame()}
              className="inline-flex items-center gap-1 rounded-xl border border-sky-200 bg-sky-50 px-2.5 py-1 text-xs font-extrabold text-sky-800"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              {zh ? '新局' : 'New'}
            </button>
          </div>
        </div>
      </section>

      {/* Scroll-safe 10-column tableau */}
      <div className="relative w-full max-w-full overflow-x-auto rounded-3xl border-4 border-cyan-900/60 bg-gradient-to-b from-cyan-800 via-teal-800 to-emerald-900 p-2.5 shadow-xl sm:p-4">
        <div className="grid min-w-[560px] grid-cols-10 gap-1 sm:gap-1.5">
          {state.columns.map((col, colIdx) => {
            const minH = Math.max(
              180,
              74 + col.reduce((sum, c) => sum + (c.faceUp ? 22 : 9), 0),
            );
            const isTargetHint = hint?.toCol === colIdx;
            return (
              <div key={colIdx} className="relative w-full" style={{ minHeight: `${minH}px` }}>
                {col.length === 0 ? (
                  <button
                    type="button"
                    onClick={() => handleEmptyColumnClick(colIdx)}
                    aria-label={`${zh ? '空欄' : 'Empty column'} ${colIdx + 1}`}
                    className={`aspect-[5/7] w-full rounded-lg border-2 border-dashed ${
                      isTargetHint ? 'border-amber-300 bg-amber-300/20' : 'border-cyan-200/40 bg-cyan-950/30'
                    }`}
                  />
                ) : (
                  col.map((card, cardIdx) => {
                    const topOffset = col
                      .slice(0, cardIdx)
                      .reduce((acc, c) => acc + (c.faceUp ? 22 : 9), 0);
                    const isSelected = selected !== null && selected.col === colIdx && cardIdx >= selected.index;
                    const isHinted =
                      (hint?.fromCol === colIdx && cardIdx >= hint.startIndex) ||
                      (isTargetHint && cardIdx === col.length - 1);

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
            className="animate-toast-in pointer-events-none sticky bottom-2 left-1/2 z-30 mx-auto mt-2 w-fit whitespace-nowrap rounded-full bg-amber-600 px-4 py-1 text-xs font-extrabold text-white shadow-lg"
          >
            {toast}
          </div>
        ) : null}
      </div>

      {won ? (
        <div className="flex flex-wrap items-center justify-center gap-3 rounded-2xl border-2 border-amber-300 bg-amber-50 px-5 py-3 shadow-sm">
          <span className="text-base font-black text-amber-950">
            {zh ? `蜘蛛紙牌通關！總分 ${state.score}` : `Spider Won! Score ${state.score}`}
          </span>
          <button
            type="button"
            onClick={() => startNewGame()}
            className="rounded-xl border-b-2 border-cyan-800 bg-cyan-700 px-4 py-1.5 text-sm font-extrabold text-white"
          >
            {zh ? '再玩一局' : 'Play Again'}
          </button>
        </div>
      ) : null}
    </main>
  );
}
export default SpiderGame;

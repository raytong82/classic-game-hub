import { Suspense, lazy, useEffect, useRef, useState } from 'react';
import confetti from 'canvas-confetti';
import { Dices, Lock, RotateCcw, Trophy, User as UserIcon, Users, Wifi } from 'lucide-react';
import { playMatch, playSelect, playStageClear, unlockAudio } from '../../platform/audio';
import { readRoomCodeFromUrl } from '../../platform/online/roomCode';
import type { GameShellProps } from '../../platform/types';
import {
  YAHTZEE_CATEGORIES,
  YAHTZEE_LABELS,
  getYahtzeeTotals,
  rollYahtzeeDiceSeeded,
  scoreYahtzeeCategory,
  type YahtzeeCategory,
  type YahtzeeScorecard,
} from './engine/yahtzee';
import { readYahtzeeRecords, saveYahtzeeScore, type YahtzeeRecords } from './storage/records';

const YahtzeeOnlineView = lazy(() =>
  import('./online/YahtzeeOnlineView').then((m) => ({ default: m.YahtzeeOnlineView })),
);

const PIPS: Record<number, Array<[number, number]>> = {
  1: [[20, 20]],
  2: [[11, 11], [29, 29]],
  3: [[11, 11], [20, 20], [29, 29]],
  4: [[11, 11], [29, 11], [11, 29], [29, 29]],
  5: [[11, 11], [29, 11], [20, 20], [11, 29], [29, 29]],
  6: [[11, 10], [29, 10], [11, 20], [29, 20], [11, 30], [29, 30]],
};

export function DieButton({
  value,
  held,
  disabled,
  onClick,
  idx,
}: {
  value: number;
  held: boolean;
  disabled: boolean;
  onClick: () => void;
  idx: number;
}) {
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      data-testid={`yahtzee-die-${idx}`}
      className={[
        'relative flex h-12 w-12 items-center justify-center rounded-xl border-2 bg-white shadow-sm transition sm:h-14 sm:w-14',
        held ? 'border-amber-500 ring-2 ring-amber-300' : 'border-slate-300 hover:border-sky-400',
        disabled ? 'opacity-60' : '',
      ].join(' ')}
    >
      <svg viewBox="0 0 40 40" className="h-9 w-9 sm:h-10 sm:w-10" aria-hidden="true">
        {(PIPS[value] ?? []).map(([cx, cy], i) => (
          <circle key={i} cx={cx} cy={cy} r={value === 1 ? 5 : 3.5} fill={value === 1 || value === 4 ? '#dc2626' : '#0f172a'} />
        ))}
      </svg>
      {held ? (
        <span className="absolute -top-1.5 right-0.5 rounded bg-amber-500 px-1 text-[9px] font-black text-white">
          <Lock className="inline h-2.5 w-2.5" />
        </span>
      ) : null}
    </button>
  );
}

import { clearSavedSession, readSavedSession, useGameSessionSave } from '../../platform/sessionSave';

interface SavedYahtzee {
  mode: 'solo' | 'local2p';
  seed: number;
  turnIndex: number;
  p1Card: YahtzeeScorecard;
  p2Card: YahtzeeScorecard;
  rollIndex: number;
  dice: number[];
  held: boolean[];
}

export function YahtzeeGame({ language, muted, isOnline = true }: GameShellProps) {
  const zh = language === 'zhTW';
  const [saved] = useState<SavedYahtzee | null>(() => readSavedSession<SavedYahtzee>('yahtzee'));
  const [mode, setMode] = useState<'solo' | 'local2p'>(() => saved?.mode ?? 'solo');
  const [onlineOpen, setOnlineOpen] = useState(() => Boolean(readRoomCodeFromUrl()) && isOnline);
  const [offlineWarn, setOfflineWarn] = useState(false);
  const [seed, setSeed] = useState(() => saved?.seed ?? (((Date.now() ^ Math.floor(Math.random() * 1e9)) >>> 0) || 1));
  const [turnIndex, setTurnIndex] = useState(() => saved?.turnIndex ?? 0);
  const [p1Card, setP1Card] = useState<YahtzeeScorecard>(() => saved?.p1Card ?? {});
  const [p2Card, setP2Card] = useState<YahtzeeScorecard>(() => saved?.p2Card ?? {});
  const [rollIndex, setRollIndex] = useState(() => saved?.rollIndex ?? 0); // 0 = first roll done, 1 = second, 2 = third
  const [dice, setDice] = useState<number[]>(() => saved?.dice ?? rollYahtzeeDiceSeeded(seed, 0, 0, [], 0));
  const [held, setHeld] = useState<boolean[]>(() => saved?.held ?? [false, false, false, false, false]);
  const [records, setRecords] = useState<YahtzeeRecords>(() => readYahtzeeRecords());
  const recordedRef = useRef(false);

  const maxTurns = mode === 'solo' ? 13 : 26;
  const finished = turnIndex >= maxTurns;

  useGameSessionSave<SavedYahtzee>({
    gameId: 'yahtzee',
    canSave: !onlineOpen && !finished && (turnIndex > 0 || rollIndex > 0),
    getSnapshot: () => ({ mode, seed, turnIndex, p1Card, p2Card, rollIndex, dice, held }),
  });

  useEffect(() => {
    if (finished) clearSavedSession('yahtzee');
  }, [finished]);
  const activeSide: 'p1' | 'p2' = mode === 'solo' ? 'p1' : turnIndex % 2 === 0 ? 'p1' : 'p2';
  const activeCard = activeSide === 'p1' ? p1Card : p2Card;
  const p1Totals = getYahtzeeTotals(p1Card);
  const p2Totals = getYahtzeeTotals(p2Card);

  const resetGame = (nextMode = mode) => {
    const nextSeed = ((Date.now() ^ Math.floor(Math.random() * 1e9)) >>> 0) || 1;
    setMode(nextMode);
    setSeed(nextSeed);
    setTurnIndex(0);
    setP1Card({});
    setP2Card({});
    setRollIndex(0);
    setDice(rollYahtzeeDiceSeeded(nextSeed, 0, 0, [], 0));
    setHeld([false, false, false, false, false]);
    recordedRef.current = false;
  };

  useEffect(() => {
    if (!finished || recordedRef.current) return;
    recordedRef.current = true;
    const best = mode === 'solo' ? p1Totals.total : Math.max(p1Totals.total, p2Totals.total);
    setRecords(saveYahtzeeScore(best));
    playStageClear(muted);
    try { void confetti({ particleCount: 75, spread: 65, origin: { y: 0.6 } }); } catch {}
  }, [finished, mode, muted, p1Totals.total, p2Totals.total]);

  const handleRoll = () => {
    if (finished || rollIndex >= 2) return;
    unlockAudio();
    const mask = held.reduce((m, h, i) => (h ? m | (1 << i) : m), 0);
    const nextRoll = rollIndex + 1;
    setDice(rollYahtzeeDiceSeeded(seed, turnIndex, nextRoll, dice, mask));
    setRollIndex(nextRoll);
    playSelect(muted);
  };

  const handlePickCategory = (cat: YahtzeeCategory) => {
    if (finished || activeCard[cat] !== undefined) return;
    unlockAudio();
    const pts = scoreYahtzeeCategory(dice, cat);
    if (activeSide === 'p1') setP1Card((prev) => ({ ...prev, [cat]: pts }));
    else setP2Card((prev) => ({ ...prev, [cat]: pts }));
    if (pts > 0) playMatch(Math.min(5, Math.ceil(pts / 12)), muted);
    else playSelect(muted);

    const nextTurn = turnIndex + 1;
    setTurnIndex(nextTurn);
    setRollIndex(0);
    setHeld([false, false, false, false, false]);
    if (nextTurn < maxTurns) {
      setDice(rollYahtzeeDiceSeeded(seed, nextTurn, 0, [], 0));
    }
  };

  const upperCats = YAHTZEE_CATEGORIES.slice(0, 6);
  const lowerCats = YAHTZEE_CATEGORIES.slice(6);

  return (
    <main className="mx-auto flex h-full min-h-0 w-full max-w-3xl flex-col gap-1.5 overflow-hidden px-2 py-1.5 sm:gap-2 sm:px-4 sm:py-2">
      <section className="shrink-0 rounded-2xl border border-rose-200 bg-white/95 p-2 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-1.5">
          <div className="flex flex-wrap items-center gap-1">
            <button type="button" onClick={() => { setOnlineOpen(false); resetGame('solo'); }} className={`inline-flex items-center gap-1 rounded-xl border-2 px-2 py-1 text-xs font-extrabold ${!onlineOpen && mode === 'solo' ? 'border-rose-600 bg-rose-600 text-white' : 'border-slate-200 bg-white text-slate-700'}`}><UserIcon className="h-3.5 w-3.5" />{zh ? '單人' : 'Solo'}</button>
            <button type="button" onClick={() => { setOnlineOpen(false); resetGame('local2p'); }} className={`inline-flex items-center gap-1 rounded-xl border-2 px-2 py-1 text-xs font-extrabold ${!onlineOpen && mode === 'local2p' ? 'border-rose-600 bg-rose-600 text-white' : 'border-slate-200 bg-white text-slate-700'}`}><Users className="h-3.5 w-3.5" />{zh ? '本機 2P' : 'Local 2P'}</button>
            <button type="button" onClick={() => { if (!isOnline) { setOfflineWarn(true); return; } setOfflineWarn(false); setOnlineOpen(true); }} className={`inline-flex items-center gap-1 rounded-xl border-2 px-2 py-1 text-xs font-extrabold ${onlineOpen ? 'border-emerald-600 bg-emerald-600 text-white' : 'border-slate-200 bg-white text-slate-700'}`}><Wifi className="h-3.5 w-3.5" />{zh ? '線上 2P' : 'Online 2P'}</button>
          </div>
          {!onlineOpen ? (
            <div className="flex items-center gap-2 text-xs font-black">
              <span className="text-sky-700">P1: {p1Totals.total}</span>
              {mode === 'local2p' ? <span className="text-rose-600">P2: {p2Totals.total}</span> : null}
              <span className="hidden items-center gap-0.5 text-amber-700 sm:inline-flex"><Trophy className="h-3.5 w-3.5 text-amber-500" />{records.bestScore}</span>
              <button type="button" onClick={() => resetGame()} className="rounded-lg border border-rose-200 bg-rose-50 p-1 text-rose-800" aria-label={zh ? '重開' : 'Restart'}><RotateCcw className="h-3.5 w-3.5" /></button>
            </div>
          ) : null}
        </div>
        {offlineWarn ? <div className="mt-1 rounded-xl border border-amber-200 bg-amber-50 px-2 py-1 text-xs font-bold text-amber-900">{zh ? '離線模式下無法使用線上雙人。' : 'Online 2P requires internet.'}</div> : null}
      </section>

      {onlineOpen ? (
        <div className="min-h-0 flex-1 overflow-hidden">
          <Suspense fallback={<div className="rounded-2xl border bg-white p-8 text-center text-sm font-bold text-rose-700">{zh ? '載入線上對戰中…' : 'Loading Online 2P…'}</div>}>
            <YahtzeeOnlineView language={language} muted={muted} />
          </Suspense>
        </div>
      ) : (
        <div className="relative flex min-h-0 flex-1 flex-col gap-1.5 overflow-hidden">
          {/* Dice Tray */}
          <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 rounded-2xl border border-slate-200 bg-gradient-to-r from-rose-50 to-amber-50 px-3 py-2">
            <div className="flex items-center gap-1.5 sm:gap-2">
              {dice.map((val, i) => (
                <DieButton
                  key={i}
                  idx={i}
                  value={val}
                  held={held[i]}
                  disabled={finished}
                  onClick={() => setHeld((prev) => prev.map((h, j) => (j === i ? !h : h)))}
                />
              ))}
            </div>
            <div className="flex items-center gap-2">
              {mode === 'local2p' ? (
                <span className={`rounded-lg px-2 py-1 text-xs font-black ${activeSide === 'p1' ? 'bg-sky-100 text-sky-900' : 'bg-rose-100 text-rose-900'}`}>
                  {activeSide === 'p1' ? 'P1' : 'P2'}
                </span>
              ) : null}
              <button
                type="button"
                disabled={finished || rollIndex >= 2}
                onClick={handleRoll}
                data-testid="yahtzee-roll-btn"
                className="inline-flex items-center gap-1.5 rounded-xl border-2 border-rose-800 bg-rose-600 px-3.5 py-2 text-xs font-black text-white shadow disabled:opacity-45 sm:text-sm"
              >
                <Dices className="h-4 w-4" />
                {zh ? `重擲 (${2 - rollIndex})` : `Roll (${2 - rollIndex})`}
              </button>
            </div>
          </div>

          {/* Zero-scroll 2-column Scorecard */}
          <div className="grid min-h-0 flex-1 grid-cols-2 gap-1.5 overflow-hidden">
            {[upperCats, lowerCats].map((group, gi) => (
              <div key={gi} className="flex min-h-0 flex-col justify-between rounded-2xl border border-slate-200 bg-white p-1.5 shadow-sm sm:p-2">
                {group.map((cat) => {
                  const used = activeCard[cat] !== undefined;
                  const preview = scoreYahtzeeCategory(dice, cat);
                  return (
                    <button
                      key={cat}
                      type="button"
                      disabled={finished || used}
                      onClick={() => handlePickCategory(cat)}
                      data-testid={`yahtzee-cat-${cat}`}
                      className={[
                        'flex items-center justify-between rounded-lg px-2 py-1 text-left text-xs font-bold transition',
                        used ? 'bg-slate-50 text-slate-400' : 'bg-white text-slate-800 hover:bg-amber-50',
                      ].join(' ')}
                    >
                      <span className="truncate">{zh ? YAHTZEE_LABELS[cat].zhTW : YAHTZEE_LABELS[cat].en}</span>
                      <span className="flex items-center gap-2 tabular-nums">
                        {mode === 'local2p' ? (
                          <>
                            <span className={`w-6 text-right font-black ${p1Card[cat] !== undefined ? 'text-sky-700' : activeSide === 'p1' ? 'text-amber-600' : 'text-slate-300'}`}>
                              {p1Card[cat] !== undefined ? p1Card[cat] : activeSide === 'p1' ? preview : '—'}
                            </span>
                            <span className={`w-6 text-right font-black ${p2Card[cat] !== undefined ? 'text-rose-600' : activeSide === 'p2' ? 'text-amber-600' : 'text-slate-300'}`}>
                              {p2Card[cat] !== undefined ? p2Card[cat] : activeSide === 'p2' ? preview : '—'}
                            </span>
                          </>
                        ) : (
                          <span className={`font-black ${used ? 'text-slate-600' : preview > 0 ? 'text-emerald-700' : 'text-slate-400'}`}>
                            {used ? activeCard[cat] : `+${preview}`}
                          </span>
                        )}
                      </span>
                    </button>
                  );
                })}
                {gi === 0 ? (
                  <div className="flex items-center justify-between border-t border-slate-100 px-2 pt-1 text-[11px] font-black text-amber-800">
                    <span>{zh ? '上區獎勵 (≥63)' : 'Bonus (≥63)'}</span>
                    <span className="tabular-nums">{activeSide === 'p1' ? `${p1Totals.upper}/63 (+${p1Totals.bonus})` : `${p2Totals.upper}/63 (+${p2Totals.bonus})`}</span>
                  </div>
                ) : null}
              </div>
            ))}
          </div>

          {finished ? (
            <div className="pointer-events-none absolute inset-0 z-20 flex items-center justify-center p-3">
              <div className="pointer-events-auto flex items-center gap-3 rounded-2xl border-2 border-amber-300 bg-amber-50/95 px-5 py-3 shadow-xl">
                <Trophy className="h-5 w-5 text-amber-500" />
                <span className="text-base font-black text-amber-950">
                  {mode === 'solo'
                    ? (zh ? `總分 ${p1Totals.total}！` : `Final Score: ${p1Totals.total}!`)
                    : p1Totals.total === p2Totals.total
                      ? (zh ? `平手 (${p1Totals.total})` : `Draw (${p1Totals.total})`)
                      : p1Totals.total > p2Totals.total
                        ? (zh ? `P1 獲勝 (${p1Totals.total}:${p2Totals.total})` : `P1 Wins (${p1Totals.total}:${p2Totals.total})`)
                        : (zh ? `P2 獲勝 (${p2Totals.total}:${p1Totals.total})` : `P2 Wins (${p2Totals.total}:${p1Totals.total})`)}
                </span>
                <button type="button" onClick={() => resetGame()} className="rounded-xl border-2 border-rose-800 bg-rose-600 px-4 py-1 text-sm font-black text-white">{zh ? '再玩' : 'Again'}</button>
              </div>
            </div>
          ) : null}
        </div>
      )}
    </main>
  );
}
export default YahtzeeGame;

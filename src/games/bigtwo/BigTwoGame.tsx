import { useCallback, useEffect, useRef, useState } from 'react';
import confetti from 'canvas-confetti';
import { Lightbulb, Play, RotateCcw, SkipForward, Trophy } from 'lucide-react';
import { playGameOver, playHint, playMatch, playMismatch, playSelect, playStageClear, unlockAudio } from '../../platform/audio';
import { PlayingCard } from '../../platform/cards/PlayingCard';
import type { PlayingCardData } from '../../platform/cards/deck';
import { useContainerSize } from '../../platform/layout/useContainerSize';
import type { GameShellProps } from '../../platform/types';
import {
  canBeatBigTwoCombo,
  chooseBigTwoAiMove,
  classifyBigTwoCombo,
  dealBigTwoHands,
  generateValidCombos,
  isThreeOfDiamonds,
  sortHandByRank,
  sortHandBySuit,
  type BigTwoCombo,
  type BigTwoDifficulty,
} from './engine/bigtwo';
import { readBigTwoRecords, saveBigTwoResult, type BigTwoRecords } from './storage/records';

const SEAT_NAMES = {
  zhTW: ['你', '東 AI', '北 AI', '西 AI'],
  en: ['You', 'East AI', 'North AI', 'West AI'],
};

import { clearSavedSession, readSavedSession, useGameSessionSave } from '../../platform/sessionSave';

interface SavedBigTwo {
  difficulty: BigTwoDifficulty;
  hands: PlayingCardData[][];
  turn: number;
  lastPlay: { seat: number; combo: BigTwoCombo } | null;
  passCount: number;
  firstMove: boolean;
}

export function BigTwoGame({ language, muted }: GameShellProps) {
  const zh = language === 'zhTW';
  const [init] = useState(() => {
    const s = readSavedSession<SavedBigTwo>('bigtwo');
    if (s) return { saved: true, ...s };
    const dealt = dealBigTwoHands();
    return {
      saved: false,
      difficulty: 'normal' as BigTwoDifficulty,
      hands: dealt.hands,
      turn: dealt.startingSeat,
      lastPlay: null as { seat: number; combo: BigTwoCombo } | null,
      passCount: 0,
      firstMove: true,
    };
  });
  const [difficulty, setDifficulty] = useState<BigTwoDifficulty>(init.difficulty);
  const [hands, setHands] = useState<PlayingCardData[][]>(init.hands);
  const [turn, setTurn] = useState(init.turn);
  const [lastPlay, setLastPlay] = useState<{ seat: number; combo: BigTwoCombo } | null>(init.lastPlay);
  const [passCount, setPassCount] = useState(init.passCount);
  const [firstMove, setFirstMove] = useState(init.firstMove);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [sortMode, setSortMode] = useState<'rank' | 'suit'>('rank');
  const [winnerSeat, setWinnerSeat] = useState<number | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [records, setRecords] = useState<BigTwoRecords>(() => readBigTwoRecords());
  const aiTimerRef = useRef<number | null>(null);

  const { ref: handRef, size: handSize } = useContainerSize<HTMLDivElement>(340, 96);

  useGameSessionSave<SavedBigTwo>({
    gameId: 'bigtwo',
    canSave: winnerSeat === null && (!firstMove || hands.some((h) => h.length < 13)),
    getSnapshot: () => ({ difficulty, hands, turn, lastPlay, passCount, firstMove }),
  });

  useEffect(() => {
    if (winnerSeat !== null) clearSavedSession('bigtwo');
  }, [winnerSeat]);

  const startDeal = useCallback((nextDiff: BigTwoDifficulty = difficulty) => {
    clearSavedSession('bigtwo');
    if (aiTimerRef.current !== null) window.clearTimeout(aiTimerRef.current);
    setDifficulty(nextDiff);
    const { hands: h, startingSeat } = dealBigTwoHands();
    setHands(h);
    setTurn(startingSeat);
    setLastPlay(null);
    setPassCount(0);
    setFirstMove(true);
    setSelectedIds([]);
    setWinnerSeat(null);
    setNotice(null);
  }, [difficulty]);

  useEffect(() => () => { if (aiTimerRef.current !== null) window.clearTimeout(aiTimerRef.current); }, []);

  const activeTarget = lastPlay && passCount < 3 ? lastPlay.combo : null;
  const mustPlay3D = firstMove && hands[turn]?.some(isThreeOfDiamonds);

  const commitPlay = useCallback((seat: number, combo: BigTwoCombo) => {
    setHands((prev) => {
      const ids = new Set(combo.cards.map((c) => c.id));
      const nextHands = prev.map((h, i) => (i === seat ? h.filter((c) => !ids.has(c.id)) : h));
      if (nextHands[seat].length === 0) {
        setWinnerSeat(seat);
        setRecords(saveBigTwoResult(seat === 0));
        if (seat === 0) {
          playStageClear(muted);
          try { void confetti({ particleCount: 85, spread: 70, origin: { y: 0.6 } }); } catch {}
        } else {
          playGameOver(muted);
        }
      }
      return nextHands;
    });
    setLastPlay({ seat, combo });
    setPassCount(0);
    setFirstMove(false);
    setSelectedIds([]);
    setNotice(null);
    setTurn((seat + 1) % 4);
    playMatch(combo.cards.length >= 5 ? 4 : 1, muted);
  }, [muted]);

  const commitPass = useCallback((seat: number) => {
    const nextPass = passCount + 1;
    setPassCount(nextPass);
    if (nextPass >= 3) {
      setLastPlay(null);
    }
    setTurn((seat + 1) % 4);
    setNotice(zh ? `${SEAT_NAMES.zhTW[seat]} 過牌` : `${SEAT_NAMES.en[seat]} passed`);
    playSelect(muted);
  }, [muted, passCount, zh]);

  useEffect(() => {
    if (winnerSeat !== null || turn === 0 || hands[turn].length === 0) return;
    aiTimerRef.current = window.setTimeout(() => {
      const target = lastPlay && passCount < 3 ? lastPlay.combo : null;
      const mv = chooseBigTwoAiMove(hands[turn], target, firstMove && hands[turn].some(isThreeOfDiamonds), difficulty);
      if (mv) commitPlay(turn, mv);
      else commitPass(turn);
    }, 520);
    return () => { if (aiTimerRef.current !== null) window.clearTimeout(aiTimerRef.current); };
  }, [commitPass, commitPlay, difficulty, firstMove, hands, lastPlay, passCount, turn, winnerSeat]);

  const sortedMyHand = sortMode === 'rank' ? sortHandByRank(hands[0] ?? []) : sortHandBySuit(hands[0] ?? []);
  const cardWidth = Math.max(38, Math.min(58, Math.floor((handSize.width - 12) / 5.5)));
  const cardCount = sortedMyHand.length;
  const maxAvail = Math.max(cardWidth, handSize.width - 16);
  const overlapStep = cardCount > 1 ? Math.min(cardWidth * 0.72, Math.floor((maxAvail - cardWidth) / (cardCount - 1))) : 0;

  const handleToggleCard = (id: string) => {
    if (turn !== 0 || winnerSeat !== null) return;
    unlockAudio();
    playSelect(muted);
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const handlePlaySelected = () => {
    if (turn !== 0 || winnerSeat !== null || selectedIds.length === 0) return;
    unlockAudio();
    const chosenCards = (hands[0] ?? []).filter((c) => selectedIds.includes(c.id));
    const combo = classifyBigTwoCombo(chosenCards);
    if (!combo) {
      playMismatch(muted);
      setNotice(zh ? '無效牌型！請選單張、對子、三條或五張牌型。' : 'Invalid hand combination.');
      return;
    }
    if (!canBeatBigTwoCombo(combo, activeTarget, mustPlay3D)) {
      playMismatch(muted);
      setNotice(mustPlay3D ? (zh ? '首出必須包含 ♦3！' : 'First play must include 3♦!') : zh ? '牌力不足以壓過桌面牌型！' : 'Hand does not beat current table play.');
      return;
    }
    commitPlay(0, combo);
  };

  const handleHint = () => {
    if (turn !== 0 || winnerSeat !== null) return;
    const valid = generateValidCombos(hands[0] ?? [], activeTarget, mustPlay3D);
    if (valid.length === 0) {
      setNotice(zh ? '無可壓牌型，請按「過牌」。' : 'No beating play — tap Pass.');
      return;
    }
    playHint(muted);
    setSelectedIds(valid[0].cards.map((c) => c.id));
  };

  const names = SEAT_NAMES[language];

  return (
    <main className="mx-auto flex h-full min-h-0 w-full max-w-4xl flex-col gap-1.5 overflow-hidden px-2 py-1.5 sm:gap-2 sm:px-4 sm:py-2">
      <section className="shrink-0 rounded-2xl border border-emerald-200 bg-white/95 p-2 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-1.5">
          <div className="flex items-center gap-1">
            {(['easy', 'normal'] as BigTwoDifficulty[]).map((d) => (
              <button key={d} type="button" onClick={() => startDeal(d)} className={`rounded-lg px-2 py-0.5 text-xs font-extrabold ${difficulty === d ? 'bg-emerald-700 text-white' : 'bg-slate-100 text-slate-600'}`}>
                {d === 'easy' ? (zh ? '簡單 AI' : 'Easy AI') : zh ? '普通 AI' : 'Normal AI'}
              </button>
            ))}
            <button type="button" onClick={() => setSortMode((s) => (s === 'rank' ? 'suit' : 'rank'))} className="rounded-lg border border-slate-200 bg-slate-50 px-2 py-0.5 text-xs font-bold text-slate-700">
              {sortMode === 'rank' ? (zh ? '按點數' : 'Rank') : zh ? '按花色' : 'Suit'}
            </button>
          </div>
          <div className="flex items-center gap-2 text-xs font-black text-slate-700">
            <span className="inline-flex items-center gap-0.5 text-amber-700"><Trophy className="h-3.5 w-3.5 text-amber-500" />{records.wins}</span>
            <button type="button" onClick={() => startDeal()} className="rounded-lg border border-emerald-200 bg-emerald-50 p-1 text-emerald-900" aria-label={zh ? '新局' : 'New Deal'}><RotateCcw className="h-3.5 w-3.5" /></button>
          </div>
        </div>
      </section>

      {/* Felt Table */}
      <div className="relative flex min-h-0 flex-1 flex-col justify-between overflow-hidden rounded-3xl border-4 border-emerald-900 bg-emerald-800 p-2 shadow-inner">
        {/* Opponents */}
        <div className="flex shrink-0 items-center justify-around gap-2 text-xs font-black text-white">
          {[3, 2, 1].map((seat) => (
            <div key={seat} className={`rounded-xl border px-2.5 py-1 ${turn === seat ? 'border-amber-300 bg-emerald-700 ring-2 ring-amber-300' : 'border-emerald-700 bg-emerald-900/60'}`}>
              {names[seat]}: {hands[seat]?.length ?? 0} {zh ? '張' : 'cards'}
            </div>
          ))}
        </div>

        {/* Center Play Area */}
        <div className="flex min-h-0 flex-1 flex-col items-center justify-center gap-1.5 px-2">
          <div className="h-5 text-xs font-black text-amber-200">
            {notice ? notice : turn === 0 ? (mustPlay3D ? (zh ? '請首出含 ♦3 的牌' : 'Lead a hand with 3♦') : zh ? '輪到你出牌！' : 'Your Turn!') : `${names[turn]} ${zh ? '思考中…' : 'thinking…'}`}
          </div>
          <div className="flex min-h-[82px] items-center justify-center gap-1">
            {activeTarget ? (
              activeTarget.cards.map((card) => (
                <PlayingCard key={card.id} card={card} fourColor compact micro />
              ))
            ) : (
              <div className="rounded-xl border border-dashed border-emerald-500/60 px-4 py-2 text-xs font-bold text-emerald-200">
                {zh ? '自由出牌' : 'Free Lead'}
              </div>
            )}
          </div>
        </div>

        {/* Action Row */}
        <div className="flex shrink-0 items-center justify-center gap-2 pb-1">
          <button type="button" disabled={turn !== 0 || winnerSeat !== null} onClick={handleHint} className="inline-flex items-center gap-1 rounded-xl border-2 border-amber-400 bg-amber-50 px-3 py-1.5 text-xs font-black text-amber-950 disabled:opacity-40"><Lightbulb className="h-3.5 w-3.5" />{zh ? '提示' : 'Hint'}</button>
          <button type="button" disabled={turn !== 0 || winnerSeat !== null || selectedIds.length === 0} onClick={handlePlaySelected} data-testid="bigtwo-play" className="inline-flex items-center gap-1 rounded-xl border-2 border-emerald-300 bg-emerald-500 px-4 py-1.5 text-xs font-black text-white disabled:opacity-40"><Play className="h-3.5 w-3.5 fill-current" />{zh ? '出牌' : 'Play'}</button>
          <button type="button" disabled={turn !== 0 || winnerSeat !== null || !activeTarget} onClick={() => commitPass(0)} data-testid="bigtwo-pass" className="inline-flex items-center gap-1 rounded-xl border-2 border-slate-300 bg-slate-100 px-3 py-1.5 text-xs font-black text-slate-700 disabled:opacity-40"><SkipForward className="h-3.5 w-3.5" />{zh ? '過牌' : 'Pass'}</button>
        </div>

        {/* Single-row fanned player hand */}
        <div ref={handRef} className="relative h-[86px] w-full shrink-0 overflow-hidden px-1" data-testid="bigtwo-hand">
          <div className="relative mx-auto h-full" style={{ width: cardCount > 0 ? cardWidth + overlapStep * (cardCount - 1) : 0 }}>
            {sortedMyHand.map((card, i) => {
              const isSel = selectedIds.includes(card.id);
              return (
                <div
                  key={card.id}
                  style={{ left: i * overlapStep, width: cardWidth, zIndex: i }}
                  className={`absolute bottom-1 ${isSel ? 'ring-2 ring-amber-300 rounded-lg' : ''}`}
                >
                  <PlayingCard
                    card={card}
                    fourColor
                    selected={isSel}
                    compact
                    onClick={() => handleToggleCard(card.id)}
                  />
                </div>
              );
            })}
          </div>
        </div>

        {winnerSeat !== null ? (
          <div className="pointer-events-none absolute inset-0 z-30 flex items-center justify-center p-3">
            <div className="pointer-events-auto flex flex-wrap items-center justify-center gap-3 rounded-2xl border-2 border-amber-300 bg-amber-50/95 px-5 py-3 shadow-xl">
              <Trophy className="h-5 w-5 text-amber-500" />
              <span className="text-base font-black text-amber-950">
                {winnerSeat === 0 ? (zh ? '恭喜！你清空手牌獲勝！' : 'You cleared your hand & won!') : zh ? `${names[winnerSeat]} 獲勝！` : `${names[winnerSeat]} wins!`}
              </span>
              <button type="button" onClick={() => startDeal()} className="rounded-xl border-2 border-emerald-800 bg-emerald-600 px-4 py-1 text-sm font-black text-white">{zh ? '再玩一局' : 'Play Again'}</button>
            </div>
          </div>
        ) : null}
      </div>
    </main>
  );
}
export default BigTwoGame;

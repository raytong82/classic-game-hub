import { useCallback, useEffect, useRef, useState } from 'react';
import confetti from 'canvas-confetti';
import { Eye, Lightbulb, Palette, RotateCcw, Star, Trophy } from 'lucide-react';
import {
  playHint,
  playMatch,
  playMismatch,
  playSelect,
  playStageClear,
  unlockAudio,
} from '../../platform/audio';
import type { GameShellProps } from '../../platform/types';
import { ICON_PACK_LIST } from '../lianliankan/config';
import { resolveIconDef } from '../lianliankan/icons/iconPacks';
import type { IconPackId } from '../lianliankan/types';
import {
  calculateStars,
  createMemoryDeck,
  findMemoryHintPair,
  MEMORY_CONFIGS,
  type MemoryCard,
  type MemoryDifficulty,
} from './engine/memory';
import { readMemoryRecords, saveMemoryWin, type MemoryRecords } from './storage/records';

export function MemoryGame({ language, muted }: GameShellProps) {
  const zh = language === 'zhTW';
  const [difficulty, setDifficulty] = useState<MemoryDifficulty>('normal');
  const [iconPack, setIconPack] = useState<IconPackId>('animals');
  const [startPeek, setStartPeek] = useState<boolean>(true);

  const [cards, setCards] = useState<MemoryCard[]>(() => createMemoryDeck('normal', 'animals'));
  const [flipped, setFlipped] = useState<string[]>([]);
  const [hinted, setHinted] = useState<Set<string>>(() => new Set());
  const [hintsLeft, setHintsLeft] = useState<number>(MEMORY_CONFIGS.normal.hints);
  const [peeking, setPeeking] = useState<boolean>(false);
  const [moves, setMoves] = useState<number>(0);
  const [streak, setStreak] = useState<number>(0);
  const [elapsedSeconds, setElapsedSeconds] = useState<number>(0);
  const [won, setWon] = useState<boolean>(false);
  const [records, setRecords] = useState<MemoryRecords>(() => readMemoryRecords());

  const busyRef = useRef(false);
  const mismatchTimerRef = useRef<number | null>(null);
  const peekTimerRef = useRef<number | null>(null);
  const hintTimerRef = useRef<number | null>(null);

  const clearTimers = useCallback(() => {
    if (mismatchTimerRef.current !== null) window.clearTimeout(mismatchTimerRef.current);
    if (peekTimerRef.current !== null) window.clearTimeout(peekTimerRef.current);
    if (hintTimerRef.current !== null) window.clearTimeout(hintTimerRef.current);
    mismatchTimerRef.current = null;
    peekTimerRef.current = null;
    hintTimerRef.current = null;
    busyRef.current = false;
  }, []);

  useEffect(() => () => clearTimers(), [clearTimers]);

  const startGame = useCallback(
    (nextDiff: MemoryDifficulty = difficulty, nextPack: IconPackId = iconPack, usePeek: boolean = startPeek) => {
      clearTimers();
      setDifficulty(nextDiff);
      setIconPack(nextPack);
      setCards(createMemoryDeck(nextDiff, nextPack));
      setFlipped([]);
      setHinted(new Set());
      setHintsLeft(MEMORY_CONFIGS[nextDiff].hints);
      setMoves(0);
      setStreak(0);
      setElapsedSeconds(0);
      setWon(false);

      if (usePeek) {
        setPeeking(true);
        peekTimerRef.current = window.setTimeout(() => {
          setPeeking(false);
          peekTimerRef.current = null;
        }, 1800);
      } else {
        setPeeking(false);
      }
    },
    [clearTimers, difficulty, iconPack, startPeek],
  );

  // Elapsed timer
  useEffect(() => {
    if (won || peeking) return;
    const id = window.setInterval(() => {
      if (typeof document !== 'undefined' && document.hidden) return;
      setElapsedSeconds((prev) => prev + 1);
    }, 1000);
    return () => window.clearInterval(id);
  }, [won, peeking]);

  const handleCardClick = (card: MemoryCard) => {
    unlockAudio();
    if (won || peeking || busyRef.current || card.matched) return;
    if (flipped.includes(card.uid)) return;

    playSelect(muted);
    setHinted(new Set());
    if (flipped.length === 0) {
      setFlipped([card.uid]);
      return;
    }

    const firstUid = flipped[0];
    const firstCard = cards.find((c) => c.uid === firstUid);
    if (!firstCard) {
      setFlipped([card.uid]);
      return;
    }

    const nextMoves = moves + 1;
    setMoves(nextMoves);
    const nextFlipped = [firstUid, card.uid];
    setFlipped(nextFlipped);

    if (firstCard.iconId === card.iconId) {
      const nextStreak = streak + 1;
      setStreak(nextStreak);
      playMatch(nextStreak, muted);
      const nextCards = cards.map((c) =>
        c.uid === firstCard.uid || c.uid === card.uid ? { ...c, matched: true } : c,
      );
      setCards(nextCards);
      setFlipped([]);

      if (nextCards.every((c) => c.matched)) {
        setWon(true);
        setRecords(saveMemoryWin(difficulty, nextMoves, elapsedSeconds));
        playStageClear(muted);
        try {
          void confetti({ particleCount: 85, spread: 70, origin: { y: 0.6 } });
        } catch {}
      }
    } else {
      busyRef.current = true;
      setStreak(0);
      playMismatch(muted);
      mismatchTimerRef.current = window.setTimeout(() => {
        setFlipped([]);
        busyRef.current = false;
        mismatchTimerRef.current = null;
      }, 720);
    }
  };

  const handleHint = () => {
    unlockAudio();
    if (won || peeking || busyRef.current || hintsLeft <= 0) return;
    const pair = findMemoryHintPair(cards, flipped[0] ?? null);
    if (!pair) return;
    setHintsLeft((prev) => Math.max(0, prev - 1));
    setHinted(new Set(pair));
    playHint(muted);
    if (hintTimerRef.current !== null) window.clearTimeout(hintTimerRef.current);
    hintTimerRef.current = window.setTimeout(() => {
      setHinted(new Set());
      hintTimerRef.current = null;
    }, 1600);
  };

  const cfg = MEMORY_CONFIGS[difficulty];
  const matchedPairs = cards.filter((c) => c.matched).length / 2;
  const pairsLeft = cfg.pairs - matchedPairs;
  const stars = won ? calculateStars(moves, cfg.pairs) : 0;
  const best = records[difficulty];

  const diffLabel = (d: MemoryDifficulty) =>
    d === 'easy' ? (zh ? '簡單' : 'Easy') : d === 'normal' ? (zh ? '普通' : 'Normal') : zh ? '困難' : 'Hard';

  return (
    <main className="mx-auto flex w-full max-w-4xl flex-col gap-3 px-2.5 py-3 sm:gap-4 sm:px-5 sm:py-4">
      <section className="rounded-2xl border border-emerald-200 bg-white/95 p-3 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            {(['easy', 'normal', 'hard'] as MemoryDifficulty[]).map((d) => (
              <button
                key={d}
                type="button"
                onClick={() => startGame(d, iconPack, startPeek)}
                className={`rounded-xl px-2.5 py-1 text-xs font-extrabold transition ${
                  difficulty === d
                    ? 'bg-emerald-500 text-white'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                {diffLabel(d)} ({MEMORY_CONFIGS[d].rows}×{MEMORY_CONFIGS[d].cols})
              </button>
            ))}

            <label className="inline-flex items-center gap-1 rounded-lg border border-emerald-200 bg-emerald-50 px-2 py-1 text-xs font-bold text-emerald-900">
              <Palette className="h-3.5 w-3.5 text-emerald-600" />
              <select
                value={iconPack}
                onChange={(e) => setIconPack(e.target.value as IconPackId)}
                aria-label={zh ? '圖案主題' : 'Icon Theme'}
                className="bg-transparent text-xs font-bold text-emerald-900 outline-none"
              >
                {ICON_PACK_LIST.map((pack) => (
                  <option key={pack.id} value={pack.id}>
                    {pack.id === 'classic'
                      ? zh ? '鮮果自然' : 'Classic'
                      : pack.id === 'animals'
                        ? zh ? '可愛動物' : 'Animals'
                        : zh ? '高對比符號' : 'Symbols'}
                  </option>
                ))}
              </select>
            </label>

            <button
              type="button"
              onClick={() => setStartPeek((p) => !p)}
              className={`inline-flex items-center gap-1 rounded-lg border px-2 py-1 text-xs font-bold transition ${
                startPeek
                  ? 'border-amber-300 bg-amber-50 text-amber-900'
                  : 'border-slate-200 bg-slate-50 text-slate-500'
              }`}
            >
              <Eye className="h-3.5 w-3.5" />
              {zh ? '開局速記' : 'Start Peek'}
            </button>
          </div>

          <div className="flex items-center gap-1.5 text-xs font-bold text-emerald-800">
            <Trophy className="h-4 w-4 text-amber-500" />
            <span>
              {best.bestMoves !== null
                ? zh ? `最少 ${best.bestMoves} 步` : `Best ${best.bestMoves} moves`
                : zh ? '尚無紀錄' : 'No record'}
            </span>
          </div>
        </div>

        <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-2.5">
          <div className="flex flex-wrap items-center gap-2 text-xs font-bold text-slate-700 sm:text-sm">
            <span className="rounded-lg bg-slate-100 px-2.5 py-1">
              {zh ? '步數' : 'Moves'}: <strong data-testid="memory-moves">{moves}</strong>
            </span>
            <span className="rounded-lg bg-emerald-50 px-2.5 py-1 text-emerald-800">
              {zh ? '剩餘' : 'Left'}: <strong>{pairsLeft}</strong>
            </span>
            <span className="rounded-lg bg-sky-50 px-2.5 py-1 text-sky-800">
              {Math.floor(elapsedSeconds / 60)}:{String(elapsedSeconds % 60).padStart(2, '0')}
            </span>
            {peeking ? (
              <span className="animate-pulse rounded-lg bg-amber-100 px-2.5 py-1 text-amber-900">
                {zh ? '速記中…' : 'Memorize!'}
              </span>
            ) : null}
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={handleHint}
              disabled={won || peeking || hintsLeft <= 0}
              className="inline-flex items-center gap-1 rounded-xl border border-amber-300 bg-amber-50 px-2.5 py-1.5 text-xs font-extrabold text-amber-900 transition hover:bg-amber-100 disabled:opacity-45"
            >
              <Lightbulb className="h-3.5 w-3.5" />
              {zh ? '提示' : 'Hint'} ({hintsLeft})
            </button>
            <button
              type="button"
              onClick={() => startGame(difficulty, iconPack, startPeek)}
              className="inline-flex items-center gap-1 rounded-xl border border-sky-200 bg-sky-50 px-2.5 py-1.5 text-xs font-extrabold text-sky-800 transition hover:bg-sky-100"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              {zh ? '重開' : 'Restart'}
            </button>
          </div>
        </div>
      </section>

      {/* Card Grid */}
      <div className="mx-auto w-full max-w-2xl rounded-3xl border-2 border-emerald-200 bg-gradient-to-b from-emerald-50/90 to-teal-50/80 p-3 shadow-inner sm:p-5">
        <div
          className="grid gap-2 sm:gap-3"
          style={{ gridTemplateColumns: `repeat(${cfg.cols}, minmax(0, 1fr))` }}
          role="grid"
          aria-label={zh ? '記憶翻翻樂牌面' : 'Memory cards grid'}
        >
          {cards.map((card, idx) => {
            const isFaceUp = peeking || card.matched || flipped.includes(card.uid) || hinted.has(card.uid);
            const isHinted = hinted.has(card.uid);
            const iconDef = resolveIconDef(card.iconId, iconPack);

            return (
              <button
                key={card.uid}
                type="button"
                data-testid={`memory-card-${idx}`}
                data-flipped={isFaceUp ? 'true' : 'false'}
                onClick={() => handleCardClick(card)}
                aria-label={isFaceUp ? iconDef.name[language] : `${zh ? '翻牌' : 'Card'} ${idx + 1}`}
                style={
                  isFaceUp
                    ? {
                        backgroundColor: iconDef.tileBg,
                        borderColor: isHinted ? '#f59e0b' : iconDef.tileBorder,
                        borderBottomColor: isHinted ? '#d97706' : iconDef.tileShadow,
                      }
                    : undefined
                }
                className={[
                  'flex aspect-square items-center justify-center rounded-2xl border-2 border-b-4 p-2 transition duration-150 sm:p-3',
                  isFaceUp
                    ? card.matched
                      ? 'opacity-80 ring-2 ring-emerald-400'
                      : isHinted
                        ? 'scale-105 ring-2 ring-amber-400'
                        : 'shadow-sm'
                    : 'border-emerald-700 bg-gradient-to-br from-emerald-500 to-teal-600 text-white shadow hover:-translate-y-0.5 hover:brightness-105 active:translate-y-0.5',
                ].join(' ')}
              >
                {isFaceUp ? (
                  iconDef.renderSvg('block h-full w-full pointer-events-none')
                ) : (
                  <span className="text-xl font-black text-emerald-100 sm:text-3xl">?</span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {won ? (
        <div className="flex flex-wrap items-center justify-center gap-3 rounded-2xl border-2 border-amber-300 bg-amber-50 px-5 py-3 shadow-sm">
          <div className="flex items-center gap-0.5 text-amber-500">
            {[1, 2, 3].map((n) => (
              <Star key={n} className={`h-5 w-5 ${n <= stars ? 'fill-amber-400' : 'text-amber-200'}`} />
            ))}
          </div>
          <span className="text-base font-black text-amber-950">
            {zh ? `全部配對完成！共 ${moves} 步` : `All matched in ${moves} moves!`}
          </span>
          <button
            type="button"
            onClick={() => startGame(difficulty, iconPack, startPeek)}
            className="rounded-xl border-b-2 border-emerald-700 bg-emerald-500 px-4 py-1.5 text-sm font-extrabold text-white hover:bg-emerald-400"
          >
            {zh ? '再玩一局' : 'Play Again'}
          </button>
        </div>
      ) : null}
    </main>
  );
}
export default MemoryGame;

import { Suspense, lazy, useCallback, useEffect, useRef, useState } from 'react';
import confetti from 'canvas-confetti';
import { Eye, Lightbulb, Palette, RotateCcw, Star, Trophy, User, Users, Wifi } from 'lucide-react';
import {
  playHint,
  playMatch,
  playMismatch,
  playSelect,
  playStageClear,
  unlockAudio,
} from '../../platform/audio';
import { readRoomCodeFromUrl } from '../../platform/online/roomCode';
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

const MemoryOnlineView = lazy(() =>
  import('./online/MemoryOnlineView').then((m) => ({ default: m.MemoryOnlineView })),
);

type MemoryMode = 'solo' | 'local2p';

export function MemoryGame({ language, muted, isOnline = true }: GameShellProps) {
  const zh = language === 'zhTW';
  const [mode, setMode] = useState<MemoryMode>('solo');
  const [onlineOpen, setOnlineOpen] = useState<boolean>(
    () => Boolean(readRoomCodeFromUrl()) && isOnline,
  );
  const [offlineWarn, setOfflineWarn] = useState<boolean>(false);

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

  // Offline Local 2P state
  const [localOwners, setLocalOwners] = useState<Record<string, 1 | 2>>({});
  const [localTurn, setLocalTurn] = useState<1 | 2>(1);
  const [p1Score, setP1Score] = useState<number>(0);
  const [p2Score, setP2Score] = useState<number>(0);
  const [bonusToast, setBonusToast] = useState<string | null>(null);

  const busyRef = useRef(false);
  const mismatchTimerRef = useRef<number | null>(null);
  const peekTimerRef = useRef<number | null>(null);
  const hintTimerRef = useRef<number | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  const clearTimers = useCallback(() => {
    if (mismatchTimerRef.current !== null) window.clearTimeout(mismatchTimerRef.current);
    if (peekTimerRef.current !== null) window.clearTimeout(peekTimerRef.current);
    if (hintTimerRef.current !== null) window.clearTimeout(hintTimerRef.current);
    if (toastTimerRef.current !== null) window.clearTimeout(toastTimerRef.current);
    mismatchTimerRef.current = null;
    peekTimerRef.current = null;
    hintTimerRef.current = null;
    toastTimerRef.current = null;
    busyRef.current = false;
  }, []);

  useEffect(() => () => clearTimers(), [clearTimers]);

  const startGame = useCallback(
    (
      nextDiff: MemoryDifficulty = difficulty,
      nextPack: IconPackId = iconPack,
      usePeek: boolean = startPeek,
      nextMode: MemoryMode = mode,
    ) => {
      clearTimers();
      setOnlineOpen(false);
      setOfflineWarn(false);
      setMode(nextMode);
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
      setLocalOwners({});
      setLocalTurn(1);
      setP1Score(0);
      setP2Score(0);
      setBonusToast(null);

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
    [clearTimers, difficulty, iconPack, startPeek, mode],
  );

  const handleOpenOnline = () => {
    unlockAudio();
    if (!isOnline) {
      setOfflineWarn(true);
      return;
    }
    clearTimers();
    setOfflineWarn(false);
    setOnlineOpen(true);
  };

  // Elapsed timer (solo mode)
  useEffect(() => {
    if (onlineOpen || mode !== 'solo' || won || peeking) return;
    const id = window.setInterval(() => {
      if (typeof document !== 'undefined' && document.hidden) return;
      setElapsedSeconds((prev) => prev + 1);
    }, 1000);
    return () => window.clearInterval(id);
  }, [onlineOpen, mode, won, peeking]);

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

      if (mode === 'local2p') {
        setLocalOwners((prev) => ({ ...prev, [firstCard.uid]: localTurn, [card.uid]: localTurn }));
        if (localTurn === 1) setP1Score((s) => s + 1);
        else setP2Score((s) => s + 1);
        if (!nextCards.every((c) => c.matched)) {
          const msg = zh
            ? `P${localTurn} 配對成功！繼續翻牌`
            : `P${localTurn} matched! Bonus turn!`;
          setBonusToast(msg);
          if (toastTimerRef.current !== null) window.clearTimeout(toastTimerRef.current);
          toastTimerRef.current = window.setTimeout(() => setBonusToast(null), 1300);
        }
      }

      if (nextCards.every((c) => c.matched)) {
        setWon(true);
        if (mode === 'solo') {
          setRecords(saveMemoryWin(difficulty, nextMoves, elapsedSeconds));
        }
        playStageClear(muted);
        try {
          void confetti({ particleCount: 85, spread: 70, origin: { y: 0.6 } });
        } catch {}
      }
    } else {
      busyRef.current = true;
      setStreak(0);
      playMismatch(muted);
      const delay = mode === 'local2p' ? 850 : 720;
      mismatchTimerRef.current = window.setTimeout(() => {
        setFlipped([]);
        if (mode === 'local2p') {
          setLocalTurn((t) => (t === 1 ? 2 : 1));
        }
        busyRef.current = false;
        mismatchTimerRef.current = null;
      }, delay);
    }
  };

  const handleHint = () => {
    unlockAudio();
    if (mode !== 'solo' || won || peeking || busyRef.current || hintsLeft <= 0) return;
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
  const stars = won && mode === 'solo' ? calculateStars(moves, cfg.pairs) : 0;
  const best = records[difficulty];

  const diffLabel = (d: MemoryDifficulty) =>
    d === 'easy' ? (zh ? '簡單' : 'Easy') : d === 'normal' ? (zh ? '普通' : 'Normal') : zh ? '困難' : 'Hard';

  return (
    <main className="mx-auto flex w-full max-w-4xl flex-col gap-3 px-2.5 py-3 sm:gap-4 sm:px-5 sm:py-4">
      <section className="rounded-2xl border border-emerald-200 bg-white/95 p-3 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => startGame(difficulty, iconPack, startPeek, 'solo')}
              className={`inline-flex items-center gap-1 rounded-xl border-2 px-2.5 py-1 text-xs font-extrabold transition ${
                !onlineOpen && mode === 'solo'
                  ? 'border-emerald-600 bg-emerald-600 text-white'
                  : 'border-slate-200 bg-white text-slate-700'
              }`}
            >
              <User className="h-3.5 w-3.5" />
              {zh ? '單人' : 'Solo'}
            </button>
            <button
              type="button"
              onClick={() => startGame(difficulty, iconPack, false, 'local2p')}
              className={`inline-flex items-center gap-1 rounded-xl border-2 px-2.5 py-1 text-xs font-extrabold transition ${
                !onlineOpen && mode === 'local2p'
                  ? 'border-emerald-600 bg-emerald-600 text-white'
                  : 'border-slate-200 bg-white text-slate-700'
              }`}
            >
              <Users className="h-3.5 w-3.5" />
              {zh ? '本機雙人' : 'Local 2P'}
            </button>
            <button
              type="button"
              onClick={handleOpenOnline}
              className={`inline-flex items-center gap-1 rounded-xl border-2 px-2.5 py-1 text-xs font-extrabold transition ${
                onlineOpen
                  ? 'border-sky-600 bg-sky-600 text-white'
                  : 'border-slate-200 bg-white text-slate-700 hover:border-sky-300'
              }`}
            >
              <Wifi className="h-3.5 w-3.5" />
              {zh ? '線上雙人' : 'Online 2P'}
            </button>
          </div>

          {!onlineOpen && mode === 'solo' ? (
            <div className="flex items-center gap-1.5 text-xs font-bold text-emerald-800">
              <Trophy className="h-4 w-4 text-amber-500" />
              <span>
                {best.bestMoves !== null
                  ? zh ? `最少 ${best.bestMoves} 步` : `Best ${best.bestMoves} moves`
                  : zh ? '尚無紀錄' : 'No record'}
              </span>
            </div>
          ) : null}
        </div>

        {offlineWarn ? (
          <div className="mt-2 rounded-xl border border-amber-200 bg-amber-50 px-3 py-1.5 text-xs font-bold text-amber-900">
            {zh
              ? '目前為離線狀態，無法使用線上雙人對戰；仍可離線玩單人與本機雙人模式！'
              : 'You are offline. Online 2P requires an internet connection — Solo and Local 2P work offline.'}
          </div>
        ) : null}

        {!onlineOpen ? (
          <>
            <div className="mt-2.5 flex flex-wrap items-center gap-1.5 border-t border-slate-100 pt-2.5">
              {(['easy', 'normal', 'hard'] as MemoryDifficulty[]).map((d) => (
                <button
                  key={d}
                  type="button"
                  onClick={() => startGame(d, iconPack, startPeek, mode)}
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

            {mode === 'local2p' ? (
              <div className="mt-2.5 grid grid-cols-2 gap-2 border-t border-slate-100 pt-2.5 text-xs font-black sm:text-sm">
                <div
                  className={`flex items-center justify-between rounded-xl border-2 px-3 py-1.5 ${
                    !won && localTurn === 1
                      ? 'border-sky-500 bg-sky-50 text-sky-900'
                      : 'border-slate-200 bg-slate-50 text-slate-600'
                  }`}
                >
                  <span>P1 ({zh ? '藍方' : 'Blue'})</span>
                  <span data-testid="memory-p1-score" className="tabular-nums">{p1Score}</span>
                </div>
                <div
                  className={`flex items-center justify-between rounded-xl border-2 px-3 py-1.5 ${
                    !won && localTurn === 2
                      ? 'border-rose-500 bg-rose-50 text-rose-900'
                      : 'border-slate-200 bg-slate-50 text-slate-600'
                  }`}
                >
                  <span>P2 ({zh ? '紅方' : 'Rose'})</span>
                  <span data-testid="memory-p2-score" className="tabular-nums">{p2Score}</span>
                </div>
              </div>
            ) : null}

            <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-2.5">
              <div className="flex flex-wrap items-center gap-2 text-xs font-bold text-slate-700 sm:text-sm">
                {mode === 'local2p' ? (
                  <span
                    data-testid="memory-turn"
                    className={`rounded-lg px-2.5 py-1 font-extrabold ${
                      localTurn === 1 ? 'bg-sky-100 text-sky-800' : 'bg-rose-100 text-rose-800'
                    }`}
                  >
                    {won
                      ? zh ? '對局結束' : 'Match Over'
                      : zh ? `輪到 P${localTurn} 翻兩張` : `P${localTurn} Turn`}
                  </span>
                ) : (
                  <>
                    <span className="rounded-lg bg-slate-100 px-2.5 py-1">
                      {zh ? '步數' : 'Moves'}: <strong data-testid="memory-moves">{moves}</strong>
                    </span>
                    <span className="rounded-lg bg-sky-50 px-2.5 py-1 text-sky-800">
                      {Math.floor(elapsedSeconds / 60)}:{String(elapsedSeconds % 60).padStart(2, '0')}
                    </span>
                  </>
                )}
                <span className="rounded-lg bg-emerald-50 px-2.5 py-1 text-emerald-800">
                  {zh ? '剩餘' : 'Left'}: <strong>{pairsLeft}</strong>
                </span>
                {peeking ? (
                  <span className="animate-pulse rounded-lg bg-amber-100 px-2.5 py-1 text-amber-900">
                    {zh ? '速記中…' : 'Memorize!'}
                  </span>
                ) : null}
              </div>

              <div className="flex items-center gap-1.5">
                {mode === 'solo' ? (
                  <button
                    type="button"
                    onClick={handleHint}
                    disabled={won || peeking || hintsLeft <= 0}
                    className="inline-flex items-center gap-1 rounded-xl border border-amber-300 bg-amber-50 px-2.5 py-1.5 text-xs font-extrabold text-amber-900 transition hover:bg-amber-100 disabled:opacity-45"
                  >
                    <Lightbulb className="h-3.5 w-3.5" />
                    {zh ? '提示' : 'Hint'} ({hintsLeft})
                  </button>
                ) : null}
                <button
                  type="button"
                  onClick={() => startGame(difficulty, iconPack, startPeek, mode)}
                  className="inline-flex items-center gap-1 rounded-xl border border-sky-200 bg-sky-50 px-2.5 py-1.5 text-xs font-extrabold text-sky-800 transition hover:bg-sky-100"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  {zh ? '重開' : 'Restart'}
                </button>
              </div>
            </div>
          </>
        ) : null}
      </section>

      {onlineOpen ? (
        <Suspense
          fallback={
            <div className="rounded-2xl border border-sky-200 bg-white p-6 text-center text-xs font-bold text-sky-700">
              {zh ? '載入線上對戰模組中…' : 'Loading online multiplayer…'}
            </div>
          }
        >
          <MemoryOnlineView
            language={language}
            muted={muted}
            initialDifficulty={difficulty}
            initialIconPack={iconPack}
          />
        </Suspense>
      ) : (
        <>
          {bonusToast ? (
            <div className="mx-auto w-fit rounded-full bg-amber-500 px-4 py-1 text-xs font-black text-slate-950 shadow">
              {bonusToast}
            </div>
          ) : null}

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
                const owner = mode === 'local2p' ? localOwners[card.uid] : undefined;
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
                            borderColor: isHinted
                              ? '#f59e0b'
                              : owner === 1
                                ? '#0284c7'
                                : owner === 2
                                  ? '#e11d48'
                                  : iconDef.tileBorder,
                            borderBottomColor: isHinted
                              ? '#d97706'
                              : owner === 1
                                ? '#0369a1'
                                : owner === 2
                                  ? '#be123c'
                                  : iconDef.tileShadow,
                          }
                        : undefined
                    }
                    className={[
                      'relative flex aspect-square items-center justify-center rounded-2xl border-2 border-b-4 p-2 transition duration-150 sm:p-3',
                      isFaceUp
                        ? card.matched
                          ? owner === 1
                            ? 'opacity-90 ring-2 ring-sky-400'
                            : owner === 2
                              ? 'opacity-90 ring-2 ring-rose-400'
                              : 'opacity-80 ring-2 ring-emerald-400'
                          : isHinted
                            ? 'scale-105 ring-2 ring-amber-400'
                            : 'shadow-sm'
                        : 'border-emerald-700 bg-gradient-to-br from-emerald-500 to-teal-600 text-white shadow hover:-translate-y-0.5 hover:brightness-105 active:translate-y-0.5',
                    ].join(' ')}
                  >
                    {isFaceUp ? (
                      <>
                        {iconDef.renderSvg('block h-full w-full pointer-events-none')}
                        {owner ? (
                          <span
                            className={`absolute right-1 top-1 flex h-4 w-4 items-center justify-center rounded-full text-[10px] font-black text-white shadow ${
                              owner === 1 ? 'bg-sky-600' : 'bg-rose-600'
                            }`}
                          >
                            {owner}
                          </span>
                        ) : null}
                      </>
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
              {mode === 'solo' ? (
                <div className="flex items-center gap-0.5 text-amber-500">
                  {[1, 2, 3].map((n) => (
                    <Star key={n} className={`h-5 w-5 ${n <= stars ? 'fill-amber-400' : 'text-amber-200'}`} />
                  ))}
                </div>
              ) : (
                <Trophy className="h-5 w-5 text-amber-500" />
              )}
              <span className="text-base font-black text-amber-950">
                {mode === 'local2p'
                  ? p1Score === p2Score
                    ? zh ? `平手！(${p1Score} : ${p2Score})` : `Draw! (${p1Score} : ${p2Score})`
                    : p1Score > p2Score
                      ? zh ? `P1 藍方獲勝！(${p1Score} : ${p2Score})` : `P1 Blue Wins! (${p1Score} : ${p2Score})`
                      : zh ? `P2 紅方獲勝！(${p2Score} : ${p1Score})` : `P2 Rose Wins! (${p2Score} : ${p1Score})`
                  : zh ? `全部配對完成！共 ${moves} 步` : `All matched in ${moves} moves!`}
              </span>
              <button
                type="button"
                onClick={() => startGame(difficulty, iconPack, startPeek, mode)}
                className="rounded-xl border-b-2 border-emerald-700 bg-emerald-500 px-4 py-1.5 text-sm font-extrabold text-white hover:bg-emerald-400"
              >
                {zh ? '再玩一局' : 'Play Again'}
              </button>
            </div>
          ) : null}
        </>
      )}
    </main>
  );
}
export default MemoryGame;

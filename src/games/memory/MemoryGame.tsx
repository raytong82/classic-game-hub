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
import { useContainerSize } from '../../platform/layout/useContainerSize';
import { readRoomCodeFromUrl } from '../../platform/online/roomCode';
import type { GameShellProps } from '../../platform/types';
import { ICON_PACK_LIST } from '../lianliankan/config';
import { TileCornerMark } from '../lianliankan/icons/cornerMark';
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

import { clearSavedSession, readSavedSession, useGameSessionSave } from '../../platform/sessionSave';

interface SavedMemory {
  mode: MemoryMode;
  difficulty: MemoryDifficulty;
  iconPack: IconPackId;
  cards: MemoryCard[];
  hintsLeft: number;
  moves: number;
  streak: number;
  elapsedSeconds: number;
  localOwners: Record<string, 1 | 2>;
  localTurn: 1 | 2;
  p1Score: number;
  p2Score: number;
}

export function MemoryGame({ language, muted, isOnline = true }: GameShellProps) {
  const zh = language === 'zhTW';
  const [saved] = useState<SavedMemory | null>(() => readSavedSession<SavedMemory>('memory'));
  const [mode, setMode] = useState<MemoryMode>(() => saved?.mode ?? 'solo');
  const [onlineOpen, setOnlineOpen] = useState<boolean>(
    () => Boolean(readRoomCodeFromUrl()) && isOnline,
  );
  const [offlineWarn, setOfflineWarn] = useState<boolean>(false);

  const [difficulty, setDifficulty] = useState<MemoryDifficulty>(() => saved?.difficulty ?? 'normal');
  const [iconPack, setIconPack] = useState<IconPackId>(() => saved?.iconPack ?? 'animals');
  const [startPeek, setStartPeek] = useState<boolean>(true);

  const [cards, setCards] = useState<MemoryCard[]>(() => saved?.cards ?? createMemoryDeck('normal', 'animals'));
  const [flipped, setFlipped] = useState<string[]>([]);
  const [hinted, setHinted] = useState<Set<string>>(() => new Set());
  const [hintsLeft, setHintsLeft] = useState<number>(() => saved?.hintsLeft ?? MEMORY_CONFIGS.normal.hints);
  const [peeking, setPeeking] = useState<boolean>(false);
  const [moves, setMoves] = useState<number>(() => saved?.moves ?? 0);
  const [streak, setStreak] = useState<number>(() => saved?.streak ?? 0);
  const [elapsedSeconds, setElapsedSeconds] = useState<number>(() => saved?.elapsedSeconds ?? 0);
  const [won, setWon] = useState<boolean>(false);
  const [records, setRecords] = useState<MemoryRecords>(() => readMemoryRecords());

  // Offline Local 2P state
  const [localOwners, setLocalOwners] = useState<Record<string, 1 | 2>>(() => saved?.localOwners ?? {});
  const [localTurn, setLocalTurn] = useState<1 | 2>(() => saved?.localTurn ?? 1);
  const [p1Score, setP1Score] = useState<number>(() => saved?.p1Score ?? 0);
  const [p2Score, setP2Score] = useState<number>(() => saved?.p2Score ?? 0);
  const [bonusToast, setBonusToast] = useState<string | null>(null);
  const boardSize = useContainerSize<HTMLDivElement>(340, 320);

  useGameSessionSave<SavedMemory>({
    gameId: 'memory',
    canSave: !onlineOpen && !won && moves > 0,
    getSnapshot: () => ({
      mode,
      difficulty,
      iconPack,
      cards,
      hintsLeft,
      moves,
      streak,
      elapsedSeconds,
      localOwners,
      localTurn,
      p1Score,
      p2Score,
    }),
  });

  useEffect(() => {
    if (won) clearSavedSession('memory');
  }, [won]);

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

  const cellGap = cfg.cols >= 6 ? 6 : 8;
  const maxBoardW = Math.max(180, boardSize.width - 24);
  const maxBoardH = Math.max(180, boardSize.height - 24);
  const cellSide = Math.max(
    40,
    Math.min(
      110,
      Math.floor(Math.min((maxBoardW - (cfg.cols - 1) * cellGap) / cfg.cols, (maxBoardH - (cfg.rows - 1) * cellGap) / cfg.rows)),
    ),
  );
  const gridW = cellSide * cfg.cols + (cfg.cols - 1) * cellGap;

  return (
    <main className="mx-auto flex h-full min-h-0 w-full max-w-4xl flex-col gap-1.5 overflow-hidden px-2 py-1.5 sm:gap-2 sm:px-4 sm:py-2">
      <section className="shrink-0 rounded-2xl border border-emerald-200 bg-white/95 p-2 shadow-sm sm:p-2.5">
        <div className="flex flex-wrap items-center justify-between gap-1.5">
          <div className="flex flex-wrap items-center gap-1">
            <button
              type="button"
              onClick={() => startGame(difficulty, iconPack, startPeek, 'solo')}
              className={`inline-flex items-center gap-1 rounded-xl border-2 px-2 py-1 text-[11px] font-extrabold transition sm:px-2.5 sm:text-xs ${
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
              className={`inline-flex items-center gap-1 rounded-xl border-2 px-2 py-1 text-[11px] font-extrabold transition sm:px-2.5 sm:text-xs ${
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
              className={`inline-flex items-center gap-1 rounded-xl border-2 px-2 py-1 text-[11px] font-extrabold transition sm:px-2.5 sm:text-xs ${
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
            <div className="flex items-center gap-1 text-[11px] font-bold text-emerald-800 sm:text-xs">
              <Trophy className="h-3.5 w-3.5 text-amber-500" />
              <span>
                {best.bestMoves !== null
                  ? zh ? `最少 ${best.bestMoves} 步` : `Best ${best.bestMoves} moves`
                  : zh ? '尚無紀錄' : 'No record'}
              </span>
            </div>
          ) : null}
        </div>

        {offlineWarn ? (
          <div className="mt-1.5 rounded-xl border border-amber-200 bg-amber-50 px-2.5 py-1 text-[11px] font-bold text-amber-900">
            {zh
              ? '目前為離線狀態，無法使用線上雙人對戰；仍可離線玩單人與本機雙人模式！'
              : 'You are offline. Online 2P requires an internet connection — Solo and Local 2P work offline.'}
          </div>
        ) : null}

        {!onlineOpen ? (
          <>
            <div className="mt-1.5 flex flex-wrap items-center gap-1 border-t border-slate-100 pt-1.5">
              {(['easy', 'normal', 'hard'] as MemoryDifficulty[]).map((d) => (
                <button
                  key={d}
                  type="button"
                  onClick={() => startGame(d, iconPack, startPeek, mode)}
                  className={`rounded-lg px-2 py-0.5 text-[11px] font-extrabold transition sm:px-2.5 sm:py-1 sm:text-xs ${
                    difficulty === d
                      ? 'bg-emerald-500 text-white'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                  }`}
                >
                  {diffLabel(d)} ({MEMORY_CONFIGS[d].rows}×{MEMORY_CONFIGS[d].cols})
                </button>
              ))}

              <label className="inline-flex items-center gap-1 rounded-lg border border-emerald-200 bg-emerald-50 px-1.5 py-0.5 text-[11px] font-bold text-emerald-900 sm:text-xs">
                <Palette className="h-3 w-3 text-emerald-600" />
                <select
                  value={iconPack}
                  onChange={(e) => setIconPack(e.target.value as IconPackId)}
                  aria-label={zh ? '圖案主題' : 'Icon Theme'}
                  className="bg-transparent text-[11px] font-bold text-emerald-900 outline-none sm:text-xs"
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
                className={`inline-flex items-center gap-1 rounded-lg border px-1.5 py-0.5 text-[11px] font-bold transition sm:text-xs ${
                  startPeek
                    ? 'border-amber-300 bg-amber-50 text-amber-900'
                    : 'border-slate-200 bg-slate-50 text-slate-500'
                }`}
              >
                <Eye className="h-3 w-3" />
                {zh ? '開局速記' : 'Peek'}
              </button>
            </div>

            {mode === 'local2p' ? (
              <div className="mt-1.5 grid grid-cols-2 gap-1.5 border-t border-slate-100 pt-1.5 text-[11px] font-black sm:text-xs">
                <div
                  className={`flex items-center justify-between rounded-xl border-2 px-2.5 py-1 ${
                    !won && localTurn === 1
                      ? 'border-sky-500 bg-sky-50 text-sky-900'
                      : 'border-slate-200 bg-slate-50 text-slate-600'
                  }`}
                >
                  <span>P1 ({zh ? '藍方' : 'Blue'})</span>
                  <span data-testid="memory-p1-score" className="tabular-nums">{p1Score}</span>
                </div>
                <div
                  className={`flex items-center justify-between rounded-xl border-2 px-2.5 py-1 ${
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

            <div className="mt-1.5 flex flex-wrap items-center justify-between gap-1.5 border-t border-slate-100 pt-1.5">
              <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-bold text-slate-700 sm:text-xs">
                {mode === 'local2p' ? (
                  <span
                    data-testid="memory-turn"
                    className={`rounded-lg px-2 py-0.5 font-extrabold ${
                      localTurn === 1 ? 'bg-sky-100 text-sky-800' : 'bg-rose-100 text-rose-800'
                    }`}
                  >
                    {won
                      ? zh ? '對局結束' : 'Match Over'
                      : zh ? `輪到 P${localTurn}` : `P${localTurn} Turn`}
                  </span>
                ) : (
                  <>
                    <span className="rounded-lg bg-slate-100 px-2 py-0.5">
                      {zh ? '步數' : 'Moves'}: <strong data-testid="memory-moves">{moves}</strong>
                    </span>
                    <span className="rounded-lg bg-sky-50 px-2 py-0.5 text-sky-800 tabular-nums">
                      {Math.floor(elapsedSeconds / 60)}:{String(elapsedSeconds % 60).padStart(2, '0')}
                    </span>
                  </>
                )}
                <span className="rounded-lg bg-emerald-50 px-2 py-0.5 text-emerald-800">
                  {zh ? '剩' : 'Left'}: <strong>{pairsLeft}</strong>
                </span>
                {peeking ? (
                  <span className="animate-pulse rounded-lg bg-amber-100 px-2 py-0.5 text-amber-900">
                    {zh ? '速記中…' : 'Memorize!'}
                  </span>
                ) : null}
              </div>

              <div className="flex items-center gap-1">
                {mode === 'solo' ? (
                  <button
                    type="button"
                    onClick={handleHint}
                    disabled={won || peeking || hintsLeft <= 0}
                    className="inline-flex items-center gap-1 rounded-lg border border-amber-300 bg-amber-50 px-2 py-1 text-[11px] font-extrabold text-amber-900 transition-colors hover:bg-amber-100 active:brightness-95 disabled:opacity-45 sm:text-xs"
                  >
                    <Lightbulb className="h-3.5 w-3.5" />
                    {zh ? '提示' : 'Hint'} ({hintsLeft})
                  </button>
                ) : null}
                <button
                  type="button"
                  onClick={() => startGame(difficulty, iconPack, startPeek, mode)}
                  className="inline-flex items-center gap-1 rounded-lg border border-sky-200 bg-sky-50 px-2 py-1 text-[11px] font-extrabold text-sky-800 transition-colors hover:bg-sky-100 active:brightness-95 sm:text-xs"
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
        <div className="flex min-h-0 flex-1 flex-col overflow-y-auto">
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
        </div>
      ) : (
        <div ref={boardSize.ref} className="relative flex min-h-0 w-full flex-1 items-center justify-center overflow-hidden">
          {bonusToast ? (
            <div className="animate-toast-in pointer-events-none absolute left-1/2 top-2 z-30 whitespace-nowrap rounded-full bg-amber-500 px-3.5 py-1 text-xs font-black text-slate-950 shadow-lg">
              {bonusToast}
            </div>
          ) : null}

          {/* Card Grid */}
          <div className="rounded-3xl border-2 border-emerald-200 bg-gradient-to-b from-emerald-50/90 to-teal-50/80 p-2 shadow-inner sm:p-3">
            <div
              className="grid"
              style={{
                width: gridW,
                gap: cellGap,
                gridTemplateColumns: `repeat(${cfg.cols}, ${cellSide}px)`,
              }}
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
                    style={{
                      width: cellSide,
                      height: cellSide,
                      ...(isFaceUp
                        ? {
                            backgroundColor: iconDef.tileBg,
                            borderColor: isHinted
                              ? '#f59e0b'
                              : owner === 1
                                ? '#0284c7'
                                : owner === 2
                                  ? '#e11d48'
                                  : iconDef.frameAccent,
                          }
                        : undefined),
                    }}
                    className={[
                      'relative flex items-center justify-center rounded-2xl border-2 p-1.5 transition-[box-shadow,filter,border-color,background-color] duration-150 sm:p-2',
                      isFaceUp
                        ? card.matched
                          ? owner === 1
                            ? 'opacity-90 shadow-[0_0_0_2px_rgba(56,189,248,0.8)]'
                            : owner === 2
                              ? 'opacity-90 shadow-[0_0_0_2px_rgba(251,113,133,0.8)]'
                              : 'opacity-85 shadow-[0_0_0_2px_rgba(52,211,153,0.75)]'
                          : isHinted
                            ? 'animate-tile-hint'
                            : 'shadow-sm'
                        : 'border-emerald-700 bg-gradient-to-br from-emerald-500 to-teal-600 text-white shadow hover:brightness-105 active:brightness-95',
                    ].join(' ')}
                  >
                    {isFaceUp ? (
                      <>
                        <TileCornerMark kind={iconDef.cornerMark} color={iconDef.frameAccent} />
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
                      <span className="text-xl font-black text-emerald-100 sm:text-2xl">?</span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {won ? (
            <div className="absolute inset-0 z-30 flex items-center justify-center p-4">
              <div className="flex flex-wrap items-center justify-center gap-3 rounded-2xl border-2 border-amber-300 bg-amber-50/95 px-5 py-3 shadow-xl backdrop-blur-sm">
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
                  className="rounded-xl border-2 border-emerald-700 bg-emerald-500 px-4 py-1.5 text-sm font-extrabold text-white active:brightness-95"
                >
                  {zh ? '再玩一局' : 'Play Again'}
                </button>
              </div>
            </div>
          ) : null}
        </div>
      )}
    </main>
  );
}
export default MemoryGame;

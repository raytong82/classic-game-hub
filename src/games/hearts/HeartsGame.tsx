import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import confetti from 'canvas-confetti';
import {
  ArrowLeftRight,
  Heart,
  HelpCircle,
  Lightbulb,
  Palette,
  RotateCcw,
  Send,
  Sparkles,
  Trophy,
} from 'lucide-react';
import {
  playGameOver,
  playHint,
  playMatch,
  playMismatch,
  playSelect,
  playStageClear,
  unlockAudio,
} from '../../platform/audio';
import { PlayingCard } from '../../platform/cards/PlayingCard';
import type { PlayingCardData } from '../../platform/cards/deck';
import { useContainerSize } from '../../platform/layout/useContainerSize';
import type { GameShellProps } from '../../platform/types';
import {
  ALL_SEATS,
  applyPassCards,
  chooseAiHeartsPlay,
  dealHeartsHands,
  evaluateTrick,
  findHeartsWinner,
  findTwoOfClubsOwner,
  getLegalHeartsPlays,
  getPassDirection,
  scoreHeartsRound,
  selectAiPassCards,
  type HeartsDifficulty,
  type HeartsTargetScore,
  type PassDirection,
  type Seat,
  type TrickPlay,
} from './engine/hearts';
import {
  clearHeartsRecords,
  readHeartsRecords,
  recordHeartsGame,
  type HeartsRecords,
} from './storage/records';

type Phase = 'passing' | 'playing' | 'trick_end' | 'round_end' | 'game_over';

const SEAT_LABELS: Record<Seat, { zh: string; en: string }> = {
  0: { zh: '你 (南)', en: 'You (S)' },
  1: { zh: '阿西 (西)', en: 'West AI' },
  2: { zh: '阿北 (北)', en: 'North AI' },
  3: { zh: '阿東 (東)', en: 'East AI' },
};

function passDirLabel(dir: PassDirection, zh: boolean): string {
  if (dir === 'left') return zh ? '向左傳給阿西' : 'Pass Left (West)';
  if (dir === 'right') return zh ? '向右傳給阿東' : 'Pass Right (East)';
  if (dir === 'across') return zh ? '對家傳給阿北' : 'Pass Across (North)';
  return zh ? '本局不傳牌' : 'Keep (No Pass)';
}

import { clearSavedSession, readSavedSession, useGameSessionSave } from '../../platform/sessionSave';

interface SavedHearts {
  targetScore: HeartsTargetScore;
  difficulty: HeartsDifficulty;
  round: number;
  hands: PlayingCardData[][];
  phase: Phase;
  passDir: PassDirection;
  trick: TrickPlay[];
  tricksCompleted: number;
  turn: Seat;
  heartsBroken: boolean;
  roundPoints: [number, number, number, number];
  totalScores: [number, number, number, number];
  playerMoonShots: number;
}

export function HeartsGame({ language, muted }: GameShellProps) {
  const zh = language === 'zhTW';
  const [saved] = useState<SavedHearts | null>(() => readSavedSession<SavedHearts>('hearts'));
  const [targetScore, setTargetScore] = useState<HeartsTargetScore>(() => saved?.targetScore ?? 50);
  const [difficulty, setDifficulty] = useState<HeartsDifficulty>(() => saved?.difficulty ?? 'normal');
  const [fourColor, setFourColor] = useState<boolean>(false);
  const [showRecords, setShowRecords] = useState<boolean>(false);
  const [confirmClear, setConfirmClear] = useState<boolean>(false);

  const [round, setRound] = useState<number>(() => saved?.round ?? 1);
  const [hands, setHands] = useState<PlayingCardData[][]>(() => saved?.hands ?? dealHeartsHands());
  const [phase, setPhase] = useState<Phase>(() => saved?.phase ?? 'passing');
  const [passDir, setPassDir] = useState<PassDirection>(() => saved?.passDir ?? getPassDirection(1));
  const [selectedPassIds, setSelectedPassIds] = useState<string[]>([]);
  const [receivedIds, setReceivedIds] = useState<string[]>([]);

  const [trick, setTrick] = useState<TrickPlay[]>(() => saved?.trick ?? []);
  const [tricksCompleted, setTricksCompleted] = useState<number>(() => saved?.tricksCompleted ?? 0);
  const [turn, setTurn] = useState<Seat>(() => saved?.turn ?? 0);
  const [heartsBroken, setHeartsBroken] = useState<boolean>(() => saved?.heartsBroken ?? false);
  const [roundPoints, setRoundPoints] = useState<[number, number, number, number]>(() => saved?.roundPoints ?? [0, 0, 0, 0]);
  const [totalScores, setTotalScores] = useState<[number, number, number, number]>(() => saved?.totalScores ?? [0, 0, 0, 0]);
  const [playerMoonShots, setPlayerMoonShots] = useState<number>(() => saved?.playerMoonShots ?? 0);
  const [lastRoundDeltas, setLastRoundDeltas] = useState<[number, number, number, number] | null>(null);
  const [moonShooter, setMoonShooter] = useState<Seat | null>(null);
  const [trickWinner, setTrickWinner] = useState<Seat | null>(null);

  useGameSessionSave<SavedHearts>({
    gameId: 'hearts',
    canSave: phase !== 'game_over' && (round > 1 || phase !== 'passing' || tricksCompleted > 0 || trick.length > 0),
    getSnapshot: () => ({
      targetScore,
      difficulty,
      round,
      hands,
      phase,
      passDir,
      trick,
      tricksCompleted,
      turn,
      heartsBroken,
      roundPoints,
      totalScores,
      playerMoonShots,
    }),
  });

  useEffect(() => {
    if (phase === 'game_over') clearSavedSession('hearts');
  }, [phase]);

  const [hintIds, setHintIds] = useState<string[]>([]);
  const [toast, setToast] = useState<string | null>(null);
  const [showRules, setShowRules] = useState<boolean>(false);
  const [records, setRecords] = useState<HeartsRecords>(() => readHeartsRecords());
  const handSize = useContainerSize<HTMLDivElement>(340, 96);

  const timersRef = useRef<number[]>([]);
  const toastTimerRef = useRef<number | null>(null);

  const clearAllTimers = useCallback(() => {
    for (const id of timersRef.current) window.clearTimeout(id);
    timersRef.current = [];
  }, []);

  const schedule = useCallback((fn: () => void, ms: number) => {
    const id = window.setTimeout(() => {
      timersRef.current = timersRef.current.filter((x) => x !== id);
      fn();
    }, ms);
    timersRef.current.push(id);
  }, []);

  const showToast = useCallback((msg: string, ms: number = 2200) => {
    setToast(msg);
    if (toastTimerRef.current !== null) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(null), ms);
  }, []);

  useEffect(() => {
    return () => {
      clearAllTimers();
      if (toastTimerRef.current !== null) window.clearTimeout(toastTimerRef.current);
    };
  }, [clearAllTimers]);

  const startRound = useCallback(
    (roundNum: number, resetMatch: boolean, nextTarget?: HeartsTargetScore, nextDiff?: HeartsDifficulty) => {
      clearAllTimers();
      const dealt = dealHeartsHands();
      const dir = getPassDirection(roundNum);
      if (resetMatch) {
        setTotalScores([0, 0, 0, 0]);
        setPlayerMoonShots(0);
        if (nextTarget !== undefined) setTargetScore(nextTarget);
        if (nextDiff !== undefined) setDifficulty(nextDiff);
      }
      setRound(roundNum);
      setHands(dealt);
      setPassDir(dir);
      setSelectedPassIds([]);
      setReceivedIds([]);
      setTrick([]);
      setTricksCompleted(0);
      setHeartsBroken(false);
      setRoundPoints([0, 0, 0, 0]);
      setLastRoundDeltas(null);
      setMoonShooter(null);
      setTrickWinner(null);
      setHintIds([]);
      setToast(null);
      if (dir === 'none') {
        const leader = findTwoOfClubsOwner(dealt);
        setTurn(leader);
        setPhase('playing');
        showToast(zh ? '本局免傳牌，持有 2♣ 者先出' : 'No pass this round — 2♣ leads', 2200);
      } else {
        setTurn(0);
        setPhase('passing');
      }
    },
    [clearAllTimers, showToast, zh],
  );

  const isFirstTrick = tricksCompleted === 0;
  const playerLegalIds = useMemo(() => {
    if (phase !== 'playing' || turn !== 0) return new Set<string>();
    return new Set(getLegalHeartsPlays(hands[0], trick, heartsBroken, isFirstTrick).map((c) => c.id));
  }, [phase, turn, hands, trick, heartsBroken, isFirstTrick]);

  const finalizeRound = useCallback(
    (finalRoundPts: [number, number, number, number], prevTotals: [number, number, number, number], prevMoons: number) => {
      const scored = scoreHeartsRound(finalRoundPts);
      const nextTotals: [number, number, number, number] = [
        prevTotals[0] + scored.deltas[0],
        prevTotals[1] + scored.deltas[1],
        prevTotals[2] + scored.deltas[2],
        prevTotals[3] + scored.deltas[3],
      ];
      const nextMoons = prevMoons + (scored.moonShooter === 0 ? 1 : 0);

      setLastRoundDeltas(scored.deltas);
      setMoonShooter(scored.moonShooter);
      setTotalScores(nextTotals);
      setPlayerMoonShots(nextMoons);

      if (scored.moonShooter !== null) {
        const who = zh ? SEAT_LABELS[scored.moonShooter].zh : SEAT_LABELS[scored.moonShooter].en;
        showToast(zh ? `🌙 ${who} 豬羊變色！其他人 +26 分！` : `🌙 ${who} shot the moon! Others +26!`, 3500);
        if (scored.moonShooter === 0) {
          try {
            void confetti({ particleCount: 110, spread: 80, origin: { y: 0.55 } });
          } catch {}
        }
      }

      if (nextTotals.some((s) => s >= targetScore)) {
        const winner = findHeartsWinner(nextTotals);
        const won = winner === 0;
        setRecords(recordHeartsGame({ won, score: nextTotals[0], moonShots: nextMoons }));
        setPhase('game_over');
        if (won) {
          playStageClear(muted);
          try {
            void confetti({ particleCount: 120, spread: 75, origin: { y: 0.6 } });
          } catch {}
        } else {
          playGameOver(muted);
        }
      } else {
        setPhase('round_end');
      }
    },
    [muted, showToast, targetScore, zh],
  );

  const playCardFromSeat = useCallback(
    (seat: Seat, cardId: string) => {
      const card = hands[seat].find((c) => c.id === cardId);
      if (!card) return;

      const nextHands = hands.map((h, idx) => (idx === seat ? h.filter((c) => c.id !== cardId) : h));
      const nextTrick = [...trick, { seat, card }];
      const brokeNow = !heartsBroken && card.suit === 'hearts';
      if (brokeNow) {
        setHeartsBroken(true);
        showToast(zh ? '紅心已破！現在可以主動出紅心' : 'Hearts broken!', 1800);
      }

      setHands(nextHands);
      setTrick(nextTrick);
      setHintIds([]);
      setReceivedIds([]);

      if (seat === 0) {
        playSelect(muted);
      }

      if (nextTrick.length < 4) {
        setTurn(((seat + 1) % 4) as Seat);
        return;
      }

      const result = evaluateTrick(nextTrick);
      setTrickWinner(result.winner);
      setPhase('trick_end');

      const nextRoundPts: [number, number, number, number] = [...roundPoints] as [number, number, number, number];
      nextRoundPts[result.winner] += result.points;
      setRoundPoints(nextRoundPts);

      if (result.containsQueenSpades) {
        const who = zh ? SEAT_LABELS[result.winner].zh : SEAT_LABELS[result.winner].en;
        showToast(zh ? `${who} 吃到 ♠Q (+13)！` : `${who} took Q♠ (+13)!`, 1900);
        if (result.winner === 0) playMismatch(muted);
      } else if (result.points > 0 && result.winner === 0) {
        playMismatch(muted);
      } else if (result.winner === 0) {
        playMatch(1, muted);
      }

      const nextDone = tricksCompleted + 1;
      schedule(() => {
        setTrick([]);
        setTrickWinner(null);
        setTricksCompleted(nextDone);
        if (nextDone >= 13) {
          finalizeRound(nextRoundPts, totalScores, playerMoonShots);
        } else {
          setTurn(result.winner);
          setPhase('playing');
        }
      }, 950);
    },
    [
      finalizeRound,
      hands,
      heartsBroken,
      muted,
      playerMoonShots,
      roundPoints,
      schedule,
      showToast,
      totalScores,
      trick,
      tricksCompleted,
      zh,
    ],
  );

  // Trigger AI plays automatically when it's an AI seat's turn
  useEffect(() => {
    if (phase !== 'playing' || turn === 0) return;
    if (hands[turn].length === 0) return;
    const id = window.setTimeout(() => {
      const chosen = chooseAiHeartsPlay(hands[turn], trick, heartsBroken, isFirstTrick, difficulty);
      playCardFromSeat(turn, chosen.id);
    }, 420);
    return () => window.clearTimeout(id);
  }, [difficulty, hands, heartsBroken, isFirstTrick, phase, playCardFromSeat, trick, turn]);

  const handleTogglePassCard = (card: PlayingCardData) => {
    unlockAudio();
    setHintIds([]);
    setSelectedPassIds((prev) => {
      if (prev.includes(card.id)) {
        playSelect(muted);
        return prev.filter((id) => id !== card.id);
      }
      if (prev.length >= 3) {
        playMismatch(muted);
        return prev;
      }
      playSelect(muted);
      return [...prev, card.id];
    });
  };

  const handleConfirmPass = () => {
    if (phase !== 'passing' || selectedPassIds.length !== 3) return;
    unlockAudio();
    const selections: Record<Seat, string[]> = {
      0: selectedPassIds,
      1: selectAiPassCards(hands[1], difficulty).map((c) => c.id),
      2: selectAiPassCards(hands[2], difficulty).map((c) => c.id),
      3: selectAiPassCards(hands[3], difficulty).map((c) => c.id),
    };
    const { hands: nextHands, receivedBySeat } = applyPassCards(hands, selections, passDir);
    const leader = findTwoOfClubsOwner(nextHands);
    setHands(nextHands);
    setSelectedPassIds([]);
    setReceivedIds(receivedBySeat[0].map((c) => c.id));
    setHintIds([]);
    setTurn(leader);
    setPhase('playing');
    playMatch(2, muted);
    showToast(
      zh
        ? `傳牌完成！持有 2♣ 的 ${SEAT_LABELS[leader].zh} 先出`
        : `Pass complete! ${SEAT_LABELS[leader].en} leads 2♣`,
      2200,
    );
  };

  const handlePlayerCardClick = (card: PlayingCardData) => {
    unlockAudio();
    if (phase === 'passing') {
      handleTogglePassCard(card);
      return;
    }
    if (phase !== 'playing' || turn !== 0) return;
    if (!playerLegalIds.has(card.id)) {
      playMismatch(muted);
      showToast(
        isFirstTrick && trick.length === 0
          ? zh
            ? '首輪必須先出梅花 2 (2♣)'
            : 'Must lead 2♣ on first trick'
          : trick.length === 0 && !heartsBroken
            ? zh
              ? '紅心尚未破牌，不能主動出紅心'
              : 'Hearts not broken yet'
            : zh
              ? '請依規定跟出同花色（首輪不可墊分牌）'
              : 'Must follow lead suit (no points on trick 1)',
        2000,
      );
      return;
    }
    playCardFromSeat(0, card.id);
  };

  const handleHint = () => {
    unlockAudio();
    if (phase === 'passing') {
      const rec = selectAiPassCards(hands[0], 'normal').map((c) => c.id);
      setHintIds(rec);
      playHint(muted);
      showToast(zh ? '已標示建議傳出的 3 張牌' : 'Highlighted 3 suggested pass cards', 1800);
      return;
    }
    if (phase === 'playing' && turn === 0) {
      const rec = chooseAiHeartsPlay(hands[0], trick, heartsBroken, isFirstTrick, 'normal');
      setHintIds([rec.id]);
      playHint(muted);
    }
  };

  const trickBySeat = useMemo(() => {
    const map: Partial<Record<Seat, PlayingCardData>> = {};
    for (const p of trick) map[p.seat] = p.card;
    return map;
  }, [trick]);

  const gameWinner = phase === 'game_over' ? findHeartsWinner(totalScores) : null;
  const handCount = hands[0].length;
  const handAvailW = Math.max(260, handSize.width - 12);
  const handCardW = Math.min(64, Math.max(38, Math.floor(handAvailW / Math.max(6, Math.min(handCount || 1, 9)))));
  const handCardH = Math.min(90, Math.round(handCardW * 1.4));
  const handStep = handCount > 1 ? Math.min(handCardW + 4, (handAvailW - handCardW) / (handCount - 1)) : handCardW;
  const handMarginLeft = Math.min(4, Math.floor(handStep - handCardW));

  return (
    <main className="mx-auto flex h-full w-full max-w-5xl flex-col gap-1.5 overflow-hidden px-1.5 py-1.5 sm:gap-2 sm:px-4 sm:py-2">
      {/* Compact Combined Controls + Status Bar */}
      <section className="shrink-0 rounded-2xl border border-emerald-200/80 bg-white/95 px-2.5 py-1.5 shadow-sm sm:px-3 sm:py-2">
        <div className="flex flex-wrap items-center justify-between gap-1.5">
          <div className="flex flex-wrap items-center gap-1">
            {([50, 100] as HeartsTargetScore[]).map((pts) => (
              <button
                key={pts}
                type="button"
                onClick={() => startRound(1, true, pts, difficulty)}
                className={`rounded-lg px-2 py-0.5 text-[11px] font-extrabold transition sm:text-xs ${
                  targetScore === pts
                    ? 'bg-emerald-600 text-white shadow-sm'
                    : 'bg-slate-100 text-slate-700 hover:bg-emerald-50'
                }`}
              >
                {pts}
              </button>
            ))}
            {(['easy', 'normal'] as HeartsDifficulty[]).map((diff) => (
              <button
                key={diff}
                type="button"
                onClick={() => startRound(1, true, targetScore, diff)}
                className={`rounded-lg px-2 py-0.5 text-[11px] font-extrabold transition sm:text-xs ${
                  difficulty === diff
                    ? 'bg-amber-500 text-white shadow-sm'
                    : 'bg-slate-100 text-slate-700 hover:bg-amber-50'
                }`}
              >
                {diff === 'easy' ? (zh ? '簡單' : 'Easy') : zh ? '普通' : 'Norm'}
              </button>
            ))}
            <button
              type="button"
              onClick={() => setFourColor((v) => !v)}
              aria-pressed={fourColor}
              className={`inline-flex items-center gap-1 rounded-lg px-2 py-0.5 text-[11px] font-extrabold transition sm:text-xs ${
                fourColor ? 'bg-indigo-600 text-white' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
            >
              <Palette className="h-3 w-3" />
              {zh ? '四色' : '4C'}
            </button>
          </div>

          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={handleHint}
              disabled={!(phase === 'passing' || (phase === 'playing' && turn === 0))}
              className="inline-flex items-center gap-1 rounded-lg bg-amber-100 px-2 py-0.5 text-[11px] font-extrabold text-amber-900 hover:bg-amber-200 disabled:opacity-45 sm:text-xs"
            >
              <Lightbulb className="h-3 w-3" />
              {zh ? '提示' : 'Hint'}
            </button>
            <button
              type="button"
              onClick={() => setShowRules((v) => !v)}
              aria-label={zh ? '規則' : 'Rules'}
              className="inline-flex items-center rounded-lg bg-slate-100 px-1.5 py-0.5 text-[11px] font-extrabold text-slate-700 hover:bg-slate-200 sm:text-xs"
            >
              <HelpCircle className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setShowRecords(true)}
              className="inline-flex items-center gap-1 rounded-lg bg-sky-100 px-2 py-0.5 text-[11px] font-extrabold text-sky-900 hover:bg-sky-200 sm:text-xs"
            >
              <Trophy className="h-3 w-3" />
              <span className="hidden sm:inline">{zh ? '紀錄' : 'Stats'}</span>
            </button>
            <button
              type="button"
              onClick={() => startRound(1, true)}
              className="inline-flex items-center gap-1 rounded-lg bg-slate-800 px-2 py-0.5 text-[11px] font-extrabold text-white hover:bg-slate-700 sm:text-xs"
            >
              <RotateCcw className="h-3 w-3" />
              {zh ? '新局' : 'New'}
            </button>
          </div>
        </div>

        <div className="mt-1 flex flex-wrap items-center justify-between gap-1.5 border-t border-slate-100 pt-1 text-[11px] font-extrabold text-emerald-950">
          <div className="flex items-center gap-1.5">
            <span className="rounded bg-emerald-50 px-1.5 py-0.5 text-emerald-800">
              {zh ? `第 ${round} 局` : `R${round}`}
            </span>
            <span className="inline-flex items-center gap-1 rounded bg-slate-100 px-1.5 py-0.5 text-slate-700">
              <ArrowLeftRight className="h-3 w-3 text-emerald-600" />
              {passDirLabel(passDir, zh)}
            </span>
            <span
              className={`inline-flex items-center gap-0.5 rounded px-1.5 py-0.5 ${
                heartsBroken ? 'bg-rose-100 text-rose-800' : 'bg-slate-100 text-slate-500'
              }`}
            >
              <Heart className={`h-3 w-3 ${heartsBroken ? 'fill-rose-500 text-rose-600' : ''}`} />
              {heartsBroken ? (zh ? '已破心' : 'Broken') : zh ? '未破' : 'Unbrk'}
            </span>
          </div>
          <span className="text-slate-600">{zh ? `目標 ${targetScore}（低分勝）` : `Goal ${targetScore} (Low)`}</span>
        </div>
      </section>

      {/* Green Felt Table */}
      <section className="relative flex min-h-0 flex-1 flex-col justify-between overflow-hidden rounded-2xl border-[3px] border-emerald-900 bg-gradient-to-b from-emerald-700 via-emerald-800 to-teal-900 p-2 text-white shadow-xl sm:rounded-3xl sm:p-3">
        {toast ? (
          <div
            role="status"
            className="animate-toast-in pointer-events-none absolute left-1/2 top-2 z-30 max-w-[92%] whitespace-nowrap rounded-full bg-slate-900/90 px-3.5 py-1 text-center text-xs font-extrabold text-amber-200 shadow-lg ring-1 ring-amber-300/40"
          >
            {toast}
          </div>
        ) : null}

        {showRules ? (
          <div className="absolute inset-x-3 top-2 z-30 mx-auto max-w-md rounded-2xl border border-emerald-200 bg-white p-3 text-xs font-semibold text-slate-700 shadow-xl">
            <div className="flex items-center justify-between gap-2">
              <strong className="text-emerald-900">{zh ? '紅心大戰規則' : 'Hearts Rules'}</strong>
              <button
                type="button"
                onClick={() => setShowRules(false)}
                className="rounded-lg bg-slate-100 px-2 py-0.5 text-[11px] font-bold text-slate-700"
              >
                {zh ? '關閉' : 'Close'}
              </button>
            </div>
            <p className="mt-1.5 leading-relaxed">
              {zh
                ? '避開紅心 (♥ 每張 1 分) 與黑桃 Q (♠Q = 13 分)；若獨攬全部 26 分則「豬羊變色」反讓其他三人各 +26 分！'
                : 'Avoid Hearts (1 pt each) and Q♠ (13 pts). Take all 26 pts to Shoot the Moon (+26 to everyone else)!'}
            </p>
          </div>
        ) : null}

        {/* North AI Seat */}
        <div className="flex shrink-0 flex-col items-center">
          <SeatBadge
            seat={2}
            zh={zh}
            active={phase === 'playing' && turn === 2}
            wonTrick={trickWinner === 2}
            roundPts={roundPoints[2]}
            totalPts={totalScores[2]}
            cardsLeft={hands[2].length}
          />
        </div>

        {/* Middle Row: West AI — Trick Arena — East AI */}
        <div className="my-1 grid min-h-0 flex-1 grid-cols-[minmax(76px,1fr)_minmax(136px,220px)_minmax(76px,1fr)] items-center gap-1.5 sm:grid-cols-[1fr_240px_1fr] sm:gap-4">
          <div className="flex justify-start sm:justify-center">
            <SeatBadge
              seat={1}
              zh={zh}
              active={phase === 'playing' && turn === 1}
              wonTrick={trickWinner === 1}
              roundPts={roundPoints[1]}
              totalPts={totalScores[1]}
              cardsLeft={hands[1].length}
            />
          </div>

          <div className="relative mx-auto flex h-full max-h-[196px] min-h-[132px] w-full max-w-[240px] items-center justify-center rounded-2xl border border-dashed border-emerald-300/45 bg-emerald-950/35 p-1.5">
            <div className="absolute left-1/2 top-1 h-[54px] w-[38px] -translate-x-1/2 sm:h-[72px] sm:w-[50px]">
              {trickBySeat[2] ? <PlayingCard card={trickBySeat[2]} zh={zh} fourColor={fourColor} compact /> : null}
            </div>
            <div className="absolute left-1 top-1/2 h-[54px] w-[38px] -translate-y-1/2 sm:left-3 sm:h-[72px] sm:w-[50px]">
              {trickBySeat[1] ? <PlayingCard card={trickBySeat[1]} zh={zh} fourColor={fourColor} compact /> : null}
            </div>
            <div className="absolute right-1 top-1/2 h-[54px] w-[38px] -translate-y-1/2 sm:right-3 sm:h-[72px] sm:w-[50px]">
              {trickBySeat[3] ? <PlayingCard card={trickBySeat[3]} zh={zh} fourColor={fourColor} compact /> : null}
            </div>
            <div className="absolute bottom-1 left-1/2 h-[54px] w-[38px] -translate-x-1/2 sm:h-[72px] sm:w-[50px]">
              {trickBySeat[0] ? <PlayingCard card={trickBySeat[0]} zh={zh} fourColor={fourColor} compact /> : null}
            </div>

            {phase === 'passing' ? (
              <div className="z-10 flex flex-col items-center gap-1.5 rounded-xl bg-emerald-950/90 px-2.5 py-2 text-center ring-1 ring-amber-300/50">
                <p className="text-[10px] font-extrabold text-amber-200 sm:text-[11px]">
                  {zh ? `選 3 張${passDirLabel(passDir, true)}` : 'Pick 3 to pass'}
                </p>
                <button
                  type="button"
                  onClick={handleConfirmPass}
                  disabled={selectedPassIds.length !== 3}
                  className="inline-flex items-center gap-1 rounded-lg bg-amber-400 px-2.5 py-1 text-[11px] font-black text-slate-950 shadow hover:bg-amber-300 disabled:opacity-40"
                >
                  <Send className="h-3 w-3" />
                  {zh ? `傳牌 (${selectedPassIds.length}/3)` : `Pass (${selectedPassIds.length}/3)`}
                </button>
              </div>
            ) : trick.length === 0 ? (
              <span className="text-[11px] font-bold text-emerald-200/70">
                {zh ? `第 ${tricksCompleted + 1}/13 墩` : `Trick ${tricksCompleted + 1}/13`}
              </span>
            ) : null}
          </div>

          <div className="flex justify-end sm:justify-center">
            <SeatBadge
              seat={3}
              zh={zh}
              active={phase === 'playing' && turn === 3}
              wonTrick={trickWinner === 3}
              roundPts={roundPoints[3]}
              totalPts={totalScores[3]}
              cardsLeft={hands[3].length}
            />
          </div>
        </div>

        {/* Player Seat Header + Single-Row Overlapping Fan Hand */}
        <div className="flex shrink-0 flex-col gap-1.5">
          <div className="flex items-center justify-between gap-2">
            <SeatBadge
              seat={0}
              zh={zh}
              active={phase === 'playing' && turn === 0}
              wonTrick={trickWinner === 0}
              roundPts={roundPoints[0]}
              totalPts={totalScores[0]}
              cardsLeft={hands[0].length}
            />
            <span className="truncate text-[11px] font-bold text-emerald-100/90">
              {phase === 'passing'
                ? zh
                  ? `點選 3 張 (${selectedPassIds.length}/3)`
                  : `Pick 3 (${selectedPassIds.length}/3)`
                : phase === 'playing' && turn === 0
                  ? zh
                    ? '輪到你出牌（亮色可出）'
                    : 'Your turn (lit = legal)'
                  : zh
                    ? '等待對手…'
                    : 'Waiting…'}
            </span>
          </div>

          <div
            ref={handSize.ref}
            className="flex items-center justify-center overflow-hidden rounded-2xl bg-emerald-950/35 px-1.5 py-2"
            style={{ minHeight: handCardH + 16 }}
          >
            {hands[0].map((card, i) => {
              const isSelected = selectedPassIds.includes(card.id);
              const isHinted = hintIds.includes(card.id);
              const isReceived = receivedIds.includes(card.id);
              const isIllegal = phase === 'playing' && turn === 0 && !playerLegalIds.has(card.id);
              return (
                <div
                  key={card.id}
                  style={{
                    width: handCardW,
                    height: handCardH,
                    marginLeft: i === 0 ? 0 : handMarginLeft,
                    zIndex: isSelected ? 25 : i + 1,
                    flexShrink: 0,
                  }}
                  className="relative"
                >
                  <PlayingCard
                    card={card}
                    zh={zh}
                    fourColor={fourColor}
                    selected={isSelected}
                    hinted={isHinted || isReceived}
                    dimmed={isIllegal}
                    compact
                    onClick={() => handlePlayerCardClick(card)}
                  />
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Round End / Game Over Modal */}
      {phase === 'round_end' || phase === 'game_over' ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-3xl border-2 border-emerald-200 bg-white p-6 shadow-2xl">
            <div className="flex items-center gap-2">
              {phase === 'game_over' ? (
                <Trophy className={`h-6 w-6 ${gameWinner === 0 ? 'text-amber-500' : 'text-slate-400'}`} />
              ) : (
                <Sparkles className="h-6 w-6 text-emerald-600" />
              )}
              <h3 className="text-xl font-black text-slate-900">
                {phase === 'game_over'
                  ? gameWinner === 0
                    ? zh
                      ? '恭喜奪冠！'
                      : 'You Won!'
                    : zh
                      ? `${SEAT_LABELS[gameWinner!].zh} 獲勝`
                      : `${SEAT_LABELS[gameWinner!].en} Won`
                  : zh
                    ? `第 ${round} 局結算`
                    : `Round ${round} Summary`}
              </h3>
            </div>

            {moonShooter !== null ? (
              <p className="mt-2 rounded-xl bg-amber-50 px-3 py-1.5 text-xs font-extrabold text-amber-800 ring-1 ring-amber-200">
                {zh
                  ? `🌙 ${SEAT_LABELS[moonShooter].zh} 達成豬羊變色！獨得 0 分，其餘各 +26 分！`
                  : `🌙 ${SEAT_LABELS[moonShooter].en} shot the moon! Others +26!`}
              </p>
            ) : null}

            <table className="mt-4 w-full text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-xs font-bold text-slate-500">
                  <th className="py-1.5">{zh ? '玩家' : 'Player'}</th>
                  <th className="py-1.5 text-right">{zh ? '本局' : 'Round'}</th>
                  <th className="py-1.5 text-right">{zh ? '總分' : 'Total'}</th>
                </tr>
              </thead>
              <tbody>
                {ALL_SEATS.map((seat) => (
                  <tr
                    key={seat}
                    className={`border-b border-slate-100 last:border-0 ${
                      seat === 0 ? 'font-black text-emerald-800' : 'font-semibold text-slate-700'
                    }`}
                  >
                    <td className="py-2">{zh ? SEAT_LABELS[seat].zh : SEAT_LABELS[seat].en}</td>
                    <td className="py-2 text-right">+{lastRoundDeltas?.[seat] ?? 0}</td>
                    <td className="py-2 text-right">{totalScores[seat]}</td>
                  </tr>
                ))}
              </tbody>
            </table>

            <div className="mt-5 flex justify-end gap-2">
              {phase === 'round_end' ? (
                <button
                  type="button"
                  onClick={() => startRound(round + 1, false)}
                  className="rounded-xl border-2 border-emerald-700 bg-emerald-500 px-5 py-2 text-sm font-black text-white transition hover:bg-emerald-400"
                >
                  {zh ? '進入下一局' : 'Next Round'}
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => startRound(1, true)}
                  className="rounded-xl border-2 border-sky-700 bg-sky-500 px-5 py-2 text-sm font-black text-white transition hover:bg-sky-400"
                >
                  {zh ? '再玩一局' : 'Play Again'}
                </button>
              )}
            </div>
          </div>
        </div>
      ) : null}

      {/* Records Modal */}
      {showRecords ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-sm">
          <div className="w-full max-w-sm rounded-3xl border border-slate-200 bg-white p-6 shadow-2xl">
            <h3 className="text-lg font-black text-slate-900">{zh ? '紅心大戰紀錄' : 'Hearts Stats'}</h3>
            <dl className="mt-4 grid grid-cols-2 gap-3 text-center">
              <div className="rounded-2xl bg-emerald-50 p-3">
                <dt className="text-xs font-bold text-emerald-700">{zh ? '勝場 / 總局' : 'Wins / Played'}</dt>
                <dd className="mt-1 text-xl font-black text-emerald-950">
                  {records.wins} / {records.played}
                </dd>
              </div>
              <div className="rounded-2xl bg-amber-50 p-3">
                <dt className="text-xs font-bold text-amber-700">{zh ? '最低獲勝分' : 'Best Win Score'}</dt>
                <dd className="mt-1 text-xl font-black text-amber-950">
                  {records.bestWinningScore === null ? '—' : records.bestWinningScore}
                </dd>
              </div>
              <div className="col-span-2 rounded-2xl bg-indigo-50 p-3">
                <dt className="text-xs font-bold text-indigo-700">{zh ? '豬羊變色次數' : 'Moons Shot'}</dt>
                <dd className="mt-1 text-xl font-black text-indigo-950">{records.moonShots}</dd>
              </div>
            </dl>
            <div className="mt-5 flex items-center justify-between gap-2">
              {confirmClear ? (
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      setRecords(clearHeartsRecords());
                      setConfirmClear(false);
                    }}
                    className="rounded-xl bg-rose-600 px-3 py-1.5 text-xs font-bold text-white"
                  >
                    {zh ? '確認清除' : 'Confirm'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmClear(false)}
                    className="rounded-xl bg-slate-200 px-3 py-1.5 text-xs font-bold text-slate-700"
                  >
                    {zh ? '取消' : 'Cancel'}
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmClear(true)}
                  className="rounded-xl bg-rose-50 px-3 py-1.5 text-xs font-bold text-rose-700 hover:bg-rose-100"
                >
                  {zh ? '清除紀錄' : 'Reset'}
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  setShowRecords(false);
                  setConfirmClear(false);
                }}
                className="rounded-xl bg-slate-800 px-4 py-1.5 text-xs font-bold text-white"
              >
                {zh ? '關閉' : 'Close'}
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </main>
  );
}

function SeatBadge({
  seat,
  zh,
  active,
  wonTrick,
  roundPts,
  totalPts,
  cardsLeft,
}: {
  seat: Seat;
  zh: boolean;
  active: boolean;
  wonTrick: boolean;
  roundPts: number;
  totalPts: number;
  cardsLeft: number;
}) {
  return (
    <div
      className={`min-w-[82px] rounded-xl px-2 py-1.5 text-center transition sm:min-w-[116px] sm:px-2.5 ${
        wonTrick
          ? 'bg-amber-400 text-slate-950 shadow-lg ring-2 ring-white'
          : active
            ? 'bg-sky-500 text-white shadow-md ring-2 ring-amber-200'
            : 'bg-emerald-950/65 text-emerald-50 ring-1 ring-emerald-400/35'
      }`}
    >
      <div className="truncate text-[11px] font-black sm:text-xs">
        {zh ? SEAT_LABELS[seat].zh : SEAT_LABELS[seat].en}
      </div>
      <div className="mt-0.5 flex flex-wrap items-center justify-center gap-x-1 text-[10px] font-bold opacity-95 sm:gap-x-1.5 sm:text-[11px]">
        <span className="whitespace-nowrap" title={zh ? '本局失分' : 'Round pts'}>+{roundPts}</span>
        <span>·</span>
        <span className="whitespace-nowrap" title={zh ? '總分' : 'Total pts'}>{totalPts}</span>
        {seat !== 0 ? (
          <>
            <span>·</span>
            <span className="whitespace-nowrap">{zh ? `${cardsLeft}張` : `${cardsLeft}c`}</span>
          </>
        ) : null}
      </div>
    </div>
  );
}

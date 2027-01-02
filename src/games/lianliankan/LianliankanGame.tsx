import { Suspense, lazy, useCallback, useEffect, useRef, useState } from 'react';
import confetti from 'canvas-confetti';
import {
  playAutoShuffle,
  playBomb,
  playDeselect,
  playGameOver,
  playHint,
  playMatch,
  playMismatch,
  playSelect,
  playShuffle,
  playStageClear,
  unlockAudio,
} from '../../platform/audio';
import { t } from '../../platform/i18n';
import { LandscapeHintBar } from '../../platform/layout/LandscapeHintBar';
import { readRoomCodeFromUrl } from '../../platform/online/roomCode';
import type { GameShellProps } from '../../platform/types';

const LianliankanOnlineView = lazy(() =>
  import('./online/LianliankanOnlineView').then((m) => ({ default: m.LianliankanOnlineView })),
);
import {
  DIFFICULTY_CONFIGS,
  getCampaignShiftMode,
  getCampaignStageBonus,
} from './config';
import { createBoard, shuffleBoard } from './engine/board';
import {
  countRemainingTiles,
  findBestHintPair,
  findBombPair,
  findConnectionPath,
  hasAnyValidMove,
} from './engine/pathfinder';
import { applyBoardShift } from './engine/shift';
import { getIconIdsForDifficulty } from './icons/iconPacks';
import {
  clearRecords,
  readRecords,
  saveGameOutcome,
} from './storage/records';
import type {
  Board,
  DifficultyId,
  GridPos,
  IconPackId,
  ItemCounts,
  LianliankanRecords,
  MatchPath,
  PlayMode,
  ShiftMode,
} from './types';
import { GameBoard, posKey } from './components/GameBoard';
import { GameHud } from './components/GameHud';
import { PauseOverlay } from './components/PauseOverlay';
import { PowerUpDock } from './components/PowerUpDock';
import { RecordsModal } from './components/RecordsModal';
import { ResultModal } from './components/ResultModal';
import { SetupModal, type GameConfigDraft } from './components/SetupModal';

type GamePhase = 'playing' | 'won' | 'lost';

interface ToastState {
  id: number;
  text: string;
  tone: 'info' | 'bonus' | 'warn';
}

interface OutcomeSummary {
  timeBonus: number;
  stageBonus: number;
  isNewBestScore: boolean;
  isNewBestTime: boolean;
}

function buildInitialBoard(difficulty: DifficultyId, iconPack: IconPackId): Board {
  const cfg = DIFFICULTY_CONFIGS[difficulty];
  const iconIds = getIconIdsForDifficulty(iconPack, cfg.iconCount);
  return createBoard(cfg.rows, cfg.cols, iconIds);
}

function cloneInitialItems(difficulty: DifficultyId): ItemCounts {
  return { ...DIFFICULTY_CONFIGS[difficulty].initialItems };
}

import { clearSavedSession, readSavedSession, useGameSessionSave } from '../../platform/sessionSave';

interface SavedLlk {
  playMode: PlayMode;
  difficulty: DifficultyId;
  shiftMode: ShiftMode;
  relaxed: boolean;
  iconPack: IconPackId;
  stage: number;
  board: Board;
  items: ItemCounts;
  score: number;
  combo: number;
  maxCombo: number;
  timeLeft: number;
  elapsedSeconds: number;
}

export function LianliankanGame({ language, muted, isOnline = true, onBackToLobby }: GameShellProps) {
  const [saved] = useState<SavedLlk | null>(() => readSavedSession<SavedLlk>('lianliankan'));
  const [records, setRecords] = useState<LianliankanRecords>(() => readRecords());
  const [playMode, setPlayMode] = useState<PlayMode>(() => saved?.playMode ?? 'quick');
  const [difficulty, setDifficulty] = useState<DifficultyId>(() => saved?.difficulty ?? 'easy');
  const [shiftMode, setShiftMode] = useState<ShiftMode>(() => saved?.shiftMode ?? 'none');
  const [relaxed, setRelaxed] = useState<boolean>(() => saved?.relaxed ?? false);
  const [iconPack, setIconPack] = useState<IconPackId>(() => saved?.iconPack ?? 'classic');
  const [stage, setStage] = useState<number>(() => saved?.stage ?? 1);

  const [board, setBoard] = useState<Board>(() => saved?.board ?? buildInitialBoard('easy', 'classic'));
  const [items, setItems] = useState<ItemCounts>(() => saved?.items ?? cloneInitialItems('easy'));
  const [phase, setPhase] = useState<GamePhase>('playing');
  const [paused, setPaused] = useState<boolean>(false);
  const [setupOpen, setSetupOpen] = useState<boolean>(false);
  const [recordsOpen, setRecordsOpen] = useState<boolean>(false);
  const [onlineOpen, setOnlineOpen] = useState<boolean>(
    () => Boolean(readRoomCodeFromUrl()) && isOnline,
  );

  const [score, setScore] = useState<number>(() => saved?.score ?? 0);
  const [combo, setCombo] = useState<number>(() => saved?.combo ?? 0);
  const [maxCombo, setMaxCombo] = useState<number>(() => saved?.maxCombo ?? 0);
  const [comboRemainingMs, setComboRemainingMs] = useState<number>(0);
  const [timeLeft, setTimeLeft] = useState<number>(() => saved?.timeLeft ?? DIFFICULTY_CONFIGS.easy.baseTimeSeconds);
  const [elapsedSeconds, setElapsedSeconds] = useState<number>(() => saved?.elapsedSeconds ?? 0);

  useGameSessionSave<SavedLlk>({
    gameId: 'lianliankan',
    canSave: !onlineOpen && phase === 'playing' && (score > 0 || elapsedSeconds >= 3),
    getSnapshot: () => ({
      playMode,
      difficulty,
      shiftMode,
      relaxed,
      iconPack,
      stage,
      board,
      items,
      score,
      combo,
      maxCombo,
      timeLeft,
      elapsedSeconds,
    }),
  });

  useEffect(() => {
    if (phase !== 'playing') clearSavedSession('lianliankan');
  }, [phase]);

  const [selected, setSelected] = useState<GridPos | null>(null);
  const [hintPath, setHintPath] = useState<MatchPath | null>(null);
  const [matchPath, setMatchPath] = useState<MatchPath | null>(null);
  const [clearingKeys, setClearingKeys] = useState<Set<string>>(() => new Set());
  const [mismatchKeys, setMismatchKeys] = useState<Set<string>>(() => new Set());
  const [toast, setToast] = useState<ToastState | null>(null);
  const [outcome, setOutcome] = useState<OutcomeSummary>({
    timeBonus: 0,
    stageBonus: 0,
    isNewBestScore: false,
    isNewBestTime: false,
  });

  const isBusyRef = useRef<boolean>(false);
  const toastSeqRef = useRef<number>(0);
  const clearTimerRef = useRef<number | null>(null);
  const mismatchTimerRef = useRef<number | null>(null);
  const hintTimerRef = useRef<number | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const lostRecordedRef = useRef<boolean>(false);

  // Refs for reading current values inside timer/callbacks without re-subscribing
  const scoreRef = useRef(score);
  const maxComboRef = useRef(maxCombo);
  const elapsedRef = useRef(elapsedSeconds);
  scoreRef.current = score;
  maxComboRef.current = maxCombo;
  elapsedRef.current = elapsedSeconds;

  const diffCfg = DIFFICULTY_CONFIGS[difficulty];
  const pairsLeft = Math.floor(countRemainingTiles(board) / 2);
  const modalsOpen = setupOpen || recordsOpen || onlineOpen;
  const activeTicking = phase === 'playing' && !paused && !modalsOpen;

  const clearPendingTimers = useCallback(() => {
    if (clearTimerRef.current !== null) {
      window.clearTimeout(clearTimerRef.current);
      clearTimerRef.current = null;
    }
    if (mismatchTimerRef.current !== null) {
      window.clearTimeout(mismatchTimerRef.current);
      mismatchTimerRef.current = null;
    }
    if (hintTimerRef.current !== null) {
      window.clearTimeout(hintTimerRef.current);
      hintTimerRef.current = null;
    }
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
      toastTimerRef.current = null;
    }
    isBusyRef.current = false;
  }, []);

  useEffect(() => {
    return () => {
      clearPendingTimers();
    };
  }, [clearPendingTimers]);

  const showToast = useCallback((text: string, tone: ToastState['tone'] = 'info') => {
    toastSeqRef.current += 1;
    const id = toastSeqRef.current;
    setToast({ id, text, tone });
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      setToast((prev) => (prev && prev.id === id ? null : prev));
    }, 2400);
  }, []);

  const startSession = useCallback(
    (cfg: GameConfigDraft) => {
      clearPendingTimers();
      const effectiveShift =
        cfg.playMode === 'campaign' ? getCampaignShiftMode(cfg.stage) : cfg.shiftMode;
      const diff = DIFFICULTY_CONFIGS[cfg.difficulty];
      setPlayMode(cfg.playMode);
      setDifficulty(cfg.difficulty);
      setShiftMode(effectiveShift);
      setRelaxed(cfg.relaxed);
      setIconPack(cfg.iconPack);
      setStage(cfg.stage);

      setBoard(buildInitialBoard(cfg.difficulty, cfg.iconPack));
      setItems(cloneInitialItems(cfg.difficulty));
      setPhase('playing');
      setPaused(false);
      setSetupOpen(false);
      setRecordsOpen(false);
      setScore(0);
      setCombo(0);
      setMaxCombo(0);
      setComboRemainingMs(0);
      setTimeLeft(diff.baseTimeSeconds);
      setElapsedSeconds(0);
      setSelected(null);
      setHintPath(null);
      setMatchPath(null);
      setClearingKeys(new Set());
      setMismatchKeys(new Set());
      setOutcome({ timeBonus: 0, stageBonus: 0, isNewBestScore: false, isNewBestTime: false });
      lostRecordedRef.current = false;
    },
    [clearPendingTimers],
  );

  const handleRestart = useCallback(() => {
    startSession({ playMode, difficulty, shiftMode, relaxed, iconPack, stage });
  }, [startSession, playMode, difficulty, shiftMode, relaxed, iconPack, stage]);

  const handleNextCampaignStage = useCallback(() => {
    const nextStage = stage + 1;
    startSession({
      playMode: 'campaign',
      difficulty,
      shiftMode: getCampaignShiftMode(nextStage),
      relaxed,
      iconPack,
      stage: nextStage,
    });
  }, [startSession, stage, difficulty, relaxed, iconPack]);

  // Countdown / Elapsed / Combo decay tick
  useEffect(() => {
    if (!activeTicking) return;

    const intervalId = window.setInterval(() => {
      if (typeof document !== 'undefined' && document.hidden) {
        return;
      }

      setElapsedSeconds((prev) => prev + 0.1);

      setComboRemainingMs((prev) => {
        if (prev <= 0) return 0;
        const next = Math.max(0, prev - 100);
        if (next === 0) {
          setCombo(0);
        }
        return next;
      });

      if (!relaxed) {
        setTimeLeft((prev) => {
          const next = Math.max(0, prev - 0.1);
          if (next === 0 && !lostRecordedRef.current) {
            lostRecordedRef.current = true;
            setPhase('lost');
          }
          return next;
        });
      }
    }, 100);

    return () => window.clearInterval(intervalId);
  }, [activeTicking, relaxed]);

  // Side effects when losing by timeout
  useEffect(() => {
    if (phase !== 'lost') return;
    playGameOver(muted);
    const saved = saveGameOutcome({
      difficulty,
      relaxed,
      won: false,
      score: scoreRef.current,
      maxCombo: maxComboRef.current,
      elapsedSeconds: elapsedRef.current,
    });
    setRecords(saved.records);
    setOutcome({
      timeBonus: 0,
      stageBonus: 0,
      isNewBestScore: saved.isNewBestScore,
      isNewBestTime: false,
    });
  }, [phase, difficulty, relaxed, muted]);

  const resolveAfterClear = useCallback(
    (
      clearedBoard: Board,
      nextScore: number,
      nextMaxCombo: number,
      remainingTime: number,
    ) => {
      const remaining = countRemainingTiles(clearedBoard);
      if (remaining === 0) {
        const timeBonus = relaxed ? 0 : Math.round(remainingTime * 15);
        const stageBonus = playMode === 'campaign' ? getCampaignStageBonus(stage) : 0;
        const finalScore = nextScore + timeBonus + stageBonus;
        setBoard(clearedBoard);
        setScore(finalScore);
        setPhase('won');

        playStageClear(muted);
        try {
          void confetti({ particleCount: 90, spread: 70, origin: { y: 0.6 } });
        } catch {
          // Ignore confetti errors in headless/test environments
        }

        const saved = saveGameOutcome({
          difficulty,
          relaxed,
          won: true,
          score: finalScore,
          maxCombo: nextMaxCombo,
          elapsedSeconds: elapsedRef.current,
          campaignStageCleared: playMode === 'campaign' ? stage : undefined,
        });
        setRecords(saved.records);
        setOutcome({
          timeBonus,
          stageBonus,
          isNewBestScore: saved.isNewBestScore,
          isNewBestTime: saved.isNewBestTime,
        });
        return;
      }

      let shifted = applyBoardShift(clearedBoard, shiftMode);
      if (!hasAnyValidMove(shifted)) {
        shifted = shuffleBoard(shifted);
        playAutoShuffle(muted);
        showToast(t('toastAutoShuffle', language), 'warn');
      }
      setBoard(shifted);
    },
    [relaxed, playMode, stage, muted, difficulty, shiftMode, showToast, language],
  );

  const awardComboRecharge = useCallback(
    (nextCombo: number) => {
      if (nextCombo <= 0 || nextCombo % diffCfg.comboRechargeStep !== 0) return;
      const cycle = Math.floor(nextCombo / diffCfg.comboRechargeStep) % 3;
      if (cycle === 1 && items.hint !== null) {
        setItems((prev) => ({
          ...prev,
          hint: prev.hint === null ? null : prev.hint + 1,
        }));
        showToast(t('toastItemRecharge', language, { count: 1, item: t('itemHint', language) }), 'bonus');
      } else if (cycle === 2 || (cycle === 1 && items.hint === null)) {
        setItems((prev) => ({ ...prev, shuffle: prev.shuffle + 1 }));
        showToast(t('toastItemRecharge', language, { count: 1, item: t('itemShuffle', language) }), 'bonus');
      } else {
        setItems((prev) => ({ ...prev, bomb: prev.bomb + 1 }));
        showToast(t('toastItemRecharge', language, { count: 1, item: t('itemBomb', language) }), 'bonus');
      }
    },
    [diffCfg.comboRechargeStep, items.hint, showToast, language],
  );

  const commitMatchClear = useCallback(
    (a: GridPos, b: GridPos, path: MatchPath | null, viaBomb: boolean) => {
      isBusyRef.current = true;
      setSelected(null);
      setHintPath(null);
      if (hintTimerRef.current !== null) {
        window.clearTimeout(hintTimerRef.current);
        hintTimerRef.current = null;
      }
      setClearingKeys(new Set([posKey(a.r, a.c), posKey(b.r, b.c)]));
      setMatchPath(path);

      const nextCombo = viaBomb ? combo : comboRemainingMs > 0 ? combo + 1 : 1;
      const nextMaxCombo = Math.max(maxCombo, nextCombo);
      const comboMult = viaBomb ? 1 : 1 + Math.min(nextCombo - 1, 8) * 0.25;
      const gained = Math.round(diffCfg.basePairScore * (viaBomb ? 0.8 : comboMult));
      const nextScore = score + gained;
      const nextTime = relaxed
        ? timeLeft
        : Math.min(diffCfg.baseTimeSeconds, timeLeft + (viaBomb ? 0 : diffCfg.matchTimeBonus));

      setScore(nextScore);
      if (!viaBomb) {
        setCombo(nextCombo);
        setMaxCombo(nextMaxCombo);
        setComboRemainingMs(diffCfg.comboWindowMs);
        setTimeLeft(nextTime);
        playMatch(nextCombo, muted);
        awardComboRecharge(nextCombo);
      } else {
        playBomb(muted);
        showToast(t('toastBombUsed', language), 'bonus');
      }

      const clearedBoard = board.map((row) => row.slice());
      clearedBoard[a.r][a.c] = null;
      clearedBoard[b.r][b.c] = null;

      clearTimerRef.current = window.setTimeout(() => {
        setClearingKeys(new Set());
        setMatchPath(null);
        isBusyRef.current = false;
        resolveAfterClear(clearedBoard, nextScore, nextMaxCombo, nextTime);
      }, 280);
    },
    [
      board,
      combo,
      comboRemainingMs,
      maxCombo,
      score,
      timeLeft,
      relaxed,
      diffCfg,
      muted,
      awardComboRecharge,
      showToast,
      language,
      resolveAfterClear,
    ],
  );

  const handleTileClick = useCallback(
    (pos: GridPos) => {
      unlockAudio();
      if (!activeTicking || isBusyRef.current) return;
      const tile = board[pos.r]?.[pos.c];
      if (!tile) return;

      if (selected && selected.r === pos.r && selected.c === pos.c) {
        setSelected(null);
        playDeselect(muted);
        return;
      }

      if (!selected) {
        setSelected(pos);
        playSelect(muted);
        return;
      }

      const prevTile = board[selected.r]?.[selected.c];
      if (!prevTile) {
        setSelected(pos);
        playSelect(muted);
        return;
      }

      // Clicking a different icon switches selection immediately (fast QQ feel!)
      if (prevTile.iconId !== tile.iconId) {
        setSelected(pos);
        playSelect(muted);
        return;
      }

      const path = findConnectionPath(board, selected, pos);
      if (path) {
        commitMatchClear(selected, pos, path, false);
        return;
      }

      // Same icon but blocked (>2 turns)
      playMismatch(muted);
      showToast(t('toastInvalidPath', language), 'warn');
      setMismatchKeys(new Set([posKey(selected.r, selected.c), posKey(pos.r, pos.c)]));
      setSelected(pos);
      if (mismatchTimerRef.current !== null) {
        window.clearTimeout(mismatchTimerRef.current);
      }
      mismatchTimerRef.current = window.setTimeout(() => {
        setMismatchKeys(new Set());
      }, 340);
    },
    [activeTicking, board, selected, muted, commitMatchClear, showToast, language],
  );

  const handleUseHint = useCallback(() => {
    unlockAudio();
    if (!activeTicking || isBusyRef.current) return;
    if (items.hint !== null && items.hint <= 0) {
      showToast(t('toastNoItemLeft', language), 'warn');
      return;
    }

    let targetBoard = board;
    let hint = findBestHintPair(targetBoard);
    if (!hint && countRemainingTiles(targetBoard) >= 2) {
      targetBoard = shuffleBoard(targetBoard);
      setBoard(targetBoard);
      hint = findBestHintPair(targetBoard);
    }
    if (!hint) return;

    if (items.hint !== null) {
      setItems((prev) => ({
        ...prev,
        hint: prev.hint === null ? null : Math.max(0, prev.hint - 1),
      }));
    }

    playHint(muted);
    setHintPath(hint);
    showToast(t('toastHintShown', language), 'info');
    if (hintTimerRef.current !== null) {
      window.clearTimeout(hintTimerRef.current);
    }
    hintTimerRef.current = window.setTimeout(() => {
      setHintPath(null);
    }, 3000);
  }, [activeTicking, items.hint, board, muted, showToast, language]);

  const handleUseShuffle = useCallback(() => {
    unlockAudio();
    if (!activeTicking || isBusyRef.current) return;
    if (items.shuffle <= 0) {
      showToast(t('toastNoItemLeft', language), 'warn');
      return;
    }
    if (countRemainingTiles(board) < 2) return;

    setItems((prev) => ({ ...prev, shuffle: Math.max(0, prev.shuffle - 1) }));
    setSelected(null);
    setHintPath(null);
    setBoard(shuffleBoard(board));
    playShuffle(muted);
    showToast(t('toastShuffled', language), 'info');
  }, [activeTicking, items.shuffle, board, muted, showToast, language]);

  const handleUseBomb = useCallback(() => {
    unlockAudio();
    if (!activeTicking || isBusyRef.current) return;
    if (items.bomb <= 0) {
      showToast(t('toastNoItemLeft', language), 'warn');
      return;
    }
    const pair = findBombPair(board);
    if (!pair) return;

    setItems((prev) => ({ ...prev, bomb: Math.max(0, prev.bomb - 1) }));
    const directPath = findConnectionPath(board, pair.a, pair.b);
    commitMatchClear(pair.a, pair.b, directPath, true);
  }, [activeTicking, items.bomb, board, commitMatchClear, showToast, language]);

  const handleTogglePause = useCallback(() => {
    if (phase !== 'playing' || modalsOpen) return;
    setPaused((prev) => !prev);
  }, [phase, modalsOpen]);

  // Keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLSelectElement) {
        return;
      }
      if (modalsOpen) {
        if (e.key === 'Escape') {
          setSetupOpen(false);
          setRecordsOpen(false);
        }
        return;
      }
      if (phase !== 'playing') return;

      const key = e.key.toLowerCase();
      if (key === 'p' || key === ' ') {
        e.preventDefault();
        setPaused((prev) => !prev);
      } else if (key === 'h') {
        e.preventDefault();
        handleUseHint();
      } else if (key === 's') {
        e.preventDefault();
        handleUseShuffle();
      } else if (key === 'b') {
        e.preventDefault();
        handleUseBomb();
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [modalsOpen, phase, handleUseHint, handleUseShuffle, handleUseBomb]);

  const comboRatio = combo > 0 ? comboRemainingMs / diffCfg.comboWindowMs : 0;

  return (
    <main className="mx-auto flex h-full w-full max-w-5xl flex-col gap-1.5 overflow-hidden px-1.5 py-1.5 sm:gap-2 sm:px-4 sm:py-2">
      {difficulty === 'hard' ? <LandscapeHintBar language={language} gameId="lianliankan-hard" /> : null}
      <GameHud
        language={language}
        playMode={playMode}
        stage={stage}
        difficulty={difficulty}
        shiftMode={shiftMode}
        relaxed={relaxed}
        iconPack={iconPack}
        score={score}
        combo={combo}
        comboRatio={comboRatio}
        pairsLeft={pairsLeft}
        timeLeft={timeLeft}
        maxTime={diffCfg.baseTimeSeconds}
        elapsedSeconds={elapsedSeconds}
        paused={paused}
        isOnline={isOnline}
        onTogglePause={handleTogglePause}
        onOpenSetup={() => setSetupOpen(true)}
        onOpenRecords={() => {
          setRecords(readRecords());
          setRecordsOpen(true);
        }}
        onOpenOnline={() => {
          unlockAudio();
          if (!isOnline) {
            showToast(
              language === 'zhTW'
                ? '目前為離線模式，線上雙人對戰需要網路連線（單機可離線玩）'
                : 'Offline mode — internet required for Online 2P (solo stays offline)',
              'warn',
            );
            return;
          }
          setPaused(true);
          setOnlineOpen(true);
        }}
        onRestart={handleRestart}
        onChangeIconPack={(pack) => setIconPack(pack)}
      />

      {/* Board Stage */}
      <div className="relative flex min-h-0 flex-1 flex-col">
        <GameBoard
          board={board}
          iconPack={iconPack}
          language={language}
          selected={selected}
          hintPath={hintPath}
          matchPath={matchPath}
          clearingKeys={clearingKeys}
          mismatchKeys={mismatchKeys}
          paused={paused}
          onTileClick={handleTileClick}
        />

        {paused && phase === 'playing' && !modalsOpen ? (
          <PauseOverlay
            language={language}
            onResume={() => setPaused(false)}
            onRestart={handleRestart}
            onOpenSetup={() => {
              setPaused(false);
              setSetupOpen(true);
            }}
            onBackToLobby={onBackToLobby}
          />
        ) : null}

        {toast ? (
          <div
            key={toast.id}
            role="status"
            aria-live="polite"
            className={[
              'animate-toast-in pointer-events-none absolute left-1/2 top-2 z-40 max-w-[92%] whitespace-nowrap rounded-full px-3.5 py-1 text-xs font-extrabold text-white shadow-lg sm:text-sm',
              toast.tone === 'bonus'
                ? 'bg-emerald-600'
                : toast.tone === 'warn'
                  ? 'bg-amber-600'
                  : 'bg-sky-700',
            ].join(' ')}
          >
            {toast.text}
          </div>
        ) : null}
      </div>

      <PowerUpDock
        language={language}
        items={items}
        disabled={!activeTicking}
        onUseHint={handleUseHint}
        onUseShuffle={handleUseShuffle}
        onUseBomb={handleUseBomb}
      />

      {setupOpen ? (
        <SetupModal
          language={language}
          initial={{ playMode, difficulty, shiftMode, relaxed, iconPack, stage }}
          highestCampaignStage={records.highestCampaignStage}
          canCancel={true}
          onStart={startSession}
          onCancel={() => setSetupOpen(false)}
        />
      ) : null}

      {recordsOpen ? (
        <RecordsModal
          language={language}
          records={records}
          onReset={() => setRecords(clearRecords())}
          onClose={() => setRecordsOpen(false)}
        />
      ) : null}

      {onlineOpen ? (
        <Suspense
          fallback={
            <div className="fixed inset-0 z-50 flex items-center justify-center bg-sky-50/90 p-6">
              <div className="rounded-2xl border border-sky-200 bg-white px-6 py-4 text-sm font-bold text-sky-700 shadow-md">
                {language === 'zhTW' ? '載入線上對戰模組中…' : 'Loading Online 2P…'}
              </div>
            </div>
          }
        >
          <LianliankanOnlineView
            language={language}
            muted={muted}
            iconPack={iconPack}
            initialDifficulty={difficulty}
            initialShiftMode={shiftMode}
            onClose={() => {
              setOnlineOpen(false);
              setPaused(false);
            }}
          />
        </Suspense>
      ) : null}

      {phase !== 'playing' && !modalsOpen ? (
        <ResultModal
          language={language}
          won={phase === 'won'}
          playMode={playMode}
          stage={stage}
          relaxed={relaxed}
          score={score}
          timeBonus={outcome.timeBonus}
          stageBonus={outcome.stageBonus}
          maxCombo={maxCombo}
          elapsedSeconds={elapsedSeconds}
          pairsLeft={pairsLeft}
          isNewBestScore={outcome.isNewBestScore}
          isNewBestTime={outcome.isNewBestTime}
          onPrimaryAction={
            phase === 'won' && playMode === 'campaign'
              ? handleNextCampaignStage
              : handleRestart
          }
          onOpenSetup={() => setSetupOpen(true)}
          onBackToLobby={onBackToLobby}
        />
      ) : null}
    </main>
  );
}

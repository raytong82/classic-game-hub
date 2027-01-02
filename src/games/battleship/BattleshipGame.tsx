import { Suspense, lazy, useEffect, useMemo, useRef, useState } from 'react';
import confetti from 'canvas-confetti';
import {
  Anchor,
  Bot,
  Crosshair,
  Eye,
  RotateCcw,
  RotateCw,
  Shuffle,
  Trash2,
  Trophy,
  Users,
  Wifi,
} from 'lucide-react';
import {
  playGameOver,
  playMatch,
  playMismatch,
  playSelect,
  playStageClear,
  unlockAudio,
} from '../../platform/audio';
import { useContainerSize } from '../../platform/layout/useContainerSize';
import type { GameShellProps } from '../../platform/types';
import {
  BS_SIZE,
  BS_TOTAL_SHIP_CELLS,
  FLEET_SPECS,
  chooseBattleshipAiShot,
  evaluateShot,
  randomFleet,
  shipCells,
  validateFleet,
  type PlacedShip,
  type ShipSpec,
} from './engine/battleship';
import { readBsRecords, saveBsResult, type BsRecords } from './storage/records';

const BattleshipOnlineView = lazy(() => import('./online/BattleshipOnlineView'));

type Difficulty = 'easy' | 'normal' | 'hard';
type GameMode = 'ai' | 'local2p';
type Phase =
  | 'setup_p1'
  | 'handoff_setup_p2'
  | 'setup_p2'
  | 'handoff_turn'
  | 'playing'
  | 'ended';

function fleetCellMap(fleet: PlacedShip[]): Map<string, ShipSpec['id']> {
  const map = new Map<string, ShipSpec['id']>();
  for (const s of fleet) {
    for (const p of shipCells(s)) {
      map.set(`${p.r},${p.c}`, s.id);
    }
  }
  return map;
}

function canPlaceShip(fleet: PlacedShip[], candidate: PlacedShip): boolean {
  const cells = shipCells(candidate);
  if (cells.length === 0) return false;
  const occupied = new Set<string>();
  for (const s of fleet) {
    if (s.id === candidate.id) continue;
    for (const p of shipCells(s)) occupied.add(`${p.r},${p.c}`);
  }
  return cells.every(
    (p) => p.r >= 0 && p.r < BS_SIZE && p.c >= 0 && p.c < BS_SIZE && !occupied.has(`${p.r},${p.c}`),
  );
}

function countHits(grid: string): number {
  let n = 0;
  for (let i = 0; i < grid.length; i++) {
    if (grid[i] === '2') n += 1;
  }
  return n;
}

import { clearSavedSession, readSavedSession, useGameSessionSave } from '../../platform/sessionSave';

interface SavedBattleship {
  mode: GameMode;
  difficulty: Difficulty;
  phase: Phase;
  turn: 1 | 2;
  p1Fleet: PlacedShip[];
  p2Fleet: PlacedShip[];
  p1Shots: string;
  p2Shots: string;
  p1Sunk: string[];
  p2Sunk: string[];
}

export function BattleshipGame({ language, muted, isOnline = true }: GameShellProps) {
  const zh = language === 'zhTW';
  const [saved] = useState<SavedBattleship | null>(() => readSavedSession<SavedBattleship>('battleship'));
  const [mode, setMode] = useState<GameMode>(() => saved?.mode ?? 'ai');
  const [onlineOpen, setOnlineOpen] = useState(false);
  const [offlineWarn, setOfflineWarn] = useState(false);
  const [difficulty, setDifficulty] = useState<Difficulty>(() => saved?.difficulty ?? 'normal');
  const [phase, setPhase] = useState<Phase>(() => saved?.phase ?? 'setup_p1');
  const [turn, setTurn] = useState<1 | 2>(() => saved?.turn ?? 1);

  const [p1Fleet, setP1Fleet] = useState<PlacedShip[]>(() => saved?.p1Fleet ?? randomFleet());
  const [p2Fleet, setP2Fleet] = useState<PlacedShip[]>(() => saved?.p2Fleet ?? randomFleet());
  const [p1Shots, setP1Shots] = useState<string>(() => saved?.p1Shots ?? '0'.repeat(100)); // shots fired by P1 against P2
  const [p2Shots, setP2Shots] = useState<string>(() => saved?.p2Shots ?? '0'.repeat(100)); // shots fired by P2/AI against P1
  const [p1Sunk, setP1Sunk] = useState<string[]>(() => saved?.p1Sunk ?? []); // P2 ships sunk by P1
  const [p2Sunk, setP2Sunk] = useState<string[]>(() => saved?.p2Sunk ?? []); // P1 ships sunk by P2/AI

  const [selectedShipId, setSelectedShipId] = useState<ShipSpec['id']>('carrier');
  const [horizontal, setHorizontal] = useState<boolean>(true);
  const [hoverCell, setHoverCell] = useState<{ r: number; c: number } | null>(null);
  const [lastMsg, setLastMsg] = useState<string>('');
  const [turnShotDone, setTurnShotDone] = useState<boolean>(false);
  const [winner, setWinner] = useState<1 | 2 | null>(null);
  const [mobileTab, setMobileTab] = useState<'enemy' | 'own'>('enemy');
  const [records, setRecords] = useState<BsRecords>(() => readBsRecords());
  const boardSize = useContainerSize<HTMLDivElement>(340, 320);

  const aiTimerRef = useRef<number | null>(null);
  const recordedRef = useRef(false);

  useGameSessionSave<SavedBattleship>({
    gameId: 'battleship',
    canSave: !onlineOpen && phase !== 'ended' && phase !== 'setup_p1',
    getSnapshot: () => ({ mode, difficulty, phase, turn, p1Fleet, p2Fleet, p1Shots, p2Shots, p1Sunk, p2Sunk }),
  });

  useEffect(() => {
    if (phase === 'ended' || winner !== null) clearSavedSession('battleship');
  }, [phase, winner]);

  useEffect(
    () => () => {
      if (aiTimerRef.current !== null) window.clearTimeout(aiTimerRef.current);
    },
    [],
  );

  const resetGame = (nextMode: GameMode = mode, nextDiff: Difficulty = difficulty) => {
    clearSavedSession('battleship');
    if (aiTimerRef.current !== null) window.clearTimeout(aiTimerRef.current);
    setOnlineOpen(false);
    setOfflineWarn(false);
    setMode(nextMode);
    setDifficulty(nextDiff);
    setPhase('setup_p1');
    setTurn(1);
    setP1Fleet(randomFleet());
    setP2Fleet(randomFleet());
    setP1Shots('0'.repeat(100));
    setP2Shots('0'.repeat(100));
    setP1Sunk([]);
    setP2Sunk([]);
    setSelectedShipId('carrier');
    setHorizontal(true);
    setHoverCell(null);
    setLastMsg('');
    setTurnShotDone(false);
    setWinner(null);
    recordedRef.current = false;
  };

  useEffect(() => {
    if (phase !== 'ended' || winner === null || recordedRef.current) return;
    recordedRef.current = true;
    if (mode === 'local2p') {
      setRecords(saveBsResult('local2p'));
      playStageClear(muted);
      try {
        void confetti({ particleCount: 70, spread: 65, origin: { y: 0.62 } });
      } catch {}
    } else if (winner === 1) {
      setRecords(saveBsResult('win'));
      playStageClear(muted);
      try {
        void confetti({ particleCount: 85, spread: 70, origin: { y: 0.6 } });
      } catch {}
    } else {
      setRecords(saveBsResult('loss'));
      playGameOver(muted);
    }
  }, [mode, muted, phase, winner]);

  // AI turn execution
  useEffect(() => {
    if (onlineOpen || mode !== 'ai' || phase !== 'playing' || turn !== 2 || winner !== null) return;
    aiTimerRef.current = window.setTimeout(() => {
      const target = chooseBattleshipAiShot(p2Shots, difficulty);
      const ev = evaluateShot(p1Fleet, p2Shots, target.r, target.c);
      const idx = target.r * BS_SIZE + target.c;
      const nextGrid = p2Shots.slice(0, idx) + (ev.hit ? '2' : '1') + p2Shots.slice(idx + 1);
      setP2Shots(nextGrid);
      if (ev.sunkShip) {
        setP2Sunk((prev) => (prev.includes(ev.sunkShip) ? prev : [...prev, ev.sunkShip]));
        const spec = FLEET_SPECS.find((s) => s.id === ev.sunkShip);
        setLastMsg(
          zh
            ? `電腦擊沉了你的${spec?.label.zhTW ?? ev.sunkShip}！`
            : `AI sank your ${spec?.label.en ?? ev.sunkShip}!`,
        );
      } else if (ev.hit) {
        setLastMsg(zh ? `電腦擊中 (${target.r + 1}, ${target.c + 1})！` : `AI hit (${target.r + 1}, ${target.c + 1})!`);
      } else {
        setLastMsg(zh ? `電腦未擊中 (${target.r + 1}, ${target.c + 1})` : `AI missed (${target.r + 1}, ${target.c + 1})`);
      }
      if (ev.hit) playMatch(1, muted);
      else playMismatch(muted);

      if (countHits(nextGrid) >= BS_TOTAL_SHIP_CELLS) {
        setWinner(2);
        setPhase('ended');
      } else {
        setTurn(1);
      }
    }, 450);
    return () => {
      if (aiTimerRef.current !== null) window.clearTimeout(aiTimerRef.current);
    };
  }, [difficulty, mode, muted, onlineOpen, p1Fleet, p2Shots, phase, turn, winner, zh]);

  const activeSetupFleet = phase === 'setup_p2' ? p2Fleet : p1Fleet;
  const setActiveSetupFleet = (next: PlacedShip[]) => {
    if (phase === 'setup_p2') setP2Fleet(next);
    else setP1Fleet(next);
  };

  const setupMap = useMemo(() => fleetCellMap(activeSetupFleet), [activeSetupFleet]);
  const previewShipCells = useMemo(() => {
    if ((phase !== 'setup_p1' && phase !== 'setup_p2') || !hoverCell) return { keys: new Set<string>(), ok: false };
    const candidate: PlacedShip = { id: selectedShipId, r: hoverCell.r, c: hoverCell.c, horizontal };
    return {
      keys: new Set(shipCells(candidate).map((p) => `${p.r},${p.c}`)),
      ok: canPlaceShip(activeSetupFleet, candidate),
    };
  }, [activeSetupFleet, horizontal, hoverCell, phase, selectedShipId]);

  const handlePlaceCell = (r: number, c: number) => {
    if (phase !== 'setup_p1' && phase !== 'setup_p2') return;
    unlockAudio();
    const candidate: PlacedShip = { id: selectedShipId, r, c, horizontal };
    if (!canPlaceShip(activeSetupFleet, candidate)) {
      playMismatch(muted);
      return;
    }
    const filtered = activeSetupFleet.filter((s) => s.id !== selectedShipId);
    const next = [...filtered, candidate];
    setActiveSetupFleet(next);
    playSelect(muted);
    // Select next unplaced ship automatically
    const unplaced = FLEET_SPECS.find((sp) => !next.some((s) => s.id === sp.id));
    if (unplaced) setSelectedShipId(unplaced.id);
  };

  const handleConfirmSetup = () => {
    if (!validateFleet(activeSetupFleet)) return;
    unlockAudio();
    playSelect(muted);
    if (phase === 'setup_p1') {
      if (mode === 'ai') {
        setP2Fleet(randomFleet());
        setTurn(1);
        setLastMsg(zh ? '請點擊敵方海域開砲！' : 'Tap enemy waters to fire!');
        setPhase('playing');
      } else {
        setHoverCell(null);
        setPhase('handoff_setup_p2');
      }
    } else if (phase === 'setup_p2') {
      setTurn(1);
      setLastMsg(zh ? '輪到玩家 1 開砲！' : 'Player 1 to fire!');
      setHoverCell(null);
      setPhase('handoff_turn');
    }
  };

  const handleFire = (r: number, c: number) => {
    if (phase !== 'playing' || winner !== null || turnShotDone) return;
    if (mode === 'ai' && turn !== 1) return;
    const idx = r * BS_SIZE + c;
    const myShots = turn === 1 ? p1Shots : p2Shots;
    if (myShots[idx] !== '0') return;
    unlockAudio();

    const targetFleet = turn === 1 ? p2Fleet : p1Fleet;
    const ev = evaluateShot(targetFleet, myShots, r, c);
    const nextGrid = myShots.slice(0, idx) + (ev.hit ? '2' : '1') + myShots.slice(idx + 1);

    if (turn === 1) {
      setP1Shots(nextGrid);
      if (ev.sunkShip) setP1Sunk((prev) => (prev.includes(ev.sunkShip) ? prev : [...prev, ev.sunkShip]));
    } else {
      setP2Shots(nextGrid);
      if (ev.sunkShip) setP2Sunk((prev) => (prev.includes(ev.sunkShip) ? prev : [...prev, ev.sunkShip]));
    }

    const spec = ev.sunkShip ? FLEET_SPECS.find((s) => s.id === ev.sunkShip) : null;
    if (spec) {
      setLastMsg(zh ? `擊沉${spec.label.zhTW}！` : `Sank ${spec.label.en}!`);
      playMatch(2, muted);
    } else if (ev.hit) {
      setLastMsg(zh ? '命中敵艦！' : 'Direct Hit!');
      playMatch(1, muted);
    } else {
      setLastMsg(zh ? '未擊中（落海）' : 'Splash — Miss');
      playMismatch(muted);
    }

    if (countHits(nextGrid) >= BS_TOTAL_SHIP_CELLS) {
      setWinner(turn);
      setPhase('ended');
      return;
    }

    if (mode === 'ai') {
      setTurn(2);
    } else {
      setTurnShotDone(true);
    }
  };

  const handlePassTurn = () => {
    setTurnShotDone(false);
    setTurn((t) => (t === 1 ? 2 : 1));
    setPhase('handoff_turn');
  };

  const myFleet = turn === 1 ? p1Fleet : p2Fleet;
  const myFleetMap = useMemo(() => fleetCellMap(myFleet), [myFleet]);
  const incomingGrid = turn === 1 ? p2Shots : p1Shots;
  const targetGrid = turn === 1 ? p1Shots : p2Shots;
  const mySunkList = turn === 1 ? p1Sunk : p2Sunk;
  const myHits = countHits(targetGrid);
  const oppHits = countHits(incomingGrid);
  const isNarrow = boardSize.width < 640;
  const setupGridSide = Math.max(190, Math.min(360, boardSize.width - 28, boardSize.height - 16));
  const battleGridSide = isNarrow
    ? Math.max(200, Math.min(340, boardSize.width - 28, boardSize.height - 58))
    : Math.max(220, Math.min(360, Math.floor((boardSize.width - 56) / 2), boardSize.height - 68));

  return (
    <main className="mx-auto flex h-full min-h-0 w-full max-w-4xl flex-col gap-1.5 overflow-hidden px-2 py-1.5 sm:gap-2 sm:px-4 sm:py-2">
      <section className="shrink-0 rounded-2xl border border-sky-200 bg-white/95 p-2 shadow-sm sm:p-2.5">
        <div className="flex flex-wrap items-center justify-between gap-1.5">
          <div className="flex flex-wrap items-center gap-1">
            <button
              type="button"
              onClick={() => resetGame('ai', difficulty)}
              className={`inline-flex items-center gap-1 rounded-xl border-2 px-2 py-1 text-[11px] font-extrabold transition sm:px-2.5 sm:text-xs ${
                !onlineOpen && mode === 'ai'
                  ? 'border-sky-600 bg-sky-600 text-white'
                  : 'border-slate-200 bg-white text-slate-700'
              }`}
            >
              <Bot className="h-3.5 w-3.5" />
              {zh ? '人機對戰' : 'vs AI'}
            </button>
            <button
              type="button"
              onClick={() => resetGame('local2p', difficulty)}
              className={`inline-flex items-center gap-1 rounded-xl border-2 px-2 py-1 text-[11px] font-extrabold transition sm:px-2.5 sm:text-xs ${
                !onlineOpen && mode === 'local2p'
                  ? 'border-sky-600 bg-sky-600 text-white'
                  : 'border-slate-200 bg-white text-slate-700'
              }`}
            >
              <Users className="h-3.5 w-3.5" />
              {zh ? '本機雙人' : 'Local 2P'}
            </button>
            <button
              type="button"
              onClick={() => {
                if (!isOnline) {
                  setOfflineWarn(true);
                  return;
                }
                setOfflineWarn(false);
                setOnlineOpen(true);
              }}
              className={`inline-flex items-center gap-1 rounded-xl border-2 px-2 py-1 text-[11px] font-extrabold transition sm:px-2.5 sm:text-xs ${
                onlineOpen
                  ? 'border-emerald-600 bg-emerald-600 text-white'
                  : 'border-slate-200 bg-white text-slate-700 hover:border-emerald-300'
              }`}
            >
              <Wifi className="h-3.5 w-3.5" />
              {zh ? '線上雙人' : 'Online 2P'}
            </button>
          </div>
          {!onlineOpen ? (
            <div className="flex items-center gap-1.5">
              <span className="inline-flex items-center gap-1 text-[11px] font-bold text-amber-800 sm:text-xs">
                <Trophy className="h-3.5 w-3.5 text-amber-500" />
                {zh ? `AI 勝 ${records.aiWins}` : `AI ${records.aiWins}`}
              </span>
              <button
                type="button"
                onClick={() => resetGame()}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-2 py-1 text-[11px] font-extrabold text-slate-700 hover:bg-slate-100 active:brightness-95 sm:text-xs"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                {zh ? '重開' : 'Restart'}
              </button>
            </div>
          ) : null}
        </div>

        {offlineWarn ? (
          <div className="mt-1.5 rounded-xl border border-amber-200 bg-amber-50 px-2.5 py-1 text-[11px] font-bold text-amber-900">
            {zh
              ? '目前為離線模式，線上雙人需要網路；人機與本機雙人可離線遊玩。'
              : 'Offline mode — Online 2P needs internet (AI & Local 2P remain offline).'}
          </div>
        ) : null}

        {!onlineOpen && mode === 'ai' && phase === 'setup_p1' ? (
          <div className="mt-1.5 flex flex-wrap items-center gap-1 border-t border-slate-100 pt-1.5">
            {(['easy', 'normal', 'hard'] as Difficulty[]).map((d) => (
              <button
                key={d}
                type="button"
                onClick={() => setDifficulty(d)}
                className={`rounded-lg px-2 py-0.5 text-[11px] font-bold sm:py-1 sm:text-xs ${
                  difficulty === d ? 'bg-amber-400 text-amber-950' : 'bg-slate-100 text-slate-600'
                }`}
              >
                {d === 'easy' ? (zh ? '簡單' : 'Easy') : d === 'normal' ? (zh ? '普通' : 'Normal') : zh ? '困難' : 'Hard'}
              </button>
            ))}
          </div>
        ) : null}
      </section>

      {onlineOpen ? (
        <div className="flex min-h-0 flex-1 flex-col overflow-y-auto">
          <Suspense
            fallback={
              <div className="rounded-2xl border border-sky-200 bg-white p-8 text-center text-sm font-bold text-sky-700">
                {zh ? '載入線上對戰模組中…' : 'Loading Online 2P…'}
              </div>
            }
          >
            <BattleshipOnlineView language={language} muted={muted} />
          </Suspense>
        </div>
      ) : phase === 'setup_p1' || phase === 'setup_p2' ? (
        <section className="flex min-h-0 flex-1 flex-col items-center gap-1.5 overflow-hidden rounded-3xl border-2 border-sky-200 bg-white p-2 shadow-sm sm:gap-2 sm:p-3">
          <div className="flex shrink-0 flex-wrap items-center justify-between gap-1.5 self-stretch">
            <div className="flex items-center gap-1.5">
              <Anchor className="h-4 w-4 text-sky-700" />
              <h2 className="text-xs font-black text-slate-900 sm:text-sm">
                {phase === 'setup_p1'
                  ? mode === 'local2p'
                    ? zh ? '玩家 1：部署艦隊' : 'Player 1: Deploy Fleet'
                    : zh ? '部署你的艦隊' : 'Deploy Your Fleet'
                  : zh ? '玩家 2：部署艦隊' : 'Player 2: Deploy Fleet'}
              </h2>
            </div>
            <div className="flex flex-wrap gap-1">
              <button
                type="button"
                onClick={() => setHorizontal((h) => !h)}
                className="inline-flex items-center gap-1 rounded-lg border border-sky-200 bg-sky-50 px-2 py-0.5 text-[11px] font-extrabold text-sky-800 sm:py-1 sm:text-xs"
              >
                <RotateCw className="h-3 w-3" />
                {horizontal ? (zh ? '橫放' : 'Horiz') : zh ? '直放' : 'Vert'}
              </button>
              <button
                type="button"
                onClick={() => {
                  setActiveSetupFleet(randomFleet());
                  playSelect(muted);
                }}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-2 py-0.5 text-[11px] font-extrabold text-slate-700 sm:py-1 sm:text-xs"
              >
                <Shuffle className="h-3 w-3" />
                {zh ? '隨機' : 'Random'}
              </button>
              <button
                type="button"
                onClick={() => {
                  setActiveSetupFleet([]);
                  setSelectedShipId('carrier');
                  playSelect(muted);
                }}
                className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-rose-50 px-2 py-0.5 text-[11px] font-extrabold text-rose-700 sm:py-1 sm:text-xs"
              >
                <Trash2 className="h-3 w-3" />
                {zh ? '清空' : 'Clear'}
              </button>
            </div>
          </div>

          <div className="flex shrink-0 flex-wrap justify-center gap-1">
            {FLEET_SPECS.map((sp) => {
              const placed = activeSetupFleet.some((s) => s.id === sp.id);
              const active = selectedShipId === sp.id;
              return (
                <button
                  key={sp.id}
                  type="button"
                  onClick={() => setSelectedShipId(sp.id)}
                  className={`rounded-lg border-2 px-1.5 py-0.5 text-[10px] font-extrabold transition sm:px-2 sm:text-xs ${
                    active
                      ? 'border-sky-600 bg-sky-600 text-white'
                      : placed
                        ? 'border-emerald-300 bg-emerald-50 text-emerald-800'
                        : 'border-slate-200 bg-white text-slate-700'
                  }`}
                >
                  {zh ? sp.label.zhTW : sp.label.en} ({sp.length})
                </button>
              );
            })}
          </div>

          <div ref={boardSize.ref} className="flex min-h-0 w-full flex-1 items-center justify-center overflow-hidden">
            <div
              className="grid gap-0.5 rounded-2xl border-4 border-slate-800 bg-sky-900 p-1"
              style={{
                width: setupGridSide,
                height: setupGridSide,
                gridTemplateColumns: `repeat(${BS_SIZE}, minmax(0, 1fr))`,
                gridTemplateRows: `repeat(${BS_SIZE}, minmax(0, 1fr))`,
              }}
              onMouseLeave={() => setHoverCell(null)}
              role="grid"
              aria-label={zh ? '艦隊部署棋盤' : 'Fleet deployment grid'}
            >
              {Array.from({ length: BS_SIZE }, (_, r) =>
                Array.from({ length: BS_SIZE }, (_, c) => {
                  const key = `${r},${c}`;
                  const shipId = setupMap.get(key);
                  const isPrev = previewShipCells.keys.has(key);
                  return (
                    <button
                      key={key}
                      type="button"
                      data-testid={`bs-setup-${r}-${c}`}
                      onMouseEnter={() => setHoverCell({ r, c })}
                      onClick={() => handlePlaceCell(r, c)}
                      aria-label={`${r + 1},${c + 1}`}
                      className={[
                        'h-full w-full rounded-[3px] border transition-colors',
                        isPrev
                          ? previewShipCells.ok
                            ? 'border-emerald-300 bg-emerald-400/80'
                            : 'border-rose-300 bg-rose-400/80'
                          : shipId
                            ? 'border-slate-900 bg-slate-500 shadow-inner'
                            : 'border-sky-800 bg-sky-500/75 hover:bg-sky-400',
                      ].join(' ')}
                    />
                  );
                }),
              )}
            </div>
          </div>

          <button
            type="button"
            data-testid="bs-start-btn"
            disabled={!validateFleet(activeSetupFleet)}
            onClick={handleConfirmSetup}
            className="shrink-0 rounded-xl border-2 border-emerald-700 bg-emerald-500 px-6 py-1.5 text-xs font-black text-white shadow active:brightness-95 disabled:opacity-45 sm:py-2 sm:text-sm"
          >
            {phase === 'setup_p1' && mode === 'local2p'
              ? zh ? '完成部署，交給玩家 2' : 'Lock Fleet & Hand Off to P2'
              : zh ? '開始海戰！' : 'Start Battle!'}
          </button>
        </section>
      ) : phase === 'handoff_setup_p2' || phase === 'handoff_turn' ? (
        <section className="flex min-h-0 flex-1 flex-col items-center justify-center gap-4 rounded-3xl border-2 border-amber-300 bg-amber-50 p-6 text-center shadow-sm">
          <Eye className="h-10 w-10 text-amber-600" />
          <h2 className="text-lg font-black text-amber-950">
            {phase === 'handoff_setup_p2'
              ? zh ? '請交給玩家 2 部署艦隊（已隱藏玩家 1 位置）' : 'Pass device to Player 2 to deploy'
              : zh ? `輪到玩家 ${turn}！請確認對手未看螢幕` : `Pass device to Player ${turn}`}
          </h2>
          <button
            type="button"
            onClick={() => setPhase(phase === 'handoff_setup_p2' ? 'setup_p2' : 'playing')}
            className="rounded-xl border-2 border-sky-800 bg-sky-600 px-6 py-2.5 text-sm font-black text-white active:brightness-95"
          >
            {zh ? '我準備好了' : "I'm Ready"}
          </button>
        </section>
      ) : (
        <div className="flex min-h-0 flex-1 flex-col gap-1.5 overflow-hidden">
          <section className="flex shrink-0 flex-wrap items-center justify-between gap-1.5 rounded-2xl border border-sky-200 bg-white px-2.5 py-1.5 text-[11px] shadow-sm sm:text-xs">
            <div className="flex flex-wrap items-center gap-1.5">
              <span
                data-testid="bs-status"
                className="rounded-lg bg-sky-100 px-2 py-0.5 font-black text-sky-900"
              >
                {phase === 'ended'
                  ? mode === 'local2p'
                    ? zh ? `玩家 ${winner} 獲勝！` : `Player ${winner} Wins!`
                    : winner === 1
                      ? zh ? '勝利！全數擊沉' : 'Victory!'
                      : zh ? '戰敗！' : 'Defeat!'
                  : mode === 'ai' && turn === 2
                    ? zh ? '電腦瞄準中…' : 'AI Firing…'
                    : zh ? `玩家 ${turn} 回合` : `Player ${turn} Turn`}
              </span>
              {lastMsg ? <span className="truncate font-bold text-slate-700">{lastMsg}</span> : null}
            </div>
            <div className="flex items-center gap-1.5 font-black text-slate-700">
              <span className="rounded-lg bg-emerald-50 px-1.5 py-0.5 text-emerald-800 tabular-nums">
                {zh ? `中 ${myHits}/${BS_TOTAL_SHIP_CELLS}` : `Hit ${myHits}/${BS_TOTAL_SHIP_CELLS}`}
              </span>
              <span className="rounded-lg bg-rose-50 px-1.5 py-0.5 text-rose-800 tabular-nums">
                {zh ? `損 ${oppHits}/${BS_TOTAL_SHIP_CELLS}` : `Tkn ${oppHits}/${BS_TOTAL_SHIP_CELLS}`}
              </span>
            </div>
          </section>

          {turnShotDone && mode === 'local2p' && phase === 'playing' ? (
            <div className="flex shrink-0 items-center justify-center">
              <button
                type="button"
                onClick={handlePassTurn}
                className="rounded-xl border-2 border-amber-600 bg-amber-400 px-5 py-1.5 text-xs font-black text-amber-950 shadow active:brightness-95"
              >
                {zh ? `交給玩家 ${turn === 1 ? 2 : 1}` : `Pass to Player ${turn === 1 ? 2 : 1}`}
              </button>
            </div>
          ) : null}

          <div className="grid shrink-0 grid-cols-2 gap-1.5 md:hidden">
            <button
              type="button"
              onClick={() => setMobileTab('enemy')}
              className={`inline-flex items-center justify-center gap-1 rounded-xl border-2 py-1 text-xs font-black ${
                mobileTab === 'enemy' ? 'border-rose-500 bg-rose-500 text-white' : 'border-slate-200 bg-white text-slate-600'
              }`}
            >
              <Crosshair className="h-3.5 w-3.5" />
              {zh ? '敵方海域' : 'Enemy'}
            </button>
            <button
              type="button"
              onClick={() => setMobileTab('own')}
              className={`inline-flex items-center justify-center gap-1 rounded-xl border-2 py-1 text-xs font-black ${
                mobileTab === 'own' ? 'border-sky-600 bg-sky-600 text-white' : 'border-slate-200 bg-white text-slate-600'
              }`}
            >
              <Anchor className="h-3.5 w-3.5" />
              {zh ? '我方艦隊' : 'My Fleet'}
            </button>
          </div>

          <div ref={boardSize.ref} className="relative flex min-h-0 flex-1 items-center justify-center gap-3 overflow-hidden">
            {/* Enemy radar (fire target) */}
            <section
              className={`${mobileTab === 'enemy' ? 'flex' : 'hidden'} flex-col items-center gap-1.5 rounded-2xl border-2 border-rose-200 bg-white p-2 shadow-sm md:flex`}
            >
              <div className="hidden items-center gap-1 text-xs font-black text-rose-800 md:flex">
                <Crosshair className="h-3.5 w-3.5" />
                <span>{zh ? '敵方海域（點擊開砲）' : 'Enemy Waters (Tap to Fire)'}</span>
              </div>
              <div
                className="grid gap-0.5 rounded-2xl border-4 border-slate-800 bg-slate-900 p-1"
                style={{
                  width: battleGridSide,
                  height: battleGridSide,
                  gridTemplateColumns: `repeat(${BS_SIZE}, minmax(0, 1fr))`,
                  gridTemplateRows: `repeat(${BS_SIZE}, minmax(0, 1fr))`,
                }}
                role="grid"
                aria-label={zh ? '敵方雷達棋盤' : 'Enemy radar grid'}
              >
                {Array.from({ length: BS_SIZE }, (_, r) =>
                  Array.from({ length: BS_SIZE }, (_, c) => {
                    const ch = targetGrid[r * BS_SIZE + c];
                    const disabled =
                      phase !== 'playing' || turnShotDone || (mode === 'ai' && turn !== 1) || ch !== '0';
                    return (
                      <button
                        key={`${r}-${c}`}
                        type="button"
                        data-testid={`bs-target-${r}-${c}`}
                        disabled={disabled}
                        onClick={() => handleFire(r, c)}
                        aria-label={`${zh ? '射擊' : 'Fire'} ${r + 1},${c + 1}`}
                        className={[
                          'flex h-full w-full items-center justify-center rounded-[3px] border text-[10px] font-black transition-colors',
                          ch === '2'
                            ? 'border-rose-300 bg-rose-600 text-white'
                            : ch === '1'
                              ? 'border-sky-300 bg-sky-200 text-sky-800'
                              : 'border-emerald-900 bg-emerald-950/90 hover:bg-emerald-800 disabled:hover:bg-emerald-950/90',
                        ].join(' ')}
                      >
                        {ch === '2' ? '✕' : ch === '1' ? '•' : ''}
                      </button>
                    );
                  }),
                )}
              </div>
              <div className="flex flex-wrap justify-center gap-1">
                {FLEET_SPECS.map((sp) => {
                  const sunk = mySunkList.includes(sp.id);
                  return (
                    <span
                      key={sp.id}
                      className={`rounded-md px-1.5 py-0.5 text-[10px] font-bold ${
                        sunk ? 'bg-rose-100 text-rose-700 line-through' : 'bg-slate-100 text-slate-600'
                      }`}
                    >
                      {zh ? sp.label.zhTW : sp.label.en}
                    </span>
                  );
                })}
              </div>
            </section>

            {/* Own fleet */}
            <section
              className={`${mobileTab === 'own' ? 'flex' : 'hidden'} flex-col items-center gap-1.5 rounded-2xl border-2 border-sky-200 bg-white p-2 shadow-sm md:flex`}
            >
              <div className="hidden items-center gap-1 text-xs font-black text-sky-800 md:flex">
                <Anchor className="h-3.5 w-3.5" />
                <span>{zh ? '我方海域' : 'Your Fleet'}</span>
              </div>
              <div
                className="grid gap-0.5 rounded-2xl border-4 border-sky-900 bg-sky-950 p-1"
                style={{
                  width: battleGridSide,
                  height: battleGridSide,
                  gridTemplateColumns: `repeat(${BS_SIZE}, minmax(0, 1fr))`,
                  gridTemplateRows: `repeat(${BS_SIZE}, minmax(0, 1fr))`,
                }}
                aria-label={zh ? '我方艦隊棋盤' : 'Own fleet grid'}
              >
                {Array.from({ length: BS_SIZE }, (_, r) =>
                  Array.from({ length: BS_SIZE }, (_, c) => {
                    const hasShip = myFleetMap.has(`${r},${c}`);
                    const ch = incomingGrid[r * BS_SIZE + c];
                    return (
                      <div
                        key={`${r}-${c}`}
                        className={[
                          'flex h-full w-full items-center justify-center rounded-[3px] border text-[10px] font-black',
                          ch === '2'
                            ? 'border-rose-300 bg-rose-600 text-white'
                            : ch === '1'
                              ? 'border-sky-300 bg-sky-200 text-sky-800'
                              : hasShip
                                ? 'border-slate-700 bg-slate-500'
                                : 'border-sky-800 bg-sky-500/80',
                        ].join(' ')}
                      >
                        {ch === '2' ? '✕' : ch === '1' ? '•' : ''}
                      </div>
                    );
                  }),
                )}
              </div>
            </section>

            {phase === 'ended' ? (
              <div className="absolute inset-0 z-30 flex items-center justify-center p-4">
                <div className="flex flex-wrap items-center justify-center gap-3 rounded-2xl border-2 border-amber-300 bg-amber-50/95 px-5 py-3 shadow-xl backdrop-blur-sm">
                  <Trophy className="h-5 w-5 text-amber-500" />
                  <span className="text-sm font-black text-amber-950">
                    {mode === 'local2p'
                      ? zh ? `玩家 ${winner} 獲勝！` : `Player ${winner} Wins!`
                      : winner === 1
                        ? zh ? '恭喜你贏得海戰！' : 'You won the battle!'
                        : zh ? '再接再厲！' : 'Better luck next time!'}
                  </span>
                  <button
                    type="button"
                    onClick={() => resetGame()}
                    className="rounded-xl bg-sky-600 px-4 py-1.5 text-xs font-black text-white"
                  >
                    {zh ? '再玩一局' : 'Play Again'}
                  </button>
                </div>
              </div>
            ) : null}
          </div>
        </div>
      )}
    </main>
  );
}

export default BattleshipGame;

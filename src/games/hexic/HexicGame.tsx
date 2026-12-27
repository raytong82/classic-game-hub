import { Suspense, lazy, useEffect, useMemo, useState } from 'react';
import confetti from 'canvas-confetti';
import {
  Lightbulb,
  RotateCcw,
  RotateCw,
  Shuffle,
  Star,
  Trophy,
  User,
  Users,
  Wifi,
} from 'lucide-react';
import {
  playGameOver,
  playHint,
  playMatch,
  playMismatch,
  playSelect,
  playShuffle,
  playStageClear,
  unlockAudio,
} from '../../platform/audio';
import type { GameShellProps } from '../../platform/types';
import {
  HEXIC_CONFIGS,
  applyHexRotation,
  createHexBoard,
  findHexHint,
  getTriadVertices,
  hexCenter,
  shuffleHexBoard,
  type HexBoard,
  type HexicDifficulty,
} from './engine/hexic';
import {
  readHexicRecords,
  saveHexicDuel,
  saveHexicScore,
  type HexicRecords,
} from './storage/records';

const HexicOnlineView = lazy(() => import('./online/HexicOnlineView'));

export const HEX_COLORS = [
  { fill: '#ef4444', stroke: '#991b1b', hi: '#fca5a5' }, // Red
  { fill: '#3b82f6', stroke: '#1e3a8a', hi: '#93c5fd' }, // Blue
  { fill: '#10b981', stroke: '#065f46', hi: '#6ee7b7' }, // Emerald
  { fill: '#f59e0b', stroke: '#92400e', hi: '#fde68a' }, // Amber
  { fill: '#a855f7', stroke: '#581c87', hi: '#d8b4fe' }, // Purple
  { fill: '#06b6d4', stroke: '#155e75', hi: '#67e8f9' }, // Cyan
  { fill: '#ec4899', stroke: '#831843', hi: '#f9a8d4' }, // Pink
];

export function HexPolygonPoints(cx: number, cy: number, r: number): string {
  const pts: string[] = [];
  for (let i = 0; i < 6; i++) {
    const a = (Math.PI / 3) * i;
    pts.push(`${(cx + Math.cos(a) * r).toFixed(2)},${(cy + Math.sin(a) * r).toFixed(2)}`);
  }
  return pts.join(' ');
}

export function HexicGame({ language, muted, isOnline = true }: GameShellProps) {
  const zh = language === 'zhTW';
  const [mode, setMode] = useState<'solo' | 'local2p'>('solo');
  const [onlineOpen, setOnlineOpen] = useState(false);
  const [offlineWarn, setOfflineWarn] = useState(false);
  const [difficulty, setDifficulty] = useState<HexicDifficulty>('normal');
  const cfg = HEXIC_CONFIGS[difficulty];

  const [board, setBoard] = useState<HexBoard>(() =>
    createHexBoard(cfg.rows, cfg.cols, cfg.colors),
  );
  const [selectedTriadId, setSelectedTriadId] = useState<number | null>(null);
  const [hintDir, setHintDir] = useState<'cw' | 'ccw' | null>(null);
  const [soloScore, setSoloScore] = useState(0);
  const [movesLeft, setMovesLeft] = useState(cfg.soloMoves);
  const [duelScores, setDuelScores] = useState<[number, number]>([0, 0]);
  const [duelTurn, setDuelTurn] = useState<0 | 1>(0);
  const [duelTurnsLeft, setDuelTurnsLeft] = useState(cfg.duelTurns * 2);
  const [lastMsg, setLastMsg] = useState('');
  const [records, setRecords] = useState<HexicRecords>(() => readHexicRecords());
  const [ended, setEnded] = useState(false);

  const triads = useMemo(() => getTriadVertices(cfg.rows, cfg.cols), [cfg.rows, cfg.cols]);
  const selectedTriad = selectedTriadId !== null ? triads[selectedTriadId] ?? null : null;
  const selectedCellSet = useMemo(() => {
    const s = new Set<string>();
    if (selectedTriad) {
      for (const p of selectedTriad.cells) s.add(`${p.r},${p.c}`);
    }
    return s;
  }, [selectedTriad]);

  // SVG viewport geometry
  const R = 28;
  const pad = 34;
  const maxX = (cfg.cols - 1) * 1.5 * R + R;
  const maxY = (cfg.rows - 0.5) * Math.sqrt(3) * R + R;
  const vbW = Math.ceil(maxX + pad * 2);
  const vbH = Math.ceil(maxY + pad * 2);

  const resetGame = (nextMode = mode, nextDiff = difficulty) => {
    const c = HEXIC_CONFIGS[nextDiff];
    setOnlineOpen(false);
    setOfflineWarn(false);
    setMode(nextMode);
    setDifficulty(nextDiff);
    setBoard(createHexBoard(c.rows, c.cols, c.colors));
    setSelectedTriadId(null);
    setHintDir(null);
    setSoloScore(0);
    setMovesLeft(c.soloMoves);
    setDuelScores([0, 0]);
    setDuelTurn(0);
    setDuelTurnsLeft(c.duelTurns * 2);
    setLastMsg('');
    setEnded(false);
  };

  useEffect(() => {
    if (!ended) return;
    if (mode === 'solo') {
      setRecords(saveHexicScore(difficulty, soloScore));
      if (soloScore >= 1000) {
        playStageClear(muted);
        try {
          void confetti({ particleCount: 75, spread: 70, origin: { y: 0.6 } });
        } catch {}
      } else {
        playGameOver(muted);
      }
    } else {
      setRecords(saveHexicDuel());
      playStageClear(muted);
      try {
        void confetti({ particleCount: 75, spread: 70, origin: { y: 0.6 } });
      } catch {}
    }
  }, [difficulty, ended, mode, muted, soloScore]);

  const handleRotate = (dir: 'cw' | 'ccw') => {
    if (ended || !selectedTriad) return;
    unlockAudio();
    const res = applyHexRotation(board, selectedTriad, dir, cfg.colors);
    if (!res.valid) {
      playMismatch(muted);
      setLastMsg(zh ? '無法形成同色三角形或 6 連花環' : 'No match on that rotation');
      return;
    }
    let nextBoard = res.board;
    let shuffled = false;
    if (!findHexHint(nextBoard)) {
      nextBoard = shuffleHexBoard(cfg.rows, cfg.cols, cfg.colors);
      shuffled = true;
    }
    setBoard(nextBoard);
    setHintDir(null);
    playMatch(Math.min(4, res.cascades), muted);
    const starNote = res.starsCreated > 0 ? (zh ? ' ★誕生星寶石！' : ' ★Star created!') : '';
    const comboNote = res.cascades > 1 ? ` ×${res.cascades}` : '';
    setLastMsg(
      `+${res.scoreDelta}${comboNote}${starNote}${shuffled ? (zh ? '（已自動重排）' : ' (auto-shuffled)') : ''}`,
    );

    if (mode === 'solo') {
      setSoloScore((s) => s + res.scoreDelta);
      setMovesLeft((m) => {
        const nm = m - 1;
        if (nm <= 0) setEnded(true);
        return nm;
      });
    } else {
      setDuelScores((prev) =>
        duelTurn === 0
          ? [prev[0] + res.scoreDelta, prev[1]]
          : [prev[0], prev[1] + res.scoreDelta],
      );
      setDuelTurn((t) => (t === 0 ? 1 : 0));
      setDuelTurnsLeft((m) => {
        const nm = m - 1;
        if (nm <= 0) setEnded(true);
        return nm;
      });
    }
  };

  const handleHint = () => {
    if (ended) return;
    const h = findHexHint(board);
    if (!h) {
      setBoard(shuffleHexBoard(cfg.rows, cfg.cols, cfg.colors));
      playShuffle(muted);
      return;
    }
    setSelectedTriadId(h.triadId);
    setHintDir(h.dir);
    playHint(muted);
    setLastMsg(
      h.dir === 'cw'
        ? zh ? '提示：已標示頂點，請按「順時針 ↻」' : 'Hint: Click Rotate CW ↻'
        : zh ? '提示：已標示頂點，請按「逆時針 ↺」' : 'Hint: Click Rotate CCW ↺',
    );
  };

  return (
    <main className="mx-auto flex w-full max-w-3xl flex-col gap-3 px-2.5 py-3 sm:gap-4 sm:px-5 sm:py-4">
      <section className="rounded-2xl border border-indigo-200 bg-white/95 p-3 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => resetGame('solo', difficulty)}
              className={`inline-flex items-center gap-1 rounded-xl border-2 px-2.5 py-1 text-xs font-extrabold ${
                !onlineOpen && mode === 'solo'
                  ? 'border-indigo-600 bg-indigo-600 text-white'
                  : 'border-slate-200 bg-white text-slate-700'
              }`}
            >
              <User className="h-3.5 w-3.5" />
              {zh ? '單人模式' : 'Solo'}
            </button>
            <button
              type="button"
              onClick={() => resetGame('local2p', difficulty)}
              className={`inline-flex items-center gap-1 rounded-xl border-2 px-2.5 py-1 text-xs font-extrabold ${
                !onlineOpen && mode === 'local2p'
                  ? 'border-indigo-600 bg-indigo-600 text-white'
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
              className={`inline-flex items-center gap-1 rounded-xl border-2 px-2.5 py-1 text-xs font-extrabold ${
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
            <span className="inline-flex items-center gap-1 text-xs font-bold text-indigo-900">
              <Trophy className="h-4 w-4 text-amber-500" />
              {records[difficulty].bestScore}
            </span>
          ) : null}
        </div>

        {offlineWarn ? (
          <div className="mt-2 rounded-xl border border-amber-200 bg-amber-50 px-3 py-1.5 text-xs font-bold text-amber-900">
            {zh
              ? '目前為離線模式，線上競速需要網路；單人與本機雙人可離線遊玩。'
              : 'Offline mode — Online 2P race needs internet.'}
          </div>
        ) : null}

        {!onlineOpen ? (
          <>
            <div className="mt-2 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-2">
              <div className="flex flex-wrap gap-1.5">
                {(['easy', 'normal', 'hard'] as HexicDifficulty[]).map((d) => (
                  <button
                    key={d}
                    type="button"
                    onClick={() => resetGame(mode, d)}
                    className={`rounded-lg px-2 py-1 text-xs font-bold ${
                      difficulty === d ? 'bg-amber-400 text-amber-950' : 'bg-slate-100 text-slate-600'
                    }`}
                  >
                    {d === 'easy' ? (zh ? '簡單 (5色)' : 'Easy') : d === 'normal' ? (zh ? '普通 (6色)' : 'Normal') : zh ? '困難 (7色)' : 'Hard'}
                  </button>
                ))}
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={handleHint}
                  disabled={ended}
                  className="inline-flex items-center gap-1 rounded-xl border border-amber-300 bg-amber-50 px-2.5 py-1 text-xs font-extrabold text-amber-900 disabled:opacity-45"
                >
                  <Lightbulb className="h-3.5 w-3.5" />
                  {zh ? '提示' : 'Hint'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setBoard(shuffleHexBoard(cfg.rows, cfg.cols, cfg.colors));
                    setSelectedTriadId(null);
                    setHintDir(null);
                    playShuffle(muted);
                  }}
                  disabled={ended}
                  className="inline-flex items-center gap-1 rounded-xl border border-sky-200 bg-sky-50 px-2.5 py-1 text-xs font-extrabold text-sky-800 disabled:opacity-45"
                >
                  <Shuffle className="h-3.5 w-3.5" />
                  {zh ? '重排' : 'Shuffle'}
                </button>
                <button
                  type="button"
                  onClick={() => resetGame()}
                  className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-extrabold text-slate-700"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  {zh ? '重開' : 'Restart'}
                </button>
              </div>
            </div>

            <div className="mt-2 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-2 text-xs font-black">
              {mode === 'solo' ? (
                <div className="flex items-center gap-2">
                  <span data-testid="hexic-score" className="rounded-lg bg-indigo-50 px-2.5 py-1 text-indigo-900">
                    {zh ? `分數 ${soloScore}` : `Score ${soloScore}`}
                  </span>
                  <span data-testid="hexic-moves" className="rounded-lg bg-sky-50 px-2.5 py-1 text-sky-900">
                    {zh ? `剩餘步數 ${movesLeft}` : `Moves ${movesLeft}`}
                  </span>
                </div>
              ) : (
                <div className="flex flex-wrap items-center gap-2">
                  <span className={`rounded-lg px-2.5 py-1 ${duelTurn === 0 && !ended ? 'bg-rose-600 text-white' : 'bg-rose-50 text-rose-800'}`}>
                    P1: {duelScores[0]}
                  </span>
                  <span className={`rounded-lg px-2.5 py-1 ${duelTurn === 1 && !ended ? 'bg-sky-600 text-white' : 'bg-sky-50 text-sky-800'}`}>
                    P2: {duelScores[1]}
                  </span>
                  <span className="rounded-lg bg-slate-100 px-2 py-1 text-slate-700">
                    {zh ? `剩餘 ${duelTurnsLeft} 回` : `${duelTurnsLeft} turns`}
                  </span>
                </div>
              )}
              {lastMsg ? <span className="text-emerald-700">{lastMsg}</span> : null}
            </div>
          </>
        ) : null}
      </section>

      {onlineOpen ? (
        <Suspense
          fallback={
            <div className="rounded-2xl border border-indigo-200 bg-white p-8 text-center text-sm font-bold text-indigo-700">
              {zh ? '載入線上競速模組中…' : 'Loading Online 2P Race…'}
            </div>
          }
        >
          <HexicOnlineView language={language} muted={muted} />
        </Suspense>
      ) : (
        <section className="flex flex-col items-center gap-3 rounded-3xl border-2 border-indigo-900 bg-indigo-950 p-2.5 shadow-xl sm:p-4">
          <svg
            viewBox={`0 0 ${vbW} ${vbH}`}
            className="w-full max-w-[460px] select-none touch-manipulation"
            role="img"
            aria-label={zh ? '蜂巢寶石棋盤' : 'Hexic board'}
          >
            {/* Hex cells */}
            {board.map((row, r) =>
              row.map((gem, c) => {
                const pt = hexCenter(r, c, R);
                const cx = pad + pt.x;
                const cy = pad + pt.y;
                const palette = HEX_COLORS[gem.color % HEX_COLORS.length];
                const isSel = selectedCellSet.has(`${r},${c}`);
                return (
                  <g key={`${r}-${c}`}>
                    <polygon
                      points={HexPolygonPoints(cx, cy, R - 1.5)}
                      fill={palette.fill}
                      stroke={isSel ? '#fde047' : '#1e1b4b'}
                      strokeWidth={isSel ? 4 : 2.2}
                    />
                    <circle cx={cx - 6} cy={cy - 6} r="4.5" fill={palette.hi} fillOpacity="0.45" />
                    {gem.star ? (
                      <polygon
                        points={`${cx},${cy - 11} ${cx + 3},${cy - 3} ${cx + 11},${cy - 3} ${cx + 5},${cy + 2} ${cx + 7},${cy + 10} ${cx},${cy + 5} ${cx - 7},${cy + 10} ${cx - 5},${cy + 2} ${cx - 11},${cy - 3} ${cx - 3},${cy - 3}`}
                        fill="#fef08a"
                        stroke="#713f12"
                        strokeWidth="1.5"
                      />
                    ) : null}
                  </g>
                );
              }),
            )}

            {/* Triad vertex handles */}
            {triads.map((t) => {
              const vx = pad + t.x * R;
              const vy = pad + t.y * R;
              const isSel = selectedTriadId === t.id;
              return (
                <g
                  key={t.id}
                  data-testid={`hexic-triad-${t.id}`}
                  onClick={() => {
                    if (ended) return;
                    unlockAudio();
                    setSelectedTriadId(t.id);
                    setHintDir(null);
                    playSelect(muted);
                  }}
                  className="cursor-pointer"
                >
                  <circle cx={vx} cy={vy} r="13" fill="transparent" />
                  <circle
                    cx={vx}
                    cy={vy}
                    r={isSel ? 8.5 : 5.5}
                    fill={isSel ? '#fde047' : '#ffffff'}
                    fillOpacity={isSel ? 1 : 0.72}
                    stroke="#1e1b4b"
                    strokeWidth={isSel ? 2.5 : 1.5}
                  />
                </g>
              );
            })}
          </svg>

          <div className="flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              data-testid="hexic-rotate-ccw"
              disabled={ended || !selectedTriad}
              onClick={() => handleRotate('ccw')}
              className={[
                'inline-flex items-center gap-1.5 rounded-xl border-b-4 border-sky-800 bg-sky-500 px-5 py-2 text-sm font-black text-white shadow disabled:opacity-40',
                hintDir === 'ccw' ? 'tool-ready-amber ring-2 ring-amber-300' : '',
              ].join(' ')}
            >
              <RotateCcw className="h-4 w-4" />
              {zh ? '逆時針 ↺' : 'Rotate CCW'}
            </button>
            <button
              type="button"
              data-testid="hexic-rotate-cw"
              disabled={ended || !selectedTriad}
              onClick={() => handleRotate('cw')}
              className={[
                'inline-flex items-center gap-1.5 rounded-xl border-b-4 border-amber-700 bg-amber-400 px-5 py-2 text-sm font-black text-amber-950 shadow disabled:opacity-40',
                hintDir === 'cw' ? 'tool-ready-amber ring-2 ring-white' : '',
              ].join(' ')}
            >
              <RotateCw className="h-4 w-4" />
              {zh ? '順時針 ↻' : 'Rotate CW'}
            </button>
          </div>

          <p className="flex items-center gap-1.5 text-center text-xs text-indigo-200">
            <Star className="h-3.5 w-3.5 text-amber-300" />
            {zh
              ? '點擊三顆寶石交界白點選擇群組，再按順時針或逆時針旋轉凑成同色三角形（6 連花環可產生星寶石）。'
              : 'Tap any white vertex between 3 gems, then rotate CW or CCW to form matching triangles (6-ring creates a Star!).'}
          </p>

          {ended ? (
            <div className="flex flex-wrap items-center justify-center gap-3 rounded-2xl border-2 border-amber-300 bg-amber-50 px-4 py-3 text-amber-950">
              <Trophy className="h-5 w-5 text-amber-500" />
              <span className="text-sm font-black">
                {mode === 'solo'
                  ? zh ? `遊戲結束！總分 ${soloScore}` : `Final Score: ${soloScore}`
                  : duelScores[0] === duelScores[1]
                    ? zh ? `平手！(${duelScores[0]} : ${duelScores[1]})` : `Draw! (${duelScores[0]} : ${duelScores[1]})`
                    : duelScores[0] > duelScores[1]
                      ? zh ? `玩家 1 獲勝！(${duelScores[0]} : ${duelScores[1]})` : `P1 Wins! (${duelScores[0]} : ${duelScores[1]})`
                      : zh ? `玩家 2 獲勝！(${duelScores[1]} : ${duelScores[0]})` : `P2 Wins! (${duelScores[1]} : ${duelScores[0]})`}
              </span>
              <button
                type="button"
                onClick={() => resetGame()}
                className="rounded-xl bg-indigo-600 px-3.5 py-1.5 text-xs font-black text-white"
              >
                {zh ? '再玩一局' : 'Play Again'}
              </button>
            </div>
          ) : null}
        </section>
      )}
    </main>
  );
}

export default HexicGame;

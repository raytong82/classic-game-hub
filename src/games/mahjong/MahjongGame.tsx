import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import confetti from 'canvas-confetti';
import { Lightbulb, RotateCcw, Shuffle, Trophy, Undo2 } from 'lucide-react';
import { playHint, playMatch, playMismatch, playSelect, playShuffle, playStageClear, unlockAudio } from '../../platform/audio';
import { LandscapeHintBar } from '../../platform/layout/LandscapeHintBar';
import { useContainerSize } from '../../platform/layout/useContainerSize';
import type { GameShellProps } from '../../platform/types';
import { MahjongTileSvg } from './components/MahjongTileSvg';
import {
  MAHJONG_LAYOUT_NAMES,
  findMahjongHint,
  generateSolvableMahjong,
  isMahjongTileFree,
  shuffleRemainingMahjong,
  type MahjongLayoutId,
  type MahjongTile,
} from './engine/mahjong';
import { readMahjongRecords, saveMahjongWin, type MahjongRecords } from './storage/records';

import { clearSavedSession, readSavedSession, useGameSessionSave } from '../../platform/sessionSave';

interface SavedMahjong {
  layout: MahjongLayoutId;
  tiles: MahjongTile[];
  elapsedSec: number;
}

export function MahjongGame({ language, muted }: GameShellProps) {
  const zh = language === 'zhTW';
  const [saved] = useState<SavedMahjong | null>(() => readSavedSession<SavedMahjong>('mahjong'));
  const [layout, setLayout] = useState<MahjongLayoutId>(() => saved?.layout ?? 'turtle');
  const [tiles, setTiles] = useState<MahjongTile[]>(() => saved?.tiles ?? generateSolvableMahjong('turtle'));
  const [selectedIdx, setSelectedIdx] = useState<number | null>(null);
  const [hintPair, setHintPair] = useState<[number, number] | null>(null);
  const [history, setHistory] = useState<Array<[number, number]>>([]);
  const [elapsedSec, setElapsedSec] = useState(() => saved?.elapsedSec ?? 0);
  const [won, setWon] = useState(false);
  const [records, setRecords] = useState<MahjongRecords>(() => readMahjongRecords());
  const savedRef = useRef(false);

  const { ref: arenaRef, size: arenaSize } = useContainerSize<HTMLDivElement>(340, 320);

  const remaining = useMemo(() => tiles.filter((t) => !t.removed).length, [tiles]);
  const freeSet = useMemo(() => {
    const s = new Set<number>();
    tiles.forEach((t, i) => {
      if (!t.removed && isMahjongTileFree(tiles, i)) s.add(i);
    });
    return s;
  }, [tiles]);

  const noMovesLeft = !won && remaining > 0 && findMahjongHint(tiles) === null;

  useGameSessionSave<SavedMahjong>({
    gameId: 'mahjong',
    canSave: !won && remaining < tiles.length,
    getSnapshot: () => ({ layout, tiles, elapsedSec }),
  });

  useEffect(() => {
    if (won) clearSavedSession('mahjong');
  }, [won]);

  useEffect(() => {
    if (won) return;
    const id = window.setInterval(() => setElapsedSec((s) => s + 1), 1000);
    return () => window.clearInterval(id);
  }, [won]);

  const resetGame = useCallback((nextLayout: MahjongLayoutId = layout) => {
    clearSavedSession('mahjong');
    setLayout(nextLayout);
    setTiles(generateSolvableMahjong(nextLayout));
    setSelectedIdx(null);
    setHintPair(null);
    setHistory([]);
    setElapsedSec(0);
    setWon(false);
    savedRef.current = false;
  }, [layout]);

  const handleTileClick = (idx: number) => {
    if (won || !freeSet.has(idx)) {
      if (!won && !tiles[idx].removed) playMismatch(muted);
      return;
    }
    unlockAudio();
    if (selectedIdx === null) {
      playSelect(muted);
      setSelectedIdx(idx);
      return;
    }
    if (selectedIdx === idx) {
      setSelectedIdx(null);
      return;
    }
    if (tiles[selectedIdx].faceId === tiles[idx].faceId) {
      const next = tiles.map((t, i) => (i === selectedIdx || i === idx ? { ...t, removed: true } : t));
      setTiles(next);
      setHistory((prev) => [...prev, [selectedIdx, idx]]);
      setSelectedIdx(null);
      setHintPair(null);
      const left = next.filter((t) => !t.removed).length;
      if (left === 0) {
        setWon(true);
        if (!savedRef.current) {
          savedRef.current = true;
          setRecords(saveMahjongWin(elapsedSec));
          playStageClear(muted);
          try { void confetti({ particleCount: 90, spread: 75, origin: { y: 0.6 } }); } catch {}
        }
      } else {
        playMatch(1, muted);
      }
    } else {
      playMismatch(muted);
      setSelectedIdx(idx);
    }
  };

  const handleHint = () => {
    unlockAudio();
    const pair = findMahjongHint(tiles);
    if (pair) { setHintPair(pair); playHint(muted); }
    else playMismatch(muted);
  };

  const handleShuffle = () => {
    unlockAudio();
    setTiles((prev) => shuffleRemainingMahjong(prev));
    setSelectedIdx(null);
    setHintPair(null);
    playShuffle(muted);
  };

  const handleUndo = () => {
    if (history.length === 0 || won) return;
    const [a, b] = history[history.length - 1];
    setHistory((prev) => prev.slice(0, -1));
    setTiles((prev) => prev.map((t, i) => (i === a || i === b ? { ...t, removed: false } : t)));
    setSelectedIdx(null);
    setHintPair(null);
    playSelect(muted);
  };

  // Compute bounding box in half-grid coords
  const bounds = useMemo(() => {
    let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
    for (const t of tiles) {
      if (t.x < minX) minX = t.x;
      if (t.x + 2 > maxX) maxX = t.x + 2;
      if (t.y < minY) minY = t.y;
      if (t.y + 2 > maxY) maxY = t.y + 2;
    }
    return { minX, minY, spanX: maxX - minX, spanY: maxY - minY };
  }, [tiles]);

  // Half-unit size so tile (2 x 2 half-units) fits inside arena
  const tileAspect = 1.28;
  const maxUnitW = (arenaSize.width - 28) / bounds.spanX;
  const maxUnitH = (arenaSize.height - 28) / (bounds.spanY * tileAspect);
  const unitPx = Math.max(10, Math.min(28, Math.min(maxUnitW, maxUnitH)));
  const tileW = unitPx * 2;
  const tileH = unitPx * 2 * tileAspect;
  const boardW = bounds.spanX * unitPx;
  const boardH = bounds.spanY * unitPx * tileAspect;

  const sortedIndices = useMemo(
    () =>
      tiles
        .map((t, idx) => ({ t, idx }))
        .sort((a, b) => a.t.z - b.t.z || a.t.y - b.t.y || a.t.x - b.t.x)
        .map((x) => x.idx),
    [tiles],
  );

  return (
    <main className="mx-auto flex h-full min-h-0 w-full max-w-5xl flex-col gap-1.5 overflow-hidden px-2 py-1.5 sm:gap-2 sm:px-4 sm:py-2">
      <LandscapeHintBar gameId="mahjong" language={language} />

      <section className="shrink-0 rounded-2xl border border-emerald-200 bg-white/95 p-2 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-1.5">
          <div className="flex flex-wrap items-center gap-1">
            {(['turtle', 'pyramid', 'fortress'] as MahjongLayoutId[]).map((l) => (
              <button
                key={l}
                type="button"
                onClick={() => resetGame(l)}
                className={`rounded-lg px-2 py-1 text-[11px] font-extrabold sm:text-xs ${layout === l ? 'bg-emerald-700 text-white' : 'bg-slate-100 text-slate-700'}`}
              >
                {MAHJONG_LAYOUT_NAMES[l][language]}
              </button>
            ))}
          </div>
          <div className="flex items-center gap-1.5 text-xs font-black text-slate-700">
            <span>{zh ? `剩 ${remaining}` : `Left ${remaining}`}</span>
            <span className="font-mono text-emerald-700">{elapsedSec}s</span>
            <span className="hidden items-center gap-0.5 text-amber-700 sm:inline-flex"><Trophy className="h-3.5 w-3.5 text-amber-500" />{records.wins}</span>
            <button type="button" onClick={handleHint} className="inline-flex items-center gap-0.5 rounded-lg border border-amber-300 bg-amber-50 px-2 py-1 text-amber-900" aria-label={zh ? '提示' : 'Hint'}><Lightbulb className="h-3.5 w-3.5" /></button>
            <button type="button" onClick={handleShuffle} className="inline-flex items-center gap-0.5 rounded-lg border border-emerald-300 bg-emerald-50 px-2 py-1 text-emerald-900" aria-label={zh ? '重洗' : 'Shuffle'}><Shuffle className="h-3.5 w-3.5" /></button>
            <button type="button" onClick={handleUndo} disabled={history.length === 0} className="rounded-lg border border-slate-200 bg-slate-50 px-2 py-1 disabled:opacity-40" aria-label={zh ? '悔步' : 'Undo'}><Undo2 className="h-3.5 w-3.5" /></button>
            <button type="button" onClick={() => resetGame()} className="rounded-lg border border-sky-200 bg-sky-50 px-2 py-1 text-sky-800" aria-label={zh ? '重開' : 'Restart'}><RotateCcw className="h-3.5 w-3.5" /></button>
          </div>
        </div>
      </section>

      <div ref={arenaRef} className="relative flex min-h-0 flex-1 items-center justify-center overflow-hidden rounded-3xl border-4 border-emerald-900 bg-emerald-800 shadow-inner">
        <div className="relative" style={{ width: boardW, height: boardH }} data-testid="mahjong-board">
          {sortedIndices.map((idx) => {
            const t = tiles[idx];
            if (t.removed) return null;
            const free = freeSet.has(idx);
            const isSel = selectedIdx === idx;
            const isHint = hintPair !== null && (hintPair[0] === idx || hintPair[1] === idx);
            const left = (t.x - bounds.minX) * unitPx - t.z * 2.5;
            const top = (t.y - bounds.minY) * unitPx * tileAspect - t.z * 3.5;
            return (
              <button
                key={t.id}
                type="button"
                data-testid={`mahjong-tile-${t.id}`}
                data-free={free ? 'true' : 'false'}
                onClick={() => handleTileClick(idx)}
                style={{ left, top, width: tileW, height: tileH, zIndex: t.z * 100 + Math.round(t.y) * 2 }}
                className={`absolute p-0 focus:outline-none ${free ? 'cursor-pointer' : 'cursor-not-allowed'}`}
              >
                <MahjongTileSvg faceId={t.faceId} width={tileW} height={tileH} free={free} selected={isSel} hinted={isHint} />
              </button>
            );
          })}
        </div>

        {(won || noMovesLeft) ? (
          <div className="pointer-events-none absolute inset-0 z-30 flex items-center justify-center p-3">
            <div className="pointer-events-auto flex flex-wrap items-center justify-center gap-3 rounded-2xl border-2 border-amber-300 bg-amber-50/95 px-5 py-3 text-sm font-black text-amber-950 shadow-xl">
              <Trophy className="h-5 w-5 text-amber-500" />
              <span>{won ? (zh ? `恭喜過關！用時 ${elapsedSec} 秒` : `Cleared in ${elapsedSec}s!`) : zh ? '無可配對牌面，請免費重洗！' : 'No pairs left — free shuffle!'}</span>
              <button type="button" onClick={() => (won ? resetGame() : handleShuffle())} className="rounded-xl border-2 border-emerald-800 bg-emerald-600 px-3 py-1 text-xs font-black text-white">
                {won ? (zh ? '再玩一局' : 'Play Again') : zh ? '免費重洗' : 'Shuffle'}
              </button>
            </div>
          </div>
        ) : null}
      </div>
    </main>
  );
}
export default MahjongGame;

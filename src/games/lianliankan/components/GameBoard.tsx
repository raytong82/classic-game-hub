import { useEffect, useRef, useState } from 'react';
import type { Language } from '../../../platform/types';
import { resolveIconDef } from '../icons/iconPacks';
import type { Board, GridPos, IconPackId, MatchPath } from '../types';
import { ConnectionOverlay } from './ConnectionOverlay';

interface GameBoardProps {
  board: Board;
  iconPack: IconPackId;
  language: Language;
  selected: GridPos | null;
  hintPath: MatchPath | null;
  matchPath: MatchPath | null;
  clearingKeys: Set<string>;
  mismatchKeys: Set<string>;
  paused: boolean;
  onTileClick: (pos: GridPos) => void;
}

export function posKey(r: number, c: number): string {
  return `${r},${c}`;
}

export function GameBoard({
  board,
  iconPack,
  language,
  selected,
  hintPath,
  matchPath,
  clearingKeys,
  mismatchKeys,
  paused,
  onTileClick,
}: GameBoardProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const rows = board.length;
  const cols = rows > 0 ? board[0].length : 0;

  const [tileSize, setTileSize] = useState<number>(48);

  useEffect(() => {
    const el = containerRef.current;
    if (!el || rows === 0 || cols === 0) return;

    const recompute = () => {
      const rect = el.getBoundingClientRect();
      if (rect.width <= 0) return;
      const availW = Math.max(240, rect.width - 16);
      const viewportH = typeof window !== 'undefined' ? window.innerHeight : 800;
      const maxBoardH = Math.max(240, Math.min(590, viewportH - 285));
      const byWidth = availW / (cols + 1);
      const byHeight = maxBoardH / (rows + 1);
      const next = Math.floor(Math.max(24, Math.min(64, byWidth, byHeight)));
      setTileSize(next);
    };

    recompute();
    const ro = new ResizeObserver(recompute);
    ro.observe(el);
    window.addEventListener('resize', recompute);
    return () => {
      ro.disconnect();
      window.removeEventListener('resize', recompute);
    };
  }, [rows, cols]);

  const stageWidth = (cols + 1) * tileSize;
  const stageHeight = (rows + 1) * tileSize;
  const inset = tileSize <= 34 ? 1 : 2;
  const tilePadding = Math.max(1.5, Math.round(tileSize * 0.07));

  const hintSet = new Set<string>();
  if (hintPath) {
    hintSet.add(posKey(hintPath.a.r, hintPath.a.c));
    hintSet.add(posKey(hintPath.b.r, hintPath.b.c));
  }

  return (
    <div
      ref={containerRef}
      className="relative flex w-full items-center justify-center overflow-hidden rounded-3xl border-2 border-sky-200/90 bg-gradient-to-b from-sky-100/80 via-white/90 to-sky-100/70 p-2 shadow-inner sm:p-3"
    >
      <div
        className="relative select-none"
        style={{ width: stageWidth, height: stageHeight }}
        role="grid"
        aria-label={language === 'zhTW' ? '連連看棋盤' : 'Lianliankan board'}
      >
        {/* Subtle outer guide border */}
        <div
          className="pointer-events-none absolute rounded-xl border border-dashed border-sky-300/70 bg-white/45"
          style={{
            left: 0.5 * tileSize - 2,
            top: 0.5 * tileSize - 2,
            width: cols * tileSize + 4,
            height: rows * tileSize + 4,
          }}
        />

        {/* Tiles */}
        {!paused &&
          board.map((row, r) =>
            row.map((tile, c) => {
              if (!tile) return null;
              const key = posKey(r, c);
              const isSelected = selected !== null && selected.r === r && selected.c === c;
              const isHinted = hintSet.has(key);
              const isClearing = clearingKeys.has(key);
              const isMismatch = mismatchKeys.has(key);
              const iconDef = resolveIconDef(tile.iconId, iconPack);
              const label = iconDef.name[language];

              return (
                <button
                  key={tile.uid}
                  type="button"
                  data-testid={`tile-${r}-${c}`}
                  data-icon={tile.iconId}
                  data-hinted={isHinted ? 'true' : undefined}
                  data-selected={isSelected ? 'true' : undefined}
                  onClick={() => onTileClick({ r, c })}
                  aria-label={`${label} (${r + 1}, ${c + 1})`}
                  aria-pressed={isSelected}
                  style={{
                    position: 'absolute',
                    left: (0.5 + c) * tileSize + inset,
                    top: (0.5 + r) * tileSize + inset,
                    width: Math.max(20, tileSize - inset * 2),
                    height: Math.max(20, tileSize - inset * 2),
                    padding: `${tilePadding}px`,
                    boxSizing: 'border-box',
                    backgroundColor: iconDef.tileBg,
                    borderColor: isSelected ? '#0284c7' : isHinted ? '#f59e0b' : iconDef.tileBorder,
                    borderBottomColor: isSelected ? '#0369a1' : isHinted ? '#d97706' : iconDef.tileShadow,
                  }}
                  className={[
                    'tile-bevel flex items-center justify-center rounded-lg border-2 border-b-[3px] transition-transform duration-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-500',
                    isSelected ? 'tile-selected z-10 -translate-y-0.5 scale-[1.06]' : 'hover:-translate-y-[1px] hover:brightness-[1.03] active:translate-y-[1px]',
                    isHinted ? 'animate-tile-hint z-10 ring-2 ring-amber-400' : '',
                    isClearing ? 'animate-tile-pop z-20' : '',
                    isMismatch ? 'animate-tile-shake z-10 ring-2 ring-rose-500' : '',
                  ].join(' ')}
                >
                  {iconDef.renderSvg('block h-full w-full shrink-0 pointer-events-none')}
                </button>
              );
            }),
          )}

        {/* Hidden tile grid placeholder when paused */}
        {paused && (
          <div
            className="absolute rounded-xl bg-slate-200/80"
            style={{
              left: 0.5 * tileSize,
              top: 0.5 * tileSize,
              width: cols * tileSize,
              height: rows * tileSize,
            }}
          />
        )}

        {!paused && (
          <ConnectionOverlay
            rows={rows}
            cols={cols}
            tileSize={tileSize}
            matchPath={matchPath}
            hintPath={hintPath}
          />
        )}
      </div>
    </div>
  );
}

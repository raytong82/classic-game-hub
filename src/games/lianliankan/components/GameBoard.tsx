import { useEffect, useRef, useState } from 'react';
import type { Language } from '../../../platform/types';
import { TileCornerMark } from '../icons/cornerMark';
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

  const [tileSize, setTileSize] = useState<number>(40);

  useEffect(() => {
    const el = containerRef.current;
    if (!el || rows === 0 || cols === 0) return;

    const recompute = () => {
      const rect = el.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      const availW = Math.max(160, rect.width - 14);
      const availH = Math.max(160, rect.height - 14);
      const byWidth = availW / (cols + 1);
      const byHeight = availH / (rows + 1);
      const next = Math.floor(Math.max(18, Math.min(64, byWidth, byHeight)));
      setTileSize((prev) => (prev === next ? prev : next));
    };

    recompute();
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(recompute) : null;
    ro?.observe(el);
    window.addEventListener('resize', recompute);
    window.addEventListener('orientationchange', recompute);
    return () => {
      ro?.disconnect();
      window.removeEventListener('resize', recompute);
      window.removeEventListener('orientationchange', recompute);
    };
  }, [rows, cols]);

  const stageWidth = (cols + 1) * tileSize;
  const stageHeight = (rows + 1) * tileSize;
  const inset = tileSize <= 30 ? 1 : 2;
  const tilePadding = Math.max(1.5, Math.round(tileSize * 0.08));

  const hintSet = new Set<string>();
  if (hintPath) {
    hintSet.add(posKey(hintPath.a.r, hintPath.a.c));
    hintSet.add(posKey(hintPath.b.r, hintPath.b.c));
  }

  return (
    <div
      ref={containerRef}
      className="relative flex h-full min-h-0 w-full flex-1 items-center justify-center overflow-hidden rounded-2xl border-2 border-sky-200/90 bg-gradient-to-b from-sky-100/80 via-white/90 to-sky-100/70 p-1 shadow-inner sm:rounded-3xl sm:p-2"
    >
      <div
        className="relative shrink-0 select-none"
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
                    width: Math.max(16, tileSize - inset * 2),
                    height: Math.max(16, tileSize - inset * 2),
                    padding: `${tilePadding}px`,
                    boxSizing: 'border-box',
                    backgroundColor: iconDef.tileBg,
                    borderColor: isSelected ? '#0284c7' : isHinted ? '#f59e0b' : iconDef.tileBorder,
                    borderBottomColor: isSelected ? '#0369a1' : isHinted ? '#d97706' : iconDef.tileShadow,
                  }}
                  className={[
                    'tile-bevel flex items-center justify-center rounded-md border-[2.5px] transition-[box-shadow,filter,border-color] duration-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 sm:rounded-lg',
                    isSelected ? 'tile-selected z-10 brightness-[1.05]' : 'hover:brightness-[1.04] active:brightness-[0.97]',
                    isHinted ? 'animate-tile-hint z-10 ring-2 ring-amber-400' : '',
                    isClearing ? 'animate-tile-pop z-20' : '',
                    isMismatch ? 'animate-tile-shake z-10 ring-2 ring-rose-500' : '',
                  ].join(' ')}
                >
                  <TileCornerMark kind={iconDef.cornerMark} color={iconDef.frameAccent} />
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

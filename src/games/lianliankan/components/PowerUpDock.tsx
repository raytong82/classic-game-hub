import { Bomb, Compass, Shuffle } from 'lucide-react';
import { t } from '../../../platform/i18n';
import type { Language } from '../../../platform/types';
import type { ItemCounts } from '../types';

interface PowerUpDockProps {
  language: Language;
  items: ItemCounts;
  disabled: boolean;
  versusMode?: boolean;
  onUseHint: () => void;
  onUseShuffle: () => void;
  onUseBomb: () => void;
}

export function PowerUpDock({
  language,
  items,
  disabled,
  versusMode = false,
  onUseHint,
  onUseShuffle,
  onUseBomb,
}: PowerUpDockProps) {
  const zh = language === 'zhTW';
  const hintDisabled = disabled || (items.hint !== null && items.hint <= 0);
  const shuffleDisabled = disabled || items.shuffle <= 0;
  const bombDisabled = disabled || items.bomb <= 0;

  const hintReady = !hintDisabled;
  const shuffleReady = !shuffleDisabled;
  const bombReady = !bombDisabled;

  const readyLabel = zh ? '可用' : 'READY';

  return (
    <div className="flex shrink-0 flex-col gap-1">
      <div className="grid grid-cols-3 gap-1.5 sm:gap-3">
        {/* Hint / Compass */}
        <button
          type="button"
          data-testid="powerup-hint"
          data-tool-ready={hintReady ? 'true' : 'false'}
          onClick={onUseHint}
          disabled={hintDisabled}
          className={[
            'group relative flex flex-col items-center justify-center gap-0.5 rounded-xl border-2 border-amber-400 bg-gradient-to-b from-amber-50 to-amber-100 px-2 py-1.5 text-amber-950 transition-[box-shadow,filter,opacity] hover:brightness-105 active:brightness-95 disabled:cursor-not-allowed disabled:opacity-40 disabled:grayscale-[45%] disabled:shadow-none sm:flex-row sm:justify-start sm:gap-2 sm:rounded-2xl sm:px-3.5 sm:py-2',
            hintReady
              ? versusMode
                ? 'tool-ready-amber ring-2 ring-amber-300/80 ring-offset-1'
                : 'tool-ready-amber shadow-sm'
              : 'shadow-none',
          ].join(' ')}
        >
          {hintReady ? (
            <span
              aria-hidden="true"
              className="tool-ready-sheen-layer pointer-events-none absolute inset-0 overflow-hidden rounded-[inherit]"
            />
          ) : null}
          <span className="relative flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-amber-400 text-amber-950 shadow-inner sm:h-8 sm:w-8 sm:rounded-xl">
            <Compass className="h-4 w-4" />
            {hintReady ? (
              <span className="absolute -right-1 -top-1 flex h-2 w-2" aria-hidden="true">
                <span className="relative inline-flex h-2 w-2 rounded-full border border-white bg-emerald-500 motion-safe:animate-pulse" />
              </span>
            ) : null}
          </span>
          <span className="relative min-w-0 text-center sm:text-left">
            <span className="flex items-center justify-center gap-1 truncate text-[11px] font-extrabold sm:justify-start sm:text-sm">
              <span>{t('itemHint', language)}</span>
              {hintReady && versusMode ? (
                <span className="hidden rounded bg-emerald-500/90 px-1 py-0.5 text-[9px] font-black leading-none text-white sm:inline-block">
                  {readyLabel}
                </span>
              ) : null}
            </span>
            <span className="hidden truncate text-[11px] font-semibold text-amber-800 sm:block">
              {t('itemHintSub', language)}
            </span>
          </span>
          <span
            data-testid="item-hint-count"
            className="absolute right-1 top-1 rounded-full bg-amber-500 px-1.5 py-0.5 text-[9px] font-black leading-none text-white shadow-sm sm:static sm:ml-auto sm:px-2 sm:text-xs sm:leading-normal"
          >
            {items.hint === null ? t('hudUnlimited', language) : items.hint}
          </span>
          {!versusMode ? (
            <kbd className="absolute -top-2 right-2 hidden rounded bg-slate-800 px-1.5 py-0.5 text-[10px] font-bold text-white shadow sm:block">
              H
            </kbd>
          ) : null}
        </button>

        {/* Shuffle */}
        <button
          type="button"
          data-testid="powerup-shuffle"
          data-tool-ready={shuffleReady ? 'true' : 'false'}
          onClick={onUseShuffle}
          disabled={shuffleDisabled}
          className={[
            'group relative flex flex-col items-center justify-center gap-0.5 rounded-xl border-2 border-sky-400 bg-gradient-to-b from-sky-50 to-sky-100 px-2 py-1.5 text-sky-950 transition-[box-shadow,filter,opacity] hover:brightness-105 active:brightness-95 disabled:cursor-not-allowed disabled:opacity-40 disabled:grayscale-[45%] disabled:shadow-none sm:flex-row sm:justify-start sm:gap-2 sm:rounded-2xl sm:px-3.5 sm:py-2',
            shuffleReady
              ? versusMode
                ? 'tool-ready-sky ring-2 ring-sky-300/80 ring-offset-1'
                : 'tool-ready-sky shadow-sm'
              : 'shadow-none',
          ].join(' ')}
        >
          {shuffleReady ? (
            <span
              aria-hidden="true"
              className="tool-ready-sheen-layer pointer-events-none absolute inset-0 overflow-hidden rounded-[inherit]"
            />
          ) : null}
          <span className="relative flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-sky-500 text-white shadow-inner sm:h-8 sm:w-8 sm:rounded-xl">
            <Shuffle className="h-4 w-4" />
            {shuffleReady ? (
              <span className="absolute -right-1 -top-1 flex h-2 w-2" aria-hidden="true">
                <span className="relative inline-flex h-2 w-2 rounded-full border border-white bg-emerald-500 motion-safe:animate-pulse" />
              </span>
            ) : null}
          </span>
          <span className="relative min-w-0 text-center sm:text-left">
            <span className="flex items-center justify-center gap-1 truncate text-[11px] font-extrabold sm:justify-start sm:text-sm">
              <span>{t('itemShuffle', language)}</span>
              {shuffleReady && versusMode ? (
                <span className="hidden rounded bg-emerald-500/90 px-1 py-0.5 text-[9px] font-black leading-none text-white sm:inline-block">
                  {readyLabel}
                </span>
              ) : null}
            </span>
            <span className="hidden truncate text-[11px] font-semibold text-sky-800 sm:block">
              {t('itemShuffleSub', language)}
            </span>
          </span>
          <span
            data-testid="item-shuffle-count"
            className="absolute right-1 top-1 rounded-full bg-sky-600 px-1.5 py-0.5 text-[9px] font-black leading-none text-white shadow-sm sm:static sm:ml-auto sm:px-2 sm:text-xs sm:leading-normal"
          >
            {items.shuffle}
          </span>
          {!versusMode ? (
            <kbd className="absolute -top-2 right-2 hidden rounded bg-slate-800 px-1.5 py-0.5 text-[10px] font-bold text-white shadow sm:block">
              S
            </kbd>
          ) : null}
        </button>

        {/* Bomb */}
        <button
          type="button"
          data-testid="powerup-bomb"
          data-tool-ready={bombReady ? 'true' : 'false'}
          onClick={onUseBomb}
          disabled={bombDisabled}
          className={[
            'group relative flex flex-col items-center justify-center gap-0.5 rounded-xl border-2 border-rose-400 bg-gradient-to-b from-rose-50 to-rose-100 px-2 py-1.5 text-rose-950 transition-[box-shadow,filter,opacity] hover:brightness-105 active:brightness-95 disabled:cursor-not-allowed disabled:opacity-40 disabled:grayscale-[45%] disabled:shadow-none sm:flex-row sm:justify-start sm:gap-2 sm:rounded-2xl sm:px-3.5 sm:py-2',
            bombReady
              ? versusMode
                ? 'tool-ready-rose ring-2 ring-rose-300/80 ring-offset-1'
                : 'tool-ready-rose shadow-sm'
              : 'shadow-none',
          ].join(' ')}
        >
          {bombReady ? (
            <span
              aria-hidden="true"
              className="tool-ready-sheen-layer pointer-events-none absolute inset-0 overflow-hidden rounded-[inherit]"
            />
          ) : null}
          <span className="relative flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-rose-500 text-white shadow-inner sm:h-8 sm:w-8 sm:rounded-xl">
            <Bomb className="h-4 w-4" />
            {bombReady ? (
              <span className="absolute -right-1 -top-1 flex h-2 w-2" aria-hidden="true">
                <span className="relative inline-flex h-2 w-2 rounded-full border border-white bg-emerald-500 motion-safe:animate-pulse" />
              </span>
            ) : null}
          </span>
          <span className="relative min-w-0 text-center sm:text-left">
            <span className="flex items-center justify-center gap-1 truncate text-[11px] font-extrabold sm:justify-start sm:text-sm">
              <span>{t('itemBomb', language)}</span>
              {bombReady && versusMode ? (
                <span className="hidden rounded bg-emerald-500/90 px-1 py-0.5 text-[9px] font-black leading-none text-white sm:inline-block">
                  {readyLabel}
                </span>
              ) : null}
            </span>
            <span className="hidden truncate text-[11px] font-semibold text-rose-800 sm:block">
              {t('itemBombSub', language)}
            </span>
          </span>
          <span
            data-testid="item-bomb-count"
            className="absolute right-1 top-1 rounded-full bg-rose-600 px-1.5 py-0.5 text-[9px] font-black leading-none text-white shadow-sm sm:static sm:ml-auto sm:px-2 sm:text-xs sm:leading-normal"
          >
            {items.bomb}
          </span>
          {!versusMode ? (
            <kbd className="absolute -top-2 right-2 hidden rounded bg-slate-800 px-1.5 py-0.5 text-[10px] font-bold text-white shadow sm:block">
              B
            </kbd>
          ) : null}
        </button>
      </div>

      <div className="hidden flex-wrap items-center justify-between gap-2 px-1 text-[11px] font-medium text-slate-500 sm:flex">
        <span>{t('quickRules', language)}</span>
        <span className={versusMode ? 'font-semibold text-amber-700' : ''}>
          {versusMode
            ? zh
              ? '每連消 3 對自動充能干擾道具 · 可發動冰凍或重列對手！'
              : 'Every 3 matches charges a Disrupt item — Freeze or Shuffle your rival!'
            : t('shortcutLegend', language)}
        </span>
      </div>
    </div>
  );
}

import { Bomb, Compass, Shuffle } from 'lucide-react';
import { t } from '../../../platform/i18n';
import type { Language } from '../../../platform/types';
import type { ItemCounts } from '../types';

interface PowerUpDockProps {
  language: Language;
  items: ItemCounts;
  disabled: boolean;
  onUseHint: () => void;
  onUseShuffle: () => void;
  onUseBomb: () => void;
}

export function PowerUpDock({
  language,
  items,
  disabled,
  onUseHint,
  onUseShuffle,
  onUseBomb,
}: PowerUpDockProps) {
  const hintDisabled = disabled || (items.hint !== null && items.hint <= 0);
  const shuffleDisabled = disabled || items.shuffle <= 0;
  const bombDisabled = disabled || items.bomb <= 0;

  return (
    <div className="flex flex-col gap-2">
      <div className="grid grid-cols-3 gap-2 sm:gap-3">
        {/* Hint / Compass */}
        <button
          type="button"
          onClick={onUseHint}
          disabled={hintDisabled}
          className="group relative flex flex-col items-center justify-center gap-1 rounded-2xl border-2 border-b-4 border-amber-400 bg-gradient-to-b from-amber-50 to-amber-100 px-2 py-2 text-amber-950 shadow-sm transition hover:brightness-105 active:translate-y-0.5 active:border-b-2 disabled:cursor-not-allowed disabled:opacity-45 sm:flex-row sm:justify-start sm:gap-2 sm:px-4 sm:py-2.5"
        >
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-amber-400 text-amber-950 shadow-inner sm:h-9 sm:w-9">
            <Compass className="h-4 w-4 sm:h-5 sm:w-5" />
          </span>
          <span className="min-w-0 text-center sm:text-left">
            <span className="block truncate text-xs font-extrabold sm:text-sm">{t('itemHint', language)}</span>
            <span className="hidden truncate text-[11px] font-semibold text-amber-800 sm:block">
              {t('itemHintSub', language)}
            </span>
          </span>
          <span
            data-testid="item-hint-count"
            className="absolute right-1.5 top-1.5 rounded-full bg-amber-500 px-1.5 py-0.5 text-[10px] font-black leading-none text-white shadow-sm sm:static sm:ml-auto sm:px-2 sm:text-xs sm:leading-normal"
          >
            {items.hint === null ? t('hudUnlimited', language) : items.hint}
          </span>
          <kbd className="absolute -top-2 right-2 hidden rounded bg-slate-800 px-1.5 py-0.5 text-[10px] font-bold text-white shadow sm:block">
            H
          </kbd>
        </button>

        {/* Shuffle */}
        <button
          type="button"
          onClick={onUseShuffle}
          disabled={shuffleDisabled}
          className="group relative flex flex-col items-center justify-center gap-1 rounded-2xl border-2 border-b-4 border-sky-400 bg-gradient-to-b from-sky-50 to-sky-100 px-2 py-2 text-sky-950 shadow-sm transition hover:brightness-105 active:translate-y-0.5 active:border-b-2 disabled:cursor-not-allowed disabled:opacity-45 sm:flex-row sm:justify-start sm:gap-2 sm:px-4 sm:py-2.5"
        >
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-sky-500 text-white shadow-inner sm:h-9 sm:w-9">
            <Shuffle className="h-4 w-4 sm:h-5 sm:w-5" />
          </span>
          <span className="min-w-0 text-center sm:text-left">
            <span className="block truncate text-xs font-extrabold sm:text-sm">{t('itemShuffle', language)}</span>
            <span className="hidden truncate text-[11px] font-semibold text-sky-800 sm:block">
              {t('itemShuffleSub', language)}
            </span>
          </span>
          <span
            data-testid="item-shuffle-count"
            className="absolute right-1.5 top-1.5 rounded-full bg-sky-600 px-1.5 py-0.5 text-[10px] font-black leading-none text-white shadow-sm sm:static sm:ml-auto sm:px-2 sm:text-xs sm:leading-normal"
          >
            {items.shuffle}
          </span>
          <kbd className="absolute -top-2 right-2 hidden rounded bg-slate-800 px-1.5 py-0.5 text-[10px] font-bold text-white shadow sm:block">
            S
          </kbd>
        </button>

        {/* Bomb */}
        <button
          type="button"
          onClick={onUseBomb}
          disabled={bombDisabled}
          className="group relative flex flex-col items-center justify-center gap-1 rounded-2xl border-2 border-b-4 border-rose-400 bg-gradient-to-b from-rose-50 to-rose-100 px-2 py-2 text-rose-950 shadow-sm transition hover:brightness-105 active:translate-y-0.5 active:border-b-2 disabled:cursor-not-allowed disabled:opacity-45 sm:flex-row sm:justify-start sm:gap-2 sm:px-4 sm:py-2.5"
        >
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-rose-500 text-white shadow-inner sm:h-9 sm:w-9">
            <Bomb className="h-4 w-4 sm:h-5 sm:w-5" />
          </span>
          <span className="min-w-0 text-center sm:text-left">
            <span className="block truncate text-xs font-extrabold sm:text-sm">{t('itemBomb', language)}</span>
            <span className="hidden truncate text-[11px] font-semibold text-rose-800 sm:block">
              {t('itemBombSub', language)}
            </span>
          </span>
          <span
            data-testid="item-bomb-count"
            className="absolute right-1.5 top-1.5 rounded-full bg-rose-600 px-1.5 py-0.5 text-[10px] font-black leading-none text-white shadow-sm sm:static sm:ml-auto sm:px-2 sm:text-xs sm:leading-normal"
          >
            {items.bomb}
          </span>
          <kbd className="absolute -top-2 right-2 hidden rounded bg-slate-800 px-1.5 py-0.5 text-[10px] font-bold text-white shadow sm:block">
            B
          </kbd>
        </button>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 px-1 text-[11px] font-medium text-slate-500 sm:text-xs">
        <span>{t('quickRules', language)}</span>
        <span className="hidden sm:inline">{t('shortcutLegend', language)}</span>
      </div>
    </div>
  );
}

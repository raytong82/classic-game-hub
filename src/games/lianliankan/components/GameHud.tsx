import {
  Pause,
  Play,
  RotateCcw,
  SlidersHorizontal,
  Trophy,
  Clock,
  Flame,
  Palette,
  Wifi,
} from 'lucide-react';
import { t } from '../../../platform/i18n';
import type { Language } from '../../../platform/types';
import { DIFFICULTY_LABEL_KEY, ICON_PACK_LIST, SHIFT_MODE_MAP } from '../config';
import type { DifficultyId, IconPackId, PlayMode, ShiftMode } from '../types';

interface GameHudProps {
  language: Language;
  playMode: PlayMode;
  stage: number;
  difficulty: DifficultyId;
  shiftMode: ShiftMode;
  relaxed: boolean;
  iconPack: IconPackId;
  score: number;
  combo: number;
  comboRatio: number;
  pairsLeft: number;
  timeLeft: number;
  maxTime: number;
  elapsedSeconds: number;
  paused: boolean;
  isOnline?: boolean;
  onTogglePause: () => void;
  onOpenSetup: () => void;
  onOpenRecords: () => void;
  onOpenOnline?: () => void;
  onRestart: () => void;
  onChangeIconPack: (pack: IconPackId) => void;
}

function formatTime(seconds: number): string {
  const safe = Math.max(0, Math.floor(seconds));
  const m = Math.floor(safe / 60);
  const s = safe % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

export function GameHud({
  language,
  playMode,
  stage,
  difficulty,
  shiftMode,
  relaxed,
  iconPack,
  score,
  combo,
  comboRatio,
  pairsLeft,
  timeLeft,
  maxTime,
  elapsedSeconds,
  paused,
  isOnline = true,
  onTogglePause,
  onOpenSetup,
  onOpenRecords,
  onOpenOnline,
  onRestart,
  onChangeIconPack,
}: GameHudProps) {
  const timePercent = maxTime > 0 ? Math.min(100, Math.max(0, (timeLeft / maxTime) * 100)) : 0;
  const isDanger = !relaxed && timeLeft <= 20;
  const isWarn = !relaxed && !isDanger && timeLeft <= 45;
  const shiftMeta = SHIFT_MODE_MAP[shiftMode];

  const barColor = isDanger
    ? 'bg-rose-500 animate-pulse'
    : isWarn
      ? 'bg-amber-400'
      : 'bg-gradient-to-r from-sky-400 to-cyan-500';

  return (
    <section className="shrink-0 rounded-2xl border border-sky-200/90 bg-white/95 p-2 shadow-sm sm:p-2.5">
      {/* Row 1: Mode badges + Action buttons */}
      <div className="flex flex-wrap items-center justify-between gap-1.5">
        <div className="flex flex-wrap items-center gap-1">
          <span className="rounded-lg bg-sky-600 px-1.5 py-0.5 text-[11px] font-extrabold text-white sm:px-2 sm:text-xs">
            {t(DIFFICULTY_LABEL_KEY[difficulty], language)}
          </span>
          {playMode === 'campaign' ? (
            <span className="rounded-lg bg-amber-100 px-1.5 py-0.5 text-[11px] font-extrabold text-amber-900 ring-1 ring-amber-300 sm:px-2 sm:text-xs">
              {t('llkStageBadge', language, { stage })}
            </span>
          ) : null}
          <span className="inline-flex items-center gap-0.5 rounded-lg bg-sky-50 px-1.5 py-0.5 text-[11px] font-bold text-sky-800 ring-1 ring-sky-200 sm:gap-1 sm:px-2 sm:text-xs">
            <span>{shiftMeta.arrow}</span>
            <span>{t(shiftMeta.labelKey, language)}</span>
          </span>
          {relaxed ? (
            <span className="rounded-lg bg-emerald-100 px-1.5 py-0.5 text-[11px] font-bold text-emerald-800 sm:px-2 sm:text-xs">
              {t('llkRelaxedShort', language)}
            </span>
          ) : null}
        </div>

        <div className="flex flex-wrap items-center gap-1">
          <label className="inline-flex items-center gap-1 rounded-lg border border-sky-200 bg-sky-50 px-1.5 py-0.5 text-[11px] font-bold text-sky-900 sm:px-2 sm:py-1 sm:text-xs">
            <Palette className="h-3.5 w-3.5 text-sky-600" />
            <span className="sr-only">{t('llkIconPack', language)}</span>
            <select
              value={iconPack}
              onChange={(e) => onChangeIconPack(e.target.value as IconPackId)}
              aria-label={t('llkIconPack', language)}
              className="bg-transparent text-[11px] font-bold text-sky-900 outline-none sm:text-xs"
            >
              {ICON_PACK_LIST.map((pack) => (
                <option key={pack.id} value={pack.id}>
                  {t(pack.labelKey, language)}
                </option>
              ))}
            </select>
          </label>

          {onOpenOnline ? (
            <button
              type="button"
              onClick={onOpenOnline}
              className={`inline-flex items-center gap-1 rounded-lg border px-2 py-0.5 text-[11px] font-extrabold transition-[background-color,border-color,color] active:brightness-95 sm:px-2.5 sm:py-1 sm:text-xs ${
                isOnline
                  ? 'border-emerald-300 bg-emerald-50 text-emerald-800 hover:bg-emerald-100'
                  : 'border-slate-200 bg-slate-100 text-slate-400'
              }`}
            >
              <Wifi className="h-3.5 w-3.5" />
              <span>{language === 'zhTW' ? '線上雙人' : 'Online 2P'}</span>
            </button>
          ) : null}

          <button
            type="button"
            onClick={onTogglePause}
            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-2 py-0.5 text-[11px] font-bold text-slate-700 transition-[background-color] hover:bg-slate-100 active:brightness-95 sm:px-2.5 sm:py-1 sm:text-xs"
          >
            {paused ? <Play className="h-3.5 w-3.5 text-emerald-600" /> : <Pause className="h-3.5 w-3.5 text-sky-600" />}
            <span>{paused ? t('hudResume', language) : t('hudPause', language)}</span>
          </button>

          <button
            type="button"
            onClick={onRestart}
            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-2 py-0.5 text-[11px] font-bold text-slate-700 transition-[background-color] hover:bg-slate-100 active:brightness-95 sm:px-2.5 sm:py-1 sm:text-xs"
            title={t('hudRestart', language)}
            aria-label={t('hudRestart', language)}
          >
            <RotateCcw className="h-3.5 w-3.5 text-slate-600" />
            <span className="hidden sm:inline">{t('hudRestart', language)}</span>
          </button>

          <button
            type="button"
            onClick={onOpenRecords}
            aria-label={t('hudRecords', language)}
            title={t('hudRecords', language)}
            className="inline-flex items-center gap-1 rounded-lg border border-amber-200 bg-amber-50 px-2 py-0.5 text-[11px] font-bold text-amber-900 transition-[background-color] hover:bg-amber-100 active:brightness-95 sm:px-2.5 sm:py-1 sm:text-xs"
          >
            <Trophy className="h-3.5 w-3.5 text-amber-600" />
            <span className="hidden sm:inline">{t('hudRecords', language)}</span>
          </button>

          <button
            type="button"
            onClick={onOpenSetup}
            className="inline-flex items-center gap-1 rounded-lg border border-sky-200 bg-sky-50 px-2 py-0.5 text-[11px] font-bold text-sky-900 transition-[background-color] hover:bg-sky-100 active:brightness-95 sm:px-2.5 sm:py-1 sm:text-xs"
          >
            <SlidersHorizontal className="h-3.5 w-3.5 text-sky-600" />
            <span>{t('hudSettings', language)}</span>
          </button>
        </div>
      </div>

      {/* Row 2: Stats & Timer bar */}
      <div className="mt-1.5 grid grid-cols-3 gap-1.5 sm:mt-2 sm:flex sm:items-center sm:gap-3">
        <div className="flex items-center gap-1 rounded-lg bg-slate-50 px-2 py-1 ring-1 ring-slate-200/70 sm:min-w-[96px] sm:rounded-xl sm:px-2.5">
          <span className="text-[10px] font-bold text-slate-500 sm:text-[11px]">{t('hudScore', language)}</span>
          <span className="ml-auto text-xs font-black tabular-nums text-sky-700 sm:text-base" data-testid="hud-score">
            {score}
          </span>
        </div>

        <div className="relative overflow-hidden rounded-lg bg-amber-50 px-2 py-1 ring-1 ring-amber-200/80 sm:min-w-[104px] sm:rounded-xl sm:px-2.5">
          <div className="flex items-center gap-1">
            <Flame className={`h-3 w-3 sm:h-3.5 sm:w-3.5 ${combo >= 2 ? 'text-orange-500' : 'text-slate-400'}`} />
            <span className="text-[10px] font-bold text-amber-900/80 sm:text-[11px]">{t('hudCombo', language)}</span>
            <span className="ml-auto text-xs font-black tabular-nums text-orange-600 sm:text-base" data-testid="hud-combo">
              {combo > 0 ? `×${combo}` : '0'}
            </span>
          </div>
          <div className="mt-0.5 h-1 w-full overflow-hidden rounded-full bg-amber-200/70">
            <div
              className="h-full bg-gradient-to-r from-amber-400 to-orange-500 transition-[width] duration-100"
              style={{ width: `${Math.max(0, Math.min(100, comboRatio * 100))}%` }}
            />
          </div>
        </div>

        <div className="flex items-center gap-1 rounded-lg bg-slate-50 px-2 py-1 ring-1 ring-slate-200/70 sm:min-w-[100px] sm:rounded-xl sm:px-2.5">
          <span className="text-[10px] font-bold text-slate-500 sm:text-[11px]">{t('hudPairsLeft', language)}</span>
          <span className="ml-auto text-xs font-black tabular-nums text-slate-800 sm:text-base" data-testid="hud-pairs">
            {pairsLeft}
          </span>
        </div>

        <div className="col-span-3 flex flex-1 items-center gap-2 rounded-lg bg-sky-50/80 px-2 py-1 ring-1 ring-sky-200/70 sm:rounded-xl sm:px-2.5">
          <Clock className={`h-3.5 w-3.5 shrink-0 sm:h-4 sm:w-4 ${isDanger ? 'text-rose-500' : relaxed ? 'text-emerald-600' : 'text-sky-600'}`} />
          <span className="shrink-0 text-[10px] font-bold text-slate-600 sm:text-[11px]">
            {relaxed ? t('hudElapsed', language) : t('hudTimeLeft', language)}
          </span>
          {relaxed ? (
            <span className="ml-auto text-xs font-black tabular-nums text-emerald-700 sm:text-base" data-testid="hud-timer">
              {formatTime(elapsedSeconds)}
            </span>
          ) : (
            <>
              <div className="h-2.5 flex-1 overflow-hidden rounded-full bg-slate-200 shadow-inner sm:h-3">
                <div
                  className={`h-full rounded-full transition-[width] duration-150 ${barColor}`}
                  style={{ width: `${timePercent}%` }}
                />
              </div>
              <span
                className={`shrink-0 text-xs font-black tabular-nums sm:text-base ${isDanger ? 'text-rose-600' : 'text-sky-800'}`}
                data-testid="hud-timer"
              >
                {formatTime(timeLeft)}
              </span>
            </>
          )}
        </div>
      </div>
    </section>
  );
}

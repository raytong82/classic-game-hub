import { Trophy, Clock, ArrowRight, RotateCcw, SlidersHorizontal, Home, Sparkles } from 'lucide-react';
import { t } from '../../../platform/i18n';
import type { Language } from '../../../platform/types';
import type { PlayMode } from '../types';

interface ResultModalProps {
  language: Language;
  won: boolean;
  playMode: PlayMode;
  stage: number;
  relaxed: boolean;
  score: number;
  timeBonus: number;
  stageBonus: number;
  maxCombo: number;
  elapsedSeconds: number;
  pairsLeft: number;
  isNewBestScore: boolean;
  isNewBestTime: boolean;
  onPrimaryAction: () => void;
  onOpenSetup: () => void;
  onBackToLobby: () => void;
}

function formatSeconds(sec: number): string {
  const safe = Math.max(0, Math.round(sec));
  const m = Math.floor(safe / 60);
  const s = safe % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

export function ResultModal({
  language,
  won,
  playMode,
  stage,
  relaxed,
  score,
  timeBonus,
  stageBonus,
  maxCombo,
  elapsedSeconds,
  pairsLeft,
  isNewBestScore,
  isNewBestTime,
  onPrimaryAction,
  onOpenSetup,
  onBackToLobby,
}: ResultModalProps) {
  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label={won ? t('victoryTitle', language) : t('timeUpTitle', language)}
    >
      <div className="w-full max-w-md overflow-hidden rounded-3xl border border-sky-200 bg-white shadow-2xl">
        <div
          className={[
            'px-6 py-6 text-center text-white',
            won
              ? 'bg-gradient-to-br from-amber-500 via-orange-500 to-sky-500'
              : 'bg-gradient-to-br from-slate-700 to-slate-800',
          ].join(' ')}
        >
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-white/20 shadow-inner">
            {won ? <Trophy className="h-9 w-9 text-amber-100" /> : <Clock className="h-9 w-9 text-rose-200" />}
          </div>
          <h2 className="mt-3 text-2xl font-black">
            {won ? t('victoryTitle', language) : t('timeUpTitle', language)}
          </h2>
          {won && playMode === 'campaign' ? (
            <p className="mt-1 text-sm font-bold text-amber-100">
              {t('llkStageBadge', language, { stage })}
            </p>
          ) : null}
          {!won ? (
            <p className="mt-1 text-xs text-slate-200">{t('timeUpSubtitle', language)}</p>
          ) : null}
          {isNewBestScore || isNewBestTime ? (
            <span className="mt-2 inline-flex items-center gap-1 rounded-full bg-white px-3 py-0.5 text-xs font-black text-amber-600 shadow">
              <Sparkles className="h-3.5 w-3.5" />
              {t('resultNewRecord', language)}
            </span>
          ) : null}
        </div>

        <div className="space-y-3 p-5">
          <div className="flex items-center justify-between rounded-2xl bg-sky-50 px-4 py-3 ring-1 ring-sky-200">
            <span className="text-sm font-bold text-slate-600">{t('resultScore', language)}</span>
            <span className="text-2xl font-black tabular-nums text-sky-700">{score}</span>
          </div>

          <div className="grid grid-cols-2 gap-2.5 text-sm">
            {won && !relaxed ? (
              <div className="rounded-xl bg-amber-50 px-3 py-2 ring-1 ring-amber-200/70">
                <span className="block text-[11px] font-bold text-amber-800">{t('resultTimeBonus', language)}</span>
                <span className="font-black text-amber-700">+{timeBonus}</span>
              </div>
            ) : null}
            {won && playMode === 'campaign' && stageBonus > 0 ? (
              <div className="rounded-xl bg-indigo-50 px-3 py-2 ring-1 ring-indigo-200/70">
                <span className="block text-[11px] font-bold text-indigo-800">{t('resultStageBonus', language)}</span>
                <span className="font-black text-indigo-700">+{stageBonus}</span>
              </div>
            ) : null}
            <div className="rounded-xl bg-slate-50 px-3 py-2 ring-1 ring-slate-200/80">
              <span className="block text-[11px] font-bold text-slate-500">{t('resultBestCombo', language)}</span>
              <span className="font-black text-orange-600">×{maxCombo}</span>
            </div>
            <div className="rounded-xl bg-slate-50 px-3 py-2 ring-1 ring-slate-200/80">
              <span className="block text-[11px] font-bold text-slate-500">
                {won ? t('resultElapsed', language) : t('resultRemaining', language)}
              </span>
              <span className="font-black text-slate-800">
                {won ? formatSeconds(elapsedSeconds) : pairsLeft}
              </span>
            </div>
          </div>

          <div className="pt-2">
            <button
              type="button"
              onClick={onPrimaryAction}
              className="inline-flex w-full items-center justify-center gap-2 rounded-2xl border-b-4 border-sky-700 bg-sky-500 px-5 py-3 text-base font-extrabold text-white shadow hover:bg-sky-400 active:translate-y-0.5 active:border-b-2"
            >
              {won && playMode === 'campaign' ? (
                <>
                  {t('victoryCampaignNext', language)}
                  <ArrowRight className="h-5 w-5" />
                </>
              ) : (
                <>
                  <RotateCcw className="h-5 w-5" />
                  {t('playAgain', language)}
                </>
              )}
            </button>

            <div className="mt-2.5 grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={onOpenSetup}
                className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-sky-200 bg-sky-50 px-3 py-2 text-sm font-bold text-sky-800 hover:bg-sky-100"
              >
                <SlidersHorizontal className="h-4 w-4" />
                {t('hudSettings', language)}
              </button>
              <button
                type="button"
                onClick={onBackToLobby}
                className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm font-bold text-slate-700 hover:bg-slate-100"
              >
                <Home className="h-4 w-4" />
                {t('backToLobby', language)}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

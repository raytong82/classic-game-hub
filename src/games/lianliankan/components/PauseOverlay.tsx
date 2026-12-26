import { Play, RotateCcw, SlidersHorizontal, Home } from 'lucide-react';
import { t } from '../../../platform/i18n';
import type { Language } from '../../../platform/types';

interface PauseOverlayProps {
  language: Language;
  onResume: () => void;
  onRestart: () => void;
  onOpenSetup: () => void;
  onBackToLobby: () => void;
}

export function PauseOverlay({
  language,
  onResume,
  onRestart,
  onOpenSetup,
  onBackToLobby,
}: PauseOverlayProps) {
  return (
    <div
      className="absolute inset-0 z-30 flex items-center justify-center rounded-3xl bg-slate-900/75 p-4 backdrop-blur-md"
      role="dialog"
      aria-modal="true"
      aria-label={t('pauseTitle', language)}
    >
      <div className="w-full max-w-sm rounded-3xl border border-sky-200 bg-white p-6 text-center shadow-2xl">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-sky-100 text-sky-600">
          <Play className="h-7 w-7 translate-x-0.5 fill-current" />
        </div>
        <h3 className="mt-3 text-2xl font-black text-slate-900">{t('pauseTitle', language)}</h3>
        <p className="mt-2 text-sm text-slate-600">{t('pauseHint', language)}</p>

        <div className="mt-5 flex flex-col gap-2.5">
          <button
            type="button"
            onClick={onResume}
            className="inline-flex w-full items-center justify-center gap-2 rounded-2xl border-b-4 border-sky-700 bg-sky-500 px-5 py-3 text-base font-extrabold text-white shadow hover:bg-sky-400 active:translate-y-0.5 active:border-b-2"
          >
            <Play className="h-5 w-5 fill-current" />
            {t('hudResume', language)}
          </button>

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={onRestart}
              className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm font-bold text-slate-700 hover:bg-slate-100"
            >
              <RotateCcw className="h-4 w-4" />
              {t('hudRestart', language)}
            </button>
            <button
              type="button"
              onClick={onOpenSetup}
              className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-sky-200 bg-sky-50 px-3 py-2.5 text-sm font-bold text-sky-800 hover:bg-sky-100"
            >
              <SlidersHorizontal className="h-4 w-4" />
              {t('hudSettings', language)}
            </button>
          </div>

          <button
            type="button"
            onClick={onBackToLobby}
            className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl py-2 text-xs font-bold text-slate-500 hover:bg-slate-100 hover:text-slate-700"
          >
            <Home className="h-3.5 w-3.5" />
            {t('backToLobby', language)}
          </button>
        </div>
      </div>
    </div>
  );
}

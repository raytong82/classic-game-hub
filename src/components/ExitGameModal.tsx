import { Play, RotateCcw, Save, X } from 'lucide-react';
import { t } from '../platform/i18n';
import type { Language } from '../platform/types';

interface ExitGameModalProps {
  open: boolean;
  language: Language;
  gameTitle: string;
  onSaveAndExit: () => void;
  onResetAndExit: () => void;
  onCancel: () => void;
}

export function ExitGameModal({
  open,
  language,
  gameTitle,
  onSaveAndExit,
  onResetAndExit,
  onCancel,
}: ExitGameModalProps) {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/55 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="exit-game-modal-title"
      data-testid="exit-game-modal"
    >
      <div className="w-full max-w-sm rounded-3xl border-2 border-sky-200 bg-white p-5 shadow-2xl">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 id="exit-game-modal-title" className="text-lg font-black text-slate-900">
              {t('exitModalTitle', language)}
            </h2>
            <p className="mt-0.5 text-xs font-bold text-sky-700">{gameTitle}</p>
          </div>
          <button
            type="button"
            onClick={onCancel}
            aria-label={t('exitKeepPlaying', language)}
            className="rounded-xl p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <p className="mt-3 text-sm leading-relaxed text-slate-600">
          {t('exitModalBody', language)}
        </p>

        <div className="mt-5 flex flex-col gap-2">
          <button
            type="button"
            data-testid="exit-save-btn"
            onClick={onSaveAndExit}
            className="inline-flex w-full items-center justify-center gap-2 rounded-2xl border-2 border-emerald-700 bg-emerald-600 px-4 py-2.5 text-sm font-extrabold text-white shadow-sm transition-[background-color,filter] hover:bg-emerald-500 active:brightness-95"
          >
            <Save className="h-4 w-4" />
            {t('exitSaveAndLeave', language)}
          </button>

          <button
            type="button"
            data-testid="exit-reset-btn"
            onClick={onResetAndExit}
            className="inline-flex w-full items-center justify-center gap-2 rounded-2xl border-2 border-rose-200 bg-rose-50 px-4 py-2.5 text-sm font-extrabold text-rose-700 transition-[background-color,filter] hover:bg-rose-100 active:brightness-95"
          >
            <RotateCcw className="h-4 w-4" />
            {t('exitResetAndLeave', language)}
          </button>

          <button
            type="button"
            data-testid="exit-cancel-btn"
            onClick={onCancel}
            className="inline-flex w-full items-center justify-center gap-2 rounded-2xl border border-slate-200 bg-slate-50 px-4 py-2 text-xs font-extrabold text-slate-700 transition-[background-color,filter] hover:bg-slate-100 active:brightness-95"
          >
            <Play className="h-3.5 w-3.5" />
            {t('exitKeepPlaying', language)}
          </button>
        </div>
      </div>
    </div>
  );
}

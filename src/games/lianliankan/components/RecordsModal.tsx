import { useState } from 'react';
import { Trophy, Trash2, X } from 'lucide-react';
import { t } from '../../../platform/i18n';
import type { Language } from '../../../platform/types';
import { DIFFICULTY_LABEL_KEY, DIFFICULTY_ORDER } from '../config';
import { getRecordBucketKey } from '../storage/records';
import type { LianliankanRecords } from '../types';

interface RecordsModalProps {
  language: Language;
  records: LianliankanRecords;
  onReset: () => void;
  onClose: () => void;
}

function formatSeconds(sec: number | null, empty: string): string {
  if (sec === null) return empty;
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

export function RecordsModal({ language, records, onReset, onClose }: RecordsModalProps) {
  const [confirmReset, setConfirmReset] = useState(false);

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center bg-slate-900/55 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label={t('recordsTitle', language)}
    >
      <div className="flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-3xl border border-amber-200 bg-white shadow-2xl">
        <div className="flex items-center justify-between bg-gradient-to-r from-amber-500 to-orange-500 px-5 py-4 text-white">
          <div className="flex items-center gap-2">
            <Trophy className="h-6 w-6 text-amber-100" />
            <h2 className="text-xl font-black">{t('recordsTitle', language)}</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t('recordsClose', language)}
            className="rounded-xl bg-white/15 p-2 text-white hover:bg-white/25"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex-1 space-y-4 overflow-y-auto p-5">
          <div className="rounded-2xl border border-sky-200 bg-sky-50 px-4 py-2.5 text-sm font-extrabold text-sky-900">
            {t('recordsCampaignTop', language, { stage: records.highestCampaignStage })}
          </div>

          {[false, true].map((relaxed) => (
            <div key={String(relaxed)}>
              <h3 className="mb-2 text-xs font-extrabold uppercase tracking-wider text-slate-500">
                {relaxed ? t('recordsRelaxed', language) : t('recordsTimed', language)}
              </h3>
              <div className="overflow-x-auto rounded-2xl border border-slate-200">
                <table className="w-full min-w-[420px] border-collapse text-left text-sm">
                  <thead className="bg-slate-50 text-xs font-extrabold text-slate-600">
                    <tr>
                      <th className="px-3 py-2">{t('llkDifficulty', language)}</th>
                      <th className="px-3 py-2 text-right">{t('recordsBestScore', language)}</th>
                      <th className="px-3 py-2 text-right">{t('recordsBestTime', language)}</th>
                      <th className="px-3 py-2 text-right">{t('recordsBestCombo', language)}</th>
                      <th className="px-3 py-2 text-right">{t('recordsWinsPlayed', language)}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {DIFFICULTY_ORDER.map((diff) => {
                      const bucket = records.buckets[getRecordBucketKey(diff, relaxed)];
                      return (
                        <tr key={diff} className="bg-white">
                          <td className="px-3 py-2.5 font-extrabold text-slate-800">
                            {t(DIFFICULTY_LABEL_KEY[diff], language)}
                          </td>
                          <td className="px-3 py-2.5 text-right font-black tabular-nums text-sky-700">
                            {bucket.bestScore > 0 ? bucket.bestScore : t('recordsEmpty', language)}
                          </td>
                          <td className="px-3 py-2.5 text-right font-bold tabular-nums text-emerald-700">
                            {formatSeconds(bucket.bestTimeSeconds, t('recordsEmpty', language))}
                          </td>
                          <td className="px-3 py-2.5 text-right font-bold tabular-nums text-orange-600">
                            {bucket.bestCombo > 0 ? `×${bucket.bestCombo}` : t('recordsEmpty', language)}
                          </td>
                          <td className="px-3 py-2.5 text-right font-semibold tabular-nums text-slate-600">
                            {bucket.wins} / {bucket.played}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          ))}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 bg-slate-50 px-5 py-3.5">
          {confirmReset ? (
            <div className="flex items-center gap-2">
              <span className="text-xs font-bold text-rose-700">{t('recordsClearConfirm', language)}</span>
              <button
                type="button"
                onClick={() => {
                  onReset();
                  setConfirmReset(false);
                }}
                className="rounded-lg bg-rose-600 px-3 py-1.5 text-xs font-extrabold text-white hover:bg-rose-500"
              >
                {t('recordsClear', language)}
              </button>
              <button
                type="button"
                onClick={() => setConfirmReset(false)}
                className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-100"
              >
                {t('recordsCancel', language)}
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setConfirmReset(true)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-bold text-rose-700 hover:bg-rose-100"
            >
              <Trash2 className="h-3.5 w-3.5" />
              {t('recordsClear', language)}
            </button>
          )}

          <button
            type="button"
            onClick={onClose}
            className="rounded-xl bg-sky-600 px-5 py-2 text-sm font-extrabold text-white hover:bg-sky-500"
          >
            {t('recordsClose', language)}
          </button>
        </div>
      </div>
    </div>
  );
}

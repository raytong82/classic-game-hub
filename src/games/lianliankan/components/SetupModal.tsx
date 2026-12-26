import { useState } from 'react';
import { Play, X, Infinity as InfinityIcon } from 'lucide-react';
import { t } from '../../../platform/i18n';
import type { Language } from '../../../platform/types';
import {
  DIFFICULTY_CONFIGS,
  DIFFICULTY_LABEL_KEY,
  DIFFICULTY_ORDER,
  ICON_PACK_LIST,
  SHIFT_MODE_LIST,
  getCampaignShiftMode,
  SHIFT_MODE_MAP,
} from '../config';
import { getPackIcons } from '../icons/iconPacks';
import type { DifficultyId, IconPackId, PlayMode, ShiftMode } from '../types';

export interface GameConfigDraft {
  playMode: PlayMode;
  difficulty: DifficultyId;
  shiftMode: ShiftMode;
  relaxed: boolean;
  iconPack: IconPackId;
  stage: number;
}

interface SetupModalProps {
  language: Language;
  initial: GameConfigDraft;
  highestCampaignStage: number;
  canCancel: boolean;
  onStart: (draft: GameConfigDraft) => void;
  onCancel: () => void;
}

export function SetupModal({
  language,
  initial,
  highestCampaignStage,
  canCancel,
  onStart,
  onCancel,
}: SetupModalProps) {
  const [draft, setDraft] = useState<GameConfigDraft>(initial);
  const diffCfg = DIFFICULTY_CONFIGS[draft.difficulty];
  const pairs = (diffCfg.rows * diffCfg.cols) / 2;

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center bg-slate-900/55 p-3 backdrop-blur-sm sm:p-5"
      role="dialog"
      aria-modal="true"
      aria-label={t('setupTitle', language)}
    >
      <div className="flex max-h-[92vh] w-full max-w-2xl flex-col overflow-hidden rounded-3xl border border-sky-200 bg-white shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between bg-gradient-to-r from-sky-600 to-cyan-600 px-5 py-4 text-white">
          <div>
            <h2 className="text-xl font-black">{t('setupTitle', language)}</h2>
            <p className="text-xs text-sky-100">{t('setupSubtitle', language)}</p>
          </div>
          {canCancel ? (
            <button
              type="button"
              onClick={onCancel}
              aria-label={t('recordsClose', language)}
              className="rounded-xl bg-white/15 p-2 text-white transition hover:bg-white/25"
            >
              <X className="h-5 w-5" />
            </button>
          ) : null}
        </div>

        {/* Body */}
        <div className="flex-1 space-y-5 overflow-y-auto p-5">
          {/* Play Mode */}
          <div>
            <p className="mb-2 text-xs font-extrabold uppercase tracking-wider text-slate-500">
              {language === 'zhTW' ? '遊戲模式' : 'Game Mode'}
            </p>
            <div className="grid grid-cols-2 gap-2.5">
              {(['quick', 'campaign'] as PlayMode[]).map((mode) => {
                const active = draft.playMode === mode;
                return (
                  <button
                    key={mode}
                    type="button"
                    onClick={() =>
                      setDraft((prev) => ({
                        ...prev,
                        playMode: mode,
                        stage: mode === 'campaign' ? Math.max(1, prev.stage) : 1,
                        shiftMode:
                          mode === 'campaign'
                            ? getCampaignShiftMode(Math.max(1, prev.stage))
                            : prev.shiftMode,
                      }))
                    }
                    className={[
                      'rounded-2xl border-2 px-4 py-3 text-left transition',
                      active
                        ? 'border-sky-500 bg-sky-50 text-sky-900 shadow-sm'
                        : 'border-slate-200 bg-white text-slate-700 hover:border-sky-300',
                    ].join(' ')}
                  >
                    <span className="block text-sm font-extrabold">
                      {mode === 'quick' ? t('llkModeQuick', language) : t('llkModeCampaign', language)}
                    </span>
                    <span className="mt-0.5 block text-[11px] font-medium text-slate-500">
                      {mode === 'quick'
                        ? language === 'zhTW'
                          ? '自由挑選移位規則與難度'
                          : 'Pick any shift rule freely'
                        : language === 'zhTW'
                          ? `7 種 QQ 移位循環（最高第 ${highestCampaignStage} 關）`
                          : `7 classic shift stages (top: ${highestCampaignStage})`}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Difficulty */}
          <div>
            <p className="mb-2 text-xs font-extrabold uppercase tracking-wider text-slate-500">
              {t('llkDifficulty', language)}
            </p>
            <div className="grid grid-cols-3 gap-2.5">
              {DIFFICULTY_ORDER.map((id) => {
                const cfg = DIFFICULTY_CONFIGS[id];
                const active = draft.difficulty === id;
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setDraft((prev) => ({ ...prev, difficulty: id }))}
                    className={[
                      'rounded-2xl border-2 p-3 text-left transition',
                      active
                        ? 'border-sky-500 bg-sky-50 text-sky-950 shadow-sm'
                        : 'border-slate-200 bg-white text-slate-700 hover:border-sky-300',
                    ].join(' ')}
                  >
                    <span className="block text-sm font-extrabold">{t(DIFFICULTY_LABEL_KEY[id], language)}</span>
                    <span className="mt-1 block text-[11px] font-semibold text-slate-600">
                      {cfg.rows}×{cfg.cols} · {cfg.iconCount}
                      {language === 'zhTW' ? '種' : ' icons'}
                    </span>
                    <span className="block text-[11px] text-slate-500">
                      {cfg.initialItems.hint === null ? '∞' : cfg.initialItems.hint}H / {cfg.initialItems.shuffle}S / {cfg.initialItems.bomb}B
                    </span>
                  </button>
                );
              })}
            </div>
            <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 rounded-xl bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-600">
              <span>
                {t('setupBoardInfo', language, {
                  rows: diffCfg.rows,
                  cols: diffCfg.cols,
                  pairs,
                  icons: diffCfg.iconCount,
                })}
              </span>
              {!draft.relaxed ? (
                <span>
                  {t('setupTimeSummary', language, {
                    sec: diffCfg.baseTimeSeconds,
                    bonus: diffCfg.matchTimeBonus,
                  })}
                </span>
              ) : null}
              <span>
                {t('setupItemSummary', language, {
                  hint: diffCfg.initialItems.hint === null ? '∞' : diffCfg.initialItems.hint,
                  shuffle: diffCfg.initialItems.shuffle,
                  bomb: diffCfg.initialItems.bomb,
                })}
              </span>
            </div>
          </div>

          {/* Shift Rule (selectable in Quick Play, shown as preview in Campaign) */}
          {draft.playMode === 'quick' ? (
            <div>
              <p className="mb-2 text-xs font-extrabold uppercase tracking-wider text-slate-500">
                {t('llkShiftRule', language)}
              </p>
              <div className="flex flex-wrap gap-2">
                {SHIFT_MODE_LIST.map((mode) => {
                  const active = draft.shiftMode === mode.id;
                  return (
                    <button
                      key={mode.id}
                      type="button"
                      onClick={() => setDraft((prev) => ({ ...prev, shiftMode: mode.id }))}
                      className={[
                        'inline-flex items-center gap-1.5 rounded-xl border-2 px-3 py-1.5 text-xs font-bold transition',
                        active
                          ? 'border-sky-500 bg-sky-500 text-white shadow-sm'
                          : 'border-slate-200 bg-white text-slate-700 hover:border-sky-300',
                      ].join(' ')}
                    >
                      <span>{mode.arrow}</span>
                      <span>{t(mode.labelKey, language)}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          ) : (
            <div className="rounded-2xl border border-amber-200 bg-amber-50 p-3 text-xs font-bold text-amber-900">
              {language === 'zhTW'
                ? `起始關卡：第 ${draft.stage} 關（${t(SHIFT_MODE_MAP[getCampaignShiftMode(draft.stage)].labelKey, language)}）`
                : `Starting Stage: ${draft.stage} (${t(SHIFT_MODE_MAP[getCampaignShiftMode(draft.stage)].labelKey, language)})`}
              <div className="mt-2 flex flex-wrap gap-1.5">
                {[1, 2, 3, 4, 5, 6, 7].map((s) => {
                  const unlocked = s <= highestCampaignStage;
                  const active = draft.stage === s;
                  const shift = SHIFT_MODE_MAP[getCampaignShiftMode(s)];
                  return (
                    <button
                      key={s}
                      type="button"
                      disabled={!unlocked}
                      onClick={() =>
                        setDraft((prev) => ({
                          ...prev,
                          stage: s,
                          shiftMode: getCampaignShiftMode(s),
                        }))
                      }
                      className={[
                        'rounded-lg border px-2 py-1 text-[11px] font-bold transition',
                        active
                          ? 'border-amber-600 bg-amber-500 text-white'
                          : unlocked
                            ? 'border-amber-300 bg-white text-amber-900 hover:bg-amber-100'
                            : 'cursor-not-allowed border-slate-200 bg-slate-100 text-slate-400',
                      ].join(' ')}
                    >
                      #{s} {shift.arrow}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Relaxed Toggle */}
          <div className="flex items-center justify-between gap-3 rounded-2xl border-2 border-emerald-200 bg-emerald-50/70 px-4 py-3">
            <div className="flex items-center gap-2.5">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-emerald-500 text-white">
                <InfinityIcon className="h-5 w-5" />
              </span>
              <div>
                <p className="text-sm font-extrabold text-emerald-950">{t('llkRelaxed', language)}</p>
                <p className="text-[11px] text-emerald-800/80">{t('llkRelaxedDesc', language)}</p>
              </div>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={draft.relaxed}
              aria-label={t('llkRelaxed', language)}
              onClick={() => setDraft((prev) => ({ ...prev, relaxed: !prev.relaxed }))}
              className={[
                'relative h-7 w-12 shrink-0 rounded-full transition',
                draft.relaxed ? 'bg-emerald-500' : 'bg-slate-300',
              ].join(' ')}
            >
              <span
                className={[
                  'absolute top-0.5 h-6 w-6 rounded-full bg-white shadow transition-transform',
                  draft.relaxed ? 'translate-x-5' : 'translate-x-0.5',
                ].join(' ')}
              />
            </button>
          </div>

          {/* Icon Pack Preview Picker */}
          <div>
            <p className="mb-2 text-xs font-extrabold uppercase tracking-wider text-slate-500">
              {t('llkIconPack', language)}
            </p>
            <div className="grid grid-cols-3 gap-2.5">
              {ICON_PACK_LIST.map((pack) => {
                const active = draft.iconPack === pack.id;
                const previewIcons = getPackIcons(pack.id).slice(0, 4);
                return (
                  <button
                    key={pack.id}
                    type="button"
                    onClick={() => setDraft((prev) => ({ ...prev, iconPack: pack.id }))}
                    className={[
                      'rounded-2xl border-2 p-2.5 text-center transition',
                      active
                        ? 'border-sky-500 bg-sky-50 shadow-sm'
                        : 'border-slate-200 bg-white hover:border-sky-300',
                    ].join(' ')}
                  >
                    <div className="mb-2 grid grid-cols-4 gap-1">
                      {previewIcons.map((icon) => (
                        <div
                          key={icon.id}
                          style={{ backgroundColor: icon.tileBg, borderColor: icon.tileBorder }}
                          className="aspect-square rounded-md border p-0.5"
                        >
                          {icon.renderSvg('h-full w-full')}
                        </div>
                      ))}
                    </div>
                    <span className="text-xs font-extrabold text-slate-800">
                      {t(pack.labelKey, language)}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-end gap-2 border-t border-slate-100 bg-slate-50 px-5 py-3.5">
          {canCancel ? (
            <button
              type="button"
              onClick={onCancel}
              className="rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-bold text-slate-700 hover:bg-slate-100"
            >
              {t('setupCancel', language)}
            </button>
          ) : null}
          <button
            type="button"
            onClick={() => onStart(draft)}
            className="inline-flex items-center gap-2 rounded-2xl border-b-4 border-sky-700 bg-sky-500 px-6 py-2.5 text-sm font-extrabold text-white shadow hover:bg-sky-400 active:translate-y-0.5 active:border-b-2 sm:text-base"
          >
            <Play className="h-4 w-4 fill-current" />
            {t('setupStart', language)}
          </button>
        </div>
      </div>
    </div>
  );
}

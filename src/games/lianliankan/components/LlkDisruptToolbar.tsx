import { Shuffle, Snowflake, Zap } from 'lucide-react';
import type { LlkAttackKind } from '../../../platform/online/llkService';
import type { Language } from '../../../platform/types';

export interface LlkDisruptToolbarProps {
  language: Language;
  matchStreak: number;
  chargeEvery: number;
  attackCharges: number;
  attacksSent: number;
  maxAttacks: number;
  isExpired: boolean;
  isCoolingDown: boolean;
  justCharged: boolean;
  onSendAttack: (kind: LlkAttackKind) => void;
}

export function LlkDisruptToolbar({
  language,
  matchStreak,
  chargeEvery,
  attackCharges,
  attacksSent,
  maxAttacks,
  isExpired,
  isCoolingDown,
  justCharged,
  onSendAttack,
}: LlkDisruptToolbarProps) {
  const zh = language === 'zhTW';
  const safeEvery = Math.max(1, chargeEvery);
  const progress = matchStreak % safeEvery;
  const isMaxed = attacksSent >= maxAttacks;
  const hasCharge = attackCharges > 0 && !isMaxed && !isExpired;
  const canAttack = hasCharge && !isCoolingDown;
  const coolingLabel = isCoolingDown && hasCharge;

  return (
    <div className="flex flex-wrap items-center justify-between gap-2">
      {/* Charge meter pips + status pill */}
      <div className="flex flex-wrap items-center gap-2">
        <div
          className={[
            'inline-flex items-center gap-1.5 rounded-xl border px-2.5 py-1 text-xs font-extrabold transition',
            hasCharge
              ? 'border-amber-400 bg-amber-50 text-amber-900 shadow-sm'
              : 'border-slate-200 bg-slate-50 text-slate-600',
          ].join(' ')}
          data-testid="llk-charge-meter"
        >
          <span className="inline-flex items-center gap-0.5" aria-hidden="true">
            {Array.from({ length: safeEvery }, (_, i) => {
              const filled = hasCharge || i < progress;
              return (
                <span
                  key={i}
                  className={[
                    'h-2.5 w-2.5 rounded-full border transition-all duration-300',
                    filled
                      ? 'scale-105 border-amber-600 bg-gradient-to-br from-amber-300 to-orange-500 shadow-sm'
                      : 'border-slate-300 bg-slate-200',
                  ].join(' ')}
                />
              );
            })}
          </span>
          <span className="tabular-nums">
            {isMaxed
              ? zh ? `上限 ${attacksSent}/${maxAttacks}` : `Max ${attacksSent}/${maxAttacks}`
              : zh ? `充能 ${progress}/${safeEvery}` : `Charge ${progress}/${safeEvery}`}
          </span>
        </div>

        {hasCharge ? (
          <span
            data-testid="llk-charge-ready-pill"
            className={[
              'relative inline-flex items-center gap-1 rounded-full bg-gradient-to-r from-amber-400 to-orange-500 px-2.5 py-0.5 text-[11px] font-black text-slate-950 shadow-sm',
              justCharged ? 'animate-tool-unlock' : '',
            ].join(' ')}
          >
            <span className="relative flex h-2 w-2" aria-hidden="true">
              <span className="absolute inline-flex h-full w-full rounded-full bg-white opacity-80 motion-safe:animate-ping" />
              <span className="relative inline-flex h-2 w-2 rounded-full bg-white" />
            </span>
            <Zap className="h-3 w-3 fill-slate-950" />
            {zh ? `可發動 ×${attackCharges}` : `READY ×${attackCharges}`}
          </span>
        ) : null}
      </div>

      {/* Freeze & Shuffle disrupt tool buttons */}
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          data-testid="llk-attack-freeze"
          data-tool-ready={canAttack ? 'true' : 'false'}
          disabled={!canAttack}
          onClick={() => onSendAttack('freeze')}
          className={[
            'relative inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-black transition select-none',
            canAttack
              ? [
                  'tool-ready-cyan border-2 border-b-4 border-cyan-700 bg-gradient-to-r from-cyan-500 to-sky-600 text-white hover:brightness-110 active:translate-y-0.5 active:border-b-2',
                  justCharged ? 'animate-tool-unlock' : '',
                ].join(' ')
              : 'cursor-not-allowed border border-slate-200 bg-slate-100 text-slate-400',
          ].join(' ')}
        >
          {canAttack ? (
            <>
              <span
                aria-hidden="true"
                className="tool-ready-sheen-layer pointer-events-none absolute inset-0 overflow-hidden rounded-[inherit]"
              />
              <span className="absolute -right-1 -top-1 flex h-2.5 w-2.5" aria-hidden="true">
                <span className="absolute inline-flex h-full w-full rounded-full bg-cyan-200 opacity-85 motion-safe:animate-ping" />
                <span className="relative inline-flex h-2.5 w-2.5 rounded-full border border-white bg-emerald-400" />
              </span>
            </>
          ) : null}
          <Snowflake className="relative h-3.5 w-3.5 shrink-0" />
          <span className="relative">
            {coolingLabel ? (zh ? '冷卻中…' : 'Cooldown…') : zh ? '冰凍對手' : 'Freeze'}
          </span>
          {hasCharge ? (
            <span
              data-testid="llk-attack-freeze-count"
              className="relative rounded-full bg-white/25 px-1.5 py-0.5 text-[10px] font-black leading-none text-white tabular-nums"
            >
              ×{attackCharges}
            </span>
          ) : null}
        </button>

        <button
          type="button"
          data-testid="llk-attack-shuffle"
          data-tool-ready={canAttack ? 'true' : 'false'}
          disabled={!canAttack}
          onClick={() => onSendAttack('shuffle')}
          className={[
            'relative inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-black transition select-none',
            canAttack
              ? [
                  'tool-ready-violet border-2 border-b-4 border-violet-800 bg-gradient-to-r from-violet-500 to-fuchsia-600 text-white hover:brightness-110 active:translate-y-0.5 active:border-b-2',
                  justCharged ? 'animate-tool-unlock' : '',
                ].join(' ')
              : 'cursor-not-allowed border border-slate-200 bg-slate-100 text-slate-400',
          ].join(' ')}
        >
          {canAttack ? (
            <>
              <span
                aria-hidden="true"
                className="tool-ready-sheen-layer pointer-events-none absolute inset-0 overflow-hidden rounded-[inherit]"
              />
              <span className="absolute -right-1 -top-1 flex h-2.5 w-2.5" aria-hidden="true">
                <span className="absolute inline-flex h-full w-full rounded-full bg-fuchsia-200 opacity-85 motion-safe:animate-ping" />
                <span className="relative inline-flex h-2.5 w-2.5 rounded-full border border-white bg-emerald-400" />
              </span>
            </>
          ) : null}
          <Shuffle className="relative h-3.5 w-3.5 shrink-0" />
          <span className="relative">
            {coolingLabel ? (zh ? '冷卻中…' : 'Cooldown…') : zh ? '重列對手' : 'Shuffle'}
          </span>
          {hasCharge ? (
            <span
              data-testid="llk-attack-shuffle-count"
              className="relative rounded-full bg-white/25 px-1.5 py-0.5 text-[10px] font-black leading-none text-white tabular-nums"
            >
              ×{attackCharges}
            </span>
          ) : null}
        </button>
      </div>
    </div>
  );
}

import type { BgPlayer, BgState } from './engine/backgammon';

const TOP_POINTS = [12, 13, 14, 15, 16, 17, -100, 18, 19, 20, 21, 22, 23];
const BOT_POINTS = [11, 10, 9, 8, 7, 6, -101, 5, 4, 3, 2, 1, 0];

function DiceFace({ value }: { value: number }) {
  const pips: Record<number, Array<[number, number]>> = {
    1: [[16, 16]],
    2: [[9, 9], [23, 23]],
    3: [[9, 9], [16, 16], [23, 23]],
    4: [[9, 9], [23, 9], [9, 23], [23, 23]],
    5: [[9, 9], [23, 9], [16, 16], [9, 23], [23, 23]],
    6: [[9, 8], [23, 8], [9, 16], [23, 16], [9, 24], [23, 24]],
  };
  return (
    <svg viewBox="0 0 32 32" className="h-7 w-7 rounded-lg bg-white shadow ring-1 ring-slate-300" aria-label={`Die ${value}`}>
      {(pips[value] ?? []).map(([cx, cy], i) => (
        <circle key={i} cx={cx} cy={cy} r="2.7" fill="#0f172a" />
      ))}
    </svg>
  );
}

export function BackgammonBoard({
  state,
  dice,
  activePlayer,
  selectedFrom,
  selectableFroms,
  validTargets,
  disabled,
  zh,
  onSelectPoint,
  onBearOff,
}: {
  state: BgState;
  dice: number[];
  activePlayer: BgPlayer;
  selectedFrom: number | null;
  selectableFroms: Set<number>;
  validTargets: Set<number>;
  disabled: boolean;
  zh: boolean;
  onSelectPoint: (pt: number) => void;
  onBearOff: () => void;
}) {
  const renderPoint = (pt: number, isTop: boolean) => {
    if (pt === -100 || pt === -101) {
      const barCount = pt === -100 ? state.bar2 : state.bar1;
      const barPlayer: BgPlayer = pt === -100 ? 2 : 1;
      const barSelectable = !disabled && barPlayer === activePlayer && selectableFroms.has(-1);
      const isBarSelected = selectedFrom === -1 && barPlayer === activePlayer;
      return (
        <button
          key={pt}
          type="button"
          disabled={!barSelectable}
          onClick={() => onSelectPoint(-1)}
          aria-label={`Bar P${barPlayer}`}
          className={[
            'flex h-28 flex-col items-center justify-center gap-0.5 bg-amber-950/85 px-0.5 transition sm:h-36',
            isBarSelected ? 'ring-2 ring-inset ring-sky-400' : barSelectable ? 'ring-2 ring-inset ring-amber-300' : '',
          ].join(' ')}
        >
          {barCount > 0 ? (
            <span className={`flex h-5 w-5 items-center justify-center rounded-full border text-[10px] font-black shadow sm:h-6 sm:w-6 ${barPlayer === 1 ? 'border-slate-500 bg-white text-slate-900' : 'border-slate-950 bg-slate-800 text-white'}`}>
              {barCount}
            </span>
          ) : null}
        </button>
      );
    }

    const occ = state.points[pt];
    const count = Math.abs(occ);
    const owner: BgPlayer | 0 = occ > 0 ? 1 : occ < 0 ? 2 : 0;
    const canSelect = !disabled && selectableFroms.has(pt);
    const canTarget = !disabled && validTargets.has(pt);
    const isSel = selectedFrom === pt;
    const darkTri = pt % 2 === 0;

    return (
      <button
        key={pt}
        type="button"
        data-testid={`bg-pt-${pt}`}
        disabled={disabled || (!canSelect && !canTarget)}
        onClick={() => onSelectPoint(pt)}
        aria-label={`Point ${pt + 1}`}
        className={[
          'relative flex h-28 flex-col items-center px-[1px] py-1 transition sm:h-36',
          isTop ? 'justify-start' : 'justify-end',
          isSel ? 'bg-sky-400/35 ring-2 ring-inset ring-sky-400' : canTarget ? 'bg-emerald-400/30 ring-2 ring-inset ring-emerald-400' : canSelect ? 'ring-1 ring-inset ring-amber-300/70' : '',
        ].join(' ')}
      >
        <svg viewBox="0 0 24 100" preserveAspectRatio="none" className="pointer-events-none absolute inset-0 h-full w-full" aria-hidden="true">
          {isTop ? (
            <polygon points="1,0 23,0 12,86" fill={darkTri ? '#92400e' : '#f59e0b'} opacity={darkTri ? 0.85 : 0.45} />
          ) : (
            <polygon points="1,100 23,100 12,14" fill={darkTri ? '#92400e' : '#f59e0b'} opacity={darkTri ? 0.85 : 0.45} />
          )}
        </svg>
        <div className={`relative z-10 flex w-full flex-col items-center gap-[2px] ${isTop ? '' : 'flex-col-reverse'}`}>
          {Array.from({ length: Math.min(count, 5) }, (_, i) => (
            <span
              key={i}
              className={[
                'flex h-4 w-4 items-center justify-center rounded-full border text-[9px] font-black shadow-sm sm:h-6 sm:w-6 sm:text-[10px]',
                owner === 1
                  ? 'border-slate-500 bg-gradient-to-b from-white to-slate-200 text-slate-900'
                  : 'border-slate-950 bg-gradient-to-b from-slate-600 to-slate-900 text-amber-100',
              ].join(' ')}
            >
              {i === 4 && count > 5 ? count : ''}
            </span>
          ))}
        </div>
        {canTarget ? <span className={`relative z-10 mt-0.5 h-2.5 w-2.5 rounded-full bg-emerald-400 shadow ring-1 ring-white`} /> : null}
      </button>
    );
  };

  const canBearOff = !disabled && validTargets.has(24);

  return (
    <div className="flex flex-col gap-2">
      {/* Dice + Bear Off Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-amber-200 bg-white px-3 py-2 shadow-sm">
        <div className="flex items-center gap-1.5">
          <span className="text-xs font-extrabold text-amber-900">{zh ? '骰子' : 'Dice'}:</span>
          {dice.length > 0 ? dice.map((d, i) => <DiceFace key={i} value={d} />) : <span className="text-xs font-bold text-slate-400">—</span>}
        </div>
        <div className="flex items-center gap-2 text-xs font-extrabold">
          <span className="rounded-lg bg-slate-100 px-2 py-0.5 text-slate-800">{zh ? `白方已收 ${state.off1}/15` : `W ${state.off1}/15`}</span>
          <span className="rounded-lg bg-slate-800 px-2 py-0.5 text-white">{zh ? `黑方已收 ${state.off2}/15` : `B ${state.off2}/15`}</span>
          {canBearOff ? (
            <button
              type="button"
              data-testid="bg-bear-off"
              onClick={onBearOff}
              className="tool-ready-amber rounded-xl border border-amber-500 bg-amber-400 px-2.5 py-1 text-xs font-black text-slate-950"
            >
              {zh ? '收子離盤' : 'Bear Off'}
            </button>
          ) : null}
        </div>
      </div>

      {/* 24-Point Board */}
      <div className="mx-auto w-full max-w-[540px] rounded-2xl border-4 border-amber-950 bg-amber-100 p-1 shadow-xl sm:rounded-3xl sm:p-2">
        <div className="grid border-b-2 border-amber-950/25" style={{ gridTemplateColumns: 'repeat(6, minmax(0, 1fr)) 0.65fr repeat(6, minmax(0, 1fr))' }}>
          {TOP_POINTS.map((pt) => renderPoint(pt, true))}
        </div>
        <div className="grid" style={{ gridTemplateColumns: 'repeat(6, minmax(0, 1fr)) 0.65fr repeat(6, minmax(0, 1fr))' }}>
          {BOT_POINTS.map((pt) => renderPoint(pt, false))}
        </div>
      </div>
    </div>
  );
}

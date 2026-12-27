import { isRedSuit, rankLabel, suitName, suitSymbol, type PlayingCardData, type Suit } from './deck';

interface PlayingCardProps {
  card: PlayingCardData;
  zh?: boolean;
  fourColor?: boolean;
  selected?: boolean;
  hinted?: boolean;
  dimmed?: boolean;
  compact?: boolean;
  className?: string;
  onClick?: () => void;
  onDoubleClick?: () => void;
  testId?: string;
}

function suitColorClass(suit: Suit, fourColor: boolean): string {
  if (fourColor) {
    if (suit === 'hearts') return 'text-rose-600';
    if (suit === 'diamonds') return 'text-blue-600';
    if (suit === 'clubs') return 'text-emerald-700';
    return 'text-slate-900';
  }
  return isRedSuit(suit) ? 'text-rose-600' : 'text-slate-900';
}

export function PlayingCard({
  card,
  zh = true,
  fourColor = false,
  selected = false,
  hinted = false,
  dimmed = false,
  compact = false,
  className = '',
  onClick,
  onDoubleClick,
  testId,
}: PlayingCardProps) {
  if (!card.faceUp) {
    return (
      <button
        type="button"
        data-testid={testId}
        onClick={onClick}
        aria-label={zh ? '牌背' : 'Face-down card'}
        className={[
          'relative flex h-full w-full select-none items-center justify-center overflow-hidden rounded-lg border-2 border-sky-900/60 bg-gradient-to-br from-sky-600 via-sky-500 to-indigo-600 shadow-sm',
          className,
        ].join(' ')}
      >
        <div className="h-[80%] w-[78%] rounded border border-dashed border-sky-100/75 bg-sky-700/35" />
      </button>
    );
  }

  const label = rankLabel(card.rank);
  const symbol = suitSymbol(card.suit);
  const colorCls = suitColorClass(card.suit, fourColor);

  return (
    <button
      type="button"
      data-testid={testId}
      onClick={onClick}
      onDoubleClick={onDoubleClick}
      aria-label={`${suitName(card.suit, zh)} ${label}`}
      aria-pressed={selected}
      className={[
        'relative flex h-full w-full select-none flex-col justify-between overflow-hidden rounded-lg border bg-white text-left shadow-sm transition',
        selected
          ? 'z-20 -translate-y-0.5 border-2 border-sky-500 ring-2 ring-sky-400'
          : hinted
            ? 'z-20 border-2 border-amber-500 ring-2 ring-amber-300'
            : 'border-slate-300 border-b-slate-400 hover:border-sky-400',
        dimmed ? 'opacity-50 grayscale-[30%]' : '',
        colorCls,
        className,
      ].join(' ')}
    >
      {/* Top corner header strip — stays visible in stacked cascades */}
      <div className={`flex w-full items-center justify-between px-1 pt-0.5 font-black leading-none ${compact ? 'text-[10px] sm:text-xs' : 'text-xs sm:text-sm'}`}>
        <span>{label}</span>
        <span>{symbol}</span>
      </div>

      {/* Center pip */}
      <div className="flex flex-1 items-center justify-center font-black leading-none opacity-95">
        <span className={compact ? 'text-base sm:text-xl' : 'text-xl sm:text-3xl'}>{symbol}</span>
      </div>

      {/* Bottom corner reversed */}
      {!compact ? (
        <div className="flex w-full rotate-180 items-center justify-between px-1 pt-0.5 text-[10px] font-black leading-none opacity-75 sm:text-xs">
          <span>{label}</span>
          <span>{symbol}</span>
        </div>
      ) : null}
    </button>
  );
}

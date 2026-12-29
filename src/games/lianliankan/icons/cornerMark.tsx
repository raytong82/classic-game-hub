import type { CornerMarkKind } from './types';

export function TileCornerMark({
  kind,
  color,
}: {
  kind: CornerMarkKind;
  color: string;
}) {
  return (
    <svg
      viewBox="0 0 12 12"
      aria-hidden="true"
      className="pointer-events-none absolute left-[2px] top-[2px] h-[6px] w-[6px] sm:left-[3px] sm:top-[3px] sm:h-[7px] sm:w-[7px]"
    >
      {kind === 'dot' ? <circle cx="6" cy="6" r="4.5" fill={color} /> : null}
      {kind === 'diamond' ? <polygon points="6,1 11,6 6,11 1,6" fill={color} /> : null}
      {kind === 'tri' ? <polygon points="6,1 11,10.5 1,10.5" fill={color} /> : null}
      {kind === 'bar' ? <rect x="1" y="3.5" width="10" height="5" rx="1.5" fill={color} /> : null}
    </svg>
  );
}

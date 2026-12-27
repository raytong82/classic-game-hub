import type { GobbletPlayer, GobbletSize } from './engine/gobblet';

export function ChickenIcon({
  player,
  size,
  className = '',
}: {
  player: GobbletPlayer;
  size: GobbletSize;
  className?: string;
}) {
  const body = player === 1 ? '#0ea5e9' : '#f59e0b';
  const stroke = player === 1 ? '#0369a1' : '#b45309';
  const crest = player === 1 ? '#38bdf8' : '#ef4444';
  const beak = player === 1 ? '#facc15' : '#fb923c';
  const scale = size === 1 ? 0.56 : size === 2 ? 0.78 : 1;

  return (
    <svg
      viewBox="0 0 64 64"
      className={className}
      style={{ transform: `scale(${scale})` }}
      aria-hidden="true"
    >
      {/* Crest */}
      <circle cx="28" cy="14" r="5" fill={crest} />
      <circle cx="36" cy="13" r="6" fill={crest} />
      {/* Body */}
      <ellipse cx="32" cy="36" rx="22" ry="20" fill={body} stroke={stroke} strokeWidth="3.5" />
      {/* Belly highlight */}
      <ellipse cx="32" cy="43" rx="12" ry="9" fill="#ffffff" opacity="0.28" />
      {/* Eyes */}
      <circle cx="24" cy="30" r="4.5" fill="#ffffff" />
      <circle cx="40" cy="30" r="4.5" fill="#ffffff" />
      <circle cx="25" cy="30" r="2.2" fill="#0f172a" />
      <circle cx="39" cy="30" r="2.2" fill="#0f172a" />
      {/* Beak */}
      <polygon points="32,33 26,41 38,41" fill={beak} stroke={stroke} strokeWidth="1.5" strokeLinejoin="round" />
      {/* Size pips */}
      {Array.from({ length: size }, (_, i) => (
        <circle key={i} cx={32 + (i - (size - 1) / 2) * 8} cy="50" r="2.2" fill="#ffffff" />
      ))}
    </svg>
  );
}

export function GobbletThumbnail({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 200 128" className={className} aria-hidden="true">
      <rect x="34" y="10" width="132" height="108" rx="16" fill="#fffbeb" stroke="#fcd34d" strokeWidth="3" />
      <line x1="78" y1="20" x2="78" y2="108" stroke="#f59e0b" strokeWidth="3.5" strokeLinecap="round" />
      <line x1="122" y1="20" x2="122" y2="108" stroke="#f59e0b" strokeWidth="3.5" strokeLinecap="round" />
      <line x1="44" y1="46" x2="156" y2="46" stroke="#f59e0b" strokeWidth="3.5" strokeLinecap="round" />
      <line x1="44" y1="82" x2="156" y2="82" stroke="#f59e0b" strokeWidth="3.5" strokeLinecap="round" />
      {/* Small Blue */}
      <circle cx="58" cy="33" r="10" fill="#0ea5e9" stroke="#0369a1" strokeWidth="2.5" />
      <polygon points="58,34 54,39 62,39" fill="#facc15" />
      {/* Big Amber */}
      <circle cx="100" cy="64" r="15" fill="#f59e0b" stroke="#b45309" strokeWidth="2.5" />
      <circle cx="95" cy="59" r="2.3" fill="#0f172a" />
      <circle cx="105" cy="59" r="2.3" fill="#0f172a" />
      <polygon points="100,63 94,70 106,70" fill="#fb923c" />
      {/* Big Blue */}
      <circle cx="142" cy="96" r="14" fill="#0ea5e9" stroke="#0369a1" strokeWidth="2.5" />
      <circle cx="137" cy="91" r="2.2" fill="#0f172a" />
      <circle cx="147" cy="91" r="2.2" fill="#0f172a" />
      <polygon points="142,95 137,101 147,101" fill="#facc15" />
      {/* Med Amber peeking */}
      <circle cx="142" cy="32" r="12" fill="#f59e0b" stroke="#b45309" strokeWidth="2.5" />
    </svg>
  );
}

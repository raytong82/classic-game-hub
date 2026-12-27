export function TicTacToeThumbnail({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 200 128" className={className} aria-hidden="true">
      <rect x="38" y="8" width="124" height="112" rx="16" fill="#f8fafc" stroke="#cbd5e1" strokeWidth="3" />
      <line x1="79" y1="18" x2="79" y2="110" stroke="#64748b" strokeWidth="4" strokeLinecap="round" />
      <line x1="121" y1="18" x2="121" y2="110" stroke="#64748b" strokeWidth="4" strokeLinecap="round" />
      <line x1="48" y1="45" x2="152" y2="45" stroke="#64748b" strokeWidth="4" strokeLinecap="round" />
      <line x1="48" y1="83" x2="152" y2="83" stroke="#64748b" strokeWidth="4" strokeLinecap="round" />
      {/* X marks */}
      <g stroke="#0284c7" strokeWidth="6" strokeLinecap="round">
        <line x1="51" y1="20" x2="67" y2="36" />
        <line x1="67" y1="20" x2="51" y2="36" />
        <line x1="92" y1="56" x2="108" y2="72" />
        <line x1="108" y1="56" x2="92" y2="72" />
        <line x1="133" y1="92" x2="149" y2="108" opacity="0.45" />
        <line x1="149" y1="92" x2="133" y2="108" opacity="0.45" />
      </g>
      {/* O marks */}
      <circle cx="141" cy="28" r="10" fill="none" stroke="#e11d48" strokeWidth="6" />
      <circle cx="59" cy="64" r="10" fill="none" stroke="#e11d48" strokeWidth="6" />
      {/* Infinity badge */}
      <rect x="130" y="2" width="48" height="20" rx="10" fill="#7c3aed" />
      <text x="154" y="16" textAnchor="middle" fill="#ffffff" fontSize="12" fontWeight="900">∞ 3</text>
    </svg>
  );
}

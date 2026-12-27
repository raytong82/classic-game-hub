export function BattleshipThumbnail({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 200 128" className={className} aria-hidden="true">
      <rect x="24" y="10" width="152" height="108" rx="14" fill="#0369a1" />
      {Array.from({ length: 4 }, (_, i) => (
        <line key={`h${i}`} x1="24" y1={32 + i * 22} x2="176" y2={32 + i * 22} stroke="#0ea5e9" strokeWidth="1.5" opacity="0.45" />
      ))}
      {Array.from({ length: 5 }, (_, i) => (
        <line key={`v${i}`} x1={48 + i * 26} y1="10" x2={48 + i * 26} y2="118" stroke="#0ea5e9" strokeWidth="1.5" opacity="0.45" />
      ))}
      {/* Ship hull */}
      <rect x="44" y="42" width="108" height="28" rx="14" fill="#64748b" stroke="#334155" strokeWidth="3" />
      <rect x="74" y="48" width="44" height="16" rx="5" fill="#94a3b8" />
      {/* Hit burst */}
      <circle cx="88" cy="56" r="9" fill="#ef4444" stroke="#fef08a" strokeWidth="3" />
      {/* Radar miss */}
      <circle cx="136" cy="90" r="7" fill="none" stroke="#bae6fd" strokeWidth="2.5" />
      <circle cx="62" cy="90" r="5" fill="#bae6fd" />
    </svg>
  );
}

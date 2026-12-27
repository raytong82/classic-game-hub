export function SolitaireThumbnail({ className = '' }: { className?: string }) {
  return (
    <svg viewBox="0 0 220 152" fill="none" xmlns="http://www.w3.org/2000/svg" className={className} aria-hidden="true">
      <rect x="8" y="8" width="204" height="136" rx="16" fill="#047857" stroke="#064e3b" strokeWidth="3" />

      {/* Stacked face-down + K-Q-J cascade */}
      <g>
        <rect x="24" y="24" width="48" height="68" rx="7" fill="#0284c7" stroke="#0c4a6e" strokeWidth="2" />
        <rect x="24" y="40" width="48" height="68" rx="7" fill="#ffffff" stroke="#94a3b8" strokeWidth="2" />
        <text x="32" y="57" fill="#0f172a" fontSize="14" fontWeight="900">K ♠</text>
        <rect x="24" y="64" width="48" height="68" rx="7" fill="#ffffff" stroke="#94a3b8" strokeWidth="2" />
        <text x="32" y="81" fill="#e11d48" fontSize="14" fontWeight="900">Q ♥</text>
      </g>

      {/* Center Ace foundation */}
      <rect x="92" y="34" width="54" height="80" rx="8" fill="#ffffff" stroke="#f59e0b" strokeWidth="3" />
      <text x="101" y="54" fill="#e11d48" fontSize="16" fontWeight="900">A</text>
      <text x="119" y="88" textAnchor="middle" fill="#e11d48" fontSize="34" fontWeight="900">♥</text>

      {/* Right Spade card */}
      <rect x="156" y="44" width="42" height="64" rx="7" fill="#ffffff" stroke="#64748b" strokeWidth="2" />
      <text x="177" y="86" textAnchor="middle" fill="#0f172a" fontSize="26" fontWeight="900">♠</text>
    </svg>
  );
}

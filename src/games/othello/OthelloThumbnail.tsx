export function OthelloThumbnail({ className = '' }: { className?: string }) {
  return (
    <svg viewBox="0 0 220 152" fill="none" xmlns="http://www.w3.org/2000/svg" className={className} aria-hidden="true">
      <rect x="8" y="8" width="204" height="136" rx="16" fill="#065f46" />
      <rect x="8" y="6" width="204" height="132" rx="16" fill="#059669" stroke="#064e3b" strokeWidth="3" />

      {/* 4x4 grid excerpt */}
      <g stroke="#064e3b" strokeWidth="2.5" opacity="0.65">
        <line x1="60" y1="18" x2="60" y2="128" />
        <line x1="110" y1="18" x2="110" y2="128" />
        <line x1="160" y1="18" x2="160" y2="128" />
        <line x1="20" y1="44" x2="200" y2="44" />
        <line x1="20" y1="74" x2="200" y2="74" />
        <line x1="20" y1="104" x2="200" y2="104" />
      </g>

      {/* Discs */}
      <circle cx="85" cy="59" r="14" fill="#0f172a" stroke="#020617" strokeWidth="2" />
      <circle cx="81" cy="55" r="3.5" fill="#475569" />

      <circle cx="135" cy="59" r="14" fill="#f8fafc" stroke="#94a3b8" strokeWidth="2" />

      <circle cx="85" cy="89" r="14" fill="#f8fafc" stroke="#94a3b8" strokeWidth="2" />

      <circle cx="135" cy="89" r="14" fill="#0f172a" stroke="#020617" strokeWidth="2" />
      <circle cx="131" cy="85" r="3.5" fill="#475569" />

      {/* Legal move indicator dots */}
      <circle cx="135" cy="29" r="5" fill="#fde047" opacity="0.9" />
      <circle cx="185" cy="59" r="5" fill="#fde047" opacity="0.9" />
      <circle cx="35" cy="89" r="5" fill="#fde047" opacity="0.9" />
      <circle cx="85" cy="117" r="5" fill="#fde047" opacity="0.9" />
    </svg>
  );
}

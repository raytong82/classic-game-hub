export function HeartsThumbnail({ className = '' }: { className?: string }) {
  return (
    <svg viewBox="0 0 220 152" fill="none" xmlns="http://www.w3.org/2000/svg" className={className} aria-hidden="true">
      <rect x="8" y="8" width="204" height="136" rx="16" fill="#065f46" stroke="#064e3b" strokeWidth="3" />
      <rect x="20" y="20" width="180" height="112" rx="10" fill="none" stroke="#10b981" strokeWidth="1.5" strokeDasharray="6 6" opacity="0.55" />

      {/* Left heart card */}
      <g transform="rotate(-14 78 82)">
        <rect x="46" y="34" width="60" height="84" rx="8" fill="#ffffff" stroke="#cbd5e1" strokeWidth="2" />
        <text x="54" y="52" fill="#e11d48" fontSize="14" fontWeight="900">A</text>
        <text x="76" y="88" textAnchor="middle" fill="#e11d48" fontSize="34" fontWeight="900">♥</text>
      </g>

      {/* Center Q of spades card */}
      <g>
        <rect x="80" y="28" width="62" height="88" rx="8" fill="#ffffff" stroke="#f59e0b" strokeWidth="2.5" />
        <text x="89" y="47" fill="#0f172a" fontSize="15" fontWeight="900">Q</text>
        <text x="89" y="61" fill="#0f172a" fontSize="13" fontWeight="900">♠</text>
        <text x="111" y="92" textAnchor="middle" fill="#0f172a" fontSize="34" fontWeight="900">♠</text>
      </g>

      {/* Right heart card */}
      <g transform="rotate(14 142 82)">
        <rect x="114" y="34" width="60" height="84" rx="8" fill="#ffffff" stroke="#cbd5e1" strokeWidth="2" />
        <text x="150" y="52" fill="#e11d48" fontSize="14" fontWeight="900">K</text>
        <text x="144" y="88" textAnchor="middle" fill="#e11d48" fontSize="34" fontWeight="900">♥</text>
      </g>

      {/* Floating crimson hearts badge */}
      <circle cx="176" cy="116" r="18" fill="#e11d48" stroke="#ffe4e6" strokeWidth="2.5" />
      <text x="176" y="123" textAnchor="middle" fill="#ffffff" fontSize="19" fontWeight="900">♥</text>
    </svg>
  );
}

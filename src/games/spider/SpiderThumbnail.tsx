export function SpiderThumbnail({ className = '' }: { className?: string }) {
  return (
    <svg viewBox="0 0 220 152" fill="none" xmlns="http://www.w3.org/2000/svg" className={className} aria-hidden="true">
      <rect x="8" y="8" width="204" height="136" rx="16" fill="#0e7490" stroke="#155e75" strokeWidth="3" />

      {/* Stacked same-suit spade run K-Q-J */}
      <g>
        <rect x="26" y="18" width="56" height="72" rx="8" fill="#ffffff" stroke="#64748b" strokeWidth="2" />
        <text x="35" y="36" fill="#0f172a" fontSize="14" fontWeight="900">K ♠</text>
        <rect x="26" y="40" width="56" height="72" rx="8" fill="#ffffff" stroke="#64748b" strokeWidth="2" />
        <text x="35" y="58" fill="#0f172a" fontSize="14" fontWeight="900">Q ♠</text>
        <rect x="26" y="62" width="56" height="72" rx="8" fill="#ffffff" stroke="#f59e0b" strokeWidth="2.5" />
        <text x="35" y="80" fill="#0f172a" fontSize="14" fontWeight="900">J ♠</text>
        <text x="54" y="114" textAnchor="middle" fill="#0f172a" fontSize="28" fontWeight="900">♠</text>
      </g>

      {/* Stylized spider badge */}
      <circle cx="152" cy="78" r="34" fill="#164e63" stroke="#67e8f9" strokeWidth="3" />
      <g stroke="#e0f2fe" strokeWidth="3" strokeLinecap="round">
        <path d="M138 68 L126 56" />
        <path d="M135 76 L123 76" />
        <path d="M138 84 L126 96" />
        <path d="M166 68 L178 56" />
        <path d="M169 76 L181 76" />
        <path d="M166 84 L178 96" />
      </g>
      <circle cx="152" cy="80" r="13" fill="#0f172a" />
      <circle cx="152" cy="64" r="8" fill="#0f172a" />
      <circle cx="149" cy="63" r="1.8" fill="#fde047" />
      <circle cx="155" cy="63" r="1.8" fill="#fde047" />
    </svg>
  );
}

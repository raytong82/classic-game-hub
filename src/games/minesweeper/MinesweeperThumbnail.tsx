export function MinesweeperThumbnail({ className = '' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 220 152"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <rect x="8" y="8" width="204" height="136" rx="16" fill="#cbd5e1" stroke="#64748b" strokeWidth="3" />

      {/* Revealed row/cells */}
      <rect x="24" y="22" width="38" height="34" rx="6" fill="#f8fafc" stroke="#cbd5e1" strokeWidth="2" />
      <text x="43" y="46" textAnchor="middle" fill="#2563eb" fontSize="21" fontWeight="900">1</text>

      <rect x="68" y="22" width="38" height="34" rx="6" fill="#f8fafc" stroke="#cbd5e1" strokeWidth="2" />
      <text x="87" y="46" textAnchor="middle" fill="#16a34a" fontSize="21" fontWeight="900">2</text>

      <rect x="112" y="22" width="38" height="34" rx="6" fill="#f8fafc" stroke="#cbd5e1" strokeWidth="2" />
      <text x="131" y="46" textAnchor="middle" fill="#dc2626" fontSize="21" fontWeight="900">3</text>

      {/* Flagged hidden cell */}
      <rect x="156" y="22" width="38" height="34" rx="6" fill="#e2e8f0" stroke="#94a3b8" strokeWidth="2.5" />
      <line x1="170" y1="30" x2="170" y2="49" stroke="#1e293b" strokeWidth="3" strokeLinecap="round" />
      <polygon points="171,29 186,35 171,41" fill="#ef4444" />

      {/* Row 2 */}
      <rect x="24" y="61" width="38" height="34" rx="6" fill="#e2e8f0" stroke="#94a3b8" strokeWidth="2.5" />
      <rect x="68" y="61" width="38" height="34" rx="6" fill="#f8fafc" stroke="#cbd5e1" strokeWidth="2" />
      <text x="87" y="85" textAnchor="middle" fill="#2563eb" fontSize="21" fontWeight="900">1</text>

      {/* Mine reveal highlight */}
      <rect x="112" y="61" width="38" height="34" rx="6" fill="#fee2e2" stroke="#ef4444" strokeWidth="2.5" />
      <circle cx="131" cy="78" r="9" fill="#0f172a" />
      <path d="M131 65 V91 M118 78 H144 M122 69 L140 87 M140 69 L122 87" stroke="#0f172a" strokeWidth="2.5" strokeLinecap="round" />
      <circle cx="128" cy="75" r="2.5" fill="#f8fafc" />

      <rect x="156" y="61" width="38" height="34" rx="6" fill="#e2e8f0" stroke="#94a3b8" strokeWidth="2.5" />

      {/* Row 3 */}
      <rect x="24" y="100" width="38" height="32" rx="6" fill="#94a3b8" />
      <rect x="68" y="100" width="38" height="32" rx="6" fill="#94a3b8" />
      <rect x="112" y="100" width="38" height="32" rx="6" fill="#f8fafc" stroke="#cbd5e1" strokeWidth="2" />
      <rect x="156" y="100" width="38" height="32" rx="6" fill="#94a3b8" />
    </svg>
  );
}

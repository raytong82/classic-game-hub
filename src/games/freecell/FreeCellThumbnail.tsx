export function FreeCellThumbnail({ className = '' }: { className?: string }) {
  return (
    <svg viewBox="0 0 220 152" fill="none" xmlns="http://www.w3.org/2000/svg" className={className} aria-hidden="true">
      <rect x="8" y="8" width="204" height="136" rx="16" fill="#0f766e" stroke="#115e59" strokeWidth="3" />

      {/* 4 top cells */}
      <rect x="20" y="20" width="38" height="50" rx="6" fill="#134e4a" stroke="#5eead4" strokeWidth="2" strokeDasharray="4 3" />
      <rect x="64" y="20" width="38" height="50" rx="6" fill="#ffffff" stroke="#94a3b8" strokeWidth="2" />
      <text x="83" y="52" textAnchor="middle" fill="#0f172a" fontSize="22" fontWeight="900">♣</text>

      <rect x="118" y="20" width="38" height="50" rx="6" fill="#fef9c3" stroke="#f59e0b" strokeWidth="2.5" />
      <text x="137" y="52" textAnchor="middle" fill="#dc2626" fontSize="22" fontWeight="900">♥</text>
      <rect x="162" y="20" width="38" height="50" rx="6" fill="#134e4a" stroke="#facc15" strokeWidth="2" strokeDasharray="4 3" />

      {/* Open cascades below */}
      <rect x="28" y="82" width="36" height="48" rx="6" fill="#ffffff" stroke="#94a3b8" strokeWidth="2" />
      <text x="46" y="113" textAnchor="middle" fill="#dc2626" fontSize="20" fontWeight="900">♦</text>

      <rect x="72" y="82" width="36" height="48" rx="6" fill="#ffffff" stroke="#94a3b8" strokeWidth="2" />
      <text x="90" y="113" textAnchor="middle" fill="#0f172a" fontSize="20" fontWeight="900">♠</text>

      <rect x="116" y="82" width="36" height="48" rx="6" fill="#ffffff" stroke="#94a3b8" strokeWidth="2" />
      <text x="134" y="113" textAnchor="middle" fill="#dc2626" fontSize="20" fontWeight="900">7</text>

      <rect x="160" y="82" width="36" height="48" rx="6" fill="#ffffff" stroke="#94a3b8" strokeWidth="2" />
      <text x="178" y="113" textAnchor="middle" fill="#0f172a" fontSize="20" fontWeight="900">6</text>
    </svg>
  );
}

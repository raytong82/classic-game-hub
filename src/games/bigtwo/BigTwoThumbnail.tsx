export function BigTwoThumbnail({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 200 128" className={className} aria-hidden="true">
      <rect x="20" y="10" width="160" height="108" rx="14" fill="#14532d" />
      <g transform="rotate(-14 78 68)">
        <rect x="52" y="26" width="52" height="74" rx="8" fill="#ffffff" stroke="#cbd5e1" strokeWidth="2.5" />
        <text x="61" y="47" fontSize="16" fontWeight="900" fill="#dc2626">2</text>
        <text x="78" y="74" textAnchor="middle" fontSize="26" fill="#dc2626">♥</text>
      </g>
      <g transform="rotate(6 118 66)">
        <rect x="92" y="24" width="52" height="74" rx="8" fill="#ffffff" stroke="#f59e0b" strokeWidth="3" />
        <text x="101" y="45" fontSize="16" fontWeight="900" fill="#0f172a">2</text>
        <text x="118" y="72" textAnchor="middle" fontSize="28" fill="#0f172a">♠</text>
        <circle cx="134" cy="36" r="6" fill="#facc15" />
      </g>
    </svg>
  );
}

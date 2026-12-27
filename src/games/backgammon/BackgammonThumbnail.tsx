export function BackgammonThumbnail({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 200 128" className={className} aria-hidden="true">
      <rect x="20" y="10" width="160" height="108" rx="12" fill="#78350f" />
      <rect x="28" y="18" width="68" height="92" rx="4" fill="#fef3c7" />
      <rect x="104" y="18" width="68" height="92" rx="4" fill="#fef3c7" />
      {Array.from({ length: 4 }, (_, i) => (
        <g key={i}>
          <polygon points={`${28 + i * 17},18 ${45 + i * 17},18 ${36.5 + i * 17},56`} fill={i % 2 === 0 ? '#92400e' : '#dc2626'} />
          <polygon points={`${104 + i * 17},110 ${121 + i * 17},110 ${112.5 + i * 17},72`} fill={i % 2 === 0 ? '#dc2626' : '#92400e'} />
        </g>
      ))}
      <circle cx="36" cy="27" r="6.5" fill="#f8fafc" stroke="#475569" strokeWidth="2" />
      <circle cx="36" cy="40" r="6.5" fill="#f8fafc" stroke="#475569" strokeWidth="2" />
      <circle cx="112" cy="100" r="6.5" fill="#1e293b" stroke="#0f172a" strokeWidth="2" />
      <circle cx="112" cy="87" r="6.5" fill="#1e293b" stroke="#0f172a" strokeWidth="2" />
      {/* Dice */}
      <rect x="83" y="53" width="22" height="22" rx="4" fill="#ffffff" stroke="#cbd5e1" strokeWidth="2" />
      <circle cx="89" cy="59" r="2" fill="#0f172a" />
      <circle cx="94" cy="64" r="2" fill="#0f172a" />
      <circle cx="99" cy="69" r="2" fill="#0f172a" />
    </svg>
  );
}

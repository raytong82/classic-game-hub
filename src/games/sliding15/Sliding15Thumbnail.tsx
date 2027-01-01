export function Sliding15Thumbnail({ className }: { className?: string }) {
  const tiles = ['1', '2', '3', '4', '5', '6', '7', '8', ''];
  return (
    <svg viewBox="0 0 200 128" className={className} aria-hidden="true">
      <rect x="6" y="6" width="188" height="116" rx="18" fill="#fef3c7" stroke="#d97706" strokeWidth="3" />
      <rect x="48" y="14" width="104" height="100" rx="12" fill="#92400e" />
      {tiles.map((t, i) => {
        const r = Math.floor(i / 3);
        const c = i % 3;
        if (!t) return null;
        return (
          <g key={t}>
            <rect x={54 + c * 31} y={20 + r * 30} width="28" height="27" rx="6" fill={i % 2 === 0 ? '#fde68a' : '#fbbf24'} />
            <text x={68 + c * 31} y={39 + r * 30} textAnchor="middle" fontSize="15" fontWeight="900" fill="#78350f">{t}</text>
          </g>
        );
      })}
    </svg>
  );
}

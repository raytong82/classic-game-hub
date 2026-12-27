export function HexicThumbnail() {
  const hexes = [
    { cx: 52, cy: 36, fill: '#f43f5e' },
    { cx: 88, cy: 36, fill: '#f59e0b' },
    { cx: 124, cy: 36, fill: '#10b981' },
    { cx: 70, cy: 67, fill: '#0ea5e9' },
    { cx: 106, cy: 67, fill: '#8b5cf6' },
    { cx: 52, cy: 98, fill: '#fbbf24' },
    { cx: 88, cy: 98, fill: '#ec4899' },
    { cx: 124, cy: 98, fill: '#14b8a6' },
  ];

  const hexPath = (cx: number, cy: number, r = 18) => {
    const pts: string[] = [];
    for (let i = 0; i < 6; i++) {
      const a = (Math.PI / 3) * i - Math.PI / 6;
      pts.push(`${(cx + Math.cos(a) * r).toFixed(1)},${(cy + Math.sin(a) * r).toFixed(1)}`);
    }
    return pts.join(' ');
  };

  return (
    <svg viewBox="0 0 180 120" className="h-full w-full" aria-hidden="true">
      <rect width="180" height="120" rx="14" fill="#1e1b4b" />
      {hexes.map((h, i) => (
        <g key={i}>
          <polygon
            points={hexPath(h.cx, h.cy, 17)}
            fill={h.fill}
            stroke="#e0e7ff"
            strokeWidth="2.5"
          />
          <circle cx={h.cx - 4} cy={h.cy - 4} r="3.5" fill="#ffffff" fillOpacity="0.4" />
        </g>
      ))}
      {/* Highlighted rotation triad vertex */}
      <circle cx="88" cy="56" r="7" fill="#fde047" stroke="#1e1b4b" strokeWidth="2.5" />
    </svg>
  );
}

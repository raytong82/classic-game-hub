export function ChessThumbnail({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 200 128" className={className} aria-hidden="true">
      <rect x="6" y="6" width="188" height="116" rx="18" fill="#e0f2fe" stroke="#0284c7" strokeWidth="3" />
      <rect x="44" y="14" width="112" height="100" rx="10" fill="#fef3c7" stroke="#92400e" strokeWidth="3" />
      {[0, 1, 2, 3].map((r) =>
        [0, 1, 2, 3].map((c) => (
          <rect
            key={`${r}-${c}`}
            x={48 + c * 26}
            y={18 + r * 23}
            width="26"
            height="23"
            fill={(r + c) % 2 === 0 ? '#fde68a' : '#b45309'}
          />
        )),
      )}
      <text x="74" y="59" textAnchor="middle" fontSize="22" fontWeight="900" fill="#0f172a">♞</text>
      <text x="126" y="82" textAnchor="middle" fontSize="22" fontWeight="900" fill="#ffffff" stroke="#0f172a" strokeWidth="1">♕</text>
    </svg>
  );
}

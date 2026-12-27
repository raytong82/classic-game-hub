export function Connect4Thumbnail({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 200 128" className={className} aria-hidden="true">
      <rect x="24" y="10" width="152" height="108" rx="14" fill="#1d4ed8" />
      <rect x="24" y="10" width="152" height="108" rx="14" fill="none" stroke="#1e3a8a" strokeWidth="4" />
      {Array.from({ length: 4 }, (_, r) =>
        Array.from({ length: 5 }, (_, c) => {
          const cx = 48 + c * 26;
          const cy = 28 + r * 24;
          const color =
            (r === 3 && c === 1) || (r === 2 && c === 2) || (r === 1 && c === 3) || (r === 0 && c === 4)
              ? '#ef4444'
              : (r === 3 && c === 2) || (r === 3 && c === 3) || (r === 2 && c === 3) || (r === 2 && c === 1)
                ? '#facc15'
                : (r === 3 && c === 0)
                  ? '#ef4444'
                  : '#eff6ff';
          const ring = color === '#eff6ff' ? '#1e40af' : color === '#ef4444' ? '#991b1b' : '#a16207';
          return (
            <g key={`${r}-${c}`}>
              <circle cx={cx} cy={cy} r="9.5" fill={color} stroke={ring} strokeWidth="2" />
            </g>
          );
        }),
      )}
    </svg>
  );
}

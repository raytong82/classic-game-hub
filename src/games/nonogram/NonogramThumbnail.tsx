export function NonogramThumbnail({ className }: { className?: string }) {
  const pattern = [
    [0, 1, 0, 1, 0],
    [1, 1, 1, 1, 1],
    [1, 1, 1, 1, 1],
    [0, 1, 1, 1, 0],
    [0, 0, 1, 0, 0],
  ];
  return (
    <svg viewBox="0 0 200 128" className={className} aria-hidden="true">
      <rect x="6" y="6" width="188" height="116" rx="18" fill="#eef2ff" stroke="#4f46e5" strokeWidth="3" />
      <rect x="55" y="19" width="90" height="90" rx="8" fill="#ffffff" stroke="#312e81" strokeWidth="2.5" />
      {pattern.map((row, r) =>
        row.map((v, c) => (
          <rect
            key={`${r}-${c}`}
            x={60 + c * 16}
            y={24 + r * 16}
            width="14"
            height="14"
            rx="2"
            fill={v ? '#4f46e5' : '#e2e8f0'}
          />
        )),
      )}
    </svg>
  );
}

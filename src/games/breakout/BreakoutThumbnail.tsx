export function BreakoutThumbnail({ className }: { className?: string }) {
  const colors = ['#ef4444', '#f97316', '#eab308', '#22c55e'];
  return (
    <svg viewBox="0 0 200 128" className={className} aria-hidden="true">
      <rect x="6" y="6" width="188" height="116" rx="18" fill="#eff6ff" stroke="#2563eb" strokeWidth="3" />
      <rect x="20" y="16" width="160" height="96" rx="10" fill="#0f172a" />
      {colors.map((fill, r) =>
        [0, 1, 2, 3, 4].map((c) => (
          <rect key={`${r}-${c}`} x={28 + c * 29} y={24 + r * 11} width="26" height="8" rx="2" fill={fill} />
        )),
      )}
      <circle cx="114" cy="80" r="5.5" fill="#ffffff" />
      <rect x="74" y="96" width="52" height="8" rx="4" fill="#38bdf8" />
    </svg>
  );
}

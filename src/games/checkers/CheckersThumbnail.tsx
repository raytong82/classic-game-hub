export function CheckersThumbnail({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 200 128" className={className} aria-hidden="true">
      <rect x="34" y="10" width="132" height="108" rx="12" fill="#78350f" />
      {Array.from({ length: 4 }, (_, r) =>
        Array.from({ length: 4 }, (_, c) => (
          <rect
            key={`${r}-${c}`}
            x={42 + c * 29}
            y={18 + r * 23}
            width="29"
            height="23"
            fill={(r + c) % 2 === 0 ? '#fef3c7' : '#92400e'}
          />
        )),
      )}
      <circle cx="85" cy="29" r="9" fill="#1e293b" stroke="#0f172a" strokeWidth="2.5" />
      <circle cx="143" cy="29" r="9" fill="#1e293b" stroke="#0f172a" strokeWidth="2.5" />
      <circle cx="56" cy="98" r="9" fill="#e11d48" stroke="#9f1239" strokeWidth="2.5" />
      <circle cx="114" cy="75" r="9" fill="#e11d48" stroke="#9f1239" strokeWidth="2.5" />
      <polygon points="109,77 111,71 114,75 117,71 119,77" fill="#facc15" />
    </svg>
  );
}

export function DotsBoxesThumbnail({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 200 128" className={className} aria-hidden="true">
      <rect x="34" y="10" width="132" height="108" rx="14" fill="#f8fafc" stroke="#cbd5e1" strokeWidth="3" />
      <rect x="52" y="24" width="44" height="40" fill="#bae6fd" />
      <rect x="96" y="64" width="44" height="40" fill="#fecdd3" />
      <line x1="52" y1="24" x2="140" y2="24" stroke="#0284c7" strokeWidth="5" strokeLinecap="round" />
      <line x1="52" y1="24" x2="52" y2="64" stroke="#0284c7" strokeWidth="5" strokeLinecap="round" />
      <line x1="96" y1="24" x2="96" y2="104" stroke="#0284c7" strokeWidth="5" strokeLinecap="round" />
      <line x1="52" y1="64" x2="140" y2="64" stroke="#e11d48" strokeWidth="5" strokeLinecap="round" />
      <line x1="140" y1="64" x2="140" y2="104" stroke="#e11d48" strokeWidth="5" strokeLinecap="round" />
      <line x1="96" y1="104" x2="140" y2="104" stroke="#e11d48" strokeWidth="5" strokeLinecap="round" />
      <line x1="96" y1="24" x2="140" y2="24" stroke="#cbd5e1" strokeWidth="3" strokeDasharray="5 5" />
      <line x1="140" y1="24" x2="140" y2="64" stroke="#cbd5e1" strokeWidth="3" strokeDasharray="5 5" />
      <line x1="52" y1="64" x2="52" y2="104" stroke="#cbd5e1" strokeWidth="3" strokeDasharray="5 5" />
      <line x1="52" y1="104" x2="96" y2="104" stroke="#cbd5e1" strokeWidth="3" strokeDasharray="5 5" />
      <text x="74" y="51" textAnchor="middle" fontSize="20" fontWeight="900" fill="#0369a1">A</text>
      <text x="118" y="91" textAnchor="middle" fontSize="20" fontWeight="900" fill="#be123c">B</text>
      {[52, 96, 140].map((cx) =>
        [24, 64, 104].map((cy) => <circle key={`${cx}-${cy}`} cx={cx} cy={cy} r="5.5" fill="#1e293b" />),
      )}
    </svg>
  );
}

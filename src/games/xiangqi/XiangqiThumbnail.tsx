export function XiangqiThumbnail({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 200 128" className={className} aria-hidden="true">
      <rect x="6" y="6" width="188" height="116" rx="18" fill="#fef3c7" stroke="#b45309" strokeWidth="3" />
      <rect x="28" y="16" width="144" height="96" rx="8" fill="#fde68a" stroke="#92400e" strokeWidth="2.5" />
      <line x1="28" y1="64" x2="172" y2="64" stroke="#92400e" strokeWidth="2" />
      <line x1="100" y1="16" x2="100" y2="112" stroke="#b45309" strokeWidth="1.5" strokeDasharray="4 4" />
      <circle cx="68" cy="40" r="20" fill="#fffbeb" stroke="#0f172a" strokeWidth="3" />
      <text x="68" y="48" textAnchor="middle" fontSize="22" fontWeight="900" fill="#0f172a">將</text>
      <circle cx="132" cy="88" r="20" fill="#fffbeb" stroke="#be123c" strokeWidth="3" />
      <text x="132" y="96" textAnchor="middle" fontSize="22" fontWeight="900" fill="#be123c">帥</text>
    </svg>
  );
}

export function BanqiThumbnail({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 200 128" className={className} aria-hidden="true">
      <rect x="24" y="12" width="152" height="104" rx="14" fill="#92400e" stroke="#451a03" strokeWidth="3" />
      <rect x="34" y="22" width="132" height="84" rx="8" fill="#d97706" />
      <g stroke="#78350f" strokeWidth="1.5">
        <line x1="67" y1="22" x2="67" y2="106" />
        <line x1="100" y1="22" x2="100" y2="106" />
        <line x1="133" y1="22" x2="133" y2="106" />
        <line x1="34" y1="64" x2="166" y2="64" />
      </g>
      <circle cx="50" cy="43" r="14" fill="#15803d" stroke="#14532d" strokeWidth="2.5" />
      <circle cx="83" cy="43" r="14" fill="#fef3c7" stroke="#b91c1c" strokeWidth="2.5" />
      <text x="83" y="49" textAnchor="middle" fontSize="14" fontWeight="900" fill="#b91c1c">帥</text>
      <circle cx="117" cy="43" r="14" fill="#fef3c7" stroke="#1e293b" strokeWidth="2.5" />
      <text x="117" y="49" textAnchor="middle" fontSize="14" fontWeight="900" fill="#0f172a">將</text>
      <circle cx="150" cy="43" r="14" fill="#15803d" stroke="#14532d" strokeWidth="2.5" />
      <circle cx="83" cy="85" r="14" fill="#fef3c7" stroke="#1e293b" strokeWidth="2.5" />
      <text x="83" y="91" textAnchor="middle" fontSize="14" fontWeight="900" fill="#0f172a">包</text>
      <circle cx="117" cy="85" r="14" fill="#fef3c7" stroke="#b91c1c" strokeWidth="2.5" />
      <text x="117" y="91" textAnchor="middle" fontSize="14" fontWeight="900" fill="#b91c1c">兵</text>
    </svg>
  );
}

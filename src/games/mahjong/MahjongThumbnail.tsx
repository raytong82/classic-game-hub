export function MahjongThumbnail({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 200 128" className={className} aria-hidden="true">
      <rect x="20" y="10" width="160" height="108" rx="14" fill="#065f46" />
      {/* Back tiles */}
      <rect x="44" y="28" width="38" height="50" rx="6" fill="#047857" stroke="#064e3b" strokeWidth="2" />
      <rect x="42" y="24" width="38" height="50" rx="6" fill="#fefce8" stroke="#d97706" strokeWidth="2" />
      <text x="61" y="55" textAnchor="middle" fontSize="22" fontWeight="900" fill="#dc2626">中</text>
      <rect x="120" y="28" width="38" height="50" rx="6" fill="#047857" stroke="#064e3b" strokeWidth="2" />
      <rect x="118" y="24" width="38" height="50" rx="6" fill="#fefce8" stroke="#d97706" strokeWidth="2" />
      <text x="137" y="55" textAnchor="middle" fontSize="22" fontWeight="900" fill="#15803d">發</text>
      {/* Front center overlapping tiles */}
      <rect x="82" y="48" width="42" height="56" rx="6" fill="#047857" stroke="#064e3b" strokeWidth="2" />
      <rect x="78" y="42" width="42" height="56" rx="6" fill="#fffbeb" stroke="#0d9488" strokeWidth="2.5" />
      <circle cx="99" cy="60" r="7" fill="#dc2626" />
      <circle cx="99" cy="60" r="3" fill="#fefce8" />
      <circle cx="91" cy="79" r="6" fill="#15803d" />
      <circle cx="107" cy="79" r="6" fill="#2563eb" />
    </svg>
  );
}

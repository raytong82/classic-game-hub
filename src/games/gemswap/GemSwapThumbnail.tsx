export function GemSwapThumbnail({ className = '' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 220 152"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <rect x="8" y="8" width="204" height="136" rx="16" fill="#ede9fe" stroke="#a78bfa" strokeWidth="3" />

      {/* Highlighted horizontal 3-match row */}
      <rect x="24" y="54" width="172" height="44" rx="12" fill="#fef08a" opacity="0.65" />

      {/* Ruby gems matched */}
      <polygon points="48,59 64,59 71,69 56,92 41,69" fill="#ef4444" stroke="#991b1b" strokeWidth="2.5" strokeLinejoin="round" />
      <polygon points="102,59 118,59 125,69 110,92 95,69" fill="#ef4444" stroke="#991b1b" strokeWidth="2.5" strokeLinejoin="round" />
      <polygon points="156,59 172,59 179,69 164,92 149,69" fill="#ef4444" stroke="#991b1b" strokeWidth="2.5" strokeLinejoin="round" />

      {/* Top row gems */}
      <polygon points="56,22 70,36 56,50 42,36" fill="#2563eb" stroke="#1e3a8a" strokeWidth="2.2" />
      <path d="M110 20 L114 31 L125 32 L117 39 L119 49 L110 44 L101 49 L103 39 L95 32 L106 31 Z" fill="#facc15" stroke="#a16207" strokeWidth="2" />
      <circle cx="164" cy="36" r="12" fill="#10b981" stroke="#065f46" strokeWidth="2.2" />

      {/* Bottom row gems */}
      <polygon points="56,102 70,126 42,126" fill="#f97316" stroke="#9a3412" strokeWidth="2.2" />
      <circle cx="110" cy="116" r="12" fill="#06b6d4" stroke="#155e75" strokeWidth="2.2" />
      <polygon points="164,102 178,116 164,130 150,116" fill="#9333ea" stroke="#581c87" strokeWidth="2.2" />
    </svg>
  );
}

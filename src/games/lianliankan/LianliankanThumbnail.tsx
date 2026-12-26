export function LianliankanThumbnail({ className = '' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 260 176"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      {/* Subtle board backdrop */}
      <rect x="10" y="10" width="240" height="156" rx="18" fill="#e0f2fe" stroke="#7dd3fc" strokeWidth="3" />

      {/* Connecting path wrapping outside tiles */}
      <path
        d="M66 56 L66 26 L194 26 L194 120"
        stroke="#f59e0b"
        strokeWidth="6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M66 56 L66 26 L194 26 L194 120"
        stroke="#fef08a"
        strokeWidth="2.5"
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeDasharray="6 6"
      />

      {/* Tile 1 (matched red apple) */}
      <rect x="38" y="38" width="56" height="56" rx="11" fill="#f87171" />
      <rect x="38" y="36" width="56" height="52" rx="11" fill="#fee2e2" stroke="#ef4444" strokeWidth="3" />
      <circle cx="66" cy="64" r="14" fill="#ef4444" />
      <path d="M66 49 C66 43 72 41 75 43" stroke="#15803d" strokeWidth="3.5" strokeLinecap="round" />
      <ellipse cx="60" cy="59" rx="3.5" ry="5" fill="#fca5a5" />

      {/* Tile 2 (blue star) */}
      <rect x="102" y="38" width="56" height="56" rx="11" fill="#3b82f6" />
      <rect x="102" y="36" width="56" height="52" rx="11" fill="#dbeafe" stroke="#2563eb" strokeWidth="3" />
      <path
        d="M130 47 L134 57 L145 57 L136 63 L139 74 L130 67 L121 74 L124 63 L115 57 L126 57 Z"
        fill="#f59e0b"
        stroke="#d97706"
        strokeWidth="2"
        strokeLinejoin="round"
      />

      {/* Tile 3 (green leaf) */}
      <rect x="38" y="100" width="56" height="56" rx="11" fill="#22c55e" />
      <rect x="38" y="98" width="56" height="52" rx="11" fill="#dcfce7" stroke="#16a34a" strokeWidth="3" />
      <path
        d="M54 134 C54 114 78 108 80 108 C80 128 66 138 54 134 Z"
        fill="#16a34a"
      />
      <path d="M55 133 L73 115" stroke="#bbf7d0" strokeWidth="2.5" strokeLinecap="round" />

      {/* Tile 4 (purple diamond) */}
      <rect x="102" y="100" width="56" height="56" rx="11" fill="#a855f7" />
      <rect x="102" y="98" width="56" height="52" rx="11" fill="#f3e8ff" stroke="#9333ea" strokeWidth="3" />
      <path
        d="M130 108 L145 124 L130 140 L115 124 Z"
        fill="#9333ea"
      />
      <path d="M130 114 L138 124 L130 134" fill="#d8b4fe" />

      {/* Tile 5 (matched red apple bottom-right) */}
      <rect x="166" y="100" width="56" height="56" rx="11" fill="#f87171" />
      <rect x="166" y="98" width="56" height="52" rx="11" fill="#fee2e2" stroke="#ef4444" strokeWidth="3" />
      <circle cx="194" cy="126" r="14" fill="#ef4444" />
      <path d="M194 111 C194 105 200 103 203 105" stroke="#15803d" strokeWidth="3.5" strokeLinecap="round" />
      <ellipse cx="188" cy="121" rx="3.5" ry="5" fill="#fca5a5" />

      {/* Empty slot indicator where hint path passes */}
      <rect
        x="166"
        y="36"
        width="56"
        height="52"
        rx="11"
        fill="#f0f9ff"
        stroke="#bae6fd"
        strokeWidth="2"
        strokeDasharray="6 5"
      />

      {/* Sparkle dots on path endpoints */}
      <circle cx="66" cy="56" r="5" fill="#fef08a" stroke="#f59e0b" strokeWidth="2.5" />
      <circle cx="194" cy="120" r="5" fill="#fef08a" stroke="#f59e0b" strokeWidth="2.5" />
    </svg>
  );
}

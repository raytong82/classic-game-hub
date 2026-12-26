export function MemoryThumbnail({ className = '' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 220 152"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <rect x="8" y="8" width="204" height="136" rx="16" fill="#d1fae5" stroke="#34d399" strokeWidth="3" />

      {/* Face-down card left */}
      <g transform="rotate(-8 56 78)">
        <rect x="26" y="28" width="60" height="96" rx="12" fill="#047857" />
        <rect x="26" y="26" width="60" height="92" rx="12" fill="#10b981" stroke="#065f46" strokeWidth="3" />
        <rect x="36" y="36" width="40" height="72" rx="6" fill="none" stroke="#a7f3d0" strokeWidth="2.5" strokeDasharray="5 4" />
        <text x="56" y="83" textAnchor="middle" fill="#ffffff" fontSize="34" fontWeight="900">?</text>
      </g>

      {/* Matched pair face-up right */}
      <g transform="rotate(6 146 72)">
        <rect x="116" y="26" width="60" height="96" rx="12" fill="#eab308" />
        <rect x="116" y="24" width="60" height="92" rx="12" fill="#fef9c3" stroke="#ca8a04" strokeWidth="3" />
        <path
          d="M146 46 L152 60 L167 61.5 L155.5 72 L159 87 L146 79 L133 87 L136.5 72 L125 61.5 L140 60 Z"
          fill="#f59e0b"
          stroke="#92400e"
          strokeWidth="2.5"
          strokeLinejoin="round"
        />
      </g>

      {/* Small sparkle */}
      <circle cx="98" cy="40" r="6" fill="#fde047" stroke="#ca8a04" strokeWidth="2" />
      <circle cx="188" cy="112" r="5" fill="#38bdf8" stroke="#0284c7" strokeWidth="2" />
    </svg>
  );
}

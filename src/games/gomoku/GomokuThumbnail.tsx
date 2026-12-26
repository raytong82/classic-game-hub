export function GomokuThumbnail({ className = '' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 220 152"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <rect x="8" y="8" width="204" height="136" rx="16" fill="#d99a4e" />
      <rect x="8" y="6" width="204" height="132" rx="16" fill="#f3c681" stroke="#b47127" strokeWidth="3" />

      {/* Grid lines */}
      <g stroke="#92541d" strokeWidth="2" opacity="0.72">
        <line x1="34" y1="26" x2="186" y2="26" />
        <line x1="34" y1="50" x2="186" y2="50" />
        <line x1="34" y1="74" x2="186" y2="74" />
        <line x1="34" y1="98" x2="186" y2="98" />
        <line x1="34" y1="122" x2="186" y2="122" />
        <line x1="38" y1="20" x2="38" y2="128" />
        <line x1="74" y1="20" x2="74" y2="128" />
        <line x1="110" y1="20" x2="110" y2="128" />
        <line x1="146" y1="20" x2="146" y2="128" />
        <line x1="182" y1="20" x2="182" y2="128" />
      </g>

      {/* Winning golden highlight line */}
      <line x1="38" y1="26" x2="182" y2="122" stroke="#f59e0b" strokeWidth="8" strokeLinecap="round" opacity="0.85" />

      {/* Black stones (diagonal 5) */}
      <circle cx="38" cy="26" r="11" fill="#1e293b" stroke="#0f172a" strokeWidth="2" />
      <circle cx="74" cy="50" r="11" fill="#1e293b" stroke="#0f172a" strokeWidth="2" />
      <circle cx="110" cy="74" r="11" fill="#1e293b" stroke="#0f172a" strokeWidth="2" />
      <circle cx="146" cy="98" r="11" fill="#1e293b" stroke="#0f172a" strokeWidth="2" />
      <circle cx="182" cy="122" r="11" fill="#1e293b" stroke="#0f172a" strokeWidth="2" />
      <circle cx="34" cy="22" r="3" fill="#64748b" />
      <circle cx="70" cy="46" r="3" fill="#64748b" />
      <circle cx="106" cy="70" r="3" fill="#64748b" />
      <circle cx="142" cy="94" r="3" fill="#64748b" />
      <circle cx="178" cy="118" r="3" fill="#64748b" />

      {/* White stones */}
      <circle cx="110" cy="26" r="11" fill="#ffffff" stroke="#94a3b8" strokeWidth="2" />
      <circle cx="146" cy="50" r="11" fill="#ffffff" stroke="#94a3b8" strokeWidth="2" />
      <circle cx="74" cy="98" r="11" fill="#ffffff" stroke="#94a3b8" strokeWidth="2" />
      <circle cx="38" cy="122" r="11" fill="#ffffff" stroke="#94a3b8" strokeWidth="2" />
    </svg>
  );
}

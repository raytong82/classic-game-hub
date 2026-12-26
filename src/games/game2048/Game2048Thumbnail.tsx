export function Game2048Thumbnail({ className = '' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 220 152"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <rect x="8" y="8" width="204" height="136" rx="16" fill="#bbada0" stroke="#8f7a66" strokeWidth="3" />

      <rect x="26" y="20" width="80" height="52" rx="10" fill="#eee4da" />
      <text x="66" y="55" textAnchor="middle" fill="#776e65" fontSize="28" fontWeight="900">2</text>

      <rect x="114" y="20" width="80" height="52" rx="10" fill="#ede0c8" />
      <text x="154" y="55" textAnchor="middle" fill="#776e65" fontSize="28" fontWeight="900">4</text>

      <rect x="26" y="80" width="80" height="52" rx="10" fill="#f2b179" />
      <text x="66" y="115" textAnchor="middle" fill="#ffffff" fontSize="28" fontWeight="900">8</text>

      <rect x="114" y="80" width="80" height="52" rx="10" fill="#edc22e" stroke="#d97706" strokeWidth="2.5" />
      <text x="154" y="114" textAnchor="middle" fill="#ffffff" fontSize="23" fontWeight="900">2048</text>
    </svg>
  );
}

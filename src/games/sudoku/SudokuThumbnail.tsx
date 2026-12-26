export function SudokuThumbnail({ className = '' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 220 152"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <rect x="8" y="8" width="204" height="136" rx="16" fill="#e0e7ff" stroke="#6366f1" strokeWidth="3" />

      {/* 3x3 Sudoku box */}
      <rect x="44" y="18" width="132" height="116" rx="10" fill="#ffffff" stroke="#312e81" strokeWidth="3" />
      <line x1="88" y1="18" x2="88" y2="134" stroke="#818cf8" strokeWidth="2" />
      <line x1="132" y1="18" x2="132" y2="134" stroke="#818cf8" strokeWidth="2" />
      <line x1="44" y1="56.5" x2="176" y2="56.5" stroke="#818cf8" strokeWidth="2" />
      <line x1="44" y1="95.5" x2="176" y2="95.5" stroke="#818cf8" strokeWidth="2" />

      {/* Highlighted cell */}
      <rect x="89" y="57.5" width="42" height="37" fill="#fef3c7" />

      <text x="66" y="45" textAnchor="middle" fill="#1e293b" fontSize="22" fontWeight="900">5</text>
      <text x="110" y="45" textAnchor="middle" fill="#2563eb" fontSize="22" fontWeight="900">3</text>
      <text x="154" y="45" textAnchor="middle" fill="#1e293b" fontSize="22" fontWeight="900">7</text>

      <text x="66" y="84" textAnchor="middle" fill="#2563eb" fontSize="22" fontWeight="900">6</text>
      <text x="110" y="84" textAnchor="middle" fill="#d97706" fontSize="22" fontWeight="900">9</text>
      <text x="154" y="84" textAnchor="middle" fill="#1e293b" fontSize="22" fontWeight="900">2</text>

      <text x="66" y="122" textAnchor="middle" fill="#1e293b" fontSize="22" fontWeight="900">1</text>
      <text x="110" y="122" textAnchor="middle" fill="#2563eb" fontSize="22" fontWeight="900">8</text>
      <text x="154" y="122" textAnchor="middle" fill="#1e293b" fontSize="22" fontWeight="900">4</text>
    </svg>
  );
}

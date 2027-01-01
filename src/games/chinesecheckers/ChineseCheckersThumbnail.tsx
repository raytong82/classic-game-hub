export function ChineseCheckersThumbnail({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 200 128" className={className} aria-hidden="true">
      <rect x="6" y="6" width="188" height="116" rx="18" fill="#ecfdf5" stroke="#059669" strokeWidth="3" />
      <polygon points="100,14 144,90 56,90" fill="#fef3c7" stroke="#b45309" strokeWidth="2.5" />
      <polygon points="100,114 56,38 144,38" fill="#fef3c7" stroke="#b45309" strokeWidth="2.5" />
      <circle cx="100" cy="26" r="6" fill="#2563eb" />
      <circle cx="92" cy="38" r="6" fill="#2563eb" />
      <circle cx="108" cy="38" r="6" fill="#2563eb" />
      <circle cx="100" cy="102" r="6" fill="#e11d48" />
      <circle cx="92" cy="90" r="6" fill="#e11d48" />
      <circle cx="108" cy="90" r="6" fill="#e11d48" />
      <circle cx="100" cy="64" r="5" fill="#d97706" />
    </svg>
  );
}

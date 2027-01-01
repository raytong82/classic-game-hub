export function SnakeThumbnail({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 200 128" className={className} aria-hidden="true">
      <rect x="6" y="6" width="188" height="116" rx="18" fill="#ecfdf5" stroke="#16a34a" strokeWidth="3" />
      <rect x="24" y="18" width="152" height="92" rx="10" fill="#0f172a" />
      <rect x="42" y="72" width="18" height="18" rx="4" fill="#22c55e" />
      <rect x="62" y="72" width="18" height="18" rx="4" fill="#22c55e" />
      <rect x="82" y="72" width="18" height="18" rx="4" fill="#22c55e" />
      <rect x="82" y="52" width="18" height="18" rx="4" fill="#4ade80" />
      <rect x="102" y="52" width="18" height="18" rx="5" fill="#86efac" />
      <circle cx="114" cy="58" r="2.2" fill="#0f172a" />
      <circle cx="146" cy="40" r="8" fill="#ef4444" />
    </svg>
  );
}

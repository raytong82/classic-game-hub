export function YahtzeeThumbnail({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 200 128" className={className} aria-hidden="true">
      <rect x="6" y="6" width="188" height="116" rx="18" fill="#fef2f2" stroke="#dc2626" strokeWidth="3" />
      <rect x="28" y="34" width="44" height="44" rx="10" fill="#ffffff" stroke="#0f172a" strokeWidth="3" />
      <circle cx="40" cy="46" r="4" fill="#dc2626" />
      <circle cx="60" cy="46" r="4" fill="#dc2626" />
      <circle cx="50" cy="56" r="4" fill="#dc2626" />
      <circle cx="40" cy="66" r="4" fill="#dc2626" />
      <circle cx="60" cy="66" r="4" fill="#dc2626" />
      <rect x="78" y="24" width="44" height="44" rx="10" fill="#ffffff" stroke="#0f172a" strokeWidth="3" />
      <circle cx="90" cy="36" r="4" fill="#0f172a" />
      <circle cx="110" cy="36" r="4" fill="#0f172a" />
      <circle cx="90" cy="56" r="4" fill="#0f172a" />
      <circle cx="110" cy="56" r="4" fill="#0f172a" />
      <rect x="128" y="42" width="44" height="44" rx="10" fill="#ffffff" stroke="#0f172a" strokeWidth="3" />
      <circle cx="150" cy="64" r="6" fill="#dc2626" />
    </svg>
  );
}

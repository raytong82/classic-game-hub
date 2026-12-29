export function MastermindThumbnail({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 200 128" className={className} aria-hidden="true">
      <rect x="24" y="10" width="152" height="108" rx="14" fill="#334155" />
      <rect x="34" y="22" width="132" height="28" rx="8" fill="#1e293b" />
      <circle cx="52" cy="36" r="9" fill="#ef4444" />
      <circle cx="78" cy="36" r="9" fill="#2563eb" />
      <circle cx="104" cy="36" r="9" fill="#16a34a" />
      <circle cx="130" cy="36" r="9" fill="#eab308" />
      <circle cx="151" cy="32" r="3.5" fill="#0f172a" stroke="#f8fafc" strokeWidth="1" />
      <circle cx="159" cy="32" r="3.5" fill="#0f172a" stroke="#f8fafc" strokeWidth="1" />
      <circle cx="151" cy="40" r="3.5" fill="#f8fafc" />
      <circle cx="159" cy="40" r="3.5" fill="#64748b" />
      <rect x="34" y="58" width="132" height="28" rx="8" fill="#475569" />
      <circle cx="52" cy="72" r="9" fill="#9333ea" />
      <circle cx="78" cy="72" r="9" fill="#f97316" />
      <circle cx="104" cy="72" r="9" fill="#16a34a" />
      <circle cx="130" cy="72" r="9" fill="#ec4899" />
      <circle cx="151" cy="68" r="3.5" fill="#0f172a" stroke="#f8fafc" strokeWidth="1" />
      <circle cx="159" cy="68" r="3.5" fill="#64748b" />
      <circle cx="151" cy="76" r="3.5" fill="#64748b" />
      <circle cx="159" cy="76" r="3.5" fill="#64748b" />
      <text x="100" y="106" textAnchor="middle" fontSize="12" fontWeight="900" fill="#cbd5e1">? ? ? ?</text>
    </svg>
  );
}

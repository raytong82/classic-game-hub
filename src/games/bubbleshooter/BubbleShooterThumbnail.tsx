export function BubbleShooterThumbnail({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 200 128" className={className} aria-hidden="true">
      <rect x="24" y="10" width="152" height="108" rx="14" fill="#1e1b4b" />
      <circle cx="62" cy="30" r="14" fill="#ef4444" stroke="#991b1b" strokeWidth="2.5" />
      <circle cx="90" cy="30" r="14" fill="#2563eb" stroke="#1e3a8a" strokeWidth="2.5" />
      <circle cx="118" cy="30" r="14" fill="#2563eb" stroke="#1e3a8a" strokeWidth="2.5" />
      <circle cx="146" cy="30" r="14" fill="#16a34a" stroke="#14532d" strokeWidth="2.5" />
      <circle cx="76" cy="54" r="14" fill="#eab308" stroke="#854d0e" strokeWidth="2.5" />
      <circle cx="104" cy="54" r="14" fill="#9333ea" stroke="#581c87" strokeWidth="2.5" />
      <circle cx="132" cy="54" r="14" fill="#06b6d4" stroke="#155e75" strokeWidth="2.5" />
      <line x1="100" y1="104" x2="104" y2="69" stroke="#e2e8f0" strokeWidth="2.5" strokeDasharray="5 5" />
      <circle cx="100" cy="102" r="11" fill="#2563eb" stroke="#bfdbfe" strokeWidth="2.5" />
    </svg>
  );
}

import type { ReactNode } from 'react';
import type { GemSpecial } from '../engine/gemswap';

export interface GemVisual {
  nameZh: string;
  nameEn: string;
  bg: string;
  border: string;
  render: (className?: string) => ReactNode;
}

export const GEM_VISUALS: GemVisual[] = [
  {
    nameZh: '紅寶石',
    nameEn: 'Ruby',
    bg: '#fee2e2',
    border: '#ef4444',
    render: (c) => (
      <svg viewBox="0 0 48 48" className={c} aria-hidden="true">
        <polygon points="15,8 33,8 42,20 24,42 6,20" fill="#ef4444" stroke="#991b1b" strokeWidth="2.6" strokeLinejoin="round" />
        <polygon points="15,8 33,8 31,20 17,20" fill="#fca5a5" />
        <polygon points="17,20 31,20 24,42" fill="#dc2626" />
      </svg>
    ),
  },
  {
    nameZh: '藍寶石',
    nameEn: 'Sapphire',
    bg: '#dbeafe',
    border: '#2563eb',
    render: (c) => (
      <svg viewBox="0 0 48 48" className={c} aria-hidden="true">
        <polygon points="24,5 41,24 24,43 7,24" fill="#2563eb" stroke="#1e3a8a" strokeWidth="2.6" strokeLinejoin="round" />
        <polygon points="24,11 34,24 24,37 14,24" fill="#60a5fa" />
        <polygon points="24,11 34,24 24,24" fill="#bfdbfe" />
      </svg>
    ),
  },
  {
    nameZh: '祖母綠',
    nameEn: 'Emerald',
    bg: '#dcfce7',
    border: '#16a34a',
    render: (c) => (
      <svg viewBox="0 0 48 48" className={c} aria-hidden="true">
        <path d="M24 6 C24 6 39 20 39 29 A15 15 0 1 1 9 29 C9 20 24 6 24 6 Z" fill="#10b981" stroke="#065f46" strokeWidth="2.6" strokeLinejoin="round" />
        <path d="M17 31 A7 7 0 0 1 19 22" fill="none" stroke="#a7f3d0" strokeWidth="3.2" strokeLinecap="round" />
      </svg>
    ),
  },
  {
    nameZh: '黃托帕',
    nameEn: 'Topaz',
    bg: '#fef9c3',
    border: '#eab308',
    render: (c) => (
      <svg viewBox="0 0 48 48" className={c} aria-hidden="true">
        <path d="M24 6 L29.5 17.5 L42 19.5 L33 28 L35 41 L24 34.5 L13 41 L15 28 L6 19.5 L18.5 17.5 Z" fill="#facc15" stroke="#a16207" strokeWidth="2.5" strokeLinejoin="round" />
        <circle cx="24" cy="24" r="5" fill="#fef9c3" />
      </svg>
    ),
  },
  {
    nameZh: '紫水晶',
    nameEn: 'Amethyst',
    bg: '#f3e8ff',
    border: '#9333ea',
    render: (c) => (
      <svg viewBox="0 0 48 48" className={c} aria-hidden="true">
        <polygon points="15,7 33,7 41,15 41,33 33,41 15,41 7,33 7,15" fill="#9333ea" stroke="#581c87" strokeWidth="2.6" strokeLinejoin="round" />
        <polygon points="17,13 31,13 35,17 35,31 31,35 17,35 13,31 13,17" fill="#c084fc" />
        <polygon points="17,13 31,13 24,24" fill="#f3e8ff" />
      </svg>
    ),
  },
  {
    nameZh: '橙琥珀',
    nameEn: 'Amber',
    bg: '#ffedd5',
    border: '#f97316',
    render: (c) => (
      <svg viewBox="0 0 48 48" className={c} aria-hidden="true">
        <polygon points="24,7 42,39 6,39" fill="#f97316" stroke="#9a3412" strokeWidth="2.6" strokeLinejoin="round" />
        <polygon points="24,16 34,34 14,34" fill="#fdba74" />
      </svg>
    ),
  },
  {
    nameZh: '青珍珠',
    nameEn: 'Aqua',
    bg: '#cffafe',
    border: '#06b6d4',
    render: (c) => (
      <svg viewBox="0 0 48 48" className={c} aria-hidden="true">
        <circle cx="24" cy="24" r="15" fill="#06b6d4" stroke="#155e75" strokeWidth="2.6" />
        <circle cx="19" cy="18" r="5" fill="#cffafe" />
        <circle cx="29" cy="30" r="2.6" fill="#67e8f9" />
      </svg>
    ),
  },
  {
    nameZh: '桃紅心',
    nameEn: 'Rose',
    bg: '#fce7f3',
    border: '#ec4899',
    render: (c) => (
      <svg viewBox="0 0 48 48" className={c} aria-hidden="true">
        <path d="M24 41 C10 31 6 22 11 14 C15 8 22 11 24 16 C26 11 33 8 37 14 C42 22 38 31 24 41 Z" fill="#ec4899" stroke="#9d174d" strokeWidth="2.6" strokeLinejoin="round" />
        <ellipse cx="16" cy="18" rx="3" ry="2" transform="rotate(-30 16 18)" fill="#fbcfe8" />
      </svg>
    ),
  },
];

export function renderGemIcon(color: number, special: GemSpecial, className?: string): ReactNode {
  if (special === 'rainbow') {
    return (
      <svg viewBox="0 0 48 48" className={className} aria-hidden="true">
        <circle cx="24" cy="24" r="16" fill="#0f172a" stroke="#facc15" strokeWidth="3" />
        <circle cx="17" cy="17" r="5" fill="#ef4444" />
        <circle cx="31" cy="17" r="5" fill="#3b82f6" />
        <circle cx="17" cy="31" r="5" fill="#10b981" />
        <circle cx="31" cy="31" r="5" fill="#f59e0b" />
        <circle cx="24" cy="24" r="5.5" fill="#f8fafc" />
      </svg>
    );
  }
  const visual = GEM_VISUALS[color % GEM_VISUALS.length];
  return visual.render(className);
}

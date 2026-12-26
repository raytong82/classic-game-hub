import type { TileIconDef } from './types';

export const CLASSIC_ICONS: TileIconDef[] = [
  {
    id: 'cl-apple',
    name: { zhTW: '紅蘋果', en: 'Apple' },
    tileBg: '#fee2e2',
    tileBorder: '#ef4444',
    tileShadow: '#b91c1c',
    renderSvg: (c) => (
      <svg viewBox="0 0 48 48" className={c} aria-hidden="true">
        <path d="M24 14 C24 9 29 6 33 8" fill="none" stroke="#78350f" strokeWidth="3.5" strokeLinecap="round" />
        <ellipse cx="30" cy="11" rx="6" ry="3.2" transform="rotate(-24 30 11)" fill="#16a34a" stroke="#14532d" strokeWidth="1.8" />
        <path d="M24 16 C18 12 9 16 10 27 C11 36 18 42 24 39 C30 42 37 36 38 27 C39 16 30 12 24 16 Z" fill="#ef4444" stroke="#991b1b" strokeWidth="2.5" strokeLinejoin="round" />
        <ellipse cx="17" cy="24" rx="2.8" ry="5" transform="rotate(-12 17 24)" fill="#fca5a5" />
      </svg>
    ),
  },
  {
    id: 'cl-banana',
    name: { zhTW: '香蕉', en: 'Banana' },
    tileBg: '#fef9c3',
    tileBorder: '#eab308',
    tileShadow: '#a16207',
    renderSvg: (c) => (
      <svg viewBox="0 0 48 48" className={c} aria-hidden="true">
        <path d="M12 36 C26 39 38 29 36 11 L32 9 C31 24 22 31 11 31 Z" fill="#facc15" stroke="#854d0e" strokeWidth="2.5" strokeLinejoin="round" />
        <path d="M32 9 L36 7 L38 11 L35 12 Z" fill="#713f12" />
        <path d="M11 31 L8 34 L12 36 Z" fill="#713f12" />
        <path d="M17 31 C25 30 31 24 32 15" fill="none" stroke="#fef08a" strokeWidth="2.5" strokeLinecap="round" />
      </svg>
    ),
  },
  {
    id: 'cl-grape',
    name: { zhTW: '紫葡萄', en: 'Grapes' },
    tileBg: '#f3e8ff',
    tileBorder: '#9333ea',
    tileShadow: '#6b21a8',
    renderSvg: (c) => (
      <svg viewBox="0 0 48 48" className={c} aria-hidden="true">
        <path d="M24 12 L24 6" stroke="#78350f" strokeWidth="3.2" strokeLinecap="round" />
        <path d="M24 10 C30 6 35 10 34 14 C29 14 26 12 24 10 Z" fill="#22c55e" stroke="#14532d" strokeWidth="1.8" />
        <circle cx="17" cy="20" r="6" fill="#9333ea" stroke="#4c1d95" strokeWidth="2.2" />
        <circle cx="31" cy="20" r="6" fill="#9333ea" stroke="#4c1d95" strokeWidth="2.2" />
        <circle cx="24" cy="19" r="6" fill="#a855f7" stroke="#4c1d95" strokeWidth="2.2" />
        <circle cx="20" cy="29" r="6" fill="#7e22ce" stroke="#4c1d95" strokeWidth="2.2" />
        <circle cx="28" cy="29" r="6" fill="#a855f7" stroke="#4c1d95" strokeWidth="2.2" />
        <circle cx="24" cy="37" r="6" fill="#9333ea" stroke="#4c1d95" strokeWidth="2.2" />
        <circle cx="22" cy="17" r="1.8" fill="#e9d5ff" />
        <circle cx="26" cy="27" r="1.6" fill="#e9d5ff" />
      </svg>
    ),
  },
  {
    id: 'cl-watermelon',
    name: { zhTW: '西瓜', en: 'Watermelon' },
    tileBg: '#dcfce7',
    tileBorder: '#16a34a',
    tileShadow: '#15803d',
    renderSvg: (c) => (
      <svg viewBox="0 0 48 48" className={c} aria-hidden="true">
        <path d="M7 20 A18 18 0 0 0 41 20 Z" fill="#16a34a" stroke="#14532d" strokeWidth="2.5" strokeLinejoin="round" />
        <path d="M11 20 A14 14 0 0 0 37 20 Z" fill="#f8fafc" />
        <path d="M13 20 A11 11 0 0 0 35 20 Z" fill="#f43f5e" stroke="#be123c" strokeWidth="1.5" />
        <circle cx="19" cy="24" r="1.8" fill="#1e293b" />
        <circle cx="24" cy="27" r="1.8" fill="#1e293b" />
        <circle cx="29" cy="24" r="1.8" fill="#1e293b" />
      </svg>
    ),
  },
  {
    id: 'cl-orange',
    name: { zhTW: '香橙', en: 'Orange' },
    tileBg: '#ffedd5',
    tileBorder: '#f97316',
    tileShadow: '#c2410c',
    renderSvg: (c) => (
      <svg viewBox="0 0 48 48" className={c} aria-hidden="true">
        <circle cx="24" cy="27" r="14" fill="#f97316" stroke="#9a3412" strokeWidth="2.6" />
        <ellipse cx="29" cy="12" rx="6" ry="3.2" transform="rotate(-22 29 12)" fill="#16a34a" stroke="#14532d" strokeWidth="1.8" />
        <path d="M24 13 L24 8" stroke="#78350f" strokeWidth="3.2" strokeLinecap="round" />
        <path d="M16 21 C18 18 22 17 25 18" fill="none" stroke="#fed7aa" strokeWidth="2.8" strokeLinecap="round" />
        <circle cx="29" cy="31" r="1.4" fill="#c2410c" />
        <circle cx="32" cy="26" r="1.4" fill="#c2410c" />
      </svg>
    ),
  },
  {
    id: 'cl-blueberry',
    name: { zhTW: '藍莓', en: 'Blueberry' },
    tileBg: '#dbeafe',
    tileBorder: '#2563eb',
    tileShadow: '#1e40af',
    renderSvg: (c) => (
      <svg viewBox="0 0 48 48" className={c} aria-hidden="true">
        <circle cx="19" cy="28" r="11" fill="#2563eb" stroke="#1e3a8a" strokeWidth="2.5" />
        <circle cx="30" cy="22" r="10.5" fill="#3b82f6" stroke="#1e3a8a" strokeWidth="2.5" />
        <polygon points="15,21 17,17 19,20 21,17 23,21" fill="#1e3a8a" />
        <polygon points="26,15 28,11 30,14 32,11 34,15" fill="#1e3a8a" />
        <circle cx="15" cy="29" r="2.2" fill="#bfdbfe" />
        <circle cx="26" cy="23" r="2" fill="#bfdbfe" />
      </svg>
    ),
  },
  {
    id: 'cl-sun',
    name: { zhTW: '太陽', en: 'Sun' },
    tileBg: '#fef3c7',
    tileBorder: '#f59e0b',
    tileShadow: '#b45309',
    renderSvg: (c) => (
      <svg viewBox="0 0 48 48" className={c} aria-hidden="true">
        <g stroke="#d97706" strokeWidth="3.5" strokeLinecap="round">
          <line x1="24" y1="6" x2="24" y2="11" />
          <line x1="24" y1="37" x2="24" y2="42" />
          <line x1="6" y1="24" x2="11" y2="24" />
          <line x1="37" y1="24" x2="42" y2="24" />
          <line x1="11" y1="11" x2="15" y2="15" />
          <line x1="33" y1="33" x2="37" y2="37" />
          <line x1="37" y1="11" x2="33" y2="15" />
          <line x1="15" y1="33" x2="11" y2="37" />
        </g>
        <circle cx="24" cy="24" r="10" fill="#fbbf24" stroke="#b45309" strokeWidth="2.6" />
        <circle cx="20.5" cy="22.5" r="1.4" fill="#78350f" />
        <circle cx="27.5" cy="22.5" r="1.4" fill="#78350f" />
        <path d="M20 27 Q24 30 28 27" fill="none" stroke="#78350f" strokeWidth="2" strokeLinecap="round" />
      </svg>
    ),
  },
  {
    id: 'cl-moon',
    name: { zhTW: '彎月', en: 'Moon' },
    tileBg: '#e0e7ff',
    tileBorder: '#4f46e5',
    tileShadow: '#3730a3',
    renderSvg: (c) => (
      <svg viewBox="0 0 48 48" className={c} aria-hidden="true">
        <path
          d="M29 9 A15 15 0 1 0 39 30 A12 12 0 1 1 29 9 Z"
          fill="#fbbf24"
          stroke="#92400e"
          strokeWidth="2.5"
          strokeLinejoin="round"
        />
        <circle cx="34" cy="14" r="2.2" fill="#4f46e5" />
        <circle cx="38" cy="20" r="1.5" fill="#6366f1" />
      </svg>
    ),
  },
  {
    id: 'cl-umbrella',
    name: { zhTW: '雨傘', en: 'Umbrella' },
    tileBg: '#fce7f3',
    tileBorder: '#ec4899',
    tileShadow: '#be185d',
    renderSvg: (c) => (
      <svg viewBox="0 0 48 48" className={c} aria-hidden="true">
        <path d="M24 23 L24 36 A4 4 0 0 1 16 36" fill="none" stroke="#334155" strokeWidth="3.2" strokeLinecap="round" />
        <path d="M8 24 A16 15 0 0 1 40 24 Z" fill="#ec4899" stroke="#9d174d" strokeWidth="2.5" strokeLinejoin="round" />
        <path d="M24 9 C18 14 16 19 16 24 L32 24 C32 19 30 14 24 9 Z" fill="#fbcfe8" stroke="#9d174d" strokeWidth="2" />
        <line x1="24" y1="6" x2="24" y2="9" stroke="#9d174d" strokeWidth="3" strokeLinecap="round" />
      </svg>
    ),
  },
  {
    id: 'cl-leaf',
    name: { zhTW: '綠葉', en: 'Leaf' },
    tileBg: '#ecfccb',
    tileBorder: '#65a30d',
    tileShadow: '#3f6212',
    renderSvg: (c) => (
      <svg viewBox="0 0 48 48" className={c} aria-hidden="true">
        <path
          d="M11 37 C11 16 25 9 39 9 C39 24 31 37 11 37 Z"
          fill="#4ade80"
          stroke="#14532d"
          strokeWidth="2.6"
          strokeLinejoin="round"
        />
        <path d="M9 39 L31 17" stroke="#14532d" strokeWidth="2.6" strokeLinecap="round" />
        <path d="M21 27 L21 19" stroke="#14532d" strokeWidth="2.2" strokeLinecap="round" />
        <path d="M26 22 L33 22" stroke="#14532d" strokeWidth="2.2" strokeLinecap="round" />
      </svg>
    ),
  },
  {
    id: 'cl-cherry',
    name: { zhTW: '櫻桃', en: 'Cherry' },
    tileBg: '#ffe4e6',
    tileBorder: '#e11d48',
    tileShadow: '#9f1239',
    renderSvg: (c) => (
      <svg viewBox="0 0 48 48" className={c} aria-hidden="true">
        <path d="M16 27 Q20 12 26 9 Q31 15 32 29" fill="none" stroke="#15803d" strokeWidth="3" strokeLinecap="round" />
        <ellipse cx="29" cy="11" rx="5.5" ry="2.8" transform="rotate(-15 29 11)" fill="#22c55e" stroke="#14532d" strokeWidth="1.8" />
        <circle cx="16" cy="31" r="8" fill="#e11d48" stroke="#881337" strokeWidth="2.4" />
        <circle cx="32" cy="33" r="8" fill="#f43f5e" stroke="#881337" strokeWidth="2.4" />
        <circle cx="13" cy="28" r="2" fill="#fecdd3" />
        <circle cx="29" cy="30" r="2" fill="#fecdd3" />
      </svg>
    ),
  },
  {
    id: 'cl-carrot',
    name: { zhTW: '紅蘿蔔', en: 'Carrot' },
    tileBg: '#fff7ed',
    tileBorder: '#ea580c',
    tileShadow: '#9a3412',
    renderSvg: (c) => (
      <svg viewBox="0 0 48 48" className={c} aria-hidden="true">
        <path d="M29 14 L34 6 M31 16 L41 11 M33 19 L40 19" stroke="#16a34a" strokeWidth="3.5" strokeLinecap="round" />
        <path d="M27 14 C32 15 35 19 32 24 L14 39 C11 41 8 38 10 35 Z" fill="#f97316" stroke="#9a3412" strokeWidth="2.5" strokeLinejoin="round" />
        <line x1="23" y1="22" x2="27" y2="26" stroke="#9a3412" strokeWidth="2" strokeLinecap="round" />
        <line x1="17" y1="28" x2="20" y2="31" stroke="#9a3412" strokeWidth="2" strokeLinecap="round" />
      </svg>
    ),
  },
  {
    id: 'cl-icecream',
    name: { zhTW: '冰淇淋', en: 'Ice Cream' },
    tileBg: '#cffafe',
    tileBorder: '#06b6d4',
    tileShadow: '#0e7490',
    renderSvg: (c) => (
      <svg viewBox="0 0 48 48" className={c} aria-hidden="true">
        <polygon points="15,24 33,24 24,42" fill="#f59e0b" stroke="#92400e" strokeWidth="2.4" strokeLinejoin="round" />
        <circle cx="24" cy="14" r="7.5" fill="#f472b6" stroke="#9d174d" strokeWidth="2.2" />
        <circle cx="18" cy="21" r="6.5" fill="#fef08a" stroke="#a16207" strokeWidth="2.2" />
        <circle cx="30" cy="21" r="6.5" fill="#67e8f9" stroke="#0e7490" strokeWidth="2.2" />
        <circle cx="24" cy="7" r="2.2" fill="#ef4444" />
      </svg>
    ),
  },
  {
    id: 'cl-coffee',
    name: { zhTW: '咖啡杯', en: 'Coffee' },
    tileBg: '#f5f5f4',
    tileBorder: '#78716c',
    tileShadow: '#44403c',
    renderSvg: (c) => (
      <svg viewBox="0 0 48 48" className={c} aria-hidden="true">
        <path d="M18 14 C16 11 20 9 18 6" fill="none" stroke="#a8a29e" strokeWidth="2.5" strokeLinecap="round" />
        <path d="M26 14 C24 11 28 9 26 6" fill="none" stroke="#a8a29e" strokeWidth="2.5" strokeLinecap="round" />
        <path d="M34 22 H37 A4.5 4.5 0 0 1 37 31 H34" fill="none" stroke="#78350f" strokeWidth="3.2" strokeLinecap="round" />
        <path d="M12 19 H34 V29 A9 9 0 0 1 25 38 H21 A9 9 0 0 1 12 29 Z" fill="#b45309" stroke="#451a03" strokeWidth="2.5" strokeLinejoin="round" />
        <rect x="9" y="38" width="28" height="3.5" rx="1.75" fill="#78716c" />
      </svg>
    ),
  },
  {
    id: 'cl-donut',
    name: { zhTW: '甜甜圈', en: 'Donut' },
    tileBg: '#fdf2f8',
    tileBorder: '#db2777',
    tileShadow: '#9d174d',
    renderSvg: (c) => (
      <svg viewBox="0 0 48 48" className={c} aria-hidden="true">
        <circle cx="24" cy="24" r="15" fill="#f59e0b" stroke="#92400e" strokeWidth="2.5" />
        <path d="M10 24 C10 15 17 10 24 10 C31 10 38 15 38 24 C36 27 33 23 30 26 C27 29 21 28 18 25 C15 22 12 27 10 24 Z" fill="#f472b6" stroke="#be185d" strokeWidth="1.8" />
        <circle cx="24" cy="24" r="5.5" fill="#fdf2f8" stroke="#92400e" strokeWidth="2.3" />
        <rect x="17" y="14" width="4" height="2" rx="1" transform="rotate(-25 19 15)" fill="#fef08a" />
        <rect x="28" y="14" width="4" height="2" rx="1" transform="rotate(20 30 15)" fill="#38bdf8" />
        <rect x="23" y="12" width="3.5" height="2" rx="1" fill="#ffffff" />
      </svg>
    ),
  },
  {
    id: 'cl-bell',
    name: { zhTW: '金鈴鐺', en: 'Bell' },
    tileBg: '#fefce8',
    tileBorder: '#ca8a04',
    tileShadow: '#854d0e',
    renderSvg: (c) => (
      <svg viewBox="0 0 48 48" className={c} aria-hidden="true">
        <circle cx="24" cy="9" r="3" fill="#ca8a04" stroke="#713f12" strokeWidth="2" />
        <circle cx="24" cy="38" r="4" fill="#a16207" stroke="#713f12" strokeWidth="2" />
        <path d="M10 34 C13 29 13 22 13 20 C13 13 18 11 24 11 C30 11 35 13 35 20 C35 22 35 29 38 34 Z" fill="#facc15" stroke="#854d0e" strokeWidth="2.5" strokeLinejoin="round" />
        <path d="M17 19 C17 16 19 14 22 14" fill="none" stroke="#fef9c3" strokeWidth="2.4" strokeLinecap="round" />
      </svg>
    ),
  },
  {
    id: 'cl-gift',
    name: { zhTW: '禮物盒', en: 'Gift' },
    tileBg: '#e0f2fe',
    tileBorder: '#0284c7',
    tileShadow: '#075985',
    renderSvg: (c) => (
      <svg viewBox="0 0 48 48" className={c} aria-hidden="true">
        <ellipse cx="18" cy="12" rx="5.5" ry="3.5" transform="rotate(-15 18 12)" fill="#ef4444" stroke="#991b1b" strokeWidth="2" />
        <ellipse cx="30" cy="12" rx="5.5" ry="3.5" transform="rotate(15 30 12)" fill="#ef4444" stroke="#991b1b" strokeWidth="2" />
        <rect x="10" y="16" width="28" height="7" rx="2" fill="#38bdf8" stroke="#0c4a6e" strokeWidth="2.3" />
        <rect x="12" y="23" width="24" height="17" rx="2.5" fill="#0ea5e9" stroke="#0c4a6e" strokeWidth="2.3" />
        <rect x="21" y="16" width="6" height="24" fill="#ef4444" stroke="#991b1b" strokeWidth="1.5" />
      </svg>
    ),
  },
  {
    id: 'cl-flame',
    name: { zhTW: '火焰', en: 'Flame' },
    tileBg: '#ffedd5',
    tileBorder: '#dc2626',
    tileShadow: '#991b1b',
    renderSvg: (c) => (
      <svg viewBox="0 0 48 48" className={c} aria-hidden="true">
        <path
          d="M25 7 C27 14 36 18 36 28 A12 12 0 1 1 12 28 C12 22 15 18 18 15 C18 19 20 20 21 19 C21 14 22 10 25 7 Z"
          fill="#f97316"
          stroke="#9a3412"
          strokeWidth="2.5"
          strokeLinejoin="round"
        />
        <path
          d="M24 22 C28 25 30 29 30 32 A6 6 0 1 1 18 32 C18 28 21 25 24 22 Z"
          fill="#fde047"
        />
      </svg>
    ),
  },
  {
    id: 'cl-snowflake',
    name: { zhTW: '雪花', en: 'Snowflake' },
    tileBg: '#ecfeff',
    tileBorder: '#0891b2',
    tileShadow: '#155e75',
    renderSvg: (c) => (
      <svg viewBox="0 0 48 48" className={c} aria-hidden="true">
        <g stroke="#0284c7" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round">
          <line x1="24" y1="8" x2="24" y2="40" />
          <line x1="10" y1="16" x2="38" y2="32" />
          <line x1="38" y1="16" x2="10" y2="32" />
          <path d="M20 12 L24 16 L28 12" fill="none" />
          <path d="M20 36 L24 32 L28 36" fill="none" />
          <path d="M12 22 L17 20 L16 15" fill="none" />
          <path d="M36 26 L31 28 L32 33" fill="none" />
          <path d="M32 15 L31 20 L36 22" fill="none" />
          <path d="M16 33 L17 28 L12 26" fill="none" />
        </g>
        <circle cx="24" cy="24" r="3.5" fill="#bae6fd" stroke="#0369a1" strokeWidth="2" />
      </svg>
    ),
  },
  {
    id: 'cl-music',
    name: { zhTW: '音符', en: 'Music Note' },
    tileBg: '#ede9fe',
    tileBorder: '#7c3aed',
    tileShadow: '#5b21b6',
    renderSvg: (c) => (
      <svg viewBox="0 0 48 48" className={c} aria-hidden="true">
        <path d="M18 33 V14 L36 9 V29" fill="none" stroke="#5b21b6" strokeWidth="3.8" strokeLinecap="round" strokeLinejoin="round" />
        <line x1="18" y1="20" x2="36" y2="15" stroke="#5b21b6" strokeWidth="3.2" />
        <ellipse cx="14" cy="34" rx="5.8" ry="4.5" transform="rotate(-18 14 34)" fill="#8b5cf6" stroke="#4c1d95" strokeWidth="2" />
        <ellipse cx="32" cy="30" rx="5.8" ry="4.5" transform="rotate(-18 32 30)" fill="#a78bfa" stroke="#4c1d95" strokeWidth="2" />
      </svg>
    ),
  },
];

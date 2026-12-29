import type { TileIconDef } from './types';

export const CLASSIC_ICONS: TileIconDef[] = [
  {
    id: 'cl-apple',
    name: { zhTW: '咬口紅蘋果', en: 'Apple' },
    tileBg: '#fff1f2',
    tileBorder: '#dc2626',
    tileShadow: '#991b1b',
    frameAccent: '#dc2626',
    cornerMark: 'dot',
    renderSvg: (c) => (
      <svg viewBox="0 0 48 48" className={c} aria-hidden="true">
        <path d="M23 14 C23 8 27 5 31 7" fill="none" stroke="#78350f" strokeWidth="3.5" strokeLinecap="round" />
        <ellipse cx="29" cy="10" rx="5.5" ry="2.8" transform="rotate(-24 29 10)" fill="#16a34a" stroke="#14532d" strokeWidth="1.8" />
        <path d="M24 16 C17 12 8 17 9 28 C10 37 17 42 24 39 C31 42 38 37 39 28 C40 24 38 20 35 17 A6.5 6.5 0 0 0 33 27 A6.5 6.5 0 0 0 35 17 C31 14 27 14 24 16 Z" fill="#dc2626" stroke="#7f1d1d" strokeWidth="2.4" strokeLinejoin="round" />
        <circle cx="37" cy="22" r="6" fill="#fff1f2" />
        <path d="M34 16.5 A6.5 6.5 0 0 0 34 27.5" fill="none" stroke="#7f1d1d" strokeWidth="2.2" strokeLinecap="round" />
        <ellipse cx="16.5" cy="24" rx="2.6" ry="5" transform="rotate(-12 16.5 24)" fill="#fca5a5" />
      </svg>
    ),
  },
  {
    id: 'cl-banana',
    name: { zhTW: '香蕉', en: 'Banana' },
    tileBg: '#eef2ff',
    tileBorder: '#ca8a04',
    tileShadow: '#854d0e',
    frameAccent: '#ca8a04',
    cornerMark: 'bar',
    renderSvg: (c) => (
      <svg viewBox="0 0 48 48" className={c} aria-hidden="true">
        <path d="M12 36 C26 39 38 29 36 11 L32 9 C31 24 22 31 11 31 Z" fill="#facc15" stroke="#854d0e" strokeWidth="2.6" strokeLinejoin="round" />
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
    frameAccent: '#7e22ce',
    cornerMark: 'tri',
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
    frameAccent: '#15803d',
    cornerMark: 'bar',
    renderSvg: (c) => (
      <svg viewBox="0 0 48 48" className={c} aria-hidden="true">
        <path d="M7 18 A18 18 0 0 0 41 18 Z" fill="#16a34a" stroke="#14532d" strokeWidth="2.6" strokeLinejoin="round" />
        <path d="M11 18 A14 14 0 0 0 37 18 Z" fill="#f8fafc" />
        <path d="M13 18 A11 11 0 0 0 35 18 Z" fill="#f43f5e" stroke="#be123c" strokeWidth="1.5" />
        <circle cx="19" cy="22.5" r="1.8" fill="#1e293b" />
        <circle cx="24" cy="26" r="1.8" fill="#1e293b" />
        <circle cx="29" cy="22.5" r="1.8" fill="#1e293b" />
      </svg>
    ),
  },
  {
    id: 'cl-orange',
    name: { zhTW: '柑橘切片', en: 'Citrus Slice' },
    tileBg: '#f0fdfa',
    tileBorder: '#ea580c',
    tileShadow: '#9a3412',
    frameAccent: '#0d9488',
    cornerMark: 'diamond',
    renderSvg: (c) => (
      <svg viewBox="0 0 48 48" className={c} aria-hidden="true">
        <circle cx="24" cy="24" r="17" fill="#f97316" stroke="#9a3412" strokeWidth="2.6" />
        <circle cx="24" cy="24" r="13.5" fill="#fffbeb" />
        <g fill="#fb923c" stroke="#ea580c" strokeWidth="1.2">
          <path d="M24 24 L24 12 A12 12 0 0 1 32.5 15.5 Z" />
          <path d="M24 24 L32.5 15.5 A12 12 0 0 1 36 24 Z" />
          <path d="M24 24 L36 24 A12 12 0 0 1 32.5 32.5 Z" />
          <path d="M24 24 L32.5 32.5 A12 12 0 0 1 24 36 Z" />
          <path d="M24 24 L24 36 A12 12 0 0 1 15.5 32.5 Z" />
          <path d="M24 24 L15.5 32.5 A12 12 0 0 1 12 24 Z" />
          <path d="M24 24 L12 24 A12 12 0 0 1 15.5 15.5 Z" />
          <path d="M24 24 L15.5 15.5 A12 12 0 0 1 24 12 Z" />
        </g>
        <g stroke="#fffbeb" strokeWidth="2">
          <line x1="24" y1="11" x2="24" y2="37" />
          <line x1="11" y1="24" x2="37" y2="24" />
          <line x1="14.8" y1="14.8" x2="33.2" y2="33.2" />
          <line x1="33.2" y1="14.8" x2="14.8" y2="33.2" />
        </g>
        <circle cx="24" cy="24" r="3.2" fill="#fffbeb" stroke="#ea580c" strokeWidth="1.2" />
      </svg>
    ),
  },
  {
    id: 'cl-blueberry',
    name: { zhTW: '藍莓', en: 'Blueberry' },
    tileBg: '#dbeafe',
    tileBorder: '#2563eb',
    tileShadow: '#1e3a8a',
    frameAccent: '#1d4ed8',
    cornerMark: 'dot',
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
    tileBg: '#f0f9ff',
    tileBorder: '#f59e0b',
    tileShadow: '#b45309',
    frameAccent: '#d97706',
    cornerMark: 'diamond',
    renderSvg: (c) => (
      <svg viewBox="0 0 48 48" className={c} aria-hidden="true">
        <g stroke="#d97706" strokeWidth="3.8" strokeLinecap="round">
          <line x1="24" y1="5" x2="24" y2="11" />
          <line x1="24" y1="37" x2="24" y2="43" />
          <line x1="5" y1="24" x2="11" y2="24" />
          <line x1="37" y1="24" x2="43" y2="24" />
          <line x1="10.5" y1="10.5" x2="15" y2="15" />
          <line x1="33" y1="33" x2="37.5" y2="37.5" />
          <line x1="37.5" y1="10.5" x2="33" y2="15" />
          <line x1="15" y1="33" x2="10.5" y2="37.5" />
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
    tileBorder: '#3730a3',
    tileShadow: '#1e1b4b',
    frameAccent: '#3730a3',
    cornerMark: 'bar',
    renderSvg: (c) => (
      <svg viewBox="0 0 48 48" className={c} aria-hidden="true">
        <circle cx="24" cy="24" r="17" fill="#1e1b4b" />
        <path d="M28 11 A13 13 0 1 0 36 29 A10.5 10.5 0 1 1 28 11 Z" fill="#fde047" stroke="#ca8a04" strokeWidth="1.8" strokeLinejoin="round" />
        <circle cx="32" cy="16" r="2" fill="#e0e7ff" />
        <circle cx="36" cy="22" r="1.3" fill="#fde047" />
      </svg>
    ),
  },
  {
    id: 'cl-umbrella',
    name: { zhTW: '雨傘', en: 'Umbrella' },
    tileBg: '#fce7f3',
    tileBorder: '#ec4899',
    tileShadow: '#be185d',
    frameAccent: '#be185d',
    cornerMark: 'tri',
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
    tileBorder: '#15803d',
    tileShadow: '#14532d',
    frameAccent: '#15803d',
    cornerMark: 'diamond',
    renderSvg: (c) => (
      <svg viewBox="0 0 48 48" className={c} aria-hidden="true">
        <path d="M11 37 C11 16 25 9 39 9 C39 24 31 37 11 37 Z" fill="#4ade80" stroke="#14532d" strokeWidth="2.6" strokeLinejoin="round" />
        <path d="M9 39 L31 17" stroke="#14532d" strokeWidth="2.6" strokeLinecap="round" />
        <path d="M21 27 L21 19" stroke="#14532d" strokeWidth="2.2" strokeLinecap="round" />
        <path d="M26 22 L33 22" stroke="#14532d" strokeWidth="2.2" strokeLinecap="round" />
      </svg>
    ),
  },
  {
    id: 'cl-cherry',
    name: { zhTW: '雙櫻桃', en: 'Cherry' },
    tileBg: '#fdf4ff',
    tileBorder: '#c026d3',
    tileShadow: '#86198f',
    frameAccent: '#a21caf',
    cornerMark: 'tri',
    renderSvg: (c) => (
      <svg viewBox="0 0 48 48" className={c} aria-hidden="true">
        <path d="M15 28 L25 9 L33 30" fill="none" stroke="#15803d" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" />
        <ellipse cx="30" cy="11" rx="6" ry="3" transform="rotate(-18 30 11)" fill="#22c55e" stroke="#14532d" strokeWidth="1.8" />
        <circle cx="15" cy="32" r="7.8" fill="#be185d" stroke="#500724" strokeWidth="2.4" />
        <circle cx="33" cy="33" r="7.8" fill="#e11d48" stroke="#500724" strokeWidth="2.4" />
        <circle cx="12.5" cy="29" r="2" fill="#fbcfe8" />
        <circle cx="30.5" cy="30" r="2" fill="#fecdd3" />
      </svg>
    ),
  },
  {
    id: 'cl-carrot',
    name: { zhTW: '紅蘿蔔', en: 'Carrot' },
    tileBg: '#f7fee7',
    tileBorder: '#65a30d',
    tileShadow: '#3f6212',
    frameAccent: '#65a30d',
    cornerMark: 'bar',
    renderSvg: (c) => (
      <svg viewBox="0 0 48 48" className={c} aria-hidden="true">
        <path d="M29 14 L34 6 M31 16 L41 11 M33 19 L40 19" stroke="#16a34a" strokeWidth="3.8" strokeLinecap="round" />
        <path d="M27 14 C32 15 35 19 32 24 L13 40 C10 42 7 39 9 36 Z" fill="#f97316" stroke="#9a3412" strokeWidth="2.5" strokeLinejoin="round" />
        <line x1="23" y1="22" x2="27" y2="26" stroke="#9a3412" strokeWidth="2.2" strokeLinecap="round" />
        <line x1="17" y1="28" x2="20" y2="31" stroke="#9a3412" strokeWidth="2.2" strokeLinecap="round" />
      </svg>
    ),
  },
  {
    id: 'cl-icecream',
    name: { zhTW: '冰淇淋', en: 'Ice Cream' },
    tileBg: '#cffafe',
    tileBorder: '#06b6d4',
    tileShadow: '#0e7490',
    frameAccent: '#0e7490',
    cornerMark: 'tri',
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
    frameAccent: '#57534e',
    cornerMark: 'bar',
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
    name: { zhTW: '巧克力甜甜圈', en: 'Donut' },
    tileBg: '#fff7ed',
    tileBorder: '#db2777',
    tileShadow: '#9d174d',
    frameAccent: '#db2777',
    cornerMark: 'dot',
    renderSvg: (c) => (
      <svg viewBox="0 0 48 48" className={c} aria-hidden="true">
        <circle cx="24" cy="24" r="15.5" fill="#78350f" stroke="#451a03" strokeWidth="2.6" />
        <circle cx="24" cy="24" r="11.5" fill="none" stroke="#f472b6" strokeWidth="5" strokeDasharray="7 3" />
        <circle cx="24" cy="24" r="6.5" fill="#fff7ed" stroke="#451a03" strokeWidth="2.5" />
        <rect x="15" y="13" width="4" height="2" rx="1" transform="rotate(-25 17 14)" fill="#fef08a" />
        <rect x="29" y="13" width="4" height="2" rx="1" transform="rotate(20 31 14)" fill="#38bdf8" />
        <rect x="23" y="34" width="4" height="2" rx="1" fill="#4ade80" />
      </svg>
    ),
  },
  {
    id: 'cl-bell',
    name: { zhTW: '金鈴鐺', en: 'Bell' },
    tileBg: '#f5f3ff',
    tileBorder: '#92400e',
    tileShadow: '#451a03',
    frameAccent: '#b45309',
    cornerMark: 'diamond',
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
    frameAccent: '#ef4444',
    cornerMark: 'bar',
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
    name: { zhTW: '營火', en: 'Campfire' },
    tileBg: '#f1f5f9',
    tileBorder: '#991b1b',
    tileShadow: '#450a0a',
    frameAccent: '#0f172a',
    cornerMark: 'tri',
    renderSvg: (c) => (
      <svg viewBox="0 0 48 48" className={c} aria-hidden="true">
        <polygon points="10,41 38,35 39,39 11,44" fill="#78350f" />
        <polygon points="11,35 39,41 38,44 10,39" fill="#451a03" />
        <path d="M24 6 L29 17 L35 13 C37 22 36 33 24 35 C12 33 11 22 14 14 L19 19 Z" fill="#f97316" stroke="#7f1d1d" strokeWidth="2.2" strokeLinejoin="round" />
        <path d="M24 19 L29 29 A5.5 5.5 0 0 1 19 29 Z" fill="#38bdf8" stroke="#0369a1" strokeWidth="1.2" />
      </svg>
    ),
  },
  {
    id: 'cl-snowflake',
    name: { zhTW: '雪花', en: 'Snowflake' },
    tileBg: '#ecfeff',
    tileBorder: '#0891b2',
    tileShadow: '#155e75',
    frameAccent: '#0284c7',
    cornerMark: 'diamond',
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
    tileShadow: '#4c1d95',
    frameAccent: '#5b21b6',
    cornerMark: 'dot',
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

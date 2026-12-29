import type { TileIconDef } from './types';

export const SYMBOL_ICONS: TileIconDef[] = [
  {
    id: 'sy-circle',
    name: { zhTW: '紅圓形', en: 'Circle' },
    tileBg: '#fee2e2',
    tileBorder: '#dc2626',
    tileShadow: '#991b1b',
    frameAccent: '#dc2626',
    cornerMark: 'dot',
    renderSvg: (c) => (
      <svg viewBox="0 0 48 48" className={c} aria-hidden="true">
        <circle cx="24" cy="24" r="14" fill="#dc2626" stroke="#7f1d1d" strokeWidth="2.8" />
        <circle cx="24" cy="24" r="5" fill="#fecaca" />
      </svg>
    ),
  },
  {
    id: 'sy-square',
    name: { zhTW: '藍方塊', en: 'Square' },
    tileBg: '#dbeafe',
    tileBorder: '#2563eb',
    tileShadow: '#1e3a8a',
    frameAccent: '#1d4ed8',
    cornerMark: 'bar',
    renderSvg: (c) => (
      <svg viewBox="0 0 48 48" className={c} aria-hidden="true">
        <rect x="11" y="11" width="26" height="26" rx="4" fill="#2563eb" stroke="#1e3a8a" strokeWidth="2.8" />
        <rect x="18" y="18" width="12" height="12" rx="2" fill="#bfdbfe" />
      </svg>
    ),
  },
  {
    id: 'sy-triangle',
    name: { zhTW: '綠三角', en: 'Triangle' },
    tileBg: '#dcfce7',
    tileBorder: '#16a34a',
    tileShadow: '#14532d',
    frameAccent: '#15803d',
    cornerMark: 'tri',
    renderSvg: (c) => (
      <svg viewBox="0 0 48 48" className={c} aria-hidden="true">
        <polygon points="24,8 40,38 8,38" fill="#16a34a" stroke="#14532d" strokeWidth="2.8" strokeLinejoin="round" />
        <polygon points="24,18 31,33 17,33" fill="#bbf7d0" />
      </svg>
    ),
  },
  {
    id: 'sy-diamond',
    name: { zhTW: '紫菱形', en: 'Diamond' },
    tileBg: '#f3e8ff',
    tileBorder: '#9333ea',
    tileShadow: '#581c87',
    frameAccent: '#7e22ce',
    cornerMark: 'diamond',
    renderSvg: (c) => (
      <svg viewBox="0 0 48 48" className={c} aria-hidden="true">
        <polygon points="24,7 40,24 24,41 8,24" fill="#9333ea" stroke="#581c87" strokeWidth="2.8" strokeLinejoin="round" />
        <polygon points="24,15 31,24 24,33 17,24" fill="#e9d5ff" />
      </svg>
    ),
  },
  {
    id: 'sy-star',
    name: { zhTW: '金五角星', en: 'Star' },
    tileBg: '#eef2ff',
    tileBorder: '#ca8a04',
    tileShadow: '#854d0e',
    frameAccent: '#ca8a04',
    cornerMark: 'diamond',
    renderSvg: (c) => (
      <svg viewBox="0 0 48 48" className={c} aria-hidden="true">
        <path d="M24 7 L29 18 L41 19.5 L32 28 L34.5 40 L24 34 L13.5 40 L16 28 L7 19.5 L19 18 Z" fill="#facc15" stroke="#854d0e" strokeWidth="2.6" strokeLinejoin="round" />
      </svg>
    ),
  },
  {
    id: 'sy-heart',
    name: { zhTW: '桃紅愛心', en: 'Heart' },
    tileBg: '#fce7f3',
    tileBorder: '#db2777',
    tileShadow: '#831843',
    frameAccent: '#be185d',
    cornerMark: 'dot',
    renderSvg: (c) => (
      <svg viewBox="0 0 48 48" className={c} aria-hidden="true">
        <path d="M24 40 C10 30 7 21 12 14 C16 9 22 11 24 16 C26 11 32 9 36 14 C41 21 38 30 24 40 Z" fill="#ec4899" stroke="#831843" strokeWidth="2.6" strokeLinejoin="round" />
      </svg>
    ),
  },
  {
    id: 'sy-hex',
    name: { zhTW: '青六角', en: 'Hexagon' },
    tileBg: '#cffafe',
    tileBorder: '#0891b2',
    tileShadow: '#164e63',
    frameAccent: '#0e7490',
    cornerMark: 'bar',
    renderSvg: (c) => (
      <svg viewBox="0 0 48 48" className={c} aria-hidden="true">
        <polygon points="15,9 33,9 42,24 33,39 15,39 6,24" fill="#06b6d4" stroke="#155e75" strokeWidth="2.8" strokeLinejoin="round" />
        <polygon points="19,16 29,16 34,24 29,32 19,32 14,24" fill="#cffafe" />
      </svg>
    ),
  },
  {
    id: 'sy-plus',
    name: { zhTW: '橘十字', en: 'Cross' },
    tileBg: '#ffedd5',
    tileBorder: '#ea580c',
    tileShadow: '#9a3412',
    frameAccent: '#c2410c',
    cornerMark: 'bar',
    renderSvg: (c) => (
      <svg viewBox="0 0 48 48" className={c} aria-hidden="true">
        <path d="M19 8 H29 V19 H40 V29 H29 V40 H19 V29 H8 V19 H19 Z" fill="#f97316" stroke="#9a3412" strokeWidth="2.6" strokeLinejoin="round" />
      </svg>
    ),
  },
  {
    id: 'sy-ring',
    name: { zhTW: '墨綠圓環', en: 'Ring' },
    tileBg: '#d1fae5',
    tileBorder: '#047857',
    tileShadow: '#064e3b',
    frameAccent: '#065f46',
    cornerMark: 'dot',
    renderSvg: (c) => (
      <svg viewBox="0 0 48 48" className={c} aria-hidden="true">
        <circle cx="24" cy="24" r="13.5" fill="none" stroke="#059669" strokeWidth="8.5" />
        <circle cx="24" cy="24" r="13.5" fill="none" stroke="#064e3b" strokeWidth="2" />
      </svg>
    ),
  },
  {
    id: 'sy-bolt',
    name: { zhTW: '黃閃電', en: 'Bolt' },
    tileBg: '#f1f5f9',
    tileBorder: '#d97706',
    tileShadow: '#78350f',
    frameAccent: '#0f172a',
    cornerMark: 'tri',
    renderSvg: (c) => (
      <svg viewBox="0 0 48 48" className={c} aria-hidden="true">
        <polygon points="27,6 11,26 23,26 19,42 37,20 25,20" fill="#f59e0b" stroke="#78350f" strokeWidth="2.6" strokeLinejoin="round" />
      </svg>
    ),
  },
  {
    id: 'sy-arrow-up',
    name: { zhTW: '天藍箭頭', en: 'Arrow' },
    tileBg: '#f0f9ff',
    tileBorder: '#0284c7',
    tileShadow: '#0c4a6e',
    frameAccent: '#0369a1',
    cornerMark: 'tri',
    renderSvg: (c) => (
      <svg viewBox="0 0 48 48" className={c} aria-hidden="true">
        <polygon points="24,7 40,25 30,25 30,40 18,40 18,25 8,25" fill="#0ea5e9" stroke="#0c4a6e" strokeWidth="2.6" strokeLinejoin="round" />
      </svg>
    ),
  },
  {
    id: 'sy-spade',
    name: { zhTW: '黑桃', en: 'Spade' },
    tileBg: '#e2e8f0',
    tileBorder: '#334155',
    tileShadow: '#0f172a',
    frameAccent: '#0f172a',
    cornerMark: 'tri',
    renderSvg: (c) => (
      <svg viewBox="0 0 48 48" className={c} aria-hidden="true">
        <path d="M24 8 C12 19 8 25 13 31 C16 34 21 33 23 30 L20 39 H28 L25 30 C27 33 32 34 35 31 C40 25 36 19 24 8 Z" fill="#1e293b" stroke="#0f172a" strokeWidth="2" strokeLinejoin="round" />
      </svg>
    ),
  },
  {
    id: 'sy-club',
    name: { zhTW: '梅花', en: 'Club' },
    tileBg: '#ecfccb',
    tileBorder: '#4d7c0f',
    tileShadow: '#365314',
    frameAccent: '#3f6212',
    cornerMark: 'dot',
    renderSvg: (c) => (
      <svg viewBox="0 0 48 48" className={c} aria-hidden="true">
        <circle cx="24" cy="15" r="7.5" fill="#3f6212" />
        <circle cx="15" cy="26" r="7.5" fill="#3f6212" />
        <circle cx="33" cy="26" r="7.5" fill="#3f6212" />
        <polygon points="24,25 19,40 29,40" fill="#3f6212" />
      </svg>
    ),
  },
  {
    id: 'sy-crescent',
    name: { zhTW: '靛月牙', en: 'Crescent' },
    tileBg: '#e0e7ff',
    tileBorder: '#4338ca',
    tileShadow: '#312e81',
    frameAccent: '#3730a3',
    cornerMark: 'diamond',
    renderSvg: (c) => (
      <svg viewBox="0 0 48 48" className={c} aria-hidden="true">
        <path d="M30 8 A16 16 0 1 0 38 33 A12.5 12.5 0 1 1 30 8 Z" fill="#4f46e5" stroke="#312e81" strokeWidth="2.4" strokeLinejoin="round" />
      </svg>
    ),
  },
  {
    id: 'sy-drop',
    name: { zhTW: '水滴', en: 'Droplet' },
    tileBg: '#ecfeff',
    tileBorder: '#0369a1',
    tileShadow: '#0c4a6e',
    frameAccent: '#0284c7',
    cornerMark: 'dot',
    renderSvg: (c) => (
      <svg viewBox="0 0 48 48" className={c} aria-hidden="true">
        <path d="M24 7 C24 7 10 22 10 30 A14 14 0 1 0 38 30 C38 22 24 7 24 7 Z" fill="#0284c7" stroke="#0c4a6e" strokeWidth="2.5" strokeLinejoin="round" />
        <path d="M18 32 A6 6 0 0 1 20 26" fill="none" stroke="#bae6fd" strokeWidth="3" strokeLinecap="round" />
      </svg>
    ),
  },
  {
    id: 'sy-crown',
    name: { zhTW: '皇冠', en: 'Crown' },
    tileBg: '#fffbeb',
    tileBorder: '#b45309',
    tileShadow: '#78350f',
    frameAccent: '#92400e',
    cornerMark: 'bar',
    renderSvg: (c) => (
      <svg viewBox="0 0 48 48" className={c} aria-hidden="true">
        <polygon points="8,36 10,14 19,24 24,11 29,24 38,14 40,36" fill="#f59e0b" stroke="#78350f" strokeWidth="2.6" strokeLinejoin="round" />
        <rect x="8" y="34" width="32" height="5" rx="2" fill="#d97706" stroke="#78350f" strokeWidth="2" />
      </svg>
    ),
  },
  {
    id: 'sy-bowtie',
    name: { zhTW: '沙漏', en: 'Hourglass' },
    tileBg: '#fdf4ff',
    tileBorder: '#c026d3',
    tileShadow: '#86198f',
    frameAccent: '#a21caf',
    cornerMark: 'diamond',
    renderSvg: (c) => (
      <svg viewBox="0 0 48 48" className={c} aria-hidden="true">
        <polygon points="10,10 38,10 24,25" fill="#d946ef" stroke="#701a75" strokeWidth="2.5" strokeLinejoin="round" />
        <polygon points="24,23 38,38 10,38" fill="#a21caf" stroke="#701a75" strokeWidth="2.5" strokeLinejoin="round" />
        <line x1="8" y1="9" x2="40" y2="9" stroke="#701a75" strokeWidth="3" strokeLinecap="round" />
        <line x1="8" y1="39" x2="40" y2="39" stroke="#701a75" strokeWidth="3" strokeLinecap="round" />
      </svg>
    ),
  },
  {
    id: 'sy-shield',
    name: { zhTW: '盾牌', en: 'Shield' },
    tileBg: '#f0fdfa',
    tileBorder: '#0d9488',
    tileShadow: '#115e59',
    frameAccent: '#0f766e',
    cornerMark: 'tri',
    renderSvg: (c) => (
      <svg viewBox="0 0 48 48" className={c} aria-hidden="true">
        <path d="M24 7 L39 12 V24 C39 33 32 38 24 42 C16 38 9 33 9 24 V12 Z" fill="#14b8a6" stroke="#115e59" strokeWidth="2.6" strokeLinejoin="round" />
        <path d="M18 24 L22 28 L31 19" fill="none" stroke="#ffffff" strokeWidth="3.8" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    ),
  },
  {
    id: 'sy-x',
    name: { zhTW: '赤紅叉叉', en: 'X-Mark' },
    tileBg: '#ffe4e6',
    tileBorder: '#e11d48',
    tileShadow: '#9f1239',
    frameAccent: '#9f1239',
    cornerMark: 'diamond',
    renderSvg: (c) => (
      <svg viewBox="0 0 48 48" className={c} aria-hidden="true">
        <path d="M12 12 L36 36 M36 12 L12 36" stroke="#e11d48" strokeWidth="9" strokeLinecap="round" />
        <path d="M12 12 L36 36 M36 12 L12 36" stroke="#fecdd3" strokeWidth="2.5" strokeLinecap="round" />
      </svg>
    ),
  },
  {
    id: 'sy-target',
    name: { zhTW: '射箭標靶', en: 'Archery Target' },
    tileBg: '#f8fafc',
    tileBorder: '#0f172a',
    tileShadow: '#020617',
    frameAccent: '#0284c7',
    cornerMark: 'bar',
    renderSvg: (c) => (
      <svg viewBox="0 0 48 48" className={c} aria-hidden="true">
        <circle cx="22" cy="26" r="14" fill="#0f172a" stroke="#020617" strokeWidth="2.2" />
        <circle cx="22" cy="26" r="9.5" fill="#e0f2fe" />
        <circle cx="22" cy="26" r="5" fill="#0284c7" />
        <line x1="22" y1="26" x2="39" y2="9" stroke="#f59e0b" strokeWidth="3.2" strokeLinecap="round" />
        <polygon points="36,7 41,7 41,12" fill="#f59e0b" />
      </svg>
    ),
  },
];

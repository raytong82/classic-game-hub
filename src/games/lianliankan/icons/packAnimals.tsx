import type { TileIconDef } from './types';

export const ANIMAL_ICONS: TileIconDef[] = [
  {
    id: 'an-cat',
    name: { zhTW: '灰花貓', en: 'Tabby Cat' },
    tileBg: '#e0f2fe',
    tileBorder: '#0284c7',
    tileShadow: '#075985',
    frameAccent: '#0369a1',
    cornerMark: 'dot',
    renderSvg: (c) => (
      <svg viewBox="0 0 48 48" className={c} aria-hidden="true">
        <polygon points="12,21 14,9 22,16" fill="#64748b" stroke="#1e293b" strokeWidth="2.3" strokeLinejoin="round" />
        <polygon points="36,21 34,9 26,16" fill="#64748b" stroke="#1e293b" strokeWidth="2.3" strokeLinejoin="round" />
        <ellipse cx="24" cy="27" rx="14" ry="12" fill="#94a3b8" stroke="#1e293b" strokeWidth="2.5" />
        <path d="M21 16 V21 M24 15 V22 M27 16 V21" stroke="#334155" strokeWidth="2" strokeLinecap="round" />
        <circle cx="18.5" cy="26" r="2.2" fill="#0f172a" />
        <circle cx="29.5" cy="26" r="2.2" fill="#0f172a" />
        <polygon points="22,29.5 26,29.5 24,32.5" fill="#f43f5e" />
        <path d="M9 28 H15 M9 32 H15 M33 28 H39 M33 32 H39" stroke="#1e293b" strokeWidth="1.8" strokeLinecap="round" />
      </svg>
    ),
  },
  {
    id: 'an-dog',
    name: { zhTW: '棕耳小狗', en: 'Puppy' },
    tileBg: '#ffedd5',
    tileBorder: '#78350f',
    tileShadow: '#451a03',
    frameAccent: '#78350f',
    cornerMark: 'bar',
    renderSvg: (c) => (
      <svg viewBox="0 0 48 48" className={c} aria-hidden="true">
        <ellipse cx="9" cy="25" rx="4.8" ry="10" transform="rotate(14 9 25)" fill="#78350f" stroke="#451a03" strokeWidth="2.2" />
        <ellipse cx="39" cy="25" rx="4.8" ry="10" transform="rotate(-14 39 25)" fill="#78350f" stroke="#451a03" strokeWidth="2.2" />
        <circle cx="24" cy="25" r="13" fill="#d97706" stroke="#451a03" strokeWidth="2.5" />
        <ellipse cx="24" cy="30" rx="6.5" ry="5" fill="#fef3c7" />
        <circle cx="19" cy="22" r="2.2" fill="#1e293b" />
        <circle cx="29" cy="22" r="2.2" fill="#1e293b" />
        <ellipse cx="24" cy="27.5" rx="3.4" ry="2.5" fill="#451a03" />
        <path d="M21 32 Q24 35 27 32" fill="none" stroke="#dc2626" strokeWidth="2.6" strokeLinecap="round" />
      </svg>
    ),
  },
  {
    id: 'an-panda',
    name: { zhTW: '熊貓', en: 'Panda' },
    tileBg: '#f1f5f9',
    tileBorder: '#334155',
    tileShadow: '#0f172a',
    frameAccent: '#0f172a',
    cornerMark: 'diamond',
    renderSvg: (c) => (
      <svg viewBox="0 0 48 48" className={c} aria-hidden="true">
        <circle cx="13" cy="14" r="5.5" fill="#1e293b" />
        <circle cx="35" cy="14" r="5.5" fill="#1e293b" />
        <ellipse cx="24" cy="26" rx="14" ry="12.5" fill="#ffffff" stroke="#1e293b" strokeWidth="2.6" />
        <ellipse cx="18" cy="24" rx="4.2" ry="3.2" transform="rotate(-20 18 24)" fill="#1e293b" />
        <ellipse cx="30" cy="24" rx="4.2" ry="3.2" transform="rotate(20 30 24)" fill="#1e293b" />
        <circle cx="18.5" cy="23.5" r="1.3" fill="#ffffff" />
        <circle cx="29.5" cy="23.5" r="1.3" fill="#ffffff" />
        <ellipse cx="24" cy="29.5" rx="2.8" ry="2" fill="#1e293b" />
      </svg>
    ),
  },
  {
    id: 'an-rabbit',
    name: { zhTW: '白兔', en: 'Rabbit' },
    tileBg: '#fce7f3',
    tileBorder: '#ec4899',
    tileShadow: '#be185d',
    frameAccent: '#be185d',
    cornerMark: 'tri',
    renderSvg: (c) => (
      <svg viewBox="0 0 48 48" className={c} aria-hidden="true">
        <ellipse cx="18" cy="13" rx="4.2" ry="9" fill="#ffffff" stroke="#be185d" strokeWidth="2.2" />
        <ellipse cx="18" cy="13" rx="2" ry="5.5" fill="#f9a8d4" />
        <ellipse cx="30" cy="13" rx="4.2" ry="9" fill="#ffffff" stroke="#be185d" strokeWidth="2.2" />
        <ellipse cx="30" cy="13" rx="2" ry="5.5" fill="#f9a8d4" />
        <ellipse cx="24" cy="29" rx="12.5" ry="10.5" fill="#ffffff" stroke="#be185d" strokeWidth="2.4" />
        <circle cx="19" cy="27" r="2" fill="#1e293b" />
        <circle cx="29" cy="27" r="2" fill="#1e293b" />
        <polygon points="22,30 26,30 24,33" fill="#ec4899" />
      </svg>
    ),
  },
  {
    id: 'an-bear',
    name: { zhTW: '棕熊', en: 'Bear' },
    tileBg: '#fef3c7',
    tileBorder: '#92400e',
    tileShadow: '#451a03',
    frameAccent: '#b45309',
    cornerMark: 'dot',
    renderSvg: (c) => (
      <svg viewBox="0 0 48 48" className={c} aria-hidden="true">
        <circle cx="13" cy="15" r="5" fill="#b45309" stroke="#451a03" strokeWidth="2.3" />
        <circle cx="35" cy="15" r="5" fill="#b45309" stroke="#451a03" strokeWidth="2.3" />
        <ellipse cx="24" cy="26" rx="13.5" ry="12" fill="#b45309" stroke="#451a03" strokeWidth="2.5" />
        <ellipse cx="24" cy="30" rx="6.2" ry="4.5" fill="#fde68a" />
        <circle cx="18.5" cy="23" r="2" fill="#1e293b" />
        <circle cx="29.5" cy="23" r="2" fill="#1e293b" />
        <ellipse cx="24" cy="28.5" rx="2.6" ry="2" fill="#451a03" />
      </svg>
    ),
  },
  {
    id: 'an-frog',
    name: { zhTW: '青蛙', en: 'Frog' },
    tileBg: '#dcfce7',
    tileBorder: '#16a34a',
    tileShadow: '#15803d',
    frameAccent: '#16a34a',
    cornerMark: 'diamond',
    renderSvg: (c) => (
      <svg viewBox="0 0 48 48" className={c} aria-hidden="true">
        <circle cx="15" cy="16" r="5.5" fill="#4ade80" stroke="#14532d" strokeWidth="2.4" />
        <circle cx="33" cy="16" r="5.5" fill="#4ade80" stroke="#14532d" strokeWidth="2.4" />
        <ellipse cx="24" cy="27" rx="15" ry="11" fill="#22c55e" stroke="#14532d" strokeWidth="2.5" />
        <circle cx="15" cy="16" r="2.2" fill="#0f172a" />
        <circle cx="33" cy="16" r="2.2" fill="#0f172a" />
        <circle cx="14" cy="28" r="2.5" fill="#fda4af" />
        <circle cx="34" cy="28" r="2.5" fill="#fda4af" />
        <path d="M18 30 Q24 35 30 30" fill="none" stroke="#14532d" strokeWidth="2.4" strokeLinecap="round" />
      </svg>
    ),
  },
  {
    id: 'an-fox',
    name: { zhTW: '紅狐狸', en: 'Fox' },
    tileBg: '#ecfdf5',
    tileBorder: '#c2410c',
    tileShadow: '#7c2d12',
    frameAccent: '#c2410c',
    cornerMark: 'tri',
    renderSvg: (c) => (
      <svg viewBox="0 0 48 48" className={c} aria-hidden="true">
        <polygon points="8,22 12,7 22,16" fill="#c2410c" stroke="#7c2d12" strokeWidth="2.3" strokeLinejoin="round" />
        <polygon points="40,22 36,7 26,16" fill="#c2410c" stroke="#7c2d12" strokeWidth="2.3" strokeLinejoin="round" />
        <polygon points="24,41 8,23 16,15 32,15 40,23" fill="#ea580c" stroke="#7c2d12" strokeWidth="2.4" strokeLinejoin="round" />
        <polygon points="24,41 11,26 24,29 37,26" fill="#ffffff" />
        <circle cx="18" cy="23" r="2" fill="#1e293b" />
        <circle cx="30" cy="23" r="2" fill="#1e293b" />
        <circle cx="24" cy="37" r="2.6" fill="#1e293b" />
      </svg>
    ),
  },
  {
    id: 'an-pig',
    name: { zhTW: '小豬', en: 'Pig' },
    tileBg: '#ffe4e6',
    tileBorder: '#f43f5e',
    tileShadow: '#be123c',
    frameAccent: '#e11d48',
    cornerMark: 'bar',
    renderSvg: (c) => (
      <svg viewBox="0 0 48 48" className={c} aria-hidden="true">
        <polygon points="11,20 10,10 19,14" fill="#fb7185" stroke="#9f1239" strokeWidth="2.2" strokeLinejoin="round" />
        <polygon points="37,20 38,10 29,14" fill="#fb7185" stroke="#9f1239" strokeWidth="2.2" strokeLinejoin="round" />
        <ellipse cx="24" cy="26" rx="14" ry="12" fill="#fda4af" stroke="#9f1239" strokeWidth="2.5" />
        <circle cx="18" cy="22" r="2" fill="#1e293b" />
        <circle cx="30" cy="22" r="2" fill="#1e293b" />
        <ellipse cx="24" cy="29.5" rx="6" ry="4" fill="#f43f5e" stroke="#9f1239" strokeWidth="1.8" />
        <circle cx="21.8" cy="29.5" r="1.2" fill="#881337" />
        <circle cx="26.2" cy="29.5" r="1.2" fill="#881337" />
      </svg>
    ),
  },
  {
    id: 'an-chick',
    name: { zhTW: '小黃雞', en: 'Chick' },
    tileBg: '#f0f9ff',
    tileBorder: '#eab308',
    tileShadow: '#a16207',
    frameAccent: '#ca8a04',
    cornerMark: 'dot',
    renderSvg: (c) => (
      <svg viewBox="0 0 48 48" className={c} aria-hidden="true">
        <path d="M21 12 Q24 6 27 12" fill="none" stroke="#ca8a04" strokeWidth="3" strokeLinecap="round" />
        <circle cx="24" cy="26" r="13.5" fill="#fde047" stroke="#a16207" strokeWidth="2.5" />
        <circle cx="18.5" cy="23" r="2.2" fill="#1e293b" />
        <circle cx="29.5" cy="23" r="2.2" fill="#1e293b" />
        <polygon points="20,27 28,27 24,33" fill="#f97316" stroke="#9a3412" strokeWidth="1.8" strokeLinejoin="round" />
        <ellipse cx="14" cy="27" rx="2.5" ry="1.6" fill="#fda4af" />
        <ellipse cx="34" cy="27" rx="2.5" ry="1.6" fill="#fda4af" />
      </svg>
    ),
  },
  {
    id: 'an-owl',
    name: { zhTW: '貓頭鷹', en: 'Owl' },
    tileBg: '#ede9fe',
    tileBorder: '#7c3aed',
    tileShadow: '#5b21b6',
    frameAccent: '#6d28d9',
    cornerMark: 'diamond',
    renderSvg: (c) => (
      <svg viewBox="0 0 48 48" className={c} aria-hidden="true">
        <polygon points="13,18 11,9 20,14" fill="#6d28d9" stroke="#3b0764" strokeWidth="2" />
        <polygon points="35,18 37,9 28,14" fill="#6d28d9" stroke="#3b0764" strokeWidth="2" />
        <ellipse cx="24" cy="27" rx="13" ry="14" fill="#7c3aed" stroke="#3b0764" strokeWidth="2.5" />
        <circle cx="18.5" cy="22" r="5.5" fill="#ffffff" stroke="#3b0764" strokeWidth="2" />
        <circle cx="29.5" cy="22" r="5.5" fill="#ffffff" stroke="#3b0764" strokeWidth="2" />
        <circle cx="18.5" cy="22" r="2.3" fill="#1e293b" />
        <circle cx="29.5" cy="22" r="2.3" fill="#1e293b" />
        <polygon points="21.5,26 26.5,26 24,31" fill="#f59e0b" />
      </svg>
    ),
  },
  {
    id: 'an-whale',
    name: { zhTW: '藍鯨', en: 'Whale' },
    tileBg: '#e0e7ff',
    tileBorder: '#0284c7',
    tileShadow: '#075985',
    frameAccent: '#0284c7',
    cornerMark: 'bar',
    renderSvg: (c) => (
      <svg viewBox="0 0 48 48" className={c} aria-hidden="true">
        <path d="M23 15 C21 10 18 10 17 12 M25 15 C27 10 30 10 31 12" fill="none" stroke="#38bdf8" strokeWidth="2.6" strokeLinecap="round" />
        <path d="M8 29 C8 20 16 15 26 15 C34 15 38 20 38 26 L42 21 L42 30 L36 30 C35 35 28 37 20 37 C12 37 8 34 8 29 Z" fill="#0ea5e9" stroke="#0c4a6e" strokeWidth="2.4" strokeLinejoin="round" />
        <path d="M10 32 C16 32 23 32 28 35" fill="none" stroke="#bae6fd" strokeWidth="3" strokeLinecap="round" />
        <circle cx="16" cy="25" r="2" fill="#0f172a" />
      </svg>
    ),
  },
  {
    id: 'an-fish',
    name: { zhTW: '金魚', en: 'Fish' },
    tileBg: '#cffafe',
    tileBorder: '#0891b2',
    tileShadow: '#155e75',
    frameAccent: '#0891b2',
    cornerMark: 'tri',
    renderSvg: (c) => (
      <svg viewBox="0 0 48 48" className={c} aria-hidden="true">
        <polygon points="31,24 41,14 41,34" fill="#fb923c" stroke="#9a3412" strokeWidth="2.4" strokeLinejoin="round" />
        <ellipse cx="21" cy="24" rx="13" ry="10" fill="#f97316" stroke="#9a3412" strokeWidth="2.5" />
        <path d="M20 14 L25 9 L26 15" fill="#fb923c" stroke="#9a3412" strokeWidth="2" strokeLinejoin="round" />
        <circle cx="15" cy="22" r="2.6" fill="#ffffff" />
        <circle cx="14.5" cy="22" r="1.4" fill="#0f172a" />
        <path d="M22 18 Q25 24 22 30" fill="none" stroke="#ffedd5" strokeWidth="2.4" strokeLinecap="round" />
      </svg>
    ),
  },
  {
    id: 'an-crab',
    name: { zhTW: '螃蟹', en: 'Crab' },
    tileBg: '#fef9c3',
    tileBorder: '#dc2626',
    tileShadow: '#991b1b',
    frameAccent: '#dc2626',
    cornerMark: 'bar',
    renderSvg: (c) => (
      <svg viewBox="0 0 48 48" className={c} aria-hidden="true">
        <path d="M12 22 C8 16 10 10 15 11 C13 15 15 17 17 15" fill="#ef4444" stroke="#7f1d1d" strokeWidth="2" strokeLinejoin="round" />
        <path d="M36 22 C40 16 38 10 33 11 C35 15 33 17 31 15" fill="#ef4444" stroke="#7f1d1d" strokeWidth="2" strokeLinejoin="round" />
        <path d="M11 29 L6 33 M13 33 L9 38 M37 29 L42 33 M35 33 L39 38" stroke="#991b1b" strokeWidth="2.5" strokeLinecap="round" />
        <ellipse cx="24" cy="28" rx="13" ry="9" fill="#ef4444" stroke="#7f1d1d" strokeWidth="2.5" />
        <circle cx="19" cy="24" r="2" fill="#0f172a" />
        <circle cx="29" cy="24" r="2" fill="#0f172a" />
      </svg>
    ),
  },
  {
    id: 'an-turtle',
    name: { zhTW: '海龜', en: 'Turtle' },
    tileBg: '#f0fdfa',
    tileBorder: '#0d9488',
    tileShadow: '#115e59',
    frameAccent: '#0d9488',
    cornerMark: 'diamond',
    renderSvg: (c) => (
      <svg viewBox="0 0 48 48" className={c} aria-hidden="true">
        <circle cx="38" cy="24" r="5" fill="#84cc16" stroke="#3f6212" strokeWidth="2.2" />
        <ellipse cx="14" cy="17" rx="3.5" ry="5" transform="rotate(-35 14 17)" fill="#84cc16" stroke="#3f6212" strokeWidth="2" />
        <ellipse cx="14" cy="31" rx="3.5" ry="5" transform="rotate(35 14 31)" fill="#84cc16" stroke="#3f6212" strokeWidth="2" />
        <ellipse cx="27" cy="16" rx="3.5" ry="4.5" transform="rotate(25 27 16)" fill="#84cc16" stroke="#3f6212" strokeWidth="2" />
        <ellipse cx="27" cy="32" rx="3.5" ry="4.5" transform="rotate(-25 27 32)" fill="#84cc16" stroke="#3f6212" strokeWidth="2" />
        <ellipse cx="21" cy="24" rx="12" ry="9.5" fill="#15803d" stroke="#14532d" strokeWidth="2.5" />
        <polygon points="21,18 26,21 26,27 21,30 16,27 16,21" fill="#4ade80" stroke="#14532d" strokeWidth="1.5" />
        <circle cx="39.5" cy="23" r="1.2" fill="#0f172a" />
      </svg>
    ),
  },
  {
    id: 'an-bee',
    name: { zhTW: '蜜蜂', en: 'Bee' },
    tileBg: '#f3e8ff',
    tileBorder: '#1e293b',
    tileShadow: '#020617',
    frameAccent: '#ca8a04',
    cornerMark: 'bar',
    renderSvg: (c) => (
      <svg viewBox="0 0 48 48" className={c} aria-hidden="true">
        <ellipse cx="19" cy="16" rx="7" ry="4.5" transform="rotate(-25 19 16)" fill="#e0f2fe" stroke="#0284c7" strokeWidth="2" />
        <ellipse cx="29" cy="16" rx="7" ry="4.5" transform="rotate(25 29 16)" fill="#e0f2fe" stroke="#0284c7" strokeWidth="2" />
        <ellipse cx="24" cy="28" rx="12.5" ry="9.5" fill="#facc15" stroke="#1e293b" strokeWidth="2.5" />
        <rect x="20" y="19" width="4" height="18" fill="#1e293b" />
        <rect x="27" y="20" width="4" height="16" fill="#1e293b" />
        <circle cx="15" cy="27" r="1.8" fill="#1e293b" />
      </svg>
    ),
  },
  {
    id: 'an-butterfly',
    name: { zhTW: '蝴蝶', en: 'Butterfly' },
    tileBg: '#fdf4ff',
    tileBorder: '#a855f7',
    tileShadow: '#6b21a8',
    frameAccent: '#9333ea',
    cornerMark: 'dot',
    renderSvg: (c) => (
      <svg viewBox="0 0 48 48" className={c} aria-hidden="true">
        <ellipse cx="15" cy="19" rx="8.5" ry="7" transform="rotate(-20 15 19)" fill="#c084fc" stroke="#581c87" strokeWidth="2.2" />
        <ellipse cx="33" cy="19" rx="8.5" ry="7" transform="rotate(20 33 19)" fill="#c084fc" stroke="#581c87" strokeWidth="2.2" />
        <ellipse cx="17" cy="31" rx="6.5" ry="5.5" transform="rotate(20 17 31)" fill="#f472b6" stroke="#831843" strokeWidth="2.2" />
        <ellipse cx="31" cy="31" rx="6.5" ry="5.5" transform="rotate(-20 31 31)" fill="#f472b6" stroke="#831843" strokeWidth="2.2" />
        <rect x="22" y="14" width="4" height="22" rx="2" fill="#1e293b" />
        <path d="M22 14 L18 9 M26 14 L30 9" stroke="#1e293b" strokeWidth="2" strokeLinecap="round" />
      </svg>
    ),
  },
  {
    id: 'an-penguin',
    name: { zhTW: '企鵝', en: 'Penguin' },
    tileBg: '#dbeafe',
    tileBorder: '#1d4ed8',
    tileShadow: '#1e3a8a',
    frameAccent: '#1d4ed8',
    cornerMark: 'tri',
    renderSvg: (c) => (
      <svg viewBox="0 0 48 48" className={c} aria-hidden="true">
        <ellipse cx="24" cy="25" rx="12" ry="15" fill="#1e293b" />
        <ellipse cx="24" cy="28" rx="8" ry="10.5" fill="#f8fafc" />
        <circle cx="19.5" cy="19" r="2.1" fill="#f8fafc" />
        <circle cx="28.5" cy="19" r="2.1" fill="#f8fafc" />
        <circle cx="19.5" cy="19" r="1.1" fill="#0f172a" />
        <circle cx="28.5" cy="19" r="1.1" fill="#0f172a" />
        <polygon points="21,22 27,22 24,26" fill="#f59e0b" />
        <ellipse cx="18" cy="40" rx="4.5" ry="2.2" fill="#f59e0b" />
        <ellipse cx="30" cy="40" rx="4.5" ry="2.2" fill="#f59e0b" />
      </svg>
    ),
  },
  {
    id: 'an-ladybug',
    name: { zhTW: '七星瓢蟲', en: 'Ladybug' },
    tileBg: '#ecfccb',
    tileBorder: '#15803d',
    tileShadow: '#14532d',
    frameAccent: '#b91c1c',
    cornerMark: 'dot',
    renderSvg: (c) => (
      <svg viewBox="0 0 48 48" className={c} aria-hidden="true">
        <path d="M13 22 L7 19 M11 29 L5 29 M13 35 L7 39 M35 22 L41 19 M37 29 L43 29 M35 35 L41 39" stroke="#1e293b" strokeWidth="2.4" strokeLinecap="round" />
        <circle cx="24" cy="14" r="6" fill="#1e293b" />
        <path d="M21 9 L18 5 M27 9 L30 5" stroke="#1e293b" strokeWidth="2" strokeLinecap="round" />
        <ellipse cx="24" cy="29" rx="11.5" ry="12" fill="#dc2626" stroke="#1e293b" strokeWidth="2.4" />
        <line x1="24" y1="17" x2="24" y2="41" stroke="#1e293b" strokeWidth="2.6" />
        <circle cx="18.5" cy="24" r="2.3" fill="#1e293b" />
        <circle cx="29.5" cy="24" r="2.3" fill="#1e293b" />
        <circle cx="18.5" cy="33" r="2.1" fill="#1e293b" />
        <circle cx="29.5" cy="33" r="2.1" fill="#1e293b" />
      </svg>
    ),
  },
  {
    id: 'an-octopus',
    name: { zhTW: '章魚', en: 'Octopus' },
    tileBg: '#fdf2f8',
    tileBorder: '#db2777',
    tileShadow: '#9d174d',
    frameAccent: '#be185d',
    cornerMark: 'diamond',
    renderSvg: (c) => (
      <svg viewBox="0 0 48 48" className={c} aria-hidden="true">
        <path d="M13 30 Q10 38 14 39 M19 31 Q18 39 21 39 M29 31 Q30 39 27 39 M35 30 Q38 38 34 39" fill="none" stroke="#ec4899" strokeWidth="4.5" strokeLinecap="round" />
        <ellipse cx="24" cy="22" rx="12.5" ry="11.5" fill="#ec4899" stroke="#831843" strokeWidth="2.4" />
        <circle cx="19" cy="22" r="2.4" fill="#ffffff" />
        <circle cx="29" cy="22" r="2.4" fill="#ffffff" />
        <circle cx="19" cy="22" r="1.3" fill="#0f172a" />
        <circle cx="29" cy="22" r="1.3" fill="#0f172a" />
        <path d="M21.5 27 Q24 29 26.5 27" fill="none" stroke="#831843" strokeWidth="2" strokeLinecap="round" />
      </svg>
    ),
  },
  {
    id: 'an-dino',
    name: { zhTW: '小恐龍', en: 'Dino' },
    tileBg: '#d1fae5',
    tileBorder: '#059669',
    tileShadow: '#065f46',
    frameAccent: '#f59e0b',
    cornerMark: 'tri',
    renderSvg: (c) => (
      <svg viewBox="0 0 48 48" className={c} aria-hidden="true">
        <path d="M18 11 L21 15 L15 16 Z M24 9 L27 14 L22 14 Z M31 12 L32 17 L27 15 Z" fill="#f59e0b" />
        <path d="M10 36 L10 28 C10 18 17 13 26 13 C33 13 38 17 38 23 L38 27 L31 27 L31 36 Z" fill="#10b981" stroke="#064e3b" strokeWidth="2.4" strokeLinejoin="round" />
        <rect x="25" y="25" width="11" height="5" rx="2" fill="#a7f3d0" />
        <circle cx="29" cy="20" r="2.1" fill="#0f172a" />
      </svg>
    ),
  },
];

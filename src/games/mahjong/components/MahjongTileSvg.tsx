export function MahjongTileSvg({
  faceId,
  width,
  height,
  free,
  selected,
  hinted,
}: {
  faceId: number;
  width: number;
  height: number;
  free: boolean;
  selected: boolean;
  hinted: boolean;
}) {
  // 42 distinct faces: 0-8 Dots, 9-17 Bamboo, 18-26 Characters, 27-30 Winds, 31-33 Dragons, 34-37 Flowers, 38-41 Seasons
  let mainLabel = '';
  let subLabel = '';
  let accent = '#0f172a';
  let suitBg = '#fefce8';

  if (faceId < 9) {
    // Dots (筒)
    const n = faceId + 1;
    mainLabel = `${n}`;
    subLabel = '筒';
    accent = n === 1 ? '#dc2626' : n % 2 === 0 ? '#1d4ed8' : '#047857';
    suitBg = '#eff6ff';
  } else if (faceId < 18) {
    // Bamboo (索)
    const n = faceId - 8;
    mainLabel = `${n}`;
    subLabel = '條';
    accent = n === 1 ? '#b91c1c' : '#15803d';
    suitBg = '#f0fdf4';
  } else if (faceId < 27) {
    // Characters (萬)
    const n = faceId - 17;
    const cn = ['一', '二', '三', '四', '五', '六', '七', '八', '九'][n - 1];
    mainLabel = cn;
    subLabel = '萬';
    accent = '#b91c1c';
    suitBg = '#fef2f2';
  } else if (faceId < 31) {
    const winds = ['東', '南', '西', '北'];
    mainLabel = winds[faceId - 27];
    subLabel = '風';
    accent = '#1e293b';
    suitBg = '#f1f5f9';
  } else if (faceId < 34) {
    const dragons = [
      { m: '中', s: '紅', a: '#dc2626', bg: '#fef2f2' },
      { m: '發', s: '財', a: '#15803d', bg: '#f0fdf4' },
      { m: '白', s: '板', a: '#2563eb', bg: '#eff6ff' },
    ];
    const d = dragons[faceId - 31];
    mainLabel = d.m;
    subLabel = d.s;
    accent = d.a;
    suitBg = d.bg;
  } else if (faceId < 38) {
    const flowers = ['梅', '蘭', '竹', '菊'];
    mainLabel = flowers[faceId - 34];
    subLabel = '花';
    accent = '#be185d';
    suitBg = '#fdf2f8';
  } else {
    const seasons = ['春', '夏', '秋', '冬'];
    mainLabel = seasons[faceId - 38];
    subLabel = '季';
    accent = '#9a3412';
    suitBg = '#fff7ed';
  }

  const borderColor = selected ? '#0284c7' : hinted ? '#d97706' : free ? '#0f766e' : '#94a3b8';

  return (
    <svg
      width={width}
      height={height}
      viewBox="0 0 40 52"
      className="block select-none"
      aria-hidden="true"
    >
      {/* 3D bottom lip */}
      <rect x="2" y="5" width="36" height="45" rx="6" fill={free ? '#047857' : '#64748b'} />
      {/* Front face */}
      <rect
        x="1"
        y="1"
        width="36"
        height="44"
        rx="6"
        fill={free ? suitBg : '#cbd5e1'}
        stroke={borderColor}
        strokeWidth={selected || hinted ? 3.5 : 2}
      />
      {faceId === 33 ? (
        <rect x="7" y="7" width="24" height="32" rx="3" fill="none" stroke="#2563eb" strokeWidth="2.5" />
      ) : null}
      {faceId < 9 ? (
        <circle cx="19" cy="18" r="9" fill="none" stroke={accent} strokeWidth="2.2" />
      ) : null}
      <text
        x="19"
        y="25"
        textAnchor="middle"
        fontSize="17"
        fontWeight="900"
        fill={free ? accent : '#475569'}
      >
        {mainLabel}
      </text>
      <text
        x="19"
        y="39"
        textAnchor="middle"
        fontSize="10"
        fontWeight="900"
        fill={free ? accent : '#64748b'}
      >
        {subLabel}
      </text>
    </svg>
  );
}

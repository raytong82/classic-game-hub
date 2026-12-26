import type { MatchPath, PaddedPos } from '../types';

interface ConnectionOverlayProps {
  rows: number;
  cols: number;
  tileSize: number;
  matchPath: MatchPath | null;
  hintPath: MatchPath | null;
}

function paddedToPx(pt: PaddedPos, rows: number, cols: number, tileSize: number): { x: number; y: number } {
  let x: number;
  if (pt.c === 0) {
    x = 0.25 * tileSize;
  } else if (pt.c === cols + 1) {
    x = (cols + 0.75) * tileSize;
  } else {
    x = pt.c * tileSize;
  }

  let y: number;
  if (pt.r === 0) {
    y = 0.25 * tileSize;
  } else if (pt.r === rows + 1) {
    y = (rows + 0.75) * tileSize;
  } else {
    y = pt.r * tileSize;
  }

  return { x, y };
}

function pointsToPolylineString(
  points: PaddedPos[],
  rows: number,
  cols: number,
  tileSize: number,
): string {
  return points
    .map((pt) => {
      const { x, y } = paddedToPx(pt, rows, cols, tileSize);
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(' ');
}

export function ConnectionOverlay({
  rows,
  cols,
  tileSize,
  matchPath,
  hintPath,
}: ConnectionOverlayProps) {
  if (!matchPath && !hintPath) return null;

  const width = (cols + 1) * tileSize;
  const height = (rows + 1) * tileSize;

  return (
    <svg
      className="pointer-events-none absolute inset-0 z-20 overflow-visible"
      width={width}
      height={height}
      viewBox={`0 0 ${width} ${height}`}
      aria-hidden="true"
    >
      {hintPath ? (
        <g>
          <polyline
            points={pointsToPolylineString(hintPath.points, rows, cols, tileSize)}
            fill="none"
            stroke="#f59e0b"
            strokeWidth={Math.max(4, tileSize * 0.14)}
            strokeLinecap="round"
            strokeLinejoin="round"
            opacity="0.88"
            className="animate-dash-flow"
          />
          {(() => {
            const pA = paddedToPx(hintPath.points[0], rows, cols, tileSize);
            const pB = paddedToPx(hintPath.points[hintPath.points.length - 1], rows, cols, tileSize);
            const r = Math.max(4, tileSize * 0.12);
            return (
              <>
                <circle cx={pA.x} cy={pA.y} r={r} fill="#fef08a" stroke="#d97706" strokeWidth="2.5" />
                <circle cx={pB.x} cy={pB.y} r={r} fill="#fef08a" stroke="#d97706" strokeWidth="2.5" />
              </>
            );
          })()}
        </g>
      ) : null}

      {matchPath ? (
        <g>
          <polyline
            points={pointsToPolylineString(matchPath.points, rows, cols, tileSize)}
            fill="none"
            stroke="#0ea5e9"
            strokeWidth={Math.max(7, tileSize * 0.22)}
            strokeLinecap="round"
            strokeLinejoin="round"
            className="animate-path-flash"
          />
          <polyline
            points={pointsToPolylineString(matchPath.points, rows, cols, tileSize)}
            fill="none"
            stroke="#fef08a"
            strokeWidth={Math.max(3, tileSize * 0.09)}
            strokeLinecap="round"
            strokeLinejoin="round"
            className="animate-path-flash"
          />
          {(() => {
            const pA = paddedToPx(matchPath.points[0], rows, cols, tileSize);
            const pB = paddedToPx(matchPath.points[matchPath.points.length - 1], rows, cols, tileSize);
            const r = Math.max(5, tileSize * 0.16);
            return (
              <>
                <circle cx={pA.x} cy={pA.y} r={r} fill="#fef08a" stroke="#0284c7" strokeWidth="2.5" />
                <circle cx={pB.x} cy={pB.y} r={r} fill="#fef08a" stroke="#0284c7" strokeWidth="2.5" />
              </>
            );
          })()}
        </g>
      ) : null}
    </svg>
  );
}

export type SnakeDir = 'U' | 'D' | 'L' | 'R';
export type SnakeSpeed = 'slow' | 'normal' | 'fast';

export interface SnakePoint {
  r: number;
  c: number;
}

export interface SnakeState {
  size: number;
  body: SnakePoint[]; // body[0] is head
  dir: SnakeDir;
  food: SnakePoint;
  score: number;
  alive: boolean;
  won: boolean;
  wrap: boolean;
}

export const SNAKE_SPEED_MS: Record<SnakeSpeed, number> = {
  slow: 185,
  normal: 130,
  fast: 88,
};

export function isOppositeDir(a: SnakeDir, b: SnakeDir): boolean {
  return (a === 'U' && b === 'D') || (a === 'D' && b === 'U') || (a === 'L' && b === 'R') || (a === 'R' && b === 'L');
}

function spawnFood(size: number, body: SnakePoint[], rng: () => number): SnakePoint | null {
  const occupied = new Set(body.map((p) => `${p.r},${p.c}`));
  const free: SnakePoint[] = [];
  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      if (!occupied.has(`${r},${c}`)) free.push({ r, c });
    }
  }
  if (free.length === 0) return null;
  return free[Math.floor(rng() * free.length)];
}

export function createSnakeState(size: number = 16, wrap: boolean = false, rng: () => number = Math.random): SnakeState {
  const mid = Math.floor(size / 2);
  const body: SnakePoint[] = [
    { r: mid, c: mid },
    { r: mid, c: mid - 1 },
    { r: mid, c: mid - 2 },
  ];
  const food = spawnFood(size, body, rng) ?? { r: 0, c: 0 };
  return { size, body, dir: 'R', food, score: 0, alive: true, won: false, wrap };
}

export function stepSnake(state: SnakeState, nextDir?: SnakeDir, rng: () => number = Math.random): SnakeState {
  if (!state.alive || state.won) return state;
  const dir = nextDir && !isOppositeDir(state.dir, nextDir) ? nextDir : state.dir;
  const head = state.body[0];
  let nr = head.r + (dir === 'U' ? -1 : dir === 'D' ? 1 : 0);
  let nc = head.c + (dir === 'L' ? -1 : dir === 'R' ? 1 : 0);

  if (state.wrap) {
    nr = (nr + state.size) % state.size;
    nc = (nc + state.size) % state.size;
  } else if (nr < 0 || nr >= state.size || nc < 0 || nc >= state.size) {
    return { ...state, dir, alive: false };
  }

  const eating = nr === state.food.r && nc === state.food.c;
  const bodyToCheck = eating ? state.body : state.body.slice(0, -1);
  if (bodyToCheck.some((p) => p.r === nr && p.c === nc)) {
    return { ...state, dir, alive: false };
  }

  const nextBody = [{ r: nr, c: nc }, ...bodyToCheck];
  if (!eating) {
    return { ...state, body: nextBody, dir };
  }

  const nextFood = spawnFood(state.size, nextBody, rng);
  if (!nextFood) {
    return { ...state, body: nextBody, dir, score: state.score + 10, won: true };
  }
  return { ...state, body: nextBody, dir, food: nextFood, score: state.score + 10 };
}

export const BREAKOUT_W = 400;
export const BREAKOUT_H = 480;
export const PADDLE_Y = 444;
export const PADDLE_H = 12;
export const BALL_R = 7;

export interface BreakoutBrick {
  x: number;
  y: number;
  w: number;
  h: number;
  hp: number;
  color: string;
}

export interface BreakoutBall {
  x: number;
  y: number;
  vx: number;
  vy: number;
}

export type PowerUpKind = 'wide' | 'multi' | 'slow';

export interface BreakoutPowerUp {
  x: number;
  y: number;
  vy: number;
  kind: PowerUpKind;
}

export interface BreakoutState {
  stage: number;
  paddleX: number;
  paddleW: number;
  balls: BreakoutBall[];
  bricks: BreakoutBrick[];
  powerUps: BreakoutPowerUp[];
  score: number;
  lives: number;
  launched: boolean;
  status: 'playing' | 'gameover';
}

const BRICK_COLORS = ['#ef4444', '#f97316', '#eab308', '#22c55e', '#3b82f6', '#8b5cf6'];

export function createStageBricks(stage: number): BreakoutBrick[] {
  const cols = 8;
  const rows = Math.min(6, 4 + ((stage - 1) % 3));
  const padX = 14;
  const gap = 5;
  const bw = (BREAKOUT_W - padX * 2 - gap * (cols - 1)) / cols;
  const bh = 18;
  const bricks: BreakoutBrick[] = [];
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      // Stage pattern variations
      if (stage % 3 === 2 && (r + c) % 2 === 1 && r > 0) continue;
      if (stage % 3 === 0 && (c === 0 || c === cols - 1) && r === rows - 1) continue;
      const hp = r === 0 && stage >= 2 ? 2 : 1;
      bricks.push({
        x: padX + c * (bw + gap),
        y: 42 + r * (bh + gap),
        w: bw,
        h: bh,
        hp,
        color: BRICK_COLORS[r % BRICK_COLORS.length],
      });
    }
  }
  return bricks;
}

export function createBreakoutState(stage: number = 1, score: number = 0, lives: number = 3): BreakoutState {
  const paddleW = 86;
  const paddleX = (BREAKOUT_W - paddleW) / 2;
  const speed = Math.min(6.4, 4.1 + (stage - 1) * 0.35);
  return {
    stage,
    paddleX,
    paddleW,
    balls: [{ x: BREAKOUT_W / 2, y: PADDLE_Y - BALL_R - 1, vx: speed * 0.55, vy: -speed * 0.85 }],
    bricks: createStageBricks(stage),
    powerUps: [],
    score,
    lives,
    launched: false,
    status: 'playing',
  };
}

export function stepBreakout(
  state: BreakoutState,
  targetPaddleCenterX: number | null,
): { state: BreakoutState; hitBrick: boolean; lostLife: boolean; clearedStage: boolean } {
  if (state.status !== 'playing') return { state, hitBrick: false, lostLife: false, clearedStage: false };

  let paddleW = state.paddleW;
  let paddleX = state.paddleX;
  if (targetPaddleCenterX !== null) {
    paddleX = Math.max(4, Math.min(BREAKOUT_W - paddleW - 4, targetPaddleCenterX - paddleW / 2));
  }

  if (!state.launched) {
    return {
      state: {
        ...state,
        paddleX,
        balls: [{ ...state.balls[0], x: paddleX + paddleW / 2, y: PADDLE_Y - BALL_R - 1 }],
      },
      hitBrick: false,
      lostLife: false,
      clearedStage: false,
    };
  }

  const bricks = state.bricks.map((b) => ({ ...b }));
  const powerUps = state.powerUps.map((p) => ({ ...p, y: p.y + p.vy }));
  let score = state.score;
  let hitBrick = false;
  const nextBalls: BreakoutBall[] = [];

  for (const b of state.balls) {
    let x = b.x + b.vx;
    let y = b.y + b.vy;
    let vx = b.vx;
    let vy = b.vy;

    if (x - BALL_R < 0) { x = BALL_R; vx = Math.abs(vx); }
    else if (x + BALL_R > BREAKOUT_W) { x = BREAKOUT_W - BALL_R; vx = -Math.abs(vx); }
    if (y - BALL_R < 0) { y = BALL_R; vy = Math.abs(vy); }

    // Paddle bounce
    if (vy > 0 && y + BALL_R >= PADDLE_Y && y - BALL_R <= PADDLE_Y + PADDLE_H && x >= paddleX - 4 && x <= paddleX + paddleW + 4) {
      const rel = (x - (paddleX + paddleW / 2)) / (paddleW / 2);
      const speed = Math.hypot(vx, vy);
      const angle = Math.max(-1.15, Math.min(1.15, rel * 1.05));
      vx = Math.sin(angle) * speed;
      vy = -Math.abs(Math.cos(angle) * speed);
      y = PADDLE_Y - BALL_R - 0.5;
    }

    // Brick collision
    for (let i = bricks.length - 1; i >= 0; i--) {
      const br = bricks[i];
      if (x + BALL_R >= br.x && x - BALL_R <= br.x + br.w && y + BALL_R >= br.y && y - BALL_R <= br.y + br.h) {
        hitBrick = true;
        br.hp -= 1;
        score += 50;
        const overlapX = Math.min(x + BALL_R - br.x, br.x + br.w - (x - BALL_R));
        const overlapY = Math.min(y + BALL_R - br.y, br.y + br.h - (y - BALL_R));
        if (overlapX < overlapY) vx = -vx;
        else vy = -vy;
        if (br.hp <= 0) {
          bricks.splice(i, 1);
          if (Math.random() < 0.16 && powerUps.length < 2) {
            const kinds: PowerUpKind[] = ['wide', 'multi', 'slow'];
            powerUps.push({
              x: br.x + br.w / 2,
              y: br.y + br.h / 2,
              vy: 2.3,
              kind: kinds[Math.floor(Math.random() * kinds.length)],
            });
          }
        }
        break;
      }
    }

    if (y - BALL_R <= BREAKOUT_H) {
      nextBalls.push({ x, y, vx, vy });
    }
  }

  // Catch powerups
  const remainingPowerUps: BreakoutPowerUp[] = [];
  for (const pu of powerUps) {
    if (pu.y >= PADDLE_Y - 8 && pu.y <= PADDLE_Y + PADDLE_H + 8 && pu.x >= paddleX && pu.x <= paddleX + paddleW) {
      if (pu.kind === 'wide') {
        paddleW = Math.min(130, paddleW + 22);
      } else if (pu.kind === 'multi' && nextBalls.length > 0 && nextBalls.length < 4) {
        const ref = nextBalls[0];
        nextBalls.push({ x: ref.x, y: ref.y, vx: -ref.vx, vy: ref.vy });
      } else if (pu.kind === 'slow') {
        for (const bl of nextBalls) {
          bl.vx *= 0.85;
          bl.vy *= 0.85;
        }
      }
      score += 100;
    } else if (pu.y < BREAKOUT_H + 20) {
      remainingPowerUps.push(pu);
    }
  }

  if (bricks.length === 0) {
    return {
      state: createBreakoutState(state.stage + 1, score + 300, state.lives),
      hitBrick,
      lostLife: false,
      clearedStage: true,
    };
  }

  if (nextBalls.length === 0) {
    const nextLives = state.lives - 1;
    if (nextLives <= 0) {
      return {
        state: { ...state, paddleX, paddleW, balls: [], bricks, powerUps: [], score, lives: 0, status: 'gameover' },
        hitBrick,
        lostLife: true,
        clearedStage: false,
      };
    }
    const speed = Math.min(6.4, 4.1 + (state.stage - 1) * 0.35);
    return {
      state: {
        ...state,
        paddleX,
        paddleW: 86,
        balls: [{ x: paddleX + 43, y: PADDLE_Y - BALL_R - 1, vx: speed * 0.55, vy: -speed * 0.85 }],
        bricks,
        powerUps: [],
        score,
        lives: nextLives,
        launched: false,
      },
      hitBrick,
      lostLife: true,
      clearedStage: false,
    };
  }

  return {
    state: { ...state, paddleX, paddleW, balls: nextBalls, bricks, powerUps: remainingPowerUps, score },
    hitBrick,
    lostLife: false,
    clearedStage: false,
  };
}

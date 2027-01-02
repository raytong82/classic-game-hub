import { useCallback, useEffect, useRef, useState } from 'react';
import { Heart, Pause, Play, RotateCcw, Trophy } from 'lucide-react';
import { playGameOver, playMatch, playSelect, playStageClear, unlockAudio } from '../../platform/audio';
import { useContainerSize } from '../../platform/layout/useContainerSize';
import type { GameShellProps } from '../../platform/types';
import {
  BALL_R,
  BREAKOUT_H,
  BREAKOUT_W,
  PADDLE_H,
  PADDLE_Y,
  createBreakoutState,
  stepBreakout,
  type BreakoutState,
} from './engine/breakout';
import { readBreakoutRecords, saveBreakoutResult, type BreakoutRecords } from './storage/records';

import { clearSavedSession, readSavedSession, useGameSessionSave } from '../../platform/sessionSave';

export function BreakoutGame({ language, muted }: GameShellProps) {
  const zh = language === 'zhTW';
  const [saved] = useState<BreakoutState | null>(() => readSavedSession<BreakoutState>('breakout'));
  const [hud, setHud] = useState(() => ({
    score: saved?.score ?? 0,
    lives: saved?.lives ?? 3,
    stage: saved?.stage ?? 1,
    launched: saved?.launched ?? false,
    status: (saved?.status ?? 'playing') as 'playing' | 'gameover',
  }));
  const [paused, setPaused] = useState<boolean>(() => Boolean(saved));
  const [records, setRecords] = useState<BreakoutRecords>(() => readBreakoutRecords());

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const stateRef = useRef<BreakoutState>(saved ?? createBreakoutState());
  const targetXRef = useRef<number | null>(null);
  const keysRef = useRef<{ left: boolean; right: boolean }>({ left: false, right: false });
  const pausedRef = useRef(false);
  pausedRef.current = paused;
  const mutedRef = useRef(muted);
  mutedRef.current = muted;
  const recordedRef = useRef(false);

  const { ref: areaRef, size: areaSize } = useContainerSize<HTMLDivElement>(320, 400);
  const scale = Math.max(0.55, Math.min(1.25, Math.min((areaSize.width - 12) / BREAKOUT_W, (areaSize.height - 12) / BREAKOUT_H)));
  const dispW = Math.round(BREAKOUT_W * scale);
  const dispH = Math.round(BREAKOUT_H * scale);

  useGameSessionSave<BreakoutState>({
    gameId: 'breakout',
    canSave: hud.status === 'playing' && (hud.score > 0 || hud.stage > 1 || hud.launched),
    getSnapshot: () => stateRef.current,
  });

  useEffect(() => {
    if (hud.status === 'gameover') clearSavedSession('breakout');
  }, [hud.status]);

  const resetGame = useCallback(() => {
    clearSavedSession('breakout');
    const fresh = createBreakoutState();
    stateRef.current = fresh;
    targetXRef.current = null;
    recordedRef.current = false;
    setPaused(false);
    setHud({ score: 0, lives: fresh.lives, stage: fresh.stage, launched: false, status: 'playing' });
  }, []);

  const launchBall = useCallback(() => {
    unlockAudio();
    if (stateRef.current.status !== 'playing') return;
    if (!stateRef.current.launched) {
      stateRef.current = { ...stateRef.current, launched: true };
      setHud((h) => ({ ...h, launched: true }));
      playSelect(mutedRef.current);
    }
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') { keysRef.current.left = true; targetXRef.current = null; }
      else if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') { keysRef.current.right = true; targetXRef.current = null; }
      else if (e.key === ' ') { e.preventDefault(); launchBall(); }
      else if (e.key === 'p' || e.key === 'P') { setPaused((p) => !p); }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') keysRef.current.left = false;
      else if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') keysRef.current.right = false;
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => { window.removeEventListener('keydown', onKeyDown); window.removeEventListener('keyup', onKeyUp); };
  }, [launchBall]);

  useEffect(() => {
    let rafId = 0;
    const render = () => {
      const s = stateRef.current;
      if (!pausedRef.current && s.status === 'playing') {
        let nextTarget = targetXRef.current;
        if (keysRef.current.left) nextTarget = s.paddleX + s.paddleW / 2 - 7;
        else if (keysRef.current.right) nextTarget = s.paddleX + s.paddleW / 2 + 7;
        const res = stepBreakout(s, nextTarget);
        stateRef.current = res.state;
        if (res.hitBrick) playMatch(1, mutedRef.current);
        if (res.clearedStage) playStageClear(mutedRef.current);
        if (res.lostLife && res.state.status === 'gameover' && !recordedRef.current) {
          recordedRef.current = true;
          playGameOver(mutedRef.current);
          setRecords(saveBreakoutResult(res.state.score, res.state.stage));
        }
        if (
          res.state.score !== s.score ||
          res.state.lives !== s.lives ||
          res.state.stage !== s.stage ||
          res.state.status !== s.status ||
          res.state.launched !== s.launched
        ) {
          setHud({
            score: res.state.score,
            lives: res.state.lives,
            stage: res.state.stage,
            launched: res.state.launched,
            status: res.state.status,
          });
        }
      }

      const canvas = canvasRef.current;
      const ctx = canvas?.getContext('2d');
      if (ctx) {
        const cur = stateRef.current;
        ctx.fillStyle = '#0f172a';
        ctx.fillRect(0, 0, BREAKOUT_W, BREAKOUT_H);

        // Bricks
        for (const br of cur.bricks) {
          ctx.fillStyle = br.color;
          ctx.fillRect(br.x, br.y, br.w, br.h);
          if (br.hp > 1) {
            ctx.strokeStyle = '#ffffff';
            ctx.lineWidth = 2;
            ctx.strokeRect(br.x + 1, br.y + 1, br.w - 2, br.h - 2);
          }
        }

        // Power-ups
        for (const pu of cur.powerUps) {
          ctx.fillStyle = pu.kind === 'wide' ? '#38bdf8' : pu.kind === 'multi' ? '#f59e0b' : '#a78bfa';
          ctx.beginPath();
          ctx.arc(pu.x, pu.y, 9, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#0f172a';
          ctx.font = 'bold 10px sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(pu.kind === 'wide' ? 'W' : pu.kind === 'multi' ? 'M' : 'S', pu.x, pu.y);
        }

        // Paddle
        ctx.fillStyle = '#38bdf8';
        ctx.fillRect(cur.paddleX, PADDLE_Y, cur.paddleW, PADDLE_H);

        // Balls
        ctx.fillStyle = '#ffffff';
        for (const bl of cur.balls) {
          ctx.beginPath();
          ctx.arc(bl.x, bl.y, BALL_R, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      rafId = window.requestAnimationFrame(render);
    };
    rafId = window.requestAnimationFrame(render);
    return () => window.cancelAnimationFrame(rafId);
  }, []);

  const updatePointer = (clientX: number) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    targetXRef.current = ((clientX - rect.left) / rect.width) * BREAKOUT_W;
  };

  return (
    <main className="mx-auto flex h-full min-h-0 w-full max-w-3xl flex-col gap-1.5 overflow-hidden px-2 py-1.5 sm:gap-2 sm:px-4 sm:py-2">
      <section className="shrink-0 rounded-2xl border border-sky-200 bg-white/95 p-2 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-black">
          <div className="flex items-center gap-2">
            <span className="rounded-lg bg-sky-100 px-2 py-0.5 text-sky-900">{zh ? `第 ${hud.stage} 關` : `Stage ${hud.stage}`}</span>
            <span className="text-slate-800">{zh ? '分' : 'Pts'} {hud.score}</span>
            <span className="inline-flex items-center gap-0.5 text-rose-600">
              {Array.from({ length: hud.lives }, (_, i) => <Heart key={i} className="h-3.5 w-3.5 fill-current" />)}
            </span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="inline-flex items-center gap-0.5 text-amber-700"><Trophy className="h-3.5 w-3.5 text-amber-500" />{records.bestScore}</span>
            <button type="button" onClick={() => setPaused((p) => !p)} className="rounded-lg border border-slate-200 bg-slate-50 p-1 text-slate-700" aria-label={paused ? (zh ? '繼續' : 'Resume') : zh ? '暫停' : 'Pause'}>
              {paused ? <Play className="h-3.5 w-3.5" /> : <Pause className="h-3.5 w-3.5" />}
            </button>
            <button type="button" onClick={resetGame} className="rounded-lg border border-sky-200 bg-sky-50 p-1 text-sky-800" aria-label={zh ? '重開' : 'Restart'}><RotateCcw className="h-3.5 w-3.5" /></button>
          </div>
        </div>
      </section>

      <div ref={areaRef} className="relative flex min-h-0 flex-1 items-center justify-center overflow-hidden touch-none">
        <canvas
          ref={canvasRef}
          width={BREAKOUT_W}
          height={BREAKOUT_H}
          style={{ width: dispW, height: dispH }}
          className="cursor-pointer touch-none select-none rounded-2xl border-4 border-slate-700 shadow-xl"
          onPointerDown={(e) => {
            e.currentTarget.setPointerCapture?.(e.pointerId);
            updatePointer(e.clientX);
            launchBall();
          }}
          onPointerMove={(e) => {
            if (e.buttons > 0 || e.pointerType === 'mouse' || e.pointerType === 'touch') {
              updatePointer(e.clientX);
            }
          }}
        />

        {!hud.launched && hud.status === 'playing' ? (
          <div className="pointer-events-none absolute bottom-10 rounded-full bg-sky-500/90 px-4 py-1 text-xs font-black text-white shadow">
            {zh ? '點擊或按空白鍵發球 · 拖曳移動擋板' : 'Tap or Space to launch · Drag to move paddle'}
          </div>
        ) : null}

        {hud.status === 'gameover' ? (
          <div className="pointer-events-none absolute inset-0 z-20 flex items-center justify-center p-3">
            <div className="pointer-events-auto flex items-center gap-3 rounded-2xl border-2 border-amber-300 bg-amber-50/95 px-5 py-3 shadow-xl">
              <Trophy className="h-5 w-5 text-amber-500" />
              <span className="text-base font-black text-amber-950">
                {zh ? `遊戲結束 · ${hud.score} 分` : `Game Over · ${hud.score}`}
              </span>
              <button type="button" onClick={resetGame} className="rounded-xl border-2 border-sky-800 bg-sky-600 px-4 py-1 text-sm font-black text-white">{zh ? '再玩' : 'Again'}</button>
            </div>
          </div>
        ) : null}
      </div>
    </main>
  );
}
export default BreakoutGame;

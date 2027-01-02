import { Suspense, lazy, useMemo, useState } from 'react';
import confetti from 'canvas-confetti';
import { Check, Delete, Lightbulb, RotateCcw, Trophy, Users, Wifi, Lock } from 'lucide-react';
import { playGameOver, playHint, playMatch, playMismatch, playSelect, playStageClear, unlockAudio } from '../../platform/audio';
import { readRoomCodeFromUrl } from '../../platform/online/roomCode';
import type { GameShellProps } from '../../platform/types';
import {
  MASTERMIND_CONFIGS,
  MASTERMIND_PEGS,
  generateMastermindSecret,
  scoreMastermindGuess,
  type MastermindDifficulty,
  type MastermindFeedback,
} from './engine/mastermind';
import { readMastermindRecords, saveMastermindWin, type MastermindRecords } from './storage/records';

const MastermindOnlineView = lazy(() =>
  import('./online/MastermindOnlineView').then((m) => ({ default: m.MastermindOnlineView })),
);

interface GuessRow {
  guess: number[];
  fb: MastermindFeedback;
}

import { clearSavedSession, readSavedSession, useGameSessionSave } from '../../platform/sessionSave';

interface SavedMastermind {
  mode: 'solo' | 'local2p';
  difficulty: MastermindDifficulty;
  secret: number[];
  rows: GuessRow[];
}

export function MastermindGame({ language, muted, isOnline = true }: GameShellProps) {
  const zh = language === 'zhTW';
  const [saved] = useState<SavedMastermind | null>(() => readSavedSession<SavedMastermind>('mastermind'));
  const [mode, setMode] = useState<'solo' | 'local2p'>(() => saved?.mode ?? 'solo');
  const [onlineOpen, setOnlineOpen] = useState(() => Boolean(readRoomCodeFromUrl()) && isOnline);
  const [offlineWarn, setOfflineWarn] = useState(false);
  const [difficulty, setDifficulty] = useState<MastermindDifficulty>(() => saved?.difficulty ?? 'normal');
  const [phase, setPhase] = useState<'setup' | 'playing' | 'won' | 'lost'>('playing');

  const cfg = MASTERMIND_CONFIGS[difficulty];
  const [secret, setSecret] = useState<number[]>(() => saved?.secret ?? generateMastermindSecret('normal'));
  const [setupCode, setSetupCode] = useState<number[]>([]);
  const [currentGuess, setCurrentGuess] = useState<number[]>([]);
  const [rows, setRows] = useState<GuessRow[]>(() => saved?.rows ?? []);
  const [records, setRecords] = useState<MastermindRecords>(() => readMastermindRecords());

  useGameSessionSave<SavedMastermind>({
    gameId: 'mastermind',
    canSave: !onlineOpen && phase === 'playing' && rows.length > 0,
    getSnapshot: () => ({ mode, difficulty, secret, rows }),
  });

  const resetGame = (nextDiff: MastermindDifficulty = difficulty, nextMode = mode) => {
    clearSavedSession('mastermind');
    setDifficulty(nextDiff);
    setMode(nextMode);
    setCurrentGuess([]);
    setRows([]);
    setSetupCode([]);
    if (nextMode === 'local2p') {
      setPhase('setup');
    } else {
      setSecret(generateMastermindSecret(nextDiff));
      setPhase('playing');
    }
  };

  const addPeg = (c: number) => {
    unlockAudio();
    playSelect(muted);
    if (phase === 'setup') {
      if (setupCode.length >= cfg.pegs) return;
      if (!cfg.allowDuplicates && setupCode.includes(c)) return;
      setSetupCode((p) => [...p, c]);
      return;
    }
    if (phase !== 'playing' || currentGuess.length >= cfg.pegs) return;
    if (!cfg.allowDuplicates && currentGuess.includes(c)) return;
    setCurrentGuess((p) => [...p, c]);
  };

  const submitGuess = () => {
    if (phase !== 'playing' || currentGuess.length !== cfg.pegs) return;
    unlockAudio();
    const fb = scoreMastermindGuess(secret, currentGuess);
    const nextRows = [...rows, { guess: currentGuess, fb }];
    setRows(nextRows);
    setCurrentGuess([]);
    if (fb.blacks === cfg.pegs) {
      setPhase('won');
      setRecords(saveMastermindWin(nextRows.length));
      playStageClear(muted);
      try { void confetti({ particleCount: 75, spread: 65, origin: { y: 0.6 } }); } catch {}
    } else if (nextRows.length >= cfg.maxTurns) {
      setPhase('lost');
      playGameOver(muted);
    } else if (fb.blacks > 0) {
      playMatch(fb.blacks, muted);
    } else {
      playMismatch(muted);
    }
  };

  const handleHint = () => {
    if (phase !== 'playing') return;
    const nextIdx = currentGuess.length;
    if (nextIdx >= cfg.pegs) return;
    playHint(muted);
    setCurrentGuess((p) => [...p, secret[nextIdx]]);
  };

  const pegSize = useMemo(() => (cfg.maxTurns >= 12 ? 22 : 26), [cfg.maxTurns]);

  return (
    <main className="mx-auto flex h-full min-h-0 w-full max-w-2xl flex-col gap-1.5 overflow-hidden px-2 py-1.5 sm:gap-2 sm:px-4 sm:py-2">
      <section className="shrink-0 rounded-2xl border border-slate-300 bg-white/95 p-2 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-1.5">
          <div className="flex flex-wrap items-center gap-1">
            <button type="button" onClick={() => { setOnlineOpen(false); resetGame(difficulty, 'solo'); }} className={`rounded-xl border-2 px-2 py-1 text-xs font-extrabold ${!onlineOpen && mode === 'solo' ? 'border-slate-800 bg-slate-800 text-white' : 'border-slate-200 bg-white text-slate-700'}`}>{zh ? '單人破譯' : 'Solo'}</button>
            <button type="button" onClick={() => { setOnlineOpen(false); resetGame(difficulty, 'local2p'); }} className={`inline-flex items-center gap-1 rounded-xl border-2 px-2 py-1 text-xs font-extrabold ${!onlineOpen && mode === 'local2p' ? 'border-slate-800 bg-slate-800 text-white' : 'border-slate-200 bg-white text-slate-700'}`}><Users className="h-3.5 w-3.5" />{zh ? '本機出題' : 'Local 2P'}</button>
            <button type="button" onClick={() => { if (!isOnline) { setOfflineWarn(true); return; } setOfflineWarn(false); setOnlineOpen(true); }} className={`inline-flex items-center gap-1 rounded-xl border-2 px-2 py-1 text-xs font-extrabold ${onlineOpen ? 'border-emerald-600 bg-emerald-600 text-white' : 'border-slate-200 bg-white text-slate-700'}`}><Wifi className="h-3.5 w-3.5" />{zh ? '線上競速' : 'Online 2P'}</button>
            {!onlineOpen ? (['easy', 'normal', 'hard'] as MastermindDifficulty[]).map((d) => (
              <button key={d} type="button" onClick={() => resetGame(d, mode)} className={`rounded-lg px-2 py-0.5 text-[11px] font-bold ${difficulty === d ? 'bg-amber-400 text-amber-950' : 'bg-slate-100 text-slate-600'}`}>
                {d === 'easy' ? (zh ? '簡' : 'E') : d === 'normal' ? (zh ? '普' : 'M') : zh ? '難' : 'H'}
              </button>
            )) : null}
          </div>
          {!onlineOpen ? (
            <div className="flex items-center gap-1.5 text-xs font-black text-slate-700">
              <span>{rows.length}/{cfg.maxTurns}</span>
              <span className="hidden items-center gap-0.5 text-amber-700 sm:inline-flex"><Trophy className="h-3.5 w-3.5 text-amber-500" />{records.wins}</span>
              <button type="button" onClick={handleHint} disabled={phase !== 'playing'} className="rounded-lg border border-amber-300 bg-amber-50 p-1 text-amber-900 disabled:opacity-40" aria-label={zh ? '提示' : 'Hint'}><Lightbulb className="h-3.5 w-3.5" /></button>
              <button type="button" onClick={() => resetGame()} className="rounded-lg border border-slate-300 bg-slate-50 p-1" aria-label={zh ? '重開' : 'Restart'}><RotateCcw className="h-3.5 w-3.5" /></button>
            </div>
          ) : null}
        </div>
        {offlineWarn ? <div className="mt-1 rounded-xl border border-amber-200 bg-amber-50 px-2 py-1 text-xs font-bold text-amber-900">{zh ? '離線模式下無法使用線上競速。' : 'Online Race requires internet.'}</div> : null}
      </section>

      {onlineOpen ? (
        <div className="min-h-0 flex-1 overflow-hidden">
          <Suspense fallback={<div className="rounded-2xl border bg-white p-8 text-center text-sm font-bold text-sky-700">{zh ? '載入線上競速中…' : 'Loading Online Race…'}</div>}>
            <MastermindOnlineView language={language} muted={muted} />
          </Suspense>
        </div>
      ) : phase === 'setup' ? (
        <div className="flex min-h-0 flex-1 flex-col items-center justify-center gap-3 rounded-3xl border-4 border-slate-700 bg-slate-800 p-4 text-white shadow-xl">
          <Lock className="h-8 w-8 text-amber-300" />
          <p className="text-center text-sm font-black">{zh ? `出題者請設定 ${cfg.pegs} 碼密碼（設定後交給對方猜）` : `Codemaker: set a ${cfg.pegs}-peg secret code`}</p>
          <div className="flex gap-2">
            {Array.from({ length: cfg.pegs }, (_, i) => {
              const v = setupCode[i];
              return (
                <div key={i} className="flex h-10 w-10 items-center justify-center rounded-full border-2 border-slate-400 text-base font-black text-white" style={{ backgroundColor: v !== undefined ? MASTERMIND_PEGS[v].fill : '#334155' }}>
                  {v !== undefined ? MASTERMIND_PEGS[v].symbol : '?'}
                </div>
              );
            })}
          </div>
          <div className="flex flex-wrap justify-center gap-1.5">
            {Array.from({ length: cfg.colors }, (_, c) => (
              <button key={c} type="button" onClick={() => addPeg(c)} className="flex h-10 w-10 items-center justify-center rounded-full border-2 border-white text-sm font-black text-white shadow" style={{ backgroundColor: MASTERMIND_PEGS[c].fill }}>
                {MASTERMIND_PEGS[c].symbol}
              </button>
            ))}
          </div>
          <div className="flex gap-2">
            <button type="button" onClick={() => setSetupCode((p) => p.slice(0, -1))} className="rounded-xl bg-slate-600 px-3 py-1.5 text-xs font-black">{zh ? '退回' : 'Back'}</button>
            <button type="button" disabled={setupCode.length !== cfg.pegs} onClick={() => { setSecret(setupCode); setPhase('playing'); }} className="rounded-xl border-2 border-emerald-300 bg-emerald-600 px-4 py-1.5 text-xs font-black disabled:opacity-40">{zh ? '鎖定並交給猜題者' : 'Lock & Hand Off'}</button>
          </div>
        </div>
      ) : (
        <div className="relative flex min-h-0 flex-1 flex-col gap-1.5 overflow-hidden">
          {/* Board Rows */}
          <div className="flex min-h-0 flex-1 flex-col justify-end gap-1 overflow-hidden rounded-2xl border-4 border-slate-700 bg-slate-800 p-2 shadow-xl">
            {Array.from({ length: cfg.maxTurns }, (_, i) => {
              const row = rows[i];
              const isCurrent = i === rows.length && phase === 'playing';
              return (
                <div key={i} className={`flex items-center justify-between gap-2 rounded-lg px-2 py-0.5 ${isCurrent ? 'bg-slate-700 ring-1 ring-amber-400' : 'bg-slate-900/50'}`}>
                  <span className="w-4 text-[10px] font-black text-slate-400">{i + 1}</span>
                  <div className="flex items-center gap-1.5">
                    {Array.from({ length: cfg.pegs }, (_, col) => {
                      const val = row ? row.guess[col] : isCurrent ? currentGuess[col] : undefined;
                      const pv = val !== undefined ? MASTERMIND_PEGS[val] : null;
                      return (
                        <span
                          key={col}
                          style={{ width: pegSize, height: pegSize, backgroundColor: pv ? pv.fill : '#1e293b', borderColor: pv ? pv.stroke : '#475569' }}
                          className="flex items-center justify-center rounded-full border-2 text-[11px] font-black text-white"
                        >
                          {pv ? pv.symbol : ''}
                        </span>
                      );
                    })}
                  </div>
                  <div className="flex w-16 flex-wrap items-center justify-end gap-0.5">
                    {row ? (
                      <>
                        {Array.from({ length: row.fb.blacks }, (_, k) => <span key={`b${k}`} className="h-2.5 w-2.5 rounded-full border border-white bg-slate-950" title="Exact" />)}
                        {Array.from({ length: row.fb.whites }, (_, k) => <span key={`w${k}`} className="h-2.5 w-2.5 rounded-full border border-slate-500 bg-white" title="Color" />)}
                      </>
                    ) : <span className="text-[9px] font-bold text-slate-600">—</span>}
                  </div>
                </div>
              );
            })}
          </div>

          {/* Color Palette + Actions */}
          <div className="flex shrink-0 flex-wrap items-center justify-center gap-1.5 rounded-2xl border border-slate-300 bg-white p-1.5 shadow-sm">
            {Array.from({ length: cfg.colors }, (_, c) => (
              <button
                key={c}
                type="button"
                data-testid={`mm-color-${c}`}
                disabled={phase !== 'playing'}
                onClick={() => addPeg(c)}
                className="flex h-9 w-9 items-center justify-center rounded-full border-2 border-slate-900/20 text-sm font-black text-white shadow disabled:opacity-40"
                style={{ backgroundColor: MASTERMIND_PEGS[c].fill }}
              >
                {MASTERMIND_PEGS[c].symbol}
              </button>
            ))}
            <button type="button" onClick={() => setCurrentGuess((p) => p.slice(0, -1))} disabled={currentGuess.length === 0 || phase !== 'playing'} className="flex h-9 items-center justify-center rounded-xl border-2 border-slate-300 bg-slate-100 px-2.5 text-slate-700 disabled:opacity-40" aria-label={zh ? '退回' : 'Backspace'}><Delete className="h-4 w-4" /></button>
            <button type="button" onClick={submitGuess} disabled={currentGuess.length !== cfg.pegs || phase !== 'playing'} data-testid="mm-submit" className="inline-flex h-9 items-center gap-1 rounded-xl border-2 border-emerald-700 bg-emerald-600 px-3 text-xs font-black text-white disabled:opacity-40"><Check className="h-4 w-4" />{zh ? '猜測' : 'Guess'}</button>
          </div>

          {(phase === 'won' || phase === 'lost') ? (
            <div className="pointer-events-none absolute inset-0 z-20 flex items-center justify-center p-3">
              <div className="pointer-events-auto flex flex-col items-center gap-2 rounded-2xl border-2 border-amber-300 bg-amber-50/95 px-5 py-3 shadow-xl">
                <div className="flex items-center gap-2 text-base font-black text-amber-950">
                  <Trophy className="h-5 w-5 text-amber-500" />
                  <span>{phase === 'won' ? (zh ? `破譯成功！第 ${rows.length} 回合` : `Cracked in ${rows.length}!`) : zh ? '次數用盡！正解如下：' : 'Out of turns! Secret:'}</span>
                </div>
                <div className="flex gap-1.5">
                  {secret.map((v, i) => (
                    <span key={i} className="flex h-7 w-7 items-center justify-center rounded-full border border-white text-xs font-black text-white" style={{ backgroundColor: MASTERMIND_PEGS[v].fill }}>
                      {MASTERMIND_PEGS[v].symbol}
                    </span>
                  ))}
                </div>
                <button type="button" onClick={() => resetGame()} className="rounded-xl border-2 border-slate-800 bg-slate-800 px-4 py-1 text-xs font-black text-white">{zh ? '再玩一局' : 'Play Again'}</button>
              </div>
            </div>
          ) : null}
        </div>
      )}
    </main>
  );
}
export default MastermindGame;

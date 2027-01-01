import { useCallback, useEffect, useRef, useState } from 'react';
import confetti from 'canvas-confetti';
import { onAuthStateChanged, type User } from 'firebase/auth';
import { Check, Copy, Delete, Flag, Plus, Timer, Trophy, Users, Wifi } from 'lucide-react';
import { playGameOver, playMatch, playMismatch, playSelect, playStageClear, unlockAudio } from '../../../platform/audio';
import { OnlineAuthCard } from '../../../platform/online/OnlineAuthCard';
import { auth } from '../../../platform/online/firebaseClient';
import {
  cancelWaitingRaceRoom,
  claimRaceTimeout,
  confirmRaceOutcome,
  createRaceRoom,
  fetchRaceMoves,
  fetchRacePlayers,
  joinRaceRoom,
  rejectRaceOutcome,
  resignRaceRoom,
  subscribeRacePlayers,
  subscribeRaceRoom,
  syncRaceMove,
  voidRaceTimeoutRoom,
  type RaceDifficulty,
  type RacePlayerDoc,
  type RaceRoomDoc,
} from '../../../platform/online/raceRoomService';
import { buildInviteUrl, isValidRoomCode, normalizeRoomCode, readRoomCodeFromUrl } from '../../../platform/online/roomCode';
import type { Language } from '../../../platform/types';
import {
  MASTERMIND_CONFIGS,
  MASTERMIND_PEGS,
  replayMastermindMoves,
  roundSecretForRace,
  scoreMastermindGuess,
  type MastermindFeedback,
} from '../engine/mastermind';

const RACE_DURATION_MS = 120_000;
const GUESS_THROTTLE_MS = 200;

export function MastermindOnlineView({ language, muted }: { language: Language; muted: boolean }) {
  const zh = language === 'zhTW';
  const [user, setUser] = useState<User | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [difficulty, setDifficulty] = useState<RaceDifficulty>('normal');
  const [joinCode, setJoinCode] = useState(() => readRoomCodeFromUrl() ?? '');
  const [activeRoomCode, setActiveRoomCode] = useState<string | null>(null);
  const [room, setRoom] = useState<RaceRoomDoc | null>(null);
  const [players, setPlayers] = useState<Record<string, RacePlayerDoc>>({});
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [remainingMs, setRemainingMs] = useState(RACE_DURATION_MS);
  const [pendingElapsedMs, setPendingElapsedMs] = useState(0);

  const [round, setRound] = useState(0);
  const [rows, setRows] = useState<Array<{ guess: number[]; fb: MastermindFeedback }>>([]);
  const [currentGuess, setCurrentGuess] = useState<number[]>([]);
  const [score, setScore] = useState(0);
  const [roundsSolved, setRoundsSolved] = useState(0);

  const moveIndexRef = useRef(0);
  const lastSentAtRef = useRef(0);
  const seededRoomRef = useRef<string | null>(null);
  const claimSentRef = useRef(false);
  const verifiedKeyRef = useRef<string | null>(null);
  const celebratedRef = useRef<string | null>(null);
  const syncChainRef = useRef<Promise<void>>(Promise.resolve());
  const syncHaltedRef = useRef(false);
  const submitLockRef = useRef(false);

  useEffect(() => onAuthStateChanged(auth, (u) => { setUser(u); setAuthLoading(false); }), []);

  useEffect(() => {
    if (!user || !activeRoomCode) return;
    const u1 = subscribeRaceRoom(activeRoomCode, (next) => {
      setRoom(next);
      if (!next) { setActiveRoomCode(null); setErrorMsg(zh ? '房間已關閉。' : 'Room closed.'); }
    }, (err) => setErrorMsg(err instanceof Error ? err.message : String(err)));
    const u2 = subscribeRacePlayers(activeRoomCode, setPlayers);
    return () => { u1(); u2(); };
  }, [activeRoomCode, user, zh]);

  useEffect(() => {
    if (!room || room.status !== 'playing') return;
    if (seededRoomRef.current === room.roomCode) return;
    seededRoomRef.current = room.roomCode;
    moveIndexRef.current = 0; lastSentAtRef.current = 0; claimSentRef.current = false;
    syncHaltedRef.current = false; submitLockRef.current = false;
    setRound(0); setRows([]); setCurrentGuess([]); setScore(0); setRoundsSolved(0);
  }, [room]);

  useEffect(() => {
    if (!room || room.status !== 'playing' || !room.startedAt) return;
    const startMs = room.startedAt.toMillis();
    const tick = () => setRemainingMs(Math.max(0, RACE_DURATION_MS - (Date.now() - startMs)));
    tick();
    const id = window.setInterval(tick, 250);
    return () => window.clearInterval(id);
  }, [room]);

  useEffect(() => {
    if (!room || room.status !== 'pending_outcome') { setPendingElapsedMs(0); return; }
    const startMs = room.updatedAt?.toMillis() ?? Date.now();
    const id = window.setInterval(() => setPendingElapsedMs(Math.max(0, Date.now() - startMs)), 1000);
    return () => window.clearInterval(id);
  }, [room]);

  useEffect(() => {
    if (!user || !room || room.status !== 'playing' || !room.startedAt || claimSentRef.current) return;
    if (remainingMs > 0) return;

    let cancelled = false;
    let retryId: number | null = null;
    const triggerClaim = async () => {
      if (cancelled || claimSentRef.current) return;
      claimSentRef.current = true;
      try {
        const latest = await fetchRacePlayers(room.roomCode);
        if (cancelled) return;
        const h = latest[room.hostId]?.score ?? 0;
        const g = latest[room.guestId]?.score ?? 0;
        const winnerId = h === g ? 'draw' : h > g ? room.hostId : room.guestId;
        await claimRaceTimeout(room.roomCode, user.uid, winnerId);
      } catch {
        if (cancelled) return;
        claimSentRef.current = false;
        retryId = window.setTimeout(() => { void triggerClaim(); }, 1500);
      }
    };

    if (room.hostId === user.uid) {
      void triggerClaim();
      return () => {
        cancelled = true;
        if (retryId !== null) window.clearTimeout(retryId);
      };
    }
    if (room.guestId === user.uid) {
      const elapsedMs = Date.now() - room.startedAt.toMillis();
      const delay = Math.max(0, RACE_DURATION_MS + 3000 - elapsedMs);
      const id = window.setTimeout(() => { void triggerClaim(); }, delay);
      return () => {
        cancelled = true;
        window.clearTimeout(id);
        if (retryId !== null) window.clearTimeout(retryId);
      };
    }
  }, [remainingMs, room, user]);

  const verifyPending = useCallback(async (target: RaceRoomDoc, attempt: number = 0) => {
    if (!user || target.status !== 'pending_outcome' || target.pendingClaimBy === user.uid) return;
    try {
      const [pm, allMoves] = await Promise.all([fetchRacePlayers(target.roomCode), fetchRaceMoves(target.roomCode)]);
      const hDoc = pm[target.hostId];
      const gDoc = pm[target.guestId];
      const expectedTotal = (hDoc?.moves ?? 0) + (gDoc?.moves ?? 0);
      const hStats = replayMastermindMoves(target.seed, target.difficulty, allMoves, target.hostId);
      const gStats = replayMastermindMoves(target.seed, target.difficulty, allMoves, target.guestId);
      const ok =
        allMoves.length >= expectedTotal &&
        hStats.valid && gStats.valid &&
        hStats.moves === (hDoc?.moves ?? 0) && gStats.moves === (gDoc?.moves ?? 0) &&
        hStats.score === (hDoc?.score ?? 0) && gStats.score === (gDoc?.score ?? 0);
      if (!ok && attempt === 0) { window.setTimeout(() => { void verifyPending(target, 1); }, 900); return; }
      const expected = hStats.score === gStats.score ? 'draw' : hStats.score > gStats.score ? target.hostId : target.guestId;
      if (ok && expected === target.pendingWinner) await confirmRaceOutcome(target.roomCode, expected);
      else await rejectRaceOutcome(target.roomCode);
    } catch {
      if (attempt === 0) window.setTimeout(() => { void verifyPending(target, 1); }, 900);
      else verifiedKeyRef.current = null;
    }
  }, [user]);

  useEffect(() => {
    if (!user || !room || room.status !== 'pending_outcome' || room.pendingClaimBy === user.uid) return;
    if (verifiedKeyRef.current === room.roomCode) return;
    verifiedKeyRef.current = room.roomCode;
    void verifyPending(room, 0);
  }, [room, user, verifyPending]);

  useEffect(() => {
    if (!user || !room || room.status !== 'completed') return;
    if (celebratedRef.current === room.roomCode) return;
    celebratedRef.current = room.roomCode;
    if (room.winnerId === user.uid) {
      playStageClear(muted);
      try { void confetti({ particleCount: 80, spread: 70, origin: { y: 0.6 } }); } catch {}
    } else if (room.winnerId !== 'draw' && room.winnerId !== 'void') playGameOver(muted);
  }, [muted, room, user]);

  const cfg = MASTERMIND_CONFIGS[room?.difficulty ?? difficulty];

  const handleSubmit = async () => {
    if (submitLockRef.current || syncHaltedRef.current) return;
    if (!user || !room || room.status !== 'playing' || currentGuess.length !== cfg.pegs) return;
    if (moveIndexRef.current >= 300 || remainingMs <= 0) return;
    submitLockRef.current = true;
    unlockAudio();

    const secret = roundSecretForRace(room.seed, room.difficulty, round);
    const fb = scoreMastermindGuess(secret, currentGuess);
    const payload = currentGuess.join('');
    const turnsUsed = rows.length + 1;
    let nextScore = score;
    let nextSolved = roundsSolved;

    if (fb.blacks === cfg.pegs) {
      nextSolved += 1;
      nextScore += 1000 + (cfg.maxTurns - turnsUsed) * 120;
      setRound((r) => r + 1);
      setRows([]);
      playStageClear(muted);
    } else if (turnsUsed >= cfg.maxTurns) {
      setRound((r) => r + 1);
      setRows([]);
      playGameOver(muted);
    } else {
      nextScore += fb.blacks * 25 + fb.whites * 10;
      setRows((prev) => [...prev, { guess: currentGuess, fb }]);
      if (fb.blacks > 0) playMatch(fb.blacks, muted); else playMismatch(muted);
    }

    setCurrentGuess([]);
    setScore(nextScore);
    setRoundsSolved(nextSolved);
    submitLockRef.current = false;
    const roomCode = room.roomCode;
    const uid = user.uid;
    const maxCombo = Math.min(50, nextSolved);
    const startedAtMs = room.startedAt?.toMillis() ?? 0;
    syncChainRef.current = syncChainRef.current.then(async () => {
      if (syncHaltedRef.current || seededRoomRef.current !== roomCode || moveIndexRef.current >= 300) return;
      const baseRef = Math.max(lastSentAtRef.current, startedAtMs);
      const elapsed = Date.now() - baseRef;
      const waitMs = Math.max(0, GUESS_THROTTLE_MS - elapsed);
      if (waitMs > 0) await new Promise((r) => window.setTimeout(r, waitMs));
      if (syncHaltedRef.current || seededRoomRef.current !== roomCode) return;
      const nextIdx = moveIndexRef.current + 1;
      for (let attempt = 0; attempt < 2; attempt++) {
        try {
          await syncRaceMove(roomCode, uid, { score: nextScore, moves: nextIdx, maxCombo }, { moveIndex: nextIdx, payload });
          moveIndexRef.current = nextIdx;
          return;
        } catch (err) {
          if (attempt === 0) {
            await new Promise((r) => window.setTimeout(r, 220));
          } else {
            syncHaltedRef.current = true;
            throw err;
          }
        } finally {
          lastSentAtRef.current = Date.now();
        }
      }
    }).catch((err) => { setErrorMsg(err instanceof Error ? err.message : String(err)); });
  };

  const handleCreate = async () => {
    if (!user) return;
    setBusy(true); setErrorMsg(null);
    try {
      const code = await createRaceRoom(user, 'mastermind', difficulty);
      setActiveRoomCode(code); setJoinCode(code);
    } catch (err) { setErrorMsg(err instanceof Error ? err.message : String(err)); }
    finally { setBusy(false); }
  };

  const handleJoin = async () => {
    if (!user) return;
    const norm = normalizeRoomCode(joinCode);
    if (!isValidRoomCode(norm)) { setErrorMsg(zh ? '請輸入 6 碼房號。' : 'Invalid code.'); return; }
    setBusy(true); setErrorMsg(null);
    try {
      const res = await joinRaceRoom(user, norm, 'mastermind');
      if (!res.ok || !res.roomCode) setErrorMsg(zh ? '無法加入房間。' : 'Could not join.');
      else setActiveRoomCode(res.roomCode);
    } catch (err) { setErrorMsg(err instanceof Error ? err.message : String(err)); }
    finally { setBusy(false); }
  };

  const leaveRoom = async () => {
    if (room && user && room.status === 'waiting' && room.hostId === user.uid) {
      try { await cancelWaitingRaceRoom(room.roomCode, user.uid); } catch {}
    }
    setActiveRoomCode(null); setRoom(null); seededRoomRef.current = null; verifiedKeyRef.current = null;
  };

  const oppUid = room && user ? (room.hostId === user.uid ? room.guestId : room.hostId) : '';
  const oppScore = oppUid ? (players[oppUid]?.score ?? 0) : 0;

  return (
    <div className="flex h-full min-h-0 flex-col gap-1.5 overflow-hidden">
      <div className="shrink-0"><OnlineAuthCard language={language} user={user} authLoading={authLoading} compact /></div>
      {errorMsg ? <div className="shrink-0 rounded-xl border border-rose-200 bg-rose-50 px-3 py-1 text-xs font-bold text-rose-700">{errorMsg}</div> : null}

      {user && !activeRoomCode ? (
        <div className="grid shrink-0 gap-2 sm:grid-cols-2">
          <section className="flex flex-col gap-2 rounded-2xl border-2 border-slate-300 bg-white p-3 shadow-sm">
            <div className="flex items-center gap-2 text-slate-800"><Plus className="h-4 w-4" /><h3 className="text-sm font-black">{zh ? '建立珠璣妙算競速' : 'Create Mastermind Race'}</h3></div>
            <p className="text-[11px] font-semibold text-slate-500">{zh ? '120 秒同種子休閒親友賽（密碼種子公開於房間內）' : '120s seeded casual friend race (room seed visible in client).'}</p>
            <div className="flex gap-1.5">
              {(['easy', 'normal', 'hard'] as RaceDifficulty[]).map((d) => (
                <button key={d} type="button" onClick={() => setDifficulty(d)} className={`rounded-lg px-2.5 py-1 text-xs font-bold ${difficulty === d ? 'bg-slate-800 text-white' : 'bg-slate-100 text-slate-700'}`}>
                  {d === 'easy' ? (zh ? '簡' : 'E') : d === 'normal' ? (zh ? '普' : 'M') : zh ? '難' : 'H'}
                </button>
              ))}
            </div>
            <button type="button" disabled={busy} onClick={() => { void handleCreate(); }} className="mt-auto inline-flex items-center justify-center gap-1 rounded-xl border-2 border-slate-900 bg-slate-800 px-3 py-2 text-xs font-black text-white disabled:opacity-50"><Wifi className="h-4 w-4" />{zh ? '開房競速' : 'Create Race'}</button>
          </section>
          <section className="flex flex-col gap-2 rounded-2xl border-2 border-emerald-200 bg-white p-3 shadow-sm">
            <div className="flex items-center gap-2 text-emerald-800"><Users className="h-4 w-4" /><h3 className="text-sm font-black">{zh ? '輸入房號加入' : 'Join by Code'}</h3></div>
            <input type="text" value={joinCode} onChange={(e) => setJoinCode(normalizeRoomCode(e.target.value))} placeholder="AB3K9Q" maxLength={6} className="w-full rounded-xl border-2 border-slate-200 bg-slate-50 px-3 py-1.5 text-center font-mono text-xl font-black tracking-[0.3em] uppercase" />
            <button type="button" disabled={busy || joinCode.length !== 6} onClick={() => { void handleJoin(); }} className="mt-auto inline-flex items-center justify-center gap-1 rounded-xl border-2 border-emerald-700 bg-emerald-500 px-3 py-2 text-xs font-black text-white disabled:opacity-50"><Users className="h-4 w-4" />{zh ? '加入競速' : 'Join Race'}</button>
          </section>
        </div>
      ) : null}

      {user && room?.status === 'waiting' ? (
        <section className="flex shrink-0 flex-col items-center gap-3 rounded-2xl border-2 border-slate-300 bg-white p-5 text-center shadow-sm">
          <div className="font-mono text-4xl font-black tracking-[0.35em] text-slate-800">{room.roomCode}</div>
          <div className="flex gap-2">
            <button type="button" onClick={() => { void navigator.clipboard.writeText(buildInviteUrl('/games/mastermind', room.roomCode)).then(() => { setCopied(true); window.setTimeout(() => setCopied(false), 1800); }); }} className="inline-flex items-center gap-1 rounded-xl bg-sky-600 px-3.5 py-2 text-xs font-extrabold text-white">{copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}{copied ? (zh ? '已複製！' : 'Copied!') : zh ? '複製連結' : 'Copy Link'}</button>
            <button type="button" onClick={() => { void leaveRoom(); }} className="rounded-xl bg-slate-100 px-3.5 py-2 text-xs font-extrabold text-slate-700">{zh ? '取消' : 'Cancel'}</button>
          </div>
        </section>
      ) : null}

      {user && room && room.status !== 'waiting' ? (
        <div className="relative flex min-h-0 flex-1 flex-col gap-1.5 overflow-hidden">
          <section className="flex shrink-0 flex-wrap items-center justify-between gap-1.5 rounded-xl border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-black">
            <span className="inline-flex items-center gap-1"><Timer className="h-3.5 w-3.5" />{Math.ceil(remainingMs / 1000)}s</span>
            <span className="text-sky-700">{zh ? `我 ${score} (#${round + 1})` : `Me ${score} (#${round + 1})`}</span>
            <span className="text-rose-600">{zh ? `對手 ${oppScore}` : `Opp ${oppScore}`}</span>
            <div className="flex gap-1">
              {room.status === 'playing' ? <button type="button" onClick={() => { void resignRaceRoom(user, room); }} className="inline-flex items-center gap-1 rounded-lg bg-rose-50 px-2 py-0.5 text-rose-700"><Flag className="h-3 w-3" />{zh ? '棄權' : 'Resign'}</button> : null}
              {room.status === 'pending_outcome' && pendingElapsedMs > 15000 ? <button type="button" onClick={() => { void voidRaceTimeoutRoom(room.roomCode); }} className="rounded-lg bg-amber-100 px-2 py-0.5 text-amber-900">{zh ? '作廢逾時' : 'Void'}</button> : null}
              <button type="button" onClick={() => { void leaveRoom(); }} className="rounded-lg bg-slate-100 px-2 py-0.5 text-slate-700">{zh ? '離開' : 'Leave'}</button>
            </div>
          </section>

          <div className="flex min-h-0 flex-1 flex-col justify-end gap-1 overflow-hidden rounded-2xl border-4 border-slate-700 bg-slate-800 p-2">
            {Array.from({ length: cfg.maxTurns }, (_, i) => {
              const row = rows[i];
              const isCur = i === rows.length && room.status === 'playing';
              return (
                <div key={i} className={`flex items-center justify-between gap-2 rounded-lg px-2 py-0.5 ${isCur ? 'bg-slate-700 ring-1 ring-amber-400' : 'bg-slate-900/50'}`}>
                  <span className="w-4 text-[10px] font-black text-slate-400">{i + 1}</span>
                  <div className="flex gap-1">
                    {Array.from({ length: cfg.pegs }, (_, col) => {
                      const val = row ? row.guess[col] : isCur ? currentGuess[col] : undefined;
                      const pv = val !== undefined ? MASTERMIND_PEGS[val] : null;
                      return <span key={col} className="flex h-6 w-6 items-center justify-center rounded-full border text-[10px] font-black text-white" style={{ backgroundColor: pv ? pv.fill : '#1e293b', borderColor: pv ? pv.stroke : '#475569' }}>{pv ? pv.symbol : ''}</span>;
                    })}
                  </div>
                  <div className="flex w-14 flex-wrap justify-end gap-0.5">
                    {row ? (
                      <>
                        {Array.from({ length: row.fb.blacks }, (_, k) => <span key={`b${k}`} className="h-2 w-2 rounded-full border border-white bg-slate-950" />)}
                        {Array.from({ length: row.fb.whites }, (_, k) => <span key={`w${k}`} className="h-2 w-2 rounded-full border border-slate-500 bg-white" />)}
                      </>
                    ) : null}
                  </div>
                </div>
              );
            })}
          </div>

          <div className="flex shrink-0 flex-wrap items-center justify-center gap-1 rounded-2xl border border-slate-300 bg-white p-1.5">
            {Array.from({ length: cfg.colors }, (_, c) => (
              <button key={c} type="button" onClick={() => { if (currentGuess.length < cfg.pegs && (cfg.allowDuplicates || !currentGuess.includes(c))) { playSelect(muted); setCurrentGuess((p) => [...p, c]); } }} className="flex h-8 w-8 items-center justify-center rounded-full border border-slate-900/20 text-xs font-black text-white" style={{ backgroundColor: MASTERMIND_PEGS[c].fill }}>
                {MASTERMIND_PEGS[c].symbol}
              </button>
            ))}
            <button type="button" onClick={() => setCurrentGuess((p) => p.slice(0, -1))} className="flex h-8 items-center justify-center rounded-lg border border-slate-300 bg-slate-100 px-2"><Delete className="h-3.5 w-3.5" /></button>
            <button type="button" disabled={currentGuess.length !== cfg.pegs || room.status !== 'playing'} onClick={() => { void handleSubmit(); }} className="inline-flex h-8 items-center gap-1 rounded-lg border-2 border-emerald-700 bg-emerald-600 px-2.5 text-xs font-black text-white disabled:opacity-40"><Check className="h-3.5 w-3.5" />{zh ? '猜' : 'Go'}</button>
          </div>

          {room.status === 'completed' ? (
            <div className="pointer-events-none absolute inset-0 z-20 flex items-center justify-center p-3">
              <div className="pointer-events-auto flex flex-wrap items-center gap-2 rounded-2xl border-2 border-amber-300 bg-amber-50/95 px-4 py-3 text-sm font-black shadow-xl">
                <Trophy className="h-5 w-5 text-amber-500" />
                <span>{room.winnerId === 'void' ? (zh ? '作廢' : 'Voided') : room.winnerId === 'draw' ? (zh ? '平手！' : 'Draw!') : room.winnerId === user.uid ? (zh ? '恭喜獲勝！' : 'You Won!') : zh ? '對手獲勝' : 'Opponent Won'}</span>
                <button type="button" onClick={() => { void leaveRoom(); }} className="rounded-xl bg-slate-800 px-3 py-1 text-xs text-white">{zh ? '回大廳' : 'Lobby'}</button>
              </div>
            </div>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
export default MastermindOnlineView;

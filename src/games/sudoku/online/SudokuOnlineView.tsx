import { useCallback, useEffect, useRef, useState } from 'react';
import confetti from 'canvas-confetti';
import { onAuthStateChanged, type User } from 'firebase/auth';
import { Check, Copy, Eraser, Flag, Trophy, Users, Wifi } from 'lucide-react';
import { playGameOver, playMatch, playMismatch, playSelect, playStageClear, unlockAudio } from '../../../platform/audio';
import { useContainerSize } from '../../../platform/layout/useContainerSize';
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
  type RaceMoveDoc,
  type RacePlayerDoc,
  type RaceRoomDoc,
} from '../../../platform/online/raceRoomService';
import { buildInviteUrl, clearRoomCodeFromUrl, normalizeRoomCode, readRoomCodeFromUrl } from '../../../platform/online/roomCode';
import { createSeededRng } from '../../../platform/rng';
import type { Language } from '../../../platform/types';
import { cloneSudokuGrid, generateSudokuPuzzle, isSudokuSolved, type SudokuGrid } from '../engine/sudoku';

const RACE_DURATION_MS = 120_000;
const MOVE_THROTTLE_MS = 200;

export function replaySudokuRaceMoves(
  seed: number,
  difficulty: RaceDifficulty,
  allMoves: RaceMoveDoc[],
  uid: string,
): { valid: boolean; score: number; moves: number } {
  const mine = allMoves.filter((m) => m.uid === uid).sort((a, b) => a.moveIndex - b.moveIndex);
  const { puzzle, solution } = generateSudokuPuzzle(difficulty, createSeededRng(seed));
  const grid = cloneSudokuGrid(puzzle);
  const awarded = new Set<string>();
  let score = 0;
  let solvedBonus = false;
  for (let i = 0; i < mine.length; i++) {
    if (mine[i].moveIndex !== i + 1) return { valid: false, score: 0, moves: 0 };
    const parts = mine[i].payload.split(',');
    if (parts.length !== 3) return { valid: false, score: 0, moves: 0 };
    const r = Number(parts[0]);
    const c = Number(parts[1]);
    const d = Number(parts[2]);
    if (!Number.isInteger(r) || !Number.isInteger(c) || !Number.isInteger(d)) return { valid: false, score: 0, moves: 0 };
    if (r < 0 || r > 8 || c < 0 || c > 8 || d < 0 || d > 9) return { valid: false, score: 0, moves: 0 };
    if (puzzle[r][c] !== 0) return { valid: false, score: 0, moves: 0 };
    grid[r][c] = d;
    const key = `${r},${c}`;
    if (d !== 0 && d === solution[r][c] && !awarded.has(key)) {
      awarded.add(key);
      score += 100;
    }
    if (!solvedBonus && isSudokuSolved(grid, solution)) {
      solvedBonus = true;
      score += 1500;
    }
  }
  return { valid: true, score, moves: mine.length };
}

export function SudokuOnlineView({ language, muted }: { language: Language; muted: boolean }) {
  const zh = language === 'zhTW';
  const [user, setUser] = useState<User | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [difficulty, setDifficulty] = useState<RaceDifficulty>('easy');
  const [joinCode, setJoinCode] = useState(() => readRoomCodeFromUrl() ?? '');
  const [activeRoomCode, setActiveRoomCode] = useState<string | null>(null);
  const [room, setRoom] = useState<RaceRoomDoc | null>(null);
  const [players, setPlayers] = useState<Record<string, RacePlayerDoc>>({});
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [remainingMs, setRemainingMs] = useState(RACE_DURATION_MS);
  const [pendingElapsedMs, setPendingElapsedMs] = useState(0);

  const [puzzle, setPuzzle] = useState<SudokuGrid | null>(null);
  const [solution, setSolution] = useState<SudokuGrid | null>(null);
  const [grid, setGrid] = useState<SudokuGrid | null>(null);
  const [selected, setSelected] = useState<{ r: number; c: number } | null>(null);
  const [score, setScore] = useState(0);

  const awardedRef = useRef<Set<string>>(new Set());
  const solvedBonusRef = useRef(false);
  const moveIndexRef = useRef(0);
  const lastSentAtRef = useRef(0);
  const seededRoomRef = useRef<string | null>(null);
  const claimSentRef = useRef(false);
  const verifiedKeyRef = useRef<string | null>(null);
  const celebratedRef = useRef<string | null>(null);
  const syncChainRef = useRef<Promise<void>>(Promise.resolve());
  const syncHaltedRef = useRef(false);
  const remainingMsRef = useRef(RACE_DURATION_MS);

  const { ref: boardAreaRef, size: boardAreaSize } = useContainerSize<HTMLDivElement>(320, 320);
  const boardPx = Math.max(210, Math.min(380, boardAreaSize.width - 12, boardAreaSize.height - 12));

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
    const gen = generateSudokuPuzzle(room.difficulty, createSeededRng(room.seed));
    setPuzzle(gen.puzzle);
    setSolution(gen.solution);
    setGrid(cloneSudokuGrid(gen.puzzle));
    setSelected(null);
    setScore(0);
    awardedRef.current = new Set();
    solvedBonusRef.current = false;
    moveIndexRef.current = 0;
    lastSentAtRef.current = 0;
    claimSentRef.current = false;
    syncHaltedRef.current = false;
  }, [room]);

  useEffect(() => {
    if (!room || room.status !== 'playing' || !room.startedAt) return;
    const startMs = room.startedAt.toMillis();
    const tick = () => {
      const rem = Math.max(0, RACE_DURATION_MS - (Date.now() - startMs));
      remainingMsRef.current = rem;
      setRemainingMs(rem);
    };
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
      return () => { cancelled = true; if (retryId !== null) window.clearTimeout(retryId); };
    }
    if (room.guestId === user.uid) {
      const elapsedMs = Date.now() - room.startedAt.toMillis();
      const delay = Math.max(0, RACE_DURATION_MS + 3000 - elapsedMs);
      const id = window.setTimeout(() => { void triggerClaim(); }, delay);
      return () => { cancelled = true; window.clearTimeout(id); if (retryId !== null) window.clearTimeout(retryId); };
    }
  }, [remainingMs, room, user]);

  const verifyPending = useCallback(async (target: RaceRoomDoc, attempt: number = 0) => {
    if (!user || target.status !== 'pending_outcome' || target.pendingClaimBy === user.uid) return;
    try {
      const [pm, allMoves] = await Promise.all([fetchRacePlayers(target.roomCode), fetchRaceMoves(target.roomCode)]);
      const hDoc = pm[target.hostId];
      const gDoc = pm[target.guestId];
      const expectedTotal = (hDoc?.moves ?? 0) + (gDoc?.moves ?? 0);
      const hStats = replaySudokuRaceMoves(target.seed, target.difficulty, allMoves, target.hostId);
      const gStats = replaySudokuRaceMoves(target.seed, target.difficulty, allMoves, target.guestId);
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

  const placeDigit = (digit: number) => {
    if (!user || !room || room.status !== 'playing' || !puzzle || !solution || !grid || !selected) return;
    if (syncHaltedRef.current || moveIndexRef.current >= 300 || remainingMs <= 0) return;
    const { r, c } = selected;
    if (puzzle[r][c] !== 0) return;
    unlockAudio();

    const nextGrid = cloneSudokuGrid(grid);
    nextGrid[r][c] = digit;
    setGrid(nextGrid);

    const key = `${r},${c}`;
    let nextScore = score;
    if (digit !== 0 && digit === solution[r][c]) {
      if (!awardedRef.current.has(key)) {
        awardedRef.current.add(key);
        nextScore += 100;
      }
      playMatch(2, muted);
    } else if (digit !== 0) {
      playMismatch(muted);
    } else {
      playSelect(muted);
    }
    if (!solvedBonusRef.current && isSudokuSolved(nextGrid, solution)) {
      solvedBonusRef.current = true;
      nextScore += 1500;
      playStageClear(muted);
    }
    setScore(nextScore);

    const roomCode = room.roomCode;
    const uid = user.uid;
    const payload = `${r},${c},${digit}`;
    const startedAtMs = room.startedAt?.toMillis() ?? 0;
    syncChainRef.current = syncChainRef.current.then(async () => {
      if (syncHaltedRef.current || seededRoomRef.current !== roomCode || remainingMsRef.current <= 0 || moveIndexRef.current >= 300) return;
      const elapsed = Date.now() - Math.max(lastSentAtRef.current, startedAtMs);
      const waitMs = Math.max(0, MOVE_THROTTLE_MS - elapsed);
      if (waitMs > 0) await new Promise((res) => window.setTimeout(res, waitMs));
      if (syncHaltedRef.current || seededRoomRef.current !== roomCode) return;
      const nextIdx = moveIndexRef.current + 1;
      for (let attempt = 0; attempt < 2; attempt++) {
        try {
          await syncRaceMove(roomCode, uid, { score: nextScore, moves: nextIdx, maxCombo: 0 }, { moveIndex: nextIdx, payload });
          moveIndexRef.current = nextIdx;
          return;
        } catch (err) {
          if (attempt === 0) await new Promise((res) => window.setTimeout(res, 220));
          else { syncHaltedRef.current = true; throw err; }
        } finally {
          lastSentAtRef.current = Date.now();
        }
      }
    }).catch((err) => setErrorMsg(err instanceof Error ? err.message : String(err)));
  };

  const handleCreate = async () => {
    if (!user) return;
    setBusy(true); setErrorMsg(null);
    try {
      const code = await createRaceRoom(user, 'sudoku', difficulty);
      setActiveRoomCode(code); setJoinCode(code);
    } catch (err) { setErrorMsg(err instanceof Error ? err.message : String(err)); }
    finally { setBusy(false); }
  };

  const handleJoin = async () => {
    if (!user) return;
    const code = normalizeRoomCode(joinCode);
    if (code.length !== 6) return;
    setBusy(true); setErrorMsg(null);
    try {
      await joinRaceRoom(user, code, 'sudoku');
      setActiveRoomCode(code);
    } catch (err) { setErrorMsg(err instanceof Error ? err.message : String(err)); }
    finally { setBusy(false); }
  };

  const leaveRoom = async () => {
    if (room && user && room.status === 'waiting' && room.hostId === user.uid) {
      try { await cancelWaitingRaceRoom(room.roomCode, user.uid); } catch {}
    }
    setActiveRoomCode(null); setRoom(null); setPlayers({});
    seededRoomRef.current = null; clearRoomCodeFromUrl();
  };

  if (authLoading) return <div className="rounded-2xl border bg-white p-6 text-center text-sm font-bold text-indigo-700">{zh ? '檢查登入中…' : 'Checking auth…'}</div>;
  if (!user) return <OnlineAuthCard language={language} user={user} authLoading={authLoading} />;

  const oppId = room ? (room.hostId === user.uid ? room.guestId : room.hostId) : '';
  const oppScore = oppId ? (players[oppId]?.score ?? 0) : 0;

  return (
    <div className="flex h-full min-h-0 flex-col gap-1.5 overflow-hidden">
      {errorMsg ? <div className="shrink-0 rounded-xl border border-rose-200 bg-rose-50 px-3 py-1 text-xs font-bold text-rose-700">{errorMsg}</div> : null}

      {!room ? (
        <div className="grid gap-3 rounded-2xl border border-indigo-200 bg-white p-4 shadow-sm sm:grid-cols-2">
          <div className="flex flex-col gap-2">
            <h3 className="text-sm font-black text-slate-900">{zh ? '建立數獨 120 秒同種子競速' : 'Create 120s Sudoku Race'}</h3>
            <p className="text-xs text-slate-500">{zh ? '雙方解完全相同的唯一解數獨，每填對一格 +100 分，完賽 +1500 分！（親友休閒賽）' : 'Identical unique-solution puzzle! +100 per correct cell, +1500 solve bonus (casual play).'}</p>
            <div className="flex gap-1.5">
              {(['easy', 'normal', 'hard'] as RaceDifficulty[]).map((d) => (
                <button key={d} type="button" onClick={() => setDifficulty(d)} className={`flex-1 rounded-lg py-1 text-xs font-extrabold ${difficulty === d ? 'bg-indigo-600 text-white' : 'bg-slate-100 text-slate-600'}`}>
                  {d === 'easy' ? (zh ? '簡單' : 'Easy') : d === 'normal' ? (zh ? '普通' : 'Normal') : zh ? '困難' : 'Hard'}
                </button>
              ))}
            </div>
            <button type="button" disabled={busy} onClick={() => { void handleCreate(); }} className="mt-auto inline-flex items-center justify-center gap-1 rounded-xl border-2 border-indigo-800 bg-indigo-600 px-3 py-2 text-xs font-black text-white disabled:opacity-50"><Wifi className="h-4 w-4" />{zh ? '開房競速' : 'Create Race'}</button>
          </div>
          <div className="flex flex-col gap-2 border-t pt-3 sm:border-l sm:border-t-0 sm:pl-3 sm:pt-0">
            <h3 className="text-sm font-black text-slate-900">{zh ? '加入好友房號' : 'Join Room'}</h3>
            <input value={joinCode} onChange={(e) => setJoinCode(normalizeRoomCode(e.target.value))} maxLength={6} placeholder="ABC234" className="rounded-xl border-2 border-slate-200 px-3 py-1.5 text-center font-mono text-base font-black tracking-widest uppercase" />
            <button type="button" disabled={busy || joinCode.length !== 6} onClick={() => { void handleJoin(); }} className="mt-auto inline-flex items-center justify-center gap-1 rounded-xl border-2 border-emerald-700 bg-emerald-500 px-3 py-2 text-xs font-black text-white disabled:opacity-50"><Users className="h-4 w-4" />{zh ? '加入競速' : 'Join Race'}</button>
          </div>
        </div>
      ) : room.status === 'waiting' ? (
        <div className="flex flex-col items-center gap-3 rounded-2xl border border-indigo-200 bg-white p-5 text-center shadow-sm">
          <div className="text-xs font-bold text-slate-500">{zh ? '等待對手加入數獨競速…' : 'Waiting for opponent…'}</div>
          <div className="rounded-2xl bg-indigo-50 px-5 py-2 font-mono text-2xl font-black tracking-[0.25em] text-indigo-900 ring-2 ring-indigo-200">{room.roomCode}</div>
          <div className="flex gap-2">
            <button type="button" onClick={() => { void navigator.clipboard.writeText(buildInviteUrl('/games/sudoku', room.roomCode)).then(() => { setCopied(true); window.setTimeout(() => setCopied(false), 1800); }); }} className="inline-flex items-center gap-1 rounded-xl bg-indigo-600 px-3.5 py-2 text-xs font-extrabold text-white">{copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}{copied ? (zh ? '已複製！' : 'Copied!') : zh ? '複製連結' : 'Copy Link'}</button>
            <button type="button" onClick={() => { void leaveRoom(); }} className="rounded-xl bg-slate-100 px-3.5 py-2 text-xs font-extrabold text-slate-700">{zh ? '取消' : 'Cancel'}</button>
          </div>
        </div>
      ) : (
        <>
          <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 rounded-2xl border border-indigo-200 bg-white px-3 py-1.5 text-xs font-black">
            <div className="flex items-center gap-3">
              <span className="text-indigo-700">{zh ? '我' : 'You'}: {score}</span>
              <span className="text-rose-600">{zh ? '對手' : 'Opp'}: {oppScore}</span>
              <span className="rounded-lg bg-slate-100 px-2 py-0.5 tabular-nums text-slate-800">{Math.ceil(remainingMs / 1000)}s</span>
            </div>
            <div className="flex items-center gap-1.5">
              {room.status === 'playing' ? <button type="button" onClick={() => { void resignRaceRoom(user, room); }} className="inline-flex items-center gap-1 rounded-lg bg-rose-50 px-2 py-0.5 text-rose-700"><Flag className="h-3 w-3" />{zh ? '棄權' : 'Resign'}</button> : null}
              {room.status === 'pending_outcome' && pendingElapsedMs > 15000 ? <button type="button" onClick={() => { void voidRaceTimeoutRoom(room.roomCode); }} className="rounded-lg bg-amber-100 px-2 py-0.5 text-amber-900">{zh ? '作廢逾時' : 'Void'}</button> : null}
              <button type="button" onClick={() => { void leaveRoom(); }} className="rounded-lg bg-slate-100 px-2 py-0.5 text-slate-700">{zh ? '離開' : 'Leave'}</button>
            </div>
          </div>

          <div ref={boardAreaRef} className="relative flex min-h-0 flex-1 items-center justify-center overflow-hidden">
            {grid && puzzle && solution ? (
              <div
                className="grid grid-cols-9 overflow-hidden rounded-xl border-2 border-slate-800 bg-white shadow-lg"
                style={{ width: boardPx, height: boardPx }}
              >
                {grid.map((row, r) =>
                  row.map((val, c) => {
                    const given = puzzle[r][c] !== 0;
                    const isSel = selected?.r === r && selected?.c === c;
                    const isWrong = !given && val !== 0 && val !== solution[r][c];
                    return (
                      <button
                        key={`${r}-${c}`}
                        type="button"
                        disabled={room.status !== 'playing'}
                        onClick={() => setSelected({ r, c })}
                        className={[
                          'flex items-center justify-center text-sm font-black transition sm:text-base',
                          c % 3 === 2 && c < 8 ? 'border-r-2 border-r-slate-800' : 'border-r border-r-slate-200',
                          r % 3 === 2 && r < 8 ? 'border-b-2 border-b-slate-800' : 'border-b border-b-slate-200',
                          isSel ? 'bg-indigo-200 text-indigo-950' : isWrong ? 'bg-rose-100 text-rose-700' : given ? 'bg-slate-100 text-slate-900' : 'bg-white text-indigo-700',
                        ].join(' ')}
                      >
                        {val || ''}
                      </button>
                    );
                  }),
                )}
              </div>
            ) : null}

            {room.status === 'completed' ? (
              <div className="pointer-events-none absolute inset-0 z-20 flex items-center justify-center p-2">
                <div className="pointer-events-auto flex items-center gap-3 rounded-2xl border-2 border-amber-300 bg-amber-50/95 px-4 py-2.5 text-sm font-black text-amber-950 shadow-xl">
                  <Trophy className="h-5 w-5 text-amber-500" />
                  <span>{room.winnerId === 'void' ? (zh ? '作廢' : 'Voided') : room.winnerId === 'draw' ? (zh ? '平手！' : 'Draw!') : room.winnerId === user.uid ? (zh ? '恭喜獲勝！' : 'You Won!') : zh ? '對手獲勝' : 'Opponent Won'}</span>
                  <button type="button" onClick={() => { void leaveRoom(); }} className="rounded-xl bg-indigo-600 px-3 py-1 text-xs text-white">{zh ? '回大廳' : 'Lobby'}</button>
                </div>
              </div>
            ) : null}
          </div>

          <div className="flex shrink-0 flex-wrap items-center justify-center gap-1 rounded-2xl border border-indigo-200 bg-white p-1.5">
            {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((d) => (
              <button
                key={d}
                type="button"
                disabled={!selected || room.status !== 'playing'}
                onClick={() => placeDigit(d)}
                className="flex h-8 w-8 items-center justify-center rounded-lg border border-indigo-200 bg-indigo-50 text-sm font-black text-indigo-900 hover:bg-indigo-100 disabled:opacity-40"
              >
                {d}
              </button>
            ))}
            <button
              type="button"
              disabled={!selected || room.status !== 'playing'}
              onClick={() => placeDigit(0)}
              aria-label={zh ? '清除' : 'Erase'}
              className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-slate-100 text-slate-700 disabled:opacity-40"
            >
              <Eraser className="h-4 w-4" />
            </button>
          </div>
        </>
      )}
    </div>
  );
}

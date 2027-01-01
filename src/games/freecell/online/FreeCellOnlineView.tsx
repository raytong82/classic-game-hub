import { useCallback, useEffect, useRef, useState } from 'react';
import confetti from 'canvas-confetti';
import { onAuthStateChanged, type User } from 'firebase/auth';
import { Check, Copy, Flag, Trophy, Users, Wifi } from 'lucide-react';
import { playGameOver, playMatch, playSelect, playStageClear, unlockAudio } from '../../../platform/audio';
import { ALL_SUITS, suitSymbol, type Suit } from '../../../platform/cards/deck';
import { PlayingCard } from '../../../platform/cards/PlayingCard';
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
  type RaceMoveDoc,
  type RacePlayerDoc,
  type RaceRoomDoc,
} from '../../../platform/online/raceRoomService';
import { buildInviteUrl, clearRoomCodeFromUrl, normalizeRoomCode, readRoomCodeFromUrl } from '../../../platform/online/roomCode';
import type { Language } from '../../../platform/types';
import {
  applyFreeCellMove,
  dealFreeCell,
  isFreeCellWon,
  type FreeCellSource,
  type FreeCellState,
  type FreeCellTarget,
} from '../engine/freecell';

const RACE_DURATION_MS = 120_000;
const MOVE_THROTTLE_MS = 200;

function countFoundationCards(state: FreeCellState): number {
  return ALL_SUITS.reduce((sum, s) => sum + state.foundations[s].length, 0);
}

function encodeFreeCellMove(src: FreeCellSource, dst: FreeCellTarget): string {
  const s = src.kind === 'free' ? `f${src.index}` : `c${src.col}.${src.index}`;
  const d = dst.kind === 'free' ? `f${dst.index}` : dst.kind === 'cascade' ? `c${dst.col}` : `fd${dst.suit[0]}`;
  return `${s}>${d}`;
}

function decodeFreeCellMove(payload: string): { src: FreeCellSource; dst: FreeCellTarget } | null {
  const [s, d] = payload.split('>');
  if (!s || !d) return null;
  let src: FreeCellSource | null = null;
  if (s.startsWith('f')) {
    const index = Number(s.slice(1));
    if (Number.isInteger(index) && index >= 0 && index < 4) src = { kind: 'free', index };
  } else if (s.startsWith('c')) {
    const [colStr, idxStr] = s.slice(1).split('.');
    const col = Number(colStr);
    const index = Number(idxStr);
    if (Number.isInteger(col) && col >= 0 && col < 8 && Number.isInteger(index) && index >= 0) {
      src = { kind: 'cascade', col, index };
    }
  }
  if (!src) return null;

  let dst: FreeCellTarget | null = null;
  if (d.startsWith('fd')) {
    const ch = d.slice(2);
    const suit: Suit | undefined = ALL_SUITS.find((st) => st[0] === ch);
    if (suit) dst = { kind: 'foundation', suit };
  } else if (d.startsWith('f')) {
    const index = Number(d.slice(1));
    if (Number.isInteger(index) && index >= 0 && index < 4) dst = { kind: 'free', index };
  } else if (d.startsWith('c')) {
    const col = Number(d.slice(1));
    if (Number.isInteger(col) && col >= 0 && col < 8) dst = { kind: 'cascade', col };
  }
  if (!dst) return null;
  return { src, dst };
}

export function replayFreeCellRaceMoves(
  seed: number,
  allMoves: RaceMoveDoc[],
  uid: string,
): { valid: boolean; score: number; moves: number } {
  const mine = allMoves.filter((m) => m.uid === uid).sort((a, b) => a.moveIndex - b.moveIndex);
  let state = dealFreeCell((seed % 99999) + 1);
  let maxFound = 0;
  let score = 0;
  let wonBonus = false;
  for (let i = 0; i < mine.length; i++) {
    if (mine[i].moveIndex !== i + 1) return { valid: false, score: 0, moves: 0 };
    const decoded = decodeFreeCellMove(mine[i].payload);
    if (!decoded) return { valid: false, score: 0, moves: 0 };
    const next = applyFreeCellMove(state, decoded.src, decoded.dst);
    if (!next) return { valid: false, score: 0, moves: 0 };
    state = next;
    const fc = countFoundationCards(state);
    if (fc > maxFound) {
      score += (fc - maxFound) * 100;
      maxFound = fc;
    }
    if (!wonBonus && isFreeCellWon(state)) {
      wonBonus = true;
      score += 2000;
    }
  }
  return { valid: true, score, moves: mine.length };
}

export function FreeCellOnlineView({ language, muted }: { language: Language; muted: boolean }) {
  const zh = language === 'zhTW';
  const [user, setUser] = useState<User | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [joinCode, setJoinCode] = useState(() => readRoomCodeFromUrl() ?? '');
  const [activeRoomCode, setActiveRoomCode] = useState<string | null>(null);
  const [room, setRoom] = useState<RaceRoomDoc | null>(null);
  const [players, setPlayers] = useState<Record<string, RacePlayerDoc>>({});
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [remainingMs, setRemainingMs] = useState(RACE_DURATION_MS);
  const [pendingElapsedMs, setPendingElapsedMs] = useState(0);

  const [state, setState] = useState<FreeCellState | null>(null);
  const [selected, setSelected] = useState<FreeCellSource | null>(null);
  const [score, setScore] = useState(0);

  const maxFoundRef = useRef(0);
  const wonBonusRef = useRef(false);
  const moveIndexRef = useRef(0);
  const lastSentAtRef = useRef(0);
  const seededRoomRef = useRef<string | null>(null);
  const claimSentRef = useRef(false);
  const verifiedKeyRef = useRef<string | null>(null);
  const celebratedRef = useRef<string | null>(null);
  const syncChainRef = useRef<Promise<void>>(Promise.resolve());
  const syncHaltedRef = useRef(false);
  const remainingMsRef = useRef(RACE_DURATION_MS);

  const tableSize = useContainerSize<HTMLDivElement>(344, 340);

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
    setState(dealFreeCell((room.seed % 99999) + 1));
    setSelected(null);
    setScore(0);
    maxFoundRef.current = 0;
    wonBonusRef.current = false;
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
      const hStats = replayFreeCellRaceMoves(target.seed, allMoves, target.hostId);
      const gStats = replayFreeCellRaceMoves(target.seed, allMoves, target.guestId);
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

  const tryMove = (src: FreeCellSource, dst: FreeCellTarget) => {
    if (!user || !room || room.status !== 'playing' || !state) return false;
    if (syncHaltedRef.current || moveIndexRef.current >= 300 || remainingMs <= 0) return false;
    const next = applyFreeCellMove(state, src, dst);
    if (!next) return false;
    unlockAudio();
    setState(next);
    setSelected(null);

    let nextScore = score;
    const fc = countFoundationCards(next);
    if (fc > maxFoundRef.current) {
      nextScore += (fc - maxFoundRef.current) * 100;
      maxFoundRef.current = fc;
      playMatch(2, muted);
    } else {
      playSelect(muted);
    }
    if (!wonBonusRef.current && isFreeCellWon(next)) {
      wonBonusRef.current = true;
      nextScore += 2000;
      playStageClear(muted);
    }
    setScore(nextScore);

    const payload = encodeFreeCellMove(src, dst);
    const roomCode = room.roomCode;
    const uid = user.uid;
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
    return true;
  };

  const handleCreate = async () => {
    if (!user) return;
    setBusy(true); setErrorMsg(null);
    try {
      const code = await createRaceRoom(user, 'freecell', 'normal');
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
      await joinRaceRoom(user, code, 'freecell');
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

  if (authLoading) return <div className="rounded-2xl border bg-white p-6 text-center text-sm font-bold text-teal-700">{zh ? '檢查登入中…' : 'Checking auth…'}</div>;
  if (!user) return <OnlineAuthCard language={language} user={user} authLoading={authLoading} />;

  const oppId = room ? (room.hostId === user.uid ? room.guestId : room.hostId) : '';
  const oppScore = oppId ? (players[oppId]?.score ?? 0) : 0;
  const cardW = Math.max(34, Math.min(72, Math.floor((tableSize.width - 36) / 8)));
  const cardH = Math.round(cardW * 1.38);
  const compactCards = cardW < 58;
  const microCards = cardW < 44;

  return (
    <div className="flex h-full min-h-0 flex-col gap-1.5 overflow-hidden">
      {errorMsg ? <div className="shrink-0 rounded-xl border border-rose-200 bg-rose-50 px-3 py-1 text-xs font-bold text-rose-700">{errorMsg}</div> : null}

      {!room ? (
        <div className="grid gap-3 rounded-2xl border border-teal-200 bg-white p-4 shadow-sm sm:grid-cols-2">
          <div className="flex flex-col gap-2">
            <h3 className="text-sm font-black text-slate-900">{zh ? '建立空當接龍 120 秒競速' : 'Create 120s FreeCell Race'}</h3>
            <p className="text-xs text-slate-500">{zh ? '雙方使用完全相同的牌局編號，每收一張牌上收牌疊 +100 分，全部收完 +2000 分！（親友休閒賽）' : 'Identical Deal #! +100 per card sent to foundation, +2000 clear bonus (casual play).'}</p>
            <button type="button" disabled={busy} onClick={() => { void handleCreate(); }} className="mt-auto inline-flex items-center justify-center gap-1 rounded-xl border-2 border-teal-800 bg-teal-600 px-3 py-2 text-xs font-black text-white disabled:opacity-50"><Wifi className="h-4 w-4" />{zh ? '開房競速' : 'Create Race'}</button>
          </div>
          <div className="flex flex-col gap-2 border-t pt-3 sm:border-l sm:border-t-0 sm:pl-3 sm:pt-0">
            <h3 className="text-sm font-black text-slate-900">{zh ? '加入好友房號' : 'Join Room'}</h3>
            <input value={joinCode} onChange={(e) => setJoinCode(normalizeRoomCode(e.target.value))} maxLength={6} placeholder="ABC234" className="rounded-xl border-2 border-slate-200 px-3 py-1.5 text-center font-mono text-base font-black tracking-widest uppercase" />
            <button type="button" disabled={busy || joinCode.length !== 6} onClick={() => { void handleJoin(); }} className="mt-auto inline-flex items-center justify-center gap-1 rounded-xl border-2 border-emerald-700 bg-emerald-500 px-3 py-2 text-xs font-black text-white disabled:opacity-50"><Users className="h-4 w-4" />{zh ? '加入競速' : 'Join Race'}</button>
          </div>
        </div>
      ) : room.status === 'waiting' ? (
        <div className="flex flex-col items-center gap-3 rounded-2xl border border-teal-200 bg-white p-5 text-center shadow-sm">
          <div className="text-xs font-bold text-slate-500">{zh ? '等待對手加入空當接龍競速…' : 'Waiting for opponent…'}</div>
          <div className="rounded-2xl bg-teal-50 px-5 py-2 font-mono text-2xl font-black tracking-[0.25em] text-teal-900 ring-2 ring-teal-200">{room.roomCode}</div>
          <div className="flex gap-2">
            <button type="button" onClick={() => { void navigator.clipboard.writeText(buildInviteUrl('/games/freecell', room.roomCode)).then(() => { setCopied(true); window.setTimeout(() => setCopied(false), 1800); }); }} className="inline-flex items-center gap-1 rounded-xl bg-teal-600 px-3.5 py-2 text-xs font-extrabold text-white">{copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}{copied ? (zh ? '已複製！' : 'Copied!') : zh ? '複製連結' : 'Copy Link'}</button>
            <button type="button" onClick={() => { void leaveRoom(); }} className="rounded-xl bg-slate-100 px-3.5 py-2 text-xs font-extrabold text-slate-700">{zh ? '取消' : 'Cancel'}</button>
          </div>
        </div>
      ) : (
        <>
          <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 rounded-2xl border border-teal-200 bg-white px-3 py-1.5 text-xs font-black">
            <div className="flex items-center gap-3">
              <span className="text-teal-700">{zh ? '我' : 'You'}: {score}</span>
              <span className="text-rose-600">{zh ? '對手' : 'Opp'}: {oppScore}</span>
              <span className="rounded-lg bg-slate-100 px-2 py-0.5 tabular-nums text-slate-800">{Math.ceil(remainingMs / 1000)}s</span>
              {state ? <span className="hidden text-[11px] text-slate-500 sm:inline">#{state.dealNumber}</span> : null}
            </div>
            <div className="flex items-center gap-1.5">
              {room.status === 'playing' ? <button type="button" onClick={() => { void resignRaceRoom(user, room); }} className="inline-flex items-center gap-1 rounded-lg bg-rose-50 px-2 py-0.5 text-rose-700"><Flag className="h-3 w-3" />{zh ? '棄權' : 'Resign'}</button> : null}
              {room.status === 'pending_outcome' && pendingElapsedMs > 15000 ? <button type="button" onClick={() => { void voidRaceTimeoutRoom(room.roomCode); }} className="rounded-lg bg-amber-100 px-2 py-0.5 text-amber-900">{zh ? '作廢逾時' : 'Void'}</button> : null}
              <button type="button" onClick={() => { void leaveRoom(); }} className="rounded-lg bg-slate-100 px-2 py-0.5 text-slate-700">{zh ? '離開' : 'Leave'}</button>
            </div>
          </div>

          <div ref={tableSize.ref} className="relative flex min-h-0 flex-1 flex-col gap-2 overflow-hidden rounded-2xl border border-emerald-800/40 bg-emerald-800 p-2 shadow-inner">
            {state ? (
              <>
                <div className="grid shrink-0 grid-cols-8 gap-1">
                  {state.freeCells.map((card, i) => {
                    const isSel = selected?.kind === 'free' && selected.index === i;
                    return (
                      <div key={`fc-${i}`} className="flex justify-center">
                        {card ? (
                          <div style={{ width: cardW }}>
                            <PlayingCard
                              card={card}
                              zh={zh}
                              selected={isSel}
                              compact={compactCards}
                              micro={microCards}
                              onClick={() => {
                                if (selected && !isSel && tryMove(selected, { kind: 'free', index: i })) return;
                                setSelected(isSel ? null : { kind: 'free', index: i });
                              }}
                            />
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => { if (selected) tryMove(selected, { kind: 'free', index: i }); }}
                            style={{ width: cardW, height: cardH }}
                            className="rounded-lg border-2 border-dashed border-emerald-300/50 bg-emerald-900/40 text-[10px] font-bold text-emerald-200/70"
                          >
                            FREE
                          </button>
                        )}
                      </div>
                    );
                  })}
                  {ALL_SUITS.map((suit) => {
                    const pile = state.foundations[suit];
                    const top = pile[pile.length - 1];
                    return (
                      <div key={`fd-${suit}`} className="flex justify-center">
                        {top ? (
                          <div style={{ width: cardW }}>
                            <PlayingCard
                              card={top}
                              zh={zh}
                              compact={compactCards}
                              micro={microCards}
                              onClick={() => { if (selected) tryMove(selected, { kind: 'foundation', suit }); }}
                            />
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => { if (selected) tryMove(selected, { kind: 'foundation', suit }); }}
                            style={{ width: cardW, height: cardH }}
                            className="rounded-lg border-2 border-emerald-300/60 bg-emerald-900/50 text-lg font-black text-emerald-200/70"
                          >
                            {suitSymbol(suit)}
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>

                <div className="grid min-h-0 flex-1 grid-cols-8 gap-1 overflow-hidden">
                  {state.cascades.map((col, ci) => {
                    const availH = Math.max(120, tableSize.height - cardH - 36);
                    const step = col.length > 1 ? Math.max(12, Math.min(24, Math.floor((availH - cardH) / (col.length - 1)))) : 0;
                    return (
                      <div key={`col-${ci}`} className="relative flex justify-center">
                        {col.length === 0 ? (
                          <button
                            type="button"
                            onClick={() => { if (selected) tryMove(selected, { kind: 'cascade', col: ci }); }}
                            style={{ width: cardW, height: cardH }}
                            className="rounded-lg border-2 border-dashed border-emerald-300/40 bg-emerald-900/25"
                          />
                        ) : (
                          col.map((card, idx) => {
                            const isSel = selected?.kind === 'cascade' && selected.col === ci && selected.index === idx;
                            return (
                              <div key={card.id} style={{ position: 'absolute', top: idx * step, zIndex: idx + 1, width: cardW }}>
                                <PlayingCard
                                  card={card}
                                  zh={zh}
                                  selected={isSel}
                                  compact={compactCards}
                                  micro={microCards}
                                  onClick={() => {
                                    if (selected && !isSel && tryMove(selected, { kind: 'cascade', col: ci })) return;
                                    if (isSel) {
                                      // Try quick foundation move on second tap
                                      if (idx === col.length - 1 && tryMove(selected, { kind: 'foundation', suit: card.suit })) return;
                                      setSelected(null);
                                      return;
                                    }
                                    setSelected({ kind: 'cascade', col: ci, index: idx });
                                  }}
                                />
                              </div>
                            );
                          })
                        )}
                      </div>
                    );
                  })}
                </div>
              </>
            ) : null}

            {room.status === 'completed' ? (
              <div className="pointer-events-none absolute inset-0 z-20 flex items-center justify-center p-2">
                <div className="pointer-events-auto flex items-center gap-3 rounded-2xl border-2 border-amber-300 bg-amber-50/95 px-4 py-2.5 text-sm font-black text-amber-950 shadow-xl">
                  <Trophy className="h-5 w-5 text-amber-500" />
                  <span>{room.winnerId === 'void' ? (zh ? '作廢' : 'Voided') : room.winnerId === 'draw' ? (zh ? '平手！' : 'Draw!') : room.winnerId === user.uid ? (zh ? '恭喜獲勝！' : 'You Won!') : zh ? '對手獲勝' : 'Opponent Won'}</span>
                  <button type="button" onClick={() => { void leaveRoom(); }} className="rounded-xl bg-teal-600 px-3 py-1 text-xs text-white">{zh ? '回大廳' : 'Lobby'}</button>
                </div>
              </div>
            ) : null}
          </div>
        </>
      )}
    </div>
  );
}

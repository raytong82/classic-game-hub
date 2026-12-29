import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import confetti from 'canvas-confetti';
import { onAuthStateChanged, type User } from 'firebase/auth';
import {
  Anchor,
  Check,
  Copy,
  Crosshair,
  Flag,
  Plus,
  RotateCw,
  ShieldCheck,
  Shuffle,
  Trash2,
  Trophy,
  Users,
  Wifi,
} from 'lucide-react';
import {
  playGameOver,
  playMatch,
  playMismatch,
  playSelect,
  playStageClear,
  unlockAudio,
} from '../../../platform/audio';
import { useContainerSize } from '../../../platform/layout/useContainerSize';
import { OnlineAuthCard } from '../../../platform/online/OnlineAuthCard';
import {
  cancelWaitingBattleshipRoom,
  confirmBattleshipOutcome,
  createBattleshipRoom,
  disputeBattleshipRoom,
  fetchBattleshipShots,
  fireBattleshipShot,
  joinBattleshipRoom,
  replyBattleshipShot,
  resignBattleshipRoom,
  submitBattleshipCommit,
  submitBattleshipReveal,
  subscribeBattleshipRoom,
  type BattleshipRoomDoc,
  type BattleshipSidePref,
} from '../../../platform/online/battleshipService';
import { auth } from '../../../platform/online/firebaseClient';
import {
  buildInviteUrl,
  isValidRoomCode,
  normalizeRoomCode,
  readRoomCodeFromUrl,
} from '../../../platform/online/roomCode';
import { readStorage, removeStorage, writeStorage } from '../../../platform/storage';
import type { Language } from '../../../platform/types';
import {
  BS_SIZE,
  FLEET_SPECS,
  evaluateShot,
  generateFleetSalt,
  hashFleetCommit,
  randomFleet,
  shipCells,
  validateFleet,
  verifyBattleshipTranscript,
  type PlacedShip,
  type ShipSpec,
} from '../engine/battleship';

interface SavedFleetSecret {
  fleet: PlacedShip[];
  salt: string;
}

const secretKey = (roomCode: string) => `cgh_v1_bs_secret_${roomCode}`;

function canPlace(fleet: PlacedShip[], candidate: PlacedShip): boolean {
  const cells = shipCells(candidate);
  if (cells.length === 0) return false;
  const occ = new Set<string>();
  for (const s of fleet) {
    if (s.id === candidate.id) continue;
    for (const p of shipCells(s)) occ.add(`${p.r},${p.c}`);
  }
  return cells.every(
    (p) => p.r >= 0 && p.r < BS_SIZE && p.c >= 0 && p.c < BS_SIZE && !occ.has(`${p.r},${p.c}`),
  );
}

export function BattleshipOnlineView({ language, muted }: { language: Language; muted: boolean }) {
  const zh = language === 'zhTW';
  const [user, setUser] = useState<User | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [sidePref, setSidePref] = useState<BattleshipSidePref>('random');
  const [joinCode, setJoinCode] = useState(() => readRoomCodeFromUrl() ?? '');
  const [activeRoomCode, setActiveRoomCode] = useState<string | null>(null);
  const [room, setRoom] = useState<BattleshipRoomDoc | null>(null);
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [draftFleet, setDraftFleet] = useState<PlacedShip[]>(() => randomFleet());
  const [selectedShipId, setSelectedShipId] = useState<ShipSpec['id']>('carrier');
  const [horizontal, setHorizontal] = useState(true);
  const [secret, setSecret] = useState<SavedFleetSecret | null>(null);
  const [revealElapsedMs, setRevealElapsedMs] = useState(0);
  const [stallElapsedMs, setStallElapsedMs] = useState(0);
  const [mobileTab, setMobileTab] = useState<'enemy' | 'own'>('enemy');
  const boardSize = useContainerSize<HTMLDivElement>(340, 320);

  const repliedTurnRef = useRef(-1);
  const revealedRef = useRef(false);
  const verifiedRoomRef = useRef<string | null>(null);
  const celebratedRef = useRef<string | null>(null);

  useEffect(() => onAuthStateChanged(auth, (u) => { setUser(u); setAuthLoading(false); }), []);

  useEffect(() => {
    if (!user || !activeRoomCode) return;
    const saved = readStorage<SavedFleetSecret | null>(secretKey(activeRoomCode), null);
    if (saved && validateFleet(saved.fleet) && typeof saved.salt === 'string') {
      setSecret(saved);
    }
    return subscribeBattleshipRoom(
      activeRoomCode,
      (next) => {
        setRoom(next);
        if (!next) {
          setActiveRoomCode(null);
          setErrorMsg(zh ? '房間已關閉。' : 'Room closed.');
        }
      },
      (err) => setErrorMsg(err instanceof Error ? err.message : String(err)),
    );
  }, [activeRoomCode, user, zh]);

  const isP1 = Boolean(user && room && room.p1Id === user.uid);
  const isP2 = Boolean(user && room && room.p2Id === user.uid);
  const myCommit = room ? (isP1 ? room.p1Commit : room.p2Commit) : '';
  const myReveal = room ? (isP1 ? room.p1Reveal : room.p2Reveal) : '';
  const isMyTurn = Boolean(
    user && room && room.status === 'active' && ((room.turn === 'p1' && isP1) || (room.turn === 'p2' && isP2)),
  );
  const shouldReply = Boolean(
    user &&
      room &&
      room.status === 'active' &&
      room.phase === 'reply' &&
      room.pendingRow >= 0 &&
      room.pendingCol >= 0 &&
      ((room.turn === 'p1' && isP2) || (room.turn === 'p2' && isP1)),
  );

  // Auto-reply to opponent's shot using secret fleet
  useEffect(() => {
    if (!user || !room || !shouldReply || !secret) return;
    if (repliedTurnRef.current === room.turnCount) return;
    repliedTurnRef.current = room.turnCount;
    const incomingShotGrid = room.turn === 'p1' ? room.p1Grid : room.p2Grid;
    const ev = evaluateShot(secret.fleet, incomingShotGrid, room.pendingRow, room.pendingCol);
    if (ev.hit) playMismatch(muted);
    else playSelect(muted);
    void replyBattleshipShot(user, room, ev).catch((err) => {
      repliedTurnRef.current = -1;
      setErrorMsg(err instanceof Error ? err.message : String(err));
    });
  }, [muted, room, secret, shouldReply, user]);

  // Auto-reveal fleet after 17 hits
  useEffect(() => {
    if (!user || !room || room.status !== 'reveal' || !secret || myReveal !== '' || revealedRef.current) return;
    revealedRef.current = true;
    const revealJson = JSON.stringify({ fleet: secret.fleet, salt: secret.salt });
    void submitBattleshipReveal(user, room, revealJson).catch((err) => {
      revealedRef.current = false;
      setErrorMsg(err instanceof Error ? err.message : String(err));
    });
  }, [myReveal, room, secret, user]);

  // Verify transcript once both reveals are submitted (retry once on propagation lag)
  const verifyReveal = useCallback(async (target: BattleshipRoomDoc, attempt: number = 0) => {
    if (!user || target.status !== 'reveal' || !target.p1Reveal || !target.p2Reveal) return;
    try {
      const shots = await fetchBattleshipShots(target.roomCode);
      if (shots.length !== target.turnCount && attempt === 0) {
        window.setTimeout(() => { void verifyReveal(target, 1); }, 900);
        return;
      }
      const res = await verifyBattleshipTranscript({
        p1Id: target.p1Id,
        p2Id: target.p2Id,
        p1Commit: target.p1Commit,
        p2Commit: target.p2Commit,
        p1Reveal: target.p1Reveal,
        p2Reveal: target.p2Reveal,
        shots,
      });
      if (res.valid && res.winnerId && res.winnerId === target.pendingWinner) {
        if (user.uid !== target.pendingWinner) {
          await confirmBattleshipOutcome(target.roomCode, res.winnerId);
        }
      } else {
        await disputeBattleshipRoom(target.roomCode);
      }
    } catch (err) {
      if (attempt === 0) {
        window.setTimeout(() => { void verifyReveal(target, 1); }, 900);
      } else {
        verifiedRoomRef.current = null;
        setErrorMsg(err instanceof Error ? err.message : String(err));
      }
    }
  }, [user]);

  useEffect(() => {
    if (!user || !room || room.status !== 'reveal' || !room.p1Reveal || !room.p2Reveal) return;
    if (verifiedRoomRef.current === room.roomCode) return;
    verifiedRoomRef.current = room.roomCode;
    void verifyReveal(room, 0);
  }, [room, user, verifyReveal]);

  // Track stall timer in reveal (20s) and setup/active (120s) states
  useEffect(() => {
    if (!room || room.status !== 'reveal') {
      setRevealElapsedMs(0);
    } else {
      const start = room.updatedAt?.toMillis() ?? Date.now();
      const update = () => setRevealElapsedMs(Math.max(0, Date.now() - start));
      update();
      const id = window.setInterval(update, 1000);
      return () => window.clearInterval(id);
    }
    return undefined;
  }, [room]);

  useEffect(() => {
    if (!room || (room.status !== 'setup' && room.status !== 'active')) {
      setStallElapsedMs(0);
      return;
    }
    const start = room.updatedAt?.toMillis() ?? Date.now();
    const update = () => setStallElapsedMs(Math.max(0, Date.now() - start));
    update();
    const id = window.setInterval(update, 2000);
    return () => window.clearInterval(id);
  }, [room]);

  // Celebrate completion & clean secret
  useEffect(() => {
    if (!user || !room || room.status !== 'completed') return;
    removeStorage(secretKey(room.roomCode));
    if (celebratedRef.current === room.roomCode) return;
    celebratedRef.current = room.roomCode;
    if (room.winner === user.uid) {
      playStageClear(muted);
      try {
        void confetti({ particleCount: 85, spread: 70, origin: { y: 0.6 } });
      } catch {}
    } else if (room.winner !== 'void') {
      playGameOver(muted);
    }
  }, [muted, room, user]);

  const draftMap = useMemo(() => {
    const map = new Map<string, ShipSpec['id']>();
    for (const s of draftFleet) {
      for (const p of shipCells(s)) map.set(`${p.r},${p.c}`, s.id);
    }
    return map;
  }, [draftFleet]);

  const myFleetMap = useMemo(() => {
    const map = new Map<string, ShipSpec['id']>();
    for (const s of secret?.fleet ?? []) {
      for (const p of shipCells(s)) map.set(`${p.r},${p.c}`, s.id);
    }
    return map;
  }, [secret]);

  const handleCreate = async () => {
    if (!user) return;
    setBusy(true);
    setErrorMsg(null);
    try {
      const code = await createBattleshipRoom(user, sidePref);
      setActiveRoomCode(code);
      setJoinCode(code);
      setSecret(null);
      repliedTurnRef.current = -1;
      revealedRef.current = false;
      verifiedRoomRef.current = null;
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(false);
    }
  };

  const handleJoin = async () => {
    if (!user) return;
    const normalized = normalizeRoomCode(joinCode);
    if (!isValidRoomCode(normalized)) {
      setErrorMsg(zh ? '請輸入 6 碼房號。' : 'Enter a valid 6-char room code.');
      return;
    }
    setBusy(true);
    setErrorMsg(null);
    try {
      const res = await joinBattleshipRoom(user, normalized);
      if (!res.ok || !res.roomCode) {
        setErrorMsg(
          res.reason === 'not_found'
            ? zh ? '找不到此房號。' : 'Room not found.'
            : zh ? '房間已滿或無法加入。' : 'Room is full.',
        );
      } else {
        setActiveRoomCode(res.roomCode);
        repliedTurnRef.current = -1;
        revealedRef.current = false;
        verifiedRoomRef.current = null;
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(false);
    }
  };

  const handleCommitFleet = async () => {
    if (!user || !room || !validateFleet(draftFleet) || busy) return;
    setBusy(true);
    setErrorMsg(null);
    try {
      const salt = generateFleetSalt();
      const commitHex = await hashFleetCommit(draftFleet, salt);
      const saved: SavedFleetSecret = { fleet: draftFleet, salt };
      writeStorage(secretKey(room.roomCode), saved);
      setSecret(saved);
      await submitBattleshipCommit(user, room, commitHex);
      playSelect(muted);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(false);
    }
  };

  const handleFire = async (r: number, c: number) => {
    if (!user || !room || !isMyTurn || room.phase !== 'fire' || busy) return;
    const grid = isP1 ? room.p1Grid : room.p2Grid;
    if (grid[r * BS_SIZE + c] !== '0') return;
    unlockAudio();
    setBusy(true);
    setErrorMsg(null);
    try {
      await fireBattleshipShot(user, room, r, c);
      playMatch(1, muted);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(false);
    }
  };

  const leaveRoom = async () => {
    if (room && user && room.status === 'waiting' && room.hostId === user.uid) {
      try {
        await cancelWaitingBattleshipRoom(room.roomCode);
      } catch {}
    }
    if (room) removeStorage(secretKey(room.roomCode));
    setActiveRoomCode(null);
    setRoom(null);
    setSecret(null);
    setErrorMsg(null);
    repliedTurnRef.current = -1;
    revealedRef.current = false;
    verifiedRoomRef.current = null;
  };

  const myTargetGrid = room ? (isP1 ? room.p1Grid : room.p2Grid) : '0'.repeat(100);
  const incomingGrid = room ? (isP1 ? room.p2Grid : room.p1Grid) : '0'.repeat(100);
  const myHits = room ? (isP1 ? room.p1Hits : room.p2Hits) : 0;
  const oppHits = room ? (isP1 ? room.p2Hits : room.p1Hits) : 0;

  return (
    <div className="flex flex-col gap-3">
      <OnlineAuthCard language={language} user={user} authLoading={authLoading} compact />
      {errorMsg ? (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-bold text-rose-700">
          {errorMsg}
        </div>
      ) : null}

      {user && !activeRoomCode ? (
        <div className="grid gap-3 sm:grid-cols-2">
          <section className="flex flex-col gap-3 rounded-2xl border-2 border-sky-200 bg-white p-4 shadow-sm">
            <div className="flex items-center gap-2 text-sky-800">
              <Plus className="h-4 w-4" />
              <h3 className="text-sm font-black">{zh ? '建立海戰棋房間' : 'Create Battleship Room'}</h3>
            </div>
            <p className="text-[11px] font-medium text-slate-600">
              {zh
                ? '採用 SHA-256 雜湊承諾＋終局公開驗證，防止偷改船位或謊報命中。'
                : 'Uses SHA-256 commit-reveal to prevent moving ships or lying about hits.'}
            </p>
            <div className="flex flex-wrap gap-1.5">
              {(['random', 'p1', 'p2'] as BattleshipSidePref[]).map((p) => (
                <button
                  key={p}
                  type="button"
                  onClick={() => setSidePref(p)}
                  className={`rounded-xl px-3 py-1.5 text-xs font-extrabold ${
                    sidePref === p ? 'bg-sky-600 text-white' : 'bg-slate-100 text-slate-700'
                  }`}
                >
                  {p === 'random' ? (zh ? '隨機先手' : 'Random') : p === 'p1' ? (zh ? '房主先開砲' : 'Host First') : zh ? '對手先開砲' : 'Guest First'}
                </button>
              ))}
            </div>
            <button
              type="button"
              disabled={busy}
              onClick={() => { void handleCreate(); }}
              className="mt-auto inline-flex items-center justify-center gap-1.5 rounded-xl border-2 border-sky-800 bg-sky-600 px-4 py-2 text-xs font-black text-white disabled:opacity-50"
            >
              <Wifi className="h-4 w-4" />
              {zh ? '產生房號開房' : 'Create Room'}
            </button>
          </section>

          <section className="flex flex-col gap-3 rounded-2xl border-2 border-emerald-200 bg-white p-4 shadow-sm">
            <div className="flex items-center gap-2 text-emerald-800">
              <Users className="h-4 w-4" />
              <h3 className="text-sm font-black">{zh ? '輸入房號加入' : 'Join by Code'}</h3>
            </div>
            <input
              type="text"
              value={joinCode}
              onChange={(e) => setJoinCode(normalizeRoomCode(e.target.value))}
              placeholder="AB3K9Q"
              maxLength={6}
              className="w-full rounded-xl border-2 border-slate-200 bg-slate-50 px-3 py-2 text-center font-mono text-xl font-black tracking-[0.3em] uppercase"
            />
            <button
              type="button"
              disabled={busy || joinCode.length !== 6}
              onClick={() => { void handleJoin(); }}
              className="mt-auto inline-flex items-center justify-center gap-1.5 rounded-xl border-2 border-emerald-700 bg-emerald-500 px-4 py-2 text-xs font-black text-white disabled:opacity-50"
            >
              <Users className="h-4 w-4" />
              {zh ? '加入對戰' : 'Join Match'}
            </button>
          </section>
        </div>
      ) : null}

      {user && room?.status === 'waiting' ? (
        <section className="flex flex-col items-center gap-3 rounded-2xl border-2 border-sky-300 bg-white p-6 text-center shadow-sm">
          <span className="rounded-full bg-sky-100 px-3 py-1 text-xs font-extrabold text-sky-800">
            {zh ? '等待對手加入…' : 'Waiting for opponent…'}
          </span>
          <div className="font-mono text-4xl font-black tracking-[0.35em] text-sky-700">{room.roomCode}</div>
          <div className="flex flex-wrap justify-center gap-2">
            <button
              type="button"
              onClick={() => {
                void navigator.clipboard.writeText(buildInviteUrl('/games/battleship', room.roomCode)).then(() => {
                  setCopied(true);
                  window.setTimeout(() => setCopied(false), 1800);
                });
              }}
              className="inline-flex items-center gap-1 rounded-xl bg-sky-600 px-3.5 py-2 text-xs font-extrabold text-white"
            >
              {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
              {copied ? (zh ? '已複製！' : 'Copied!') : zh ? '複製邀請連結' : 'Copy Invite Link'}
            </button>
            <button type="button" onClick={() => { void leaveRoom(); }} className="rounded-xl bg-slate-100 px-3.5 py-2 text-xs font-extrabold text-slate-700">
              {zh ? '取消房間' : 'Cancel'}
            </button>
          </div>
        </section>
      ) : null}

      {user && room && room.status === 'setup' ? (
        <section className="flex min-h-0 flex-1 flex-col items-center gap-2 overflow-hidden rounded-2xl border-2 border-sky-200 bg-white p-2.5 shadow-sm sm:p-3">
          <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 self-stretch">
            <span className="inline-flex items-center gap-1.5 text-xs font-black text-sky-900 sm:text-sm">
              <ShieldCheck className="h-4 w-4 text-emerald-600" />
              {myCommit
                ? zh ? '已鎖定秘密艦隊，等待對手部署…' : 'Fleet committed — waiting for opponent…'
                : zh ? '部署並鎖定你的艦隊（雜湊加密）' : 'Deploy & Commit Fleet (SHA-256)'}
            </span>
            <div className="flex flex-wrap items-center gap-1.5">
              {stallElapsedMs >= 120000 ? (
                <button
                  type="button"
                  onClick={() => { void disputeBattleshipRoom(room.roomCode); }}
                  className="rounded-xl bg-amber-500 px-2.5 py-1 text-xs font-extrabold text-amber-950"
                >
                  {zh ? '逾時作廢' : 'Void Stalled'}
                </button>
              ) : null}
              <button
                type="button"
                onClick={() => { void resignBattleshipRoom(user, room); }}
                className="rounded-xl bg-rose-50 px-2.5 py-1 text-xs font-extrabold text-rose-700"
              >
                {zh ? '認輸離開' : 'Resign'}
              </button>
            </div>
          </div>

          {!myCommit ? (
            <>
              <div className="flex shrink-0 flex-wrap justify-center gap-1">
                <button
                  type="button"
                  onClick={() => setHorizontal((h) => !h)}
                  className="inline-flex items-center gap-1 rounded-lg border border-sky-200 bg-sky-50 px-2 py-0.5 text-[11px] font-extrabold text-sky-800 sm:py-1 sm:text-xs"
                >
                  <RotateCw className="h-3 w-3" />
                  {horizontal ? (zh ? '橫放' : 'Horiz') : zh ? '直放' : 'Vert'}
                </button>
                <button
                  type="button"
                  onClick={() => setDraftFleet(randomFleet())}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-2 py-0.5 text-[11px] font-extrabold text-slate-700 sm:py-1 sm:text-xs"
                >
                  <Shuffle className="h-3 w-3" />
                  {zh ? '隨機' : 'Random'}
                </button>
                <button
                  type="button"
                  onClick={() => { setDraftFleet([]); setSelectedShipId('carrier'); }}
                  className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-rose-50 px-2 py-0.5 text-[11px] font-extrabold text-rose-700 sm:py-1 sm:text-xs"
                >
                  <Trash2 className="h-3 w-3" />
                  {zh ? '清空' : 'Clear'}
                </button>
              </div>
              <div className="flex shrink-0 flex-wrap justify-center gap-1">
                {FLEET_SPECS.map((sp) => (
                  <button
                    key={sp.id}
                    type="button"
                    onClick={() => setSelectedShipId(sp.id)}
                    className={`rounded-lg border-2 px-1.5 py-0.5 text-[10px] font-extrabold sm:px-2 sm:text-xs ${
                      selectedShipId === sp.id
                        ? 'border-sky-600 bg-sky-600 text-white'
                        : draftFleet.some((s) => s.id === sp.id)
                          ? 'border-emerald-300 bg-emerald-50 text-emerald-800'
                          : 'border-slate-200 bg-white text-slate-700'
                    }`}
                  >
                    {zh ? sp.label.zhTW : sp.label.en} ({sp.length})
                  </button>
                ))}
              </div>
              <div ref={boardSize.ref} className="flex min-h-0 w-full flex-1 items-center justify-center overflow-hidden">
                <div
                  className="grid gap-0.5 rounded-2xl border-4 border-slate-800 bg-sky-900 p-1"
                  style={{
                    width: Math.max(190, Math.min(340, boardSize.width - 20, boardSize.height - 12)),
                    height: Math.max(190, Math.min(340, boardSize.width - 20, boardSize.height - 12)),
                    gridTemplateColumns: `repeat(${BS_SIZE}, minmax(0, 1fr))`,
                    gridTemplateRows: `repeat(${BS_SIZE}, minmax(0, 1fr))`,
                  }}
                >
                  {Array.from({ length: BS_SIZE }, (_, r) =>
                    Array.from({ length: BS_SIZE }, (_, c) => {
                      const shipId = draftMap.get(`${r},${c}`);
                      return (
                        <button
                          key={`${r}-${c}`}
                          type="button"
                          onClick={() => {
                            const cand: PlacedShip = { id: selectedShipId, r, c, horizontal };
                            if (!canPlace(draftFleet, cand)) {
                              playMismatch(muted);
                              return;
                            }
                            const next = [...draftFleet.filter((s) => s.id !== selectedShipId), cand];
                            setDraftFleet(next);
                            playSelect(muted);
                            const unplaced = FLEET_SPECS.find((sp) => !next.some((s) => s.id === sp.id));
                            if (unplaced) setSelectedShipId(unplaced.id);
                          }}
                          className={`h-full w-full rounded-[3px] border ${
                            shipId ? 'border-slate-900 bg-slate-500' : 'border-sky-800 bg-sky-500/75 hover:bg-sky-400'
                          }`}
                        />
                      );
                    }),
                  )}
                </div>
              </div>
              <button
                type="button"
                disabled={busy || !validateFleet(draftFleet)}
                onClick={() => { void handleCommitFleet(); }}
                className="shrink-0 rounded-xl border-2 border-emerald-700 bg-emerald-500 px-6 py-1.5 text-xs font-black text-white active:brightness-95 disabled:opacity-45"
              >
                {zh ? '鎖定艦隊並就緒' : 'Commit Fleet & Ready'}
              </button>
            </>
          ) : null}
        </section>
      ) : null}

      {user && room && (room.status === 'active' || room.status === 'reveal' || room.status === 'completed') ? (
        <div className="flex min-h-0 flex-1 flex-col gap-1.5 overflow-hidden">
          <section className="flex shrink-0 flex-wrap items-center justify-between gap-1.5 rounded-2xl border border-sky-200 bg-white px-2.5 py-2 text-[11px] shadow-sm sm:text-xs">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="rounded-lg bg-slate-100 px-2 py-0.5 font-mono font-black">{room.roomCode}</span>
              <span className={`rounded-lg px-2 py-0.5 font-extrabold ${isMyTurn && room.phase === 'fire' ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-100 text-slate-700'}`}>
                {room.status === 'completed'
                  ? room.winner === 'void'
                    ? zh ? '對局作廢' : 'Voided'
                    : room.winner === user.uid
                      ? zh ? '你獲勝！' : 'You Won!'
                      : zh ? '對手獲勝' : 'Opponent Won'
                  : room.status === 'reveal'
                    ? zh ? '驗證艦隊中…' : 'Verifying…'
                    : room.phase === 'reply'
                      ? shouldReply
                        ? zh ? '回報命中中…' : 'Replying…'
                        : zh ? '等待回報…' : 'Waiting reply…'
                      : isMyTurn
                        ? zh ? '輪到你開砲！' : 'Your Turn!'
                        : zh ? '對手回合…' : 'Opponent Turn…'}
              </span>
              <span className="font-bold text-slate-600 tabular-nums">
                {zh ? `中 ${myHits}/17 · 損 ${oppHits}/17` : `${myHits}/17 · ${oppHits}/17`}
              </span>
            </div>
            <div className="flex flex-wrap gap-1">
              {room.status === 'reveal' && revealElapsedMs >= 20000 ? (
                <button
                  type="button"
                  onClick={() => { void disputeBattleshipRoom(room.roomCode); }}
                  className="rounded-xl bg-amber-500 px-2 py-1 font-extrabold text-amber-950"
                >
                  {zh ? '逾時作廢' : 'Void Reveal'}
                </button>
              ) : null}
              {room.status === 'active' && stallElapsedMs >= 120000 ? (
                <button
                  type="button"
                  onClick={() => { void disputeBattleshipRoom(room.roomCode); }}
                  className="rounded-xl bg-amber-500 px-2 py-1 font-extrabold text-amber-950"
                >
                  {zh ? '逾時作廢' : 'Void Stalled'}
                </button>
              ) : null}
              {room.status === 'active' || room.status === 'reveal' ? (
                <button
                  type="button"
                  onClick={() => { void resignBattleshipRoom(user, room); }}
                  className="inline-flex items-center gap-1 rounded-xl bg-rose-50 px-2 py-1 font-extrabold text-rose-700"
                >
                  <Flag className="h-3.5 w-3.5" />
                  {zh ? '認輸' : 'Resign'}
                </button>
              ) : null}
              <button
                type="button"
                onClick={() => { void leaveRoom(); }}
                className="rounded-xl bg-slate-100 px-2 py-1 font-extrabold text-slate-700"
              >
                {zh ? '離開' : 'Leave'}
              </button>
            </div>
          </section>

          {!secret && room.status === 'active' ? (
            <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-300 bg-amber-50 px-2.5 py-1.5 text-[11px] font-bold text-amber-900">
              <span>
                {zh
                  ? '找不到秘密艦隊資料，無法自動回報。'
                  : 'Secret fleet not found on this device.'}
              </span>
              <button
                type="button"
                onClick={() => { void resignBattleshipRoom(user, room); }}
                className="rounded-lg bg-amber-500 px-2 py-0.5 text-[11px] font-black text-amber-950"
              >
                {zh ? '認輸' : 'Resign'}
              </button>
            </div>
          ) : null}

          <div className="grid shrink-0 grid-cols-2 gap-1.5 md:hidden">
            <button
              type="button"
              onClick={() => setMobileTab('enemy')}
              className={`inline-flex items-center justify-center gap-1 rounded-xl border-2 py-1 text-xs font-black ${
                mobileTab === 'enemy' ? 'border-rose-500 bg-rose-500 text-white' : 'border-slate-200 bg-white text-slate-600'
              }`}
            >
              <Crosshair className="h-3.5 w-3.5" />
              {zh ? '敵方海域' : 'Enemy'}
            </button>
            <button
              type="button"
              onClick={() => setMobileTab('own')}
              className={`inline-flex items-center justify-center gap-1 rounded-xl border-2 py-1 text-xs font-black ${
                mobileTab === 'own' ? 'border-sky-600 bg-sky-600 text-white' : 'border-slate-200 bg-white text-slate-600'
              }`}
            >
              <Anchor className="h-3.5 w-3.5" />
              {zh ? '我方艦隊' : 'My Fleet'}
            </button>
          </div>

          <div ref={boardSize.ref} className="relative flex min-h-0 flex-1 items-center justify-center gap-3 overflow-hidden">
            <section
              className={`${mobileTab === 'enemy' ? 'flex' : 'hidden'} flex-col items-center gap-1.5 rounded-2xl border-2 border-rose-200 bg-white p-2 shadow-sm md:flex`}
            >
              <div className="hidden items-center gap-1 text-xs font-black text-rose-800 md:flex">
                <Crosshair className="h-3.5 w-3.5" />
                <span>{zh ? '敵方海域（點擊開砲）' : 'Enemy Waters'}</span>
              </div>
              <div
                className="grid gap-0.5 rounded-2xl border-4 border-slate-800 bg-slate-900 p-1"
                style={{
                  width: boardSize.width < 640
                    ? Math.max(200, Math.min(340, boardSize.width - 28, boardSize.height - 24))
                    : Math.max(220, Math.min(340, Math.floor((boardSize.width - 56) / 2), boardSize.height - 44)),
                  height: boardSize.width < 640
                    ? Math.max(200, Math.min(340, boardSize.width - 28, boardSize.height - 24))
                    : Math.max(220, Math.min(340, Math.floor((boardSize.width - 56) / 2), boardSize.height - 44)),
                  gridTemplateColumns: `repeat(${BS_SIZE}, minmax(0, 1fr))`,
                  gridTemplateRows: `repeat(${BS_SIZE}, minmax(0, 1fr))`,
                }}
              >
                {Array.from({ length: BS_SIZE }, (_, r) =>
                  Array.from({ length: BS_SIZE }, (_, c) => {
                    const ch = myTargetGrid[r * BS_SIZE + c];
                    const isPending = room.phase === 'reply' && isMyTurn && room.pendingRow === r && room.pendingCol === c;
                    return (
                      <button
                        key={`${r}-${c}`}
                        type="button"
                        disabled={!isMyTurn || room.phase !== 'fire' || busy || ch !== '0'}
                        onClick={() => { void handleFire(r, c); }}
                        className={[
                          'flex h-full w-full items-center justify-center rounded-[3px] border text-[10px] font-black',
                          isPending
                            ? 'animate-pulse border-amber-300 bg-amber-400 text-amber-950'
                            : ch === '2'
                              ? 'border-rose-300 bg-rose-600 text-white'
                              : ch === '1'
                                ? 'border-sky-300 bg-sky-200 text-sky-800'
                                : 'border-emerald-900 bg-emerald-950/90 hover:bg-emerald-800',
                        ].join(' ')}
                      >
                        {isPending ? '◎' : ch === '2' ? '✕' : ch === '1' ? '•' : ''}
                      </button>
                    );
                  }),
                )}
              </div>
            </section>

            <section
              className={`${mobileTab === 'own' ? 'flex' : 'hidden'} flex-col items-center gap-1.5 rounded-2xl border-2 border-sky-200 bg-white p-2 shadow-sm md:flex`}
            >
              <div className="hidden items-center gap-1 text-xs font-black text-sky-800 md:flex">
                <Anchor className="h-3.5 w-3.5" />
                <span>{zh ? '我方海域' : 'Your Fleet'}</span>
              </div>
              <div
                className="grid gap-0.5 rounded-2xl border-4 border-sky-900 bg-sky-950 p-1"
                style={{
                  width: boardSize.width < 640
                    ? Math.max(200, Math.min(340, boardSize.width - 28, boardSize.height - 24))
                    : Math.max(220, Math.min(340, Math.floor((boardSize.width - 56) / 2), boardSize.height - 44)),
                  height: boardSize.width < 640
                    ? Math.max(200, Math.min(340, boardSize.width - 28, boardSize.height - 24))
                    : Math.max(220, Math.min(340, Math.floor((boardSize.width - 56) / 2), boardSize.height - 44)),
                  gridTemplateColumns: `repeat(${BS_SIZE}, minmax(0, 1fr))`,
                  gridTemplateRows: `repeat(${BS_SIZE}, minmax(0, 1fr))`,
                }}
              >
                {Array.from({ length: BS_SIZE }, (_, r) =>
                  Array.from({ length: BS_SIZE }, (_, c) => {
                    const hasShip = myFleetMap.has(`${r},${c}`);
                    const ch = incomingGrid[r * BS_SIZE + c];
                    return (
                      <div
                        key={`${r}-${c}`}
                        className={[
                          'flex h-full w-full items-center justify-center rounded-[3px] border text-[10px] font-black',
                          ch === '2'
                            ? 'border-rose-300 bg-rose-600 text-white'
                            : ch === '1'
                              ? 'border-sky-300 bg-sky-200 text-sky-800'
                              : hasShip
                                ? 'border-slate-700 bg-slate-500'
                                : 'border-sky-800 bg-sky-500/80',
                        ].join(' ')}
                      >
                        {ch === '2' ? '✕' : ch === '1' ? '•' : ''}
                      </div>
                    );
                  }),
                )}
              </div>
            </section>

            {room.status === 'completed' ? (
              <div className="absolute inset-0 z-30 flex items-center justify-center p-4">
                <div className="flex flex-wrap items-center justify-center gap-3 rounded-2xl border-2 border-amber-300 bg-amber-50/95 px-5 py-3 shadow-xl backdrop-blur-sm">
                  <Trophy className="h-5 w-5 text-amber-500" />
                  <span className="text-sm font-black text-amber-950">
                    {room.winner === 'void'
                      ? zh ? '對局作廢（驗證失敗或逾時）' : 'Voided'
                      : room.winner === user.uid
                        ? zh ? '恭喜獲勝！艦隊驗證通過' : 'You Won! Fleet verified'
                        : zh ? '對手獲勝！艦隊驗證通過' : 'Opponent Won! Verified'}
                  </span>
                  <button
                    type="button"
                    onClick={() => { void leaveRoom(); }}
                    className="rounded-xl bg-sky-600 px-3 py-1 text-xs font-black text-white"
                  >
                    {zh ? '回大廳' : 'Lobby'}
                  </button>
                </div>
              </div>
            ) : null}
          </div>
        </div>
      ) : null}
    </div>
  );
}

export default BattleshipOnlineView;

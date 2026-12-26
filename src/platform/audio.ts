import { readStorage, writeStorage } from './storage';

const MUTE_KEY = 'cgh_v1_muted';

let sharedCtx: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AudioCtx) return null;
  if (!sharedCtx) {
    try {
      sharedCtx = new AudioCtx();
    } catch {
      return null;
    }
  }
  return sharedCtx;
}

export function unlockAudio(): void {
  const ctx = getAudioContext();
  if (!ctx) return;
  try {
    const nav = navigator as Navigator & { audioSession?: { type?: string } };
    if (nav.audioSession && nav.audioSession.type !== 'playback') {
      nav.audioSession.type = 'playback';
    }
  } catch {
    // Ignore unsupported audioSession API
  }
  if (ctx.state !== 'running') {
    void ctx.resume().catch(() => {});
  }
}

export function readMutedPreference(): boolean {
  return readStorage<boolean>(MUTE_KEY, false);
}

export function writeMutedPreference(muted: boolean): void {
  writeStorage(MUTE_KEY, muted);
}

interface ToneSpec {
  freq: number;
  endFreq?: number;
  duration: number;
  delay?: number;
  type?: OscillatorType;
  gain?: number;
}

function playTones(tones: ToneSpec[], muted: boolean): void {
  if (muted) return;
  const ctx = getAudioContext();
  if (!ctx) return;

  const schedule = () => {
    const now = ctx.currentTime;
    for (const tone of tones) {
      try {
        const osc = ctx.createOscillator();
        const gainNode = ctx.createGain();
        const start = now + (tone.delay ?? 0);
        const end = start + tone.duration;
        osc.type = tone.type ?? 'sine';
        osc.frequency.setValueAtTime(tone.freq, start);
        if (tone.endFreq !== undefined) {
          osc.frequency.exponentialRampToValueAtTime(Math.max(40, tone.endFreq), end);
        }
        const peak = tone.gain ?? 0.08;
        gainNode.gain.setValueAtTime(0.0001, start);
        gainNode.gain.linearRampToValueAtTime(peak, start + 0.012);
        gainNode.gain.exponentialRampToValueAtTime(0.0001, end);

        osc.connect(gainNode);
        gainNode.connect(ctx.destination);
        osc.start(start);
        osc.stop(end + 0.02);
      } catch {
        // Ignore individual tone scheduling issues
      }
    }
  };

  if (ctx.state !== 'running') {
    void ctx
      .resume()
      .then(schedule)
      .catch(() => {});
  } else {
    schedule();
  }
}

export function playSelect(muted: boolean): void {
  playTones([{ freq: 560, endFreq: 720, duration: 0.065, type: 'triangle', gain: 0.07 }], muted);
}

export function playDeselect(muted: boolean): void {
  playTones([{ freq: 440, endFreq: 330, duration: 0.06, type: 'sine', gain: 0.05 }], muted);
}

export function playMatch(combo: number, muted: boolean): void {
  const semitoneBoost = Math.min(Math.max(combo - 1, 0), 10);
  const ratio = Math.pow(2, semitoneBoost / 12);
  const base = 523.25 * ratio;
  playTones(
    [
      { freq: base, duration: 0.1, type: 'triangle', gain: 0.09 },
      { freq: base * 1.25, duration: 0.12, delay: 0.05, type: 'triangle', gain: 0.09 },
      { freq: base * 1.5, duration: 0.18, delay: 0.1, type: 'sine', gain: 0.08 },
    ],
    muted,
  );
}

export function playMismatch(muted: boolean): void {
  playTones(
    [
      { freq: 230, endFreq: 185, duration: 0.11, type: 'sawtooth', gain: 0.045 },
      { freq: 180, endFreq: 145, duration: 0.13, delay: 0.07, type: 'sawtooth', gain: 0.04 },
    ],
    muted,
  );
}

export function playHint(muted: boolean): void {
  playTones(
    [
      { freq: 659.25, duration: 0.09, type: 'sine', gain: 0.07 },
      { freq: 880, duration: 0.16, delay: 0.07, type: 'sine', gain: 0.075 },
    ],
    muted,
  );
}

export function playShuffle(muted: boolean): void {
  playTones(
    [
      { freq: 340, endFreq: 520, duration: 0.07, type: 'triangle', gain: 0.06 },
      { freq: 420, endFreq: 660, duration: 0.07, delay: 0.06, type: 'triangle', gain: 0.06 },
      { freq: 520, endFreq: 780, duration: 0.09, delay: 0.12, type: 'triangle', gain: 0.065 },
    ],
    muted,
  );
}

export function playAutoShuffle(muted: boolean): void {
  playTones(
    [
      { freq: 587.33, duration: 0.08, type: 'sine', gain: 0.06 },
      { freq: 493.88, duration: 0.08, delay: 0.07, type: 'sine', gain: 0.06 },
      { freq: 659.25, duration: 0.14, delay: 0.14, type: 'triangle', gain: 0.07 },
    ],
    muted,
  );
}

export function playBomb(muted: boolean): void {
  playTones(
    [
      { freq: 240, endFreq: 58, duration: 0.24, type: 'sawtooth', gain: 0.085 },
      { freq: 140, endFreq: 45, duration: 0.26, delay: 0.02, type: 'square', gain: 0.045 },
      { freq: 880, endFreq: 1320, duration: 0.12, delay: 0.12, type: 'triangle', gain: 0.06 },
    ],
    muted,
  );
}

export function playStageClear(muted: boolean): void {
  playTones(
    [
      { freq: 523.25, duration: 0.12, delay: 0, type: 'triangle', gain: 0.09 },
      { freq: 659.25, duration: 0.12, delay: 0.09, type: 'triangle', gain: 0.09 },
      { freq: 783.99, duration: 0.12, delay: 0.18, type: 'triangle', gain: 0.09 },
      { freq: 1046.5, duration: 0.34, delay: 0.27, type: 'triangle', gain: 0.1 },
    ],
    muted,
  );
}

export function playGameOver(muted: boolean): void {
  playTones(
    [
      { freq: 392, duration: 0.16, delay: 0, type: 'triangle', gain: 0.075 },
      { freq: 349.23, duration: 0.16, delay: 0.14, type: 'triangle', gain: 0.075 },
      { freq: 329.63, duration: 0.16, delay: 0.28, type: 'triangle', gain: 0.075 },
      { freq: 261.63, duration: 0.36, delay: 0.42, type: 'triangle', gain: 0.08 },
    ],
    muted,
  );
}

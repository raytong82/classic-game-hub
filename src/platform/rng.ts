/**
 * Deterministic Mulberry32 PRNG for mirrored-seed 2P matches and reproducible tests.
 */
export function createSeededRng(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Derives an independent deterministic PRNG stream for a specific turn/step index.
 */
export function deriveStepRng(seed: number, step: number, salt: number = 0): () => number {
  const mixed =
    ((seed ^ Math.imul(step + 1, 0x9e3779b1) ^ Math.imul(salt + 1, 0x85ebca6b)) >>> 0) || 1;
  return createSeededRng(mixed);
}

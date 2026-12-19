/**
 * Deterministic Mulberry32 PRNG returning floats in [0, 1).
 */
export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Format UTC calendar date key as YYYY-MM-DD.
 */
export function utcDateKey(date: Date = new Date()): string {
  const y = date.getUTCFullYear();
  const m = String(date.getUTCMonth() + 1).padStart(2, '0');
  const d = String(date.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/**
 * Convert YYYY-MM-DD into a well-mixed 32-bit integer seed.
 */
export function dateKeyToSeed(dateKey: string): number {
  const digits = dateKey.replace(/-/g, '');
  const yyyymmdd = Number.parseInt(digits, 10);
  if (!Number.isFinite(yyyymmdd)) {
    return 20261219;
  }
  // Hash YYYYMMDD via splitmix32 avalanche so adjacent days diverge cleanly
  let h = (yyyymmdd ^ 0x9e3779b9) >>> 0;
  h = Math.imul(h ^ (h >>> 16), 0x85ebca6b) >>> 0;
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35) >>> 0;
  return (h ^ (h >>> 16)) >>> 0;
}

/**
 * Derive an independent 32-bit seed for anchor index i of a course.
 */
export function deriveAnchorSeed(courseSeed: number, index: number): number {
  let h = ((courseSeed >>> 0) ^ Math.imul((index + 1) >>> 0, 0x9e3779b1)) >>> 0;
  h = Math.imul(h ^ (h >>> 16), 0x85ebca6b) >>> 0;
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35) >>> 0;
  return (h ^ (h >>> 16)) >>> 0;
}

import { describe, expect, it } from 'vitest';
import { dateKeyToSeed, deriveAnchorSeed, mulberry32, utcDateKey } from '../prng';

describe('prng', () => {
  it('mulberry32 produces identical sequences for same seed', () => {
    const a = mulberry32(123456);
    const b = mulberry32(123456);
    for (let i = 0; i < 25; i++) {
      expect(a()).toBe(b());
    }
  });

  it('dateKeyToSeed maps UTC date strings deterministically and separates adjacent days', () => {
    const s1 = dateKeyToSeed('2026-12-19');
    const s2 = dateKeyToSeed('2026-12-19');
    const s3 = dateKeyToSeed('2026-12-20');
    expect(s1).toBe(s2);
    expect(s1).not.toBe(s3);
  });

  it('utcDateKey formats UTC YYYY-MM-DD', () => {
    expect(utcDateKey(new Date('2026-03-07T23:30:00Z'))).toBe('2026-03-07');
  });

  it('deriveAnchorSeed diverges across anchor indices', () => {
    const base = dateKeyToSeed('2026-12-19');
    expect(deriveAnchorSeed(base, 1)).not.toBe(deriveAnchorSeed(base, 2));
  });
});

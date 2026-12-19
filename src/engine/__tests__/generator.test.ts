import { describe, expect, it } from 'vitest';
import { DAILY_ANCHOR_COUNT } from '../constants';
import { generateCourse, verifyCourseReachability } from '../generator';
import { dateKeyToSeed, utcDateKey } from '../prng';

describe('course generator', () => {
  it('generates identical 25-anchor daily courses for the same date seed', () => {
    const seed = dateKeyToSeed('2026-12-19');
    const c1 = generateCourse('daily', seed);
    const c2 = generateCourse('daily', seed);

    expect(c1.anchors).toHaveLength(DAILY_ANCHOR_COUNT);
    expect(c1).toEqual(c2);
  });

  it('passes kinematic reachability across 365 consecutive UTC daily seeds', () => {
    const start = new Date('2026-01-01T00:00:00Z');
    for (let day = 0; day < 365; day++) {
      const d = new Date(start.getTime() + day * 86_400_000);
      const seed = dateKeyToSeed(utcDateKey(d));
      const { anchors } = generateCourse('daily', seed);
      expect(anchors).toHaveLength(DAILY_ANCHOR_COUNT);
      expect(verifyCourseReachability(anchors)).toBe(true);
    }
  });

  it('generates standard, oscillating, fragile anchors and barrier gates', () => {
    const seed = dateKeyToSeed('2026-12-19');
    const { anchors, gates } = generateCourse('daily', seed);
    const kinds = new Set(anchors.map((a) => a.kind));
    expect(kinds.has('standard')).toBe(true);
    expect(kinds.has('oscillating')).toBe(true);
    expect(kinds.has('fragile')).toBe(true);
    expect(gates.length).toBeGreaterThan(0);
  });
});

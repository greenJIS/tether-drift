import { describe, expect, it } from 'vitest';
import { blendPalettes, DARK_PALETTE, LIGHT_PALETTE } from '../theme';

describe('theme palette blending', () => {
  it('returns exact endpoints at t=0 and t=1', () => {
    expect(blendPalettes(DARK_PALETTE, LIGHT_PALETTE, 0)).toBe(DARK_PALETTE);
    expect(blendPalettes(DARK_PALETTE, LIGHT_PALETTE, 1)).toBe(LIGHT_PALETTE);
  });

  it('interpolates hex and rgba colors cleanly at midpoint', () => {
    const mid = blendPalettes(DARK_PALETTE, LIGHT_PALETTE, 0.5);
    expect(mid.bgVoid).toMatch(/^rgba\(\d+, \d+, \d+, 1\.000\)$/);
    expect(mid.tether).toMatch(/^rgba\(\d+, \d+, \d+, 1\.000\)$/);
    expect(mid.captureRing).toMatch(/^rgba\(\d+, \d+, \d+, 0\.\d{3}\)$/);
  });
});

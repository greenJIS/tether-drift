import { describe, expect, it } from 'vitest';
import { createSimulation } from '../../engine/sim';
import { formatDailyShareCard, formatTimeSeconds } from '../shareCard';

describe('shareCard', () => {
  it('formats elapsed ticks cleanly to seconds and minutes', () => {
    expect(formatTimeSeconds(120)).toBe('1.00s');
    expect(formatTimeSeconds(180)).toBe('1.50s');
    expect(formatTimeSeconds(7500)).toBe('01:02.50');
  });

  it('produces spoiler-free Daily summary card with hyper/gate strip', () => {
    const sim = createSimulation({ mode: 'daily', seed: 20261219, dateKey: '2026-12-19' });
    sim.phase = 'won';
    sim.highestAnchorIndex = 24;
    sim.elapsedTicks = 1714;
    sim.score = 64;
    sim.hyperCount = 8;
    sim.shatteredGates = 3;
    sim.stars = 5;
    sim.anchorOutcomes = ['hyper', 'normal', 'shatter'];

    const text = formatDailyShareCard(sim);
    expect(text).toContain('Tether Drift 2026-12-19');
    expect(text).toContain('25/25 CLEAR');
    expect(text).toContain('⚡8 Hyper');
    expect(text).toContain('💥3 Gates');
    expect(text).toContain('⚡●💥');
  });
});

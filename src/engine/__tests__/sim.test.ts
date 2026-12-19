import { describe, expect, it } from 'vitest';
import {
  CORE_RADIUS,
  DAILY_ANCHOR_COUNT,
  DECAY_RATE,
  FIXED_DT,
  FRAGILE_SHATTER_TICKS,
  HIT_STOP_TICKS,
  HYPER_INVULN_TICKS,
  HYPER_MAX_R,
  LATCH_MAX_R,
  LATCH_MIN_R,
} from '../constants';
import { generateCourse, verifyCourseReachability } from '../generator';
import { createSimulation, isHyperRadius, stepTick } from '../sim';
import type { SimEvent } from '../types';

describe('120Hz simulation physics', () => {
  it('decays orbit inward while held and crashes at CORE_RADIUS', () => {
    const sim = createSimulation({ mode: 'daily', seed: 20261219 });
    const startR = sim.latch!.r;
    expect(startR).toBeGreaterThan(HYPER_MAX_R);

    let crashed = false;
    for (let i = 0; i < 600; i++) {
      const events = stepTick(sim, true);
      if (events.some((e) => e.type === 'crash' && e.reason === 'core')) {
        crashed = true;
        break;
      }
    }

    expect(crashed).toBe(true);
    expect(sim.phase).toBe('over');
    expect(sim.crashReason).toBe('core');
    expect(sim.player.x).not.toBeNaN();
    expect(sim.tick).toBeGreaterThanOrEqual(Math.floor(((startR - CORE_RADIUS) / DECAY_RATE) / FIXED_DT));
  });

  it('triggers Hyper-Slingshot (+25% speed, invulnerability, hit-stop) when released inside golden ring', () => {
    const simNormal = createSimulation({ mode: 'daily', seed: 20261219 });
    const simHyper = createSimulation({ mode: 'daily', seed: 20261219 });

    // Hold briefly (still outside golden ring) then release for normal slingshot
    for (let i = 0; i < 20; i++) stepTick(simNormal, true);
    expect(isHyperRadius(simNormal.latch!.r)).toBe(false);
    const normalEvents = stepTick(simNormal, false);
    const normalSpeed = Math.hypot(simNormal.player.vx, simNormal.player.vy);
    expect(normalEvents.some((e) => e.type === 'release' && !e.hyper)).toBe(true);
    expect(simNormal.invulnTicks).toBe(0);

    // Hold until inside golden ring [HYPER_MIN_R, HYPER_MAX_R], then release
    while (!isHyperRadius(simHyper.latch!.r)) {
      stepTick(simHyper, true);
    }
    const hyperEvents = stepTick(simHyper, false);
    const hyperSpeed = Math.hypot(simHyper.player.vx, simHyper.player.vy);

    expect(hyperEvents.some((e) => e.type === 'release' && e.hyper)).toBe(true);
    expect(simHyper.hyperCount).toBe(1);
    expect(simHyper.invulnTicks).toBe(HYPER_INVULN_TICKS);
    expect(simHyper.hitStopTicks).toBe(HIT_STOP_TICKS);
    expect(hyperSpeed).toBeGreaterThan(normalSpeed * 1.2);
  });

  it('shatters red barrier gate during Hyper invulnerability and crashes without it', () => {
    // Normal flight crash into gate
    const simCrash = createSimulation({ mode: 'daily', seed: 20261219 });
    simCrash.phase = 'playing';
    simCrash.latch = null;
    simCrash.invulnTicks = 0;
    const targetGate = simCrash.gates[0];
    simCrash.player.x = targetGate.x;
    simCrash.player.y = targetGate.y + 8;
    simCrash.player.vx = 0;
    simCrash.player.vy = -480;

    let crashEvents: SimEvent[] = [];
    for (let i = 0; i < 5; i++) {
      crashEvents = stepTick(simCrash, false);
      if (crashEvents.some((e) => e.type === 'crash')) break;
    }
    expect(simCrash.phase).toBe('over');
    expect(simCrash.crashReason).toBe('gate');
    expect(crashEvents.some((e) => e.type === 'crash' && e.reason === 'gate')).toBe(true);

    // Hyper flight shatters gate cleanly
    const simShatter = createSimulation({ mode: 'daily', seed: 20261219 });
    simShatter.phase = 'playing';
    simShatter.latch = null;
    simShatter.invulnTicks = 30;
    const gate2 = simShatter.gates[0];
    simShatter.player.x = gate2.x;
    simShatter.player.y = gate2.y + 8;
    simShatter.player.vx = 0;
    simShatter.player.vy = -480;

    let shattered = false;
    for (let i = 0; i < 5; i++) {
      const ev = stepTick(simShatter, false);
      if (ev.some((e) => e.type === 'gateShatter')) shattered = true;
    }
    expect(shattered).toBe(true);
    expect(gate2.shattered).toBe(true);
    expect(simShatter.shatteredGates).toBe(1);
    expect(simShatter.phase).toBe('playing');
  });

  it('shatters fragile anchor 0.8s after release and clamps latch radius outside hyper ring', () => {
    const sim = createSimulation({ mode: 'daily', seed: 20261219 });
    const fragile = sim.anchors.find((a) => a.kind === 'fragile')!;
    expect(fragile).toBeDefined();

    // Position player right next to fragile anchor (distance 10px < HYPER_MIN_R) and latch
    sim.phase = 'playing';
    sim.latch = null;
    sim.gates = [];
    sim.camY = fragile.y - 408;
    sim.player.x = fragile.x + 10;
    sim.player.y = fragile.y;
    sim.player.vx = 0;
    sim.player.vy = -240;

    stepTick(sim, true);
    const latch = sim.latch as import('../types').LatchState | null;
    expect(latch?.anchorIndex).toBe(fragile.index);
    expect(latch!.r).toBeGreaterThanOrEqual(LATCH_MIN_R);
    expect(latch!.r).toBeLessThanOrEqual(LATCH_MAX_R);

    // Release and confirm it shatters after FRAGILE_SHATTER_TICKS
    stepTick(sim, false);
    expect(fragile.shattered).toBe(false);
    for (let i = 0; i < FRAGILE_SHATTER_TICKS; i++) {
      stepTick(sim, false);
    }
    expect(fragile.shattered).toBe(true);
  });

  it('forces release and shatters fragile anchor after 1 full orbit', () => {
    const sim = createSimulation({ mode: 'daily', seed: 20261219 });
    const fragile = sim.anchors.find((a) => a.kind === 'fragile')!;
    sim.phase = 'playing';
    sim.latch = null;
    sim.gates = [];
    sim.camY = fragile.y - 408;
    sim.player.x = fragile.x + 90;
    sim.player.y = fragile.y;
    sim.player.vx = 0;
    sim.player.vy = -240;

    stepTick(sim, true);
    const latch = sim.latch as import('../types').LatchState | null;
    expect(latch?.anchorIndex).toBe(fragile.index);

    let forcedShatter = false;
    for (let i = 0; i < 300; i++) {
      const ev = stepTick(sim, true);
      if (ev.some((e) => e.type === 'fragileShatter')) {
        forcedShatter = true;
        break;
      }
    }
    expect(forcedShatter).toBe(true);
    expect(fragile.shattered).toBe(true);
    expect(sim.latch).toBeNull();
  });

  it('completes Daily Gauntlet on latching the 25th anchor', () => {
    const sim = createSimulation({ mode: 'daily', seed: 20261219 });
    const finalAnchor = sim.anchors[DAILY_ANCHOR_COUNT - 1];
    sim.phase = 'playing';
    sim.latch = null;
    sim.player.x = finalAnchor.x + 50;
    sim.player.y = finalAnchor.y;
    sim.player.vx = 0;
    sim.player.vy = -260;

    const events = stepTick(sim, true);
    expect(sim.phase).toBe('won');
    expect(events.some((e) => e.type === 'win')).toBe(true);
  });

  it('tutorial course is reachable, covers all variants, rewinds safely, and wins on 7th anchor', () => {
    const course = generateCourse('tutorial', 0);
    expect(course.anchors).toHaveLength(7);
    expect(course.gates).toHaveLength(2);
    expect(course.anchors.some((a) => a.kind === 'oscillating')).toBe(true);
    expect(course.anchors.some((a) => a.kind === 'fragile')).toBe(true);
    expect(verifyCourseReachability(course.anchors)).toBe(true);

    // Core crash rewinds cleanly instead of ending tutorial
    const sim = createSimulation({ mode: 'tutorial', seed: 0 });
    for (let i = 0; i < 400; i++) {
      stepTick(sim, true);
      if (sim.crashReason === 'core') break;
    }
    expect(sim.phase).toBe('playing');
    expect(sim.crashReason).toBe('core');
    expect(sim.latch?.anchorIndex).toBe(0);

    // Latching 7th anchor wins tutorial
    const finalAnchor = sim.anchors[6];
    sim.latch = null;
    sim.player.x = finalAnchor.x + 48;
    sim.player.y = finalAnchor.y;
    sim.player.vx = 0;
    sim.player.vy = -260;
    const winEvents = stepTick(sim, true);
    expect(sim.phase).toBe('won');
    expect(winEvents.some((e) => e.type === 'win')).toBe(true);
  });
});

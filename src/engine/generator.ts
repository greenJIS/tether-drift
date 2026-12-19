import {
  ANCHOR_MAX_DY,
  ANCHOR_MAX_X,
  ANCHOR_MIN_DY,
  ANCHOR_MIN_X,
  DAILY_ANCHOR_COUNT,
  FIXED_DT,
  GRAVITY,
  HYPER_MAX_R,
  HYPER_MIN_R,
  INITIAL_ENDLESS_BUFFER,
  LATCH_RANGE,
  MIN_LAUNCH_SPEED,
  PLAYER_RADIUS,
  WALL_MARGIN,
  WALL_RESTITUTION,
  WORLD_W,
} from './constants';
import { deriveAnchorSeed, mulberry32 } from './prng';
import type { Anchor, AnchorKind, BarrierGate, GameMode, StarPickup } from './types';

export interface GeneratedSegment {
  anchor: Anchor;
  star: StarPickup | null;
  gate: BarrierGate | null;
}

export function createInitialAnchor(): Anchor {
  return {
    index: 0,
    x: WORLD_W / 2,
    baseX: WORLD_W / 2,
    y: 410,
    kind: 'standard',
    amp: 0,
    phase: 0,
    speed: 0,
    visited: true,
    shattered: false,
    fragileTimerTicks: -1,
    hyperCleared: false,
    gateShattered: false,
  };
}

export function generateSegment(
  courseSeed: number,
  index: number,
  prev: Anchor
): GeneratedSegment {
  const rng = mulberry32(deriveAnchorSeed(courseSeed, index));
  const dy = ANCHOR_MIN_DY + rng() * (ANCHOR_MAX_DY - ANCHOR_MIN_DY);
  const y = prev.y - dy;

  // Pick variant after anchor #2
  let kind: AnchorKind = 'standard';
  if (index >= 3) {
    const roll = rng();
    if (roll < 0.28) {
      kind = 'oscillating';
    } else if (roll < 0.5) {
      kind = 'fragile';
    }
  }

  const amp = kind === 'oscillating' ? 20 + rng() * 20 : 0;
  const phase = kind === 'oscillating' ? rng() * Math.PI * 2 : 0;
  const speed = kind === 'oscillating' ? 1.15 + rng() * 0.75 : 0;

  // Bound horizontal delta so trajectory always reaches next anchor cleanly
  const minBound = ANCHOR_MIN_X + amp * 0.45;
  const maxBound = ANCHOR_MAX_X - amp * 0.45;
  const mag = 56 + rng() * 58; // [56, 114]
  let dir = rng() < 0.5 ? -1 : 1;
  let baseX = prev.baseX + dir * mag;
  if (baseX < minBound) {
    baseX = prev.baseX + mag;
  } else if (baseX > maxBound) {
    baseX = prev.baseX - mag;
  }
  baseX = Math.max(minBound, Math.min(maxBound, baseX));

  const anchor: Anchor = {
    index,
    x: baseX + Math.sin(phase) * amp,
    baseX,
    y,
    kind,
    amp,
    phase,
    speed,
    visited: false,
    shattered: false,
    fragileTimerTicks: -1,
    hyperCleared: false,
    gateShattered: false,
  };

  let gate: BarrierGate | null = null;
  let star: StarPickup | null = null;

  // Spawn a red barrier gate between anchors starting at index >= 4
  // Width leaves generous open side clearance while rewarding straight Hyper-Slingshot
  if (index >= 4 && rng() < 0.34) {
    const width = 108 + rng() * 24;
    const midX = (prev.baseX + baseX) * 0.5;
    const clampedX = Math.max(
      WALL_MARGIN + width * 0.5 + 16,
      Math.min(WORLD_W - WALL_MARGIN - width * 0.5 - 16, midX)
    );
    gate = {
      id: index,
      x: clampedX,
      y: prev.y - dy * 0.48,
      width,
      height: 12,
      shattered: false,
      afterAnchorIndex: prev.index,
    };
  } else if (rng() < 0.65) {
    star = {
      id: index,
      x: (prev.baseX + baseX) * 0.5 + (rng() - 0.5) * 26,
      y: prev.y - dy * 0.5,
      taken: false,
    };
  }

  return { anchor, star, gate };
}

export function generateTutorialCourse(): {
  anchors: Anchor[];
  starPickups: StarPickup[];
  gates: BarrierGate[];
  nextIndex: number;
} {
  const a0 = createInitialAnchor();
  const a1: Anchor = {
    index: 1,
    x: 190,
    baseX: 190,
    y: 276,
    kind: 'standard',
    amp: 0,
    phase: 0,
    speed: 0,
    visited: false,
    shattered: false,
    fragileTimerTicks: -1,
    hyperCleared: false,
    gateShattered: false,
  };
  const a2: Anchor = {
    index: 2,
    x: 290,
    baseX: 290,
    y: 140,
    kind: 'standard',
    amp: 0,
    phase: 0,
    speed: 0,
    visited: false,
    shattered: false,
    fragileTimerTicks: -1,
    hyperCleared: false,
    gateShattered: false,
  };
  const a3: Anchor = {
    index: 3,
    x: 230,
    baseX: 230,
    y: 4,
    kind: 'oscillating',
    amp: 34,
    phase: 0,
    speed: 1.35,
    visited: false,
    shattered: false,
    fragileTimerTicks: -1,
    hyperCleared: false,
    gateShattered: false,
  };
  const a4: Anchor = {
    index: 4,
    x: 176,
    baseX: 176,
    y: -132,
    kind: 'fragile',
    amp: 0,
    phase: 0,
    speed: 0,
    visited: false,
    shattered: false,
    fragileTimerTicks: -1,
    hyperCleared: false,
    gateShattered: false,
  };
  const a5: Anchor = {
    index: 5,
    x: 286,
    baseX: 286,
    y: -268,
    kind: 'standard',
    amp: 0,
    phase: 0,
    speed: 0,
    visited: false,
    shattered: false,
    fragileTimerTicks: -1,
    hyperCleared: false,
    gateShattered: false,
  };
  const a6: Anchor = {
    index: 6,
    x: 230,
    baseX: 230,
    y: -402,
    kind: 'standard',
    amp: 0,
    phase: 0,
    speed: 0,
    visited: false,
    shattered: false,
    fragileTimerTicks: -1,
    hyperCleared: false,
    gateShattered: false,
  };

  // Gate 1 (left side): teaches arcing / bouncing right to bypass obstacle
  const avoidGate: BarrierGate = {
    id: 1,
    x: 128,
    y: 208,
    width: 136,
    height: 12,
    shattered: false,
    afterAnchorIndex: 1,
  };

  // Gate 2 (centered): teaches charging Golden Ring shield to smash straight through
  const smashGate: BarrierGate = {
    id: 2,
    x: 260,
    y: 72,
    width: 124,
    height: 12,
    shattered: false,
    afterAnchorIndex: 2,
  };

  const star1: StarPickup = {
    id: 1,
    x: 210,
    y: 342,
    taken: false,
  };
  const star2: StarPickup = {
    id: 2,
    x: 232,
    y: -200,
    taken: false,
  };

  return {
    anchors: [a0, a1, a2, a3, a4, a5, a6],
    starPickups: [star1, star2],
    gates: [avoidGate, smashGate],
    nextIndex: 7,
  };
}

export function generateCourse(
  mode: GameMode,
  courseSeed: number
): { anchors: Anchor[]; starPickups: StarPickup[]; gates: BarrierGate[]; nextIndex: number } {
  if (mode === 'tutorial') {
    return generateTutorialCourse();
  }
  const count = mode === 'daily' ? DAILY_ANCHOR_COUNT : INITIAL_ENDLESS_BUFFER;
  const first = createInitialAnchor();
  const anchors: Anchor[] = [first];
  const starPickups: StarPickup[] = [];
  const gates: BarrierGate[] = [];

  let prev = first;
  for (let i = 1; i < count; i++) {
    const seg = generateSegment(courseSeed, i, prev);
    anchors.push(seg.anchor);
    if (seg.star) starPickups.push(seg.star);
    if (seg.gate) gates.push(seg.gate);
    prev = seg.anchor;
  }

  return { anchors, starPickups, gates, nextIndex: count };
}

/**
 * Kinematic reachability check: verifies that for every adjacent anchor pair (a, b),
 * at least one tangent release from a's golden ring at MIN_LAUNCH_SPEED enters b's capture ring.
 */
export function verifyCourseReachability(anchors: Anchor[]): boolean {
  const launchR = (HYPER_MIN_R + HYPER_MAX_R) * 0.5;
  const maxFlightTicks = Math.round(1.9 / FIXED_DT);
  const captureMargin = LATCH_RANGE * 0.92;

  for (let i = 0; i < anchors.length - 1; i++) {
    const a = anchors[i];
    const b = anchors[i + 1];
    let reachable = false;

    for (let deg = 0; deg < 360; deg += 10) {
      const angle = (deg * Math.PI) / 180;
      for (const sign of [-1, 1] as const) {
        let px = a.baseX + Math.cos(angle) * launchR;
        let py = a.y + Math.sin(angle) * launchR;
        let vx = -Math.sin(angle) * sign * MIN_LAUNCH_SPEED;
        let vy = Math.cos(angle) * sign * MIN_LAUNCH_SPEED;

        for (let t = 0; t < maxFlightTicks; t++) {
          vy += GRAVITY * FIXED_DT;
          px += vx * FIXED_DT;
          py += vy * FIXED_DT;

          if (px < WALL_MARGIN) {
            px = WALL_MARGIN;
            vx = Math.abs(vx) * WALL_RESTITUTION;
          } else if (px > WORLD_W - WALL_MARGIN) {
            px = WORLD_W - WALL_MARGIN;
            vx = -Math.abs(vx) * WALL_RESTITUTION;
          }

          if (Math.hypot(px - b.baseX, py - b.y) <= captureMargin - PLAYER_RADIUS * 0) {
            reachable = true;
            break;
          }
          if (py > a.y + 120) break;
        }
        if (reachable) break;
      }
      if (reachable) break;
    }

    if (!reachable) return false;
  }

  return true;
}

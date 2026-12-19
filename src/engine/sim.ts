import {
  BASE_ORBIT_SPEED,
  CAMERA_PLAYER_Y_RATIO,
  CORE_RADIUS,
  DAILY_ANCHOR_COUNT,
  DECAY_RATE,
  FIXED_DT,
  FRAGILE_SHATTER_TICKS,
  GATE_HIT_STOP_TICKS,
  GRAVITY,
  HIT_STOP_TICKS,
  HYPER_INVULN_TICKS,
  HYPER_MAX_R,
  HYPER_MIN_R,
  HYPER_SPEED_MULT,
  LATCH_MAX_R,
  LATCH_MIN_R,
  LATCH_RANGE,
  MAX_LAUNCH_SPEED,
  MAX_ORBIT_SPEED,
  MIN_LAUNCH_SPEED,
  MIN_ORBIT_SPEED,
  PLAYER_RADIUS,
  REF_ORBIT_R,
  WALL_MARGIN,
  WALL_RESTITUTION,
  WORLD_H,
  WORLD_W,
} from './constants';
import { generateCourse, generateSegment } from './generator';
import type {
  Anchor,
  BarrierGate,
  GameMode,
  PoseSnapshot,
  SimEvent,
  SimulationState,
} from './types';

function clamp(v: number, lo: number, hi: number): number {
  return v < lo ? lo : v > hi ? hi : v;
}

export function computeOrbitSpeed(r: number): number {
  return clamp(
    BASE_ORBIT_SPEED * Math.pow(REF_ORBIT_R / Math.max(CORE_RADIUS, r), 0.25),
    MIN_ORBIT_SPEED,
    MAX_ORBIT_SPEED
  );
}

export function isHyperRadius(r: number): boolean {
  return r >= HYPER_MIN_R && r <= HYPER_MAX_R;
}

function capturePose(state: SimulationState): PoseSnapshot {
  return {
    x: state.player.x,
    y: state.player.y,
    vx: state.player.vx,
    vy: state.player.vy,
    camY: state.camY,
    latchAnchorIndex: state.latch ? state.latch.anchorIndex : null,
    latchR: state.latch ? state.latch.r : 0,
    latchAngle: state.latch ? state.latch.angle : 0,
    omega: state.latch ? state.latch.omega : 0,
    invulnTicks: state.invulnTicks,
  };
}

export function createSimulation(options: {
  mode: GameMode;
  seed: number;
  dateKey?: string;
}): SimulationState {
  const { anchors, starPickups, gates, nextIndex } = generateCourse(options.mode, options.seed);
  const first = anchors[0];
  const r = REF_ORBIT_R;
  const omega = -computeOrbitSpeed(r) / r;
  const playerX = first.x + r;
  const playerY = first.y;
  const camY = first.y - WORLD_H * CAMERA_PLAYER_Y_RATIO;

  const state: SimulationState = {
    mode: options.mode,
    seed: options.seed,
    dateKey: options.dateKey,
    phase: 'ready',
    tick: 0,
    elapsedTicks: 0,
    hitStopTicks: 0,
    invulnTicks: 0,
    score: 0,
    stars: 0,
    hyperCount: 0,
    shatteredGates: 0,
    highestAnchorIndex: 0,
    camY,
    player: {
      x: playerX,
      y: playerY,
      vx: 0,
      vy: -computeOrbitSpeed(r),
      radius: PLAYER_RADIUS,
    },
    prevPose: {
      x: playerX,
      y: playerY,
      vx: 0,
      vy: -computeOrbitSpeed(r),
      camY,
      latchAnchorIndex: 0,
      latchR: r,
      latchAngle: 0,
      omega,
      invulnTicks: 0,
    },
    latch: {
      anchorIndex: 0,
      r,
      angle: 0,
      omega,
      accumulatedAngle: 0,
    },
    anchors,
    starPickups,
    gates,
    nextGeneratedIndex: nextIndex,
    crashReason: null,
    anchorOutcomes: ['normal'],
  };

  return state;
}

export function findNearestAnchor(
  anchors: Anchor[],
  px: number,
  py: number
): Anchor | null {
  let best: Anchor | null = null;
  let bestDist = LATCH_RANGE;
  for (const a of anchors) {
    if (a.shattered) continue;
    const d = Math.hypot(px - a.x, py - a.y);
    if (d <= bestDist) {
      bestDist = d;
      best = a;
    }
  }
  return best;
}

function circleIntersectsGate(px: number, py: number, pr: number, g: BarrierGate): boolean {
  const halfW = g.width * 0.5;
  const halfH = g.height * 0.5;
  const closestX = clamp(px, g.x - halfW, g.x + halfW);
  const closestY = clamp(py, g.y - halfH, g.y + halfH);
  const dx = px - closestX;
  const dy = py - closestY;
  return dx * dx + dy * dy <= pr * pr;
}

function releaseLatch(state: SimulationState, isHyper: boolean, events: SimEvent[]): void {
  if (!state.latch) return;
  const anchor = state.anchors[state.latch.anchorIndex];
  const baseSpeed = computeOrbitSpeed(state.latch.r);
  let launchSpeed = clamp(baseSpeed * 1.18, MIN_LAUNCH_SPEED, MAX_LAUNCH_SPEED);

  if (isHyper) {
    launchSpeed *= HYPER_SPEED_MULT;
    state.invulnTicks = HYPER_INVULN_TICKS;
    state.hitStopTicks = HIT_STOP_TICKS;
    state.hyperCount += 1;
    state.score += 3;
    anchor.hyperCleared = true;
    state.anchorOutcomes[anchor.index] = 'hyper';
  }

  const sign = state.latch.omega >= 0 ? 1 : -1;
  state.player.vx = -Math.sin(state.latch.angle) * sign * launchSpeed;
  state.player.vy = Math.cos(state.latch.angle) * sign * launchSpeed;

  if (anchor.index === 0 && state.player.vy > -120) {
    state.player.vy = -Math.abs(launchSpeed) * 0.8;
  }

  if (anchor.kind === 'fragile' && !anchor.shattered) {
    anchor.fragileTimerTicks = FRAGILE_SHATTER_TICKS;
  }

  state.latch = null;
  events.push({
    type: 'release',
    anchorIndex: anchor.index,
    x: state.player.x,
    y: state.player.y,
    hyper: isHyper,
  });
}

function tryLatch(state: SimulationState, events: SimEvent[]): void {
  if (state.latch) return;
  const target = findNearestAnchor(state.anchors, state.player.x, state.player.y);
  if (!target) return;

  const dx = state.player.x - target.x;
  const dy = state.player.y - target.y;
  const r = clamp(Math.hypot(dx, dy), LATCH_MIN_R, LATCH_MAX_R);
  const angle = Math.atan2(dy, dx);
  const cross = dx * state.player.vy - dy * state.player.vx;
  const speed = computeOrbitSpeed(r);
  const omega = (cross >= 0 ? 1 : -1) * (speed / r);

  state.latch = {
    anchorIndex: target.index,
    r,
    angle,
    omega,
    accumulatedAngle: 0,
  };

  const firstVisit = !target.visited;
  if (firstVisit) {
    target.visited = true;
    state.score += 1;
    if (target.index > state.highestAnchorIndex) {
      state.highestAnchorIndex = target.index;
    }
    state.anchorOutcomes[target.index] = 'normal';
  }

  events.push({
    type: 'latch',
    anchorIndex: target.index,
    x: target.x,
    y: target.y,
    firstVisit,
  });

  if (state.mode === 'daily' && target.index === DAILY_ANCHOR_COUNT - 1) {
    state.phase = 'won';
    state.score += 10;
    events.push({
      type: 'win',
      score: state.score,
      elapsedTicks: state.elapsedTicks,
      x: target.x,
      y: target.y,
    });
  } else if (state.mode === 'tutorial' && target.index === state.anchors.length - 1) {
    state.phase = 'won';
    events.push({
      type: 'win',
      score: state.score,
      elapsedTicks: state.elapsedTicks,
      x: target.x,
      y: target.y,
    });
  }
}

function rewindTutorialCheckpoint(
  state: SimulationState,
  reason: 'core' | 'gate' | 'fall',
  events: SimEvent[]
): void {
  const cpIndex = Math.min(state.highestAnchorIndex, state.anchors.length - 2);
  const anchor = state.anchors[cpIndex];
  anchor.shattered = false;
  anchor.fragileTimerTicks = -1;

  // Restore any gate after checkpoint if it wasn't cleared yet
  for (const g of state.gates) {
    if (g.afterAnchorIndex >= cpIndex) {
      g.shattered = false;
    }
  }

  const r = REF_ORBIT_R;
  const speed = computeOrbitSpeed(r);
  const omega = -speed / r;
  state.latch = {
    anchorIndex: cpIndex,
    r,
    angle: 0,
    omega,
    accumulatedAngle: 0,
  };
  state.invulnTicks = 0;
  state.hitStopTicks = 0;
  state.crashReason = reason;
  state.player.x = anchor.x + r;
  state.player.y = anchor.y;
  state.player.vx = 0;
  state.player.vy = -speed;
  state.camY = anchor.y - WORLD_H * CAMERA_PLAYER_Y_RATIO;
  state.prevPose = capturePose(state);

  events.push({
    type: 'latch',
    anchorIndex: cpIndex,
    x: anchor.x,
    y: anchor.y,
    firstVisit: false,
  });
}

export function stepTick(state: SimulationState, isHolding: boolean): SimEvent[] {
  const events: SimEvent[] = [];

  if (state.phase === 'paused' || state.phase === 'won' || state.phase === 'over') {
    state.prevPose = capturePose(state);
    return events;
  }

  state.prevPose = capturePose(state);

  if (state.phase === 'ready') {
    const l = state.latch;
    if (l) {
      const a = state.anchors[l.anchorIndex];
      l.angle += l.omega * FIXED_DT;
      state.player.x = a.x + Math.cos(l.angle) * l.r;
      state.player.y = a.y + Math.sin(l.angle) * l.r;
    }
    if (isHolding) {
      state.phase = 'playing';
      events.push({
        type: 'latch',
        anchorIndex: 0,
        x: state.anchors[0].x,
        y: state.anchors[0].y,
        firstVisit: false,
      });
    } else {
      return events;
    }
  }

  state.tick += 1;
  state.elapsedTicks += 1;

  if (state.hitStopTicks > 0) {
    state.hitStopTicks -= 1;
    return events;
  }

  // Update oscillating anchors & fragile timers deterministically from elapsedTicks
  const simTime = state.elapsedTicks * FIXED_DT;
  for (const a of state.anchors) {
    if (a.amp > 0) {
      a.x = a.baseX + Math.sin(simTime * a.speed + a.phase) * a.amp;
    }
    if (!a.shattered && a.fragileTimerTicks > 0) {
      a.fragileTimerTicks -= 1;
      if (a.fragileTimerTicks === 0) {
        a.shattered = true;
        a.fragileTimerTicks = -1;
        events.push({ type: 'fragileShatter', anchorIndex: a.index, x: a.x, y: a.y });
      }
    }
  }

  if (state.invulnTicks > 0) {
    state.invulnTicks -= 1;
  }

  if (state.latch) {
    const l = state.latch;
    const anchor = state.anchors[l.anchorIndex];

    if (!isHolding) {
      releaseLatch(state, isHyperRadius(l.r), events);
    } else {
      l.r -= DECAY_RATE * FIXED_DT;
      if (l.r <= CORE_RADIUS) {
        l.r = CORE_RADIUS;
        state.player.x = anchor.x + Math.cos(l.angle) * l.r;
        state.player.y = anchor.y + Math.sin(l.angle) * l.r;
        if (state.mode === 'tutorial') {
          rewindTutorialCheckpoint(state, 'core', events);
          return events;
        }
        state.phase = 'over';
        state.crashReason = 'core';
        state.latch = null;
        events.push({
          type: 'crash',
          reason: 'core',
          x: state.player.x,
          y: state.player.y,
        });
        return events;
      }

      const speed = computeOrbitSpeed(l.r);
      const sign = l.omega >= 0 ? 1 : -1;
      l.omega = sign * (speed / l.r);
      const dAngle = l.omega * FIXED_DT;
      l.angle += dAngle;
      l.accumulatedAngle += Math.abs(dAngle);

      state.player.x = anchor.x + Math.cos(l.angle) * l.r;
      state.player.y = anchor.y + Math.sin(l.angle) * l.r;

      if (anchor.kind === 'fragile' && l.accumulatedAngle >= Math.PI * 2) {
        releaseLatch(state, false, events);
        anchor.shattered = true;
        anchor.fragileTimerTicks = -1;
        events.push({ type: 'fragileShatter', anchorIndex: anchor.index, x: anchor.x, y: anchor.y });
      }
    }
  } else {
    state.player.vy += GRAVITY * FIXED_DT;
    state.player.x += state.player.vx * FIXED_DT;
    state.player.y += state.player.vy * FIXED_DT;

    if (state.player.x < WALL_MARGIN) {
      state.player.x = WALL_MARGIN;
      state.player.vx = Math.abs(state.player.vx) * WALL_RESTITUTION;
      events.push({ type: 'wallBounce', x: state.player.x, y: state.player.y });
    } else if (state.player.x > WORLD_W - WALL_MARGIN) {
      state.player.x = WORLD_W - WALL_MARGIN;
      state.player.vx = -Math.abs(state.player.vx) * WALL_RESTITUTION;
      events.push({ type: 'wallBounce', x: state.player.x, y: state.player.y });
    }

    for (const g of state.gates) {
      if (g.shattered) continue;
      if (circleIntersectsGate(state.player.x, state.player.y, state.player.radius, g)) {
        if (state.invulnTicks > 0) {
          g.shattered = true;
          state.shatteredGates += 1;
          state.score += 5;
          state.hitStopTicks = GATE_HIT_STOP_TICKS;
          const afterAnchor = state.anchors[g.afterAnchorIndex];
          if (afterAnchor) {
            afterAnchor.gateShattered = true;
            state.anchorOutcomes[afterAnchor.index] = 'shatter';
          }
          events.push({ type: 'gateShatter', gateId: g.id, x: g.x, y: g.y });
        } else {
          if (state.mode === 'tutorial') {
            rewindTutorialCheckpoint(state, 'gate', events);
            return events;
          }
          state.phase = 'over';
          state.crashReason = 'gate';
          events.push({ type: 'crash', reason: 'gate', x: state.player.x, y: state.player.y });
          return events;
        }
      }
    }

    if (isHolding) {
      tryLatch(state, events);
    }
  }

  for (const s of state.starPickups) {
    if (!s.taken && Math.hypot(state.player.x - s.x, state.player.y - s.y) < 20) {
      s.taken = true;
      state.stars += 1;
      state.score += 2;
      events.push({ type: 'star', starId: s.id, x: s.x, y: s.y });
    }
  }

  const desiredCam = state.player.y - WORLD_H * CAMERA_PLAYER_Y_RATIO;
  if (desiredCam < state.camY) {
    state.camY += (desiredCam - state.camY) * Math.min(1, FIXED_DT * 6);
  }

  if (state.mode === 'endless') {
    while (state.anchors[state.anchors.length - 1].y > state.camY - 320) {
      const last = state.anchors[state.anchors.length - 1];
      const seg = generateSegment(state.seed, state.nextGeneratedIndex, last);
      state.anchors.push(seg.anchor);
      if (seg.star) state.starPickups.push(seg.star);
      if (seg.gate) state.gates.push(seg.gate);
      state.nextGeneratedIndex += 1;
    }
  }

  if (state.phase === 'playing' && !state.latch && state.player.y - state.camY > WORLD_H + 42) {
    if (state.mode === 'tutorial') {
      rewindTutorialCheckpoint(state, 'fall', events);
      return events;
    }
    state.phase = 'over';
    state.crashReason = 'fall';
    events.push({ type: 'crash', reason: 'fall', x: state.player.x, y: state.player.y });
  }

  return events;
}

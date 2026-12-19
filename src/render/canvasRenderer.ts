import {
  CORE_RADIUS,
  DAILY_ANCHOR_COUNT,
  FRAGILE_SHATTER_TICKS,
  HYPER_MAX_R,
  HYPER_MIN_R,
  LATCH_RANGE,
  PLAYER_RADIUS,
  WALL_MARGIN,
  WORLD_H,
  WORLD_W,
} from '../engine/constants';
import { findNearestAnchor, isHyperRadius } from '../engine/sim';
import type { Anchor, SimEvent, SimulationState } from '../engine/types';
import { drawOrbitBackground } from './background';
import type { ThemePalette } from './theme';

const WALL_THICKNESS = WALL_MARGIN - PLAYER_RADIUS;

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
  color: string;
}

interface Shard {
  x: number;
  y: number;
  vx: number;
  vy: number;
  rot: number;
  vRot: number;
  w: number;
  h: number;
  life: number;
  maxLife: number;
  color: string;
}

interface RingPulse {
  x: number;
  y: number;
  r: number;
  maxR: number;
  life: number;
  maxLife: number;
  color: string;
  startAngle?: number;
  endAngle?: number;
}

interface WallFlash {
  side: 'left' | 'right';
  y: number;
  life: number;
  maxLife: number;
}

interface Afterimage {
  x: number;
  y: number;
  heading: number;
  life: number;
  maxLife: number;
}

interface FloatingPopup {
  x: number;
  y: number;
  vy: number;
  text: string;
  color: string;
  life: number;
  maxLife: number;
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function clamp(v: number, lo: number, hi: number): number {
  return v < lo ? lo : v > hi ? hi : v;
}

export class CanvasRenderer {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private trail: Array<{ x: number; y: number }> = [];
  private ghostTrail: Array<{ x: number; y: number }> = [];
  private particles: Particle[] = [];
  private shards: Shard[] = [];
  private pulses: RingPulse[] = [];
  private wallFlashes: WallFlash[] = [];
  private afterimages: Afterimage[] = [];
  private popups: FloatingPopup[] = [];

  private shake = 0;
  private flashAlpha = 0;
  private flashColor = '#fbbf24';
  private animTime = 0;
  private dpr = 1;

  private lastLatchIndex: number | null = 0;
  private latchAge = 0;
  private wasInHyper = false;
  private afterimageCooldown = 0;
  private wallBounceSquash = 0;
  private releaseStretch = 0;

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('2D canvas context unavailable');
    }
    this.ctx = ctx;
    this.resize();
  }

  resize(): void {
    const rect = this.canvas.getBoundingClientRect();
    const cssW = Math.max(1, rect.width || WORLD_W);
    const cssH = Math.max(1, rect.height || WORLD_H);
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    const pxW = Math.round(cssW * this.dpr);
    const pxH = Math.round(cssH * this.dpr);
    if (this.canvas.width !== pxW || this.canvas.height !== pxH) {
      this.canvas.width = pxW;
      this.canvas.height = pxH;
    }
  }

  resetFx(): void {
    this.trail = [];
    this.ghostTrail = [];
    this.particles = [];
    this.shards = [];
    this.pulses = [];
    this.wallFlashes = [];
    this.afterimages = [];
    this.popups = [];
    this.shake = 0;
    this.flashAlpha = 0;
    this.lastLatchIndex = 0;
    this.latchAge = 0;
    this.wasInHyper = false;
    this.afterimageCooldown = 0;
    this.wallBounceSquash = 0;
    this.releaseStretch = 0;
  }

  handleEvents(events: SimEvent[], palette: ThemePalette, reducedMotion: boolean): void {
    for (const ev of events) {
      switch (ev.type) {
        case 'latch':
          this.latchAge = 0;
          this.wasInHyper = false;
          this.spawnSparks(ev.x, ev.y, palette.tether, 8, 130);
          this.pulses.push({
            x: ev.x,
            y: ev.y,
            r: LATCH_RANGE * 0.85,
            maxR: 36,
            life: 0.24,
            maxLife: 0.24,
            color: palette.tether,
          });
          if (ev.firstVisit) {
            this.addPopup(ev.x, ev.y - 26, '+1', palette.tether);
          }
          break;

        case 'release':
          this.releaseStretch = 0.16;
          if (ev.hyper) {
            this.spawnSparks(ev.x, ev.y, palette.hyperRing, 20, 230);
            this.pulses.push({
              x: ev.x,
              y: ev.y,
              r: 12,
              maxR: 78,
              life: 0.36,
              maxLife: 0.36,
              color: palette.hyperRing,
            });
            this.addPopup(ev.x, ev.y - 18, '⚡ +3 HYPER', palette.hyperRing);
            if (!reducedMotion) {
              this.shake = Math.max(this.shake, 5.5);
              this.flashAlpha = 0.16;
              this.flashColor = palette.hyperRing;
            }
          } else {
            this.spawnSparks(ev.x, ev.y, palette.tether, 9, 140);
          }
          break;

        case 'gateShatter':
          this.spawnSparks(ev.x, ev.y, palette.hazard, 16, 250);
          this.spawnSparks(ev.x, ev.y, palette.hyperRing, 10, 190);
          this.spawnGateShards(ev.x, ev.y, palette);
          this.addPopup(ev.x, ev.y - 16, '💥 +5 SHATTER!', palette.hyperRing);
          if (!reducedMotion) {
            this.shake = Math.max(this.shake, 7.5);
          }
          break;

        case 'star':
          this.spawnSparks(ev.x, ev.y, palette.starPickup, 12, 160);
          this.pulses.push({
            x: ev.x,
            y: ev.y,
            r: 6,
            maxR: 34,
            life: 0.28,
            maxLife: 0.28,
            color: palette.starPickup,
          });
          this.addPopup(ev.x, ev.y - 14, '★ +2', palette.starPickup);
          break;

        case 'fragileShatter':
          this.spawnFragileShards(ev.x, ev.y, palette.fragileRing);
          this.spawnSparks(ev.x, ev.y, palette.fragileRing, 12, 160);
          break;

        case 'wallBounce': {
          const isLeft = ev.x < WORLD_W * 0.5;
          const wallX = isLeft ? WALL_THICKNESS : WORLD_W - WALL_THICKNESS;
          this.wallBounceSquash = 0.15;
          this.wallFlashes.push({
            side: isLeft ? 'left' : 'right',
            y: ev.y,
            life: 0.34,
            maxLife: 0.34,
          });
          this.pulses.push({
            x: wallX,
            y: ev.y,
            r: 4,
            maxR: 46,
            life: 0.3,
            maxLife: 0.3,
            color: palette.wallFlash,
            startAngle: isLeft ? -Math.PI * 0.45 : Math.PI * 0.55,
            endAngle: isLeft ? Math.PI * 0.45 : Math.PI * 1.45,
          });
          this.spawnWallSparks(wallX, ev.y, isLeft ? 1 : -1, palette.wallFlash);
          if (!reducedMotion) {
            this.shake = Math.max(this.shake, 3);
          }
          break;
        }

        case 'crash':
          this.spawnSparks(ev.x, ev.y, palette.hazard, 26, 250);
          this.pulses.push({
            x: ev.x,
            y: ev.y,
            r: 8,
            maxR: 68,
            life: 0.38,
            maxLife: 0.38,
            color: palette.hazard,
          });
          if (!reducedMotion) {
            this.shake = 12;
            this.flashAlpha = 0.22;
            this.flashColor = palette.hazard;
          }
          break;

        case 'win':
          this.spawnSparks(ev.x, ev.y, palette.hyperRing, 32, 270);
          this.spawnSparks(ev.x, ev.y, palette.tether, 22, 230);
          this.pulses.push({
            x: ev.x,
            y: ev.y,
            r: 14,
            maxR: 110,
            life: 0.55,
            maxLife: 0.55,
            color: palette.hyperRing,
          });
          this.addPopup(ev.x, ev.y - 26, '25/25 CLEAR!', palette.hyperRing);
          break;
      }
    }
  }

  private addPopup(x: number, y: number, text: string, color: string): void {
    this.popups.push({
      x: clamp(x, 56, WORLD_W - 56),
      y,
      vy: -36,
      text,
      color,
      life: 0.75,
      maxLife: 0.75,
    });
  }

  private spawnSparks(x: number, y: number, color: string, count: number, maxSpeed: number): void {
    for (let i = 0; i < count; i++) {
      const a = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.4;
      const sp = 55 + Math.random() * maxSpeed;
      const life = 0.28 + Math.random() * 0.22;
      this.particles.push({
        x,
        y,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp,
        life,
        maxLife: life,
        size: 2.2 + Math.random() * 1.8,
        color,
      });
    }
  }

  private spawnWallSparks(x: number, y: number, dirX: 1 | -1, color: string): void {
    for (let i = 0; i < 10; i++) {
      const spread = (Math.random() - 0.5) * Math.PI * 0.85;
      const sp = 75 + Math.random() * 135;
      const life = 0.22 + Math.random() * 0.16;
      this.particles.push({
        x,
        y,
        vx: Math.cos(spread) * sp * dirX,
        vy: Math.sin(spread) * sp,
        life,
        maxLife: life,
        size: 2 + Math.random() * 1.6,
        color,
      });
    }
  }

  private spawnGateShards(cx: number, cy: number, palette: ThemePalette): void {
    for (let i = 0; i < 8; i++) {
      const side = i < 4 ? -1 : 1;
      const offset = (i - 3.5) * 14;
      this.shards.push({
        x: cx + offset,
        y: cy,
        vx: side * (65 + Math.random() * 120) + (Math.random() - 0.5) * 40,
        vy: -90 - Math.random() * 140,
        rot: Math.random() * Math.PI,
        vRot: side * (5 + Math.random() * 8),
        w: 14,
        h: 7,
        life: 0.55 + Math.random() * 0.2,
        maxLife: 0.75,
        color: i % 3 === 0 ? palette.hyperRing : palette.hazard,
      });
    }
  }

  private spawnFragileShards(cx: number, cy: number, color: string): void {
    for (let i = 0; i < 7; i++) {
      const a = (Math.PI * 2 * i) / 7;
      const sp = 70 + Math.random() * 90;
      this.shards.push({
        x: cx + Math.cos(a) * 18,
        y: cy + Math.sin(a) * 18,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp - 40,
        rot: a,
        vRot: (Math.random() - 0.5) * 12,
        w: 11,
        h: 4,
        life: 0.5,
        maxLife: 0.5,
        color,
      });
    }
  }

  updateFx(dt: number, state: SimulationState, ghostState: SimulationState | null): void {
    this.animTime += dt;
    this.wallBounceSquash = Math.max(0, this.wallBounceSquash - dt);
    this.releaseStretch = Math.max(0, this.releaseStretch - dt);

    const curLatchIndex = state.latch ? state.latch.anchorIndex : null;
    if (curLatchIndex !== this.lastLatchIndex) {
      this.lastLatchIndex = curLatchIndex;
      this.latchAge = 0;
      this.wasInHyper = false;
    } else if (curLatchIndex !== null) {
      this.latchAge += dt;
    }

    if (state.phase === 'playing' && state.latch && isHyperRadius(state.latch.r)) {
      if (!this.wasInHyper) {
        this.wasInHyper = true;
        const a = state.anchors[state.latch.anchorIndex];
        this.pulses.push({
          x: a.x,
          y: a.y,
          r: HYPER_MAX_R + 6,
          maxR: HYPER_MAX_R - 8,
          life: 0.22,
          maxLife: 0.22,
          color: '#fbbf24',
        });
      }
    }

    if (state.phase === 'playing' || state.phase === 'ready') {
      this.trail.push({ x: state.player.x, y: state.player.y });
      if (this.trail.length > 20) this.trail.shift();

      if (ghostState && ghostState.phase === 'playing') {
        this.ghostTrail.push({ x: ghostState.player.x, y: ghostState.player.y });
        if (this.ghostTrail.length > 14) this.ghostTrail.shift();
      }

      if (state.invulnTicks > 0 && !state.latch) {
        this.afterimageCooldown -= dt;
        if (this.afterimageCooldown <= 0) {
          this.afterimageCooldown = 0.028;
          const heading = Math.atan2(state.player.vy, state.player.vx) + Math.PI / 2;
          this.afterimages.push({
            x: state.player.x,
            y: state.player.y,
            heading,
            life: 0.22,
            maxLife: 0.22,
          });
        }
      }
    }

    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.life -= dt;
      if (p.life <= 0) this.particles.splice(i, 1);
    }

    for (let i = this.shards.length - 1; i >= 0; i--) {
      const s = this.shards[i];
      s.vy += 260 * dt;
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      s.rot += s.vRot * dt;
      s.life -= dt;
      if (s.life <= 0) this.shards.splice(i, 1);
    }

    for (let i = this.pulses.length - 1; i >= 0; i--) {
      const p = this.pulses[i];
      p.life -= dt;
      const progress = 1 - Math.max(0, p.life / p.maxLife);
      p.r = p.r + (p.maxR - p.r) * Math.min(1, progress * 0.45 + dt * 8);
      if (p.life <= 0) this.pulses.splice(i, 1);
    }

    for (let i = this.wallFlashes.length - 1; i >= 0; i--) {
      this.wallFlashes[i].life -= dt;
      if (this.wallFlashes[i].life <= 0) this.wallFlashes.splice(i, 1);
    }

    for (let i = this.afterimages.length - 1; i >= 0; i--) {
      this.afterimages[i].life -= dt;
      if (this.afterimages[i].life <= 0) this.afterimages.splice(i, 1);
    }

    for (let i = this.popups.length - 1; i >= 0; i--) {
      const pop = this.popups[i];
      pop.y += pop.vy * dt;
      pop.life -= dt;
      if (pop.life <= 0) this.popups.splice(i, 1);
    }

    this.shake = Math.max(0, this.shake - dt * 34);
    this.flashAlpha = Math.max(0, this.flashAlpha - dt * 1.4);
  }

  render(
    state: SimulationState,
    ghostState: SimulationState | null,
    alpha: number,
    palette: ThemePalette,
    reducedMotion: boolean
  ): void {
    this.resize();
    const ctx = this.ctx;
    const canvasW = this.canvas.width;
    const canvasH = this.canvas.height;

    ctx.save();
    const scale = Math.min(canvasW / WORLD_W, canvasH / WORLD_H);
    const viewH = Math.max(WORLD_H, canvasH / scale);
    const extraTop = (viewH - WORLD_H) * 0.5;
    const offsetX = (canvasW - WORLD_W * scale) * 0.5;
    const offsetY = (canvasH - viewH * scale) * 0.5;

    ctx.fillStyle = palette.bgVoid;
    ctx.fillRect(0, 0, canvasW, canvasH);

    ctx.translate(offsetX, offsetY);
    ctx.scale(scale, scale);

    ctx.beginPath();
    ctx.rect(0, 0, WORLD_W, viewH);
    ctx.clip();

    const camY = lerp(state.prevPose.camY, state.camY, alpha);
    const viewTopWorld = camY - extraTop;
    const viewBottomWorld = viewTopWorld + viewH;
    const px = lerp(state.prevPose.x, state.player.x, alpha);
    const py = lerp(state.prevPose.y, state.player.y, alpha);

    drawOrbitBackground(ctx, palette, viewTopWorld, this.animTime, reducedMotion, viewH);

    ctx.save();
    const sx = !reducedMotion && this.shake > 0 ? (Math.random() - 0.5) * this.shake : 0;
    const sy = !reducedMotion && this.shake > 0 ? (Math.random() - 0.5) * this.shake : 0;
    ctx.translate(sx, sy - viewTopWorld);

    // Daily / Tutorial finish line banner above final anchor
    if (
      (state.mode === 'daily' && state.anchors.length === DAILY_ANCHOR_COUNT) ||
      state.mode === 'tutorial'
    ) {
      const finishA = state.anchors[state.anchors.length - 1];
      if (finishA.y > viewTopWorld - 120 && finishA.y < viewBottomWorld + 120) {
        const label =
          state.mode === 'tutorial'
            ? `TRAINING GOAL • ${state.anchors.length}/${state.anchors.length}`
            : 'FINISH • ANCHOR 25/25';
        this.drawFinishBanner(
          ctx,
          finishA.y - 44,
          palette,
          reducedMotion ? 0 : this.animTime,
          label
        );
      }
    }

    // Stars
    for (const s of state.starPickups) {
      if (s.taken || s.y < viewTopWorld - 60 || s.y > viewBottomWorld + 60) continue;
      this.drawStar(ctx, s.x, s.y, palette, reducedMotion ? 0 : this.animTime);
    }

    // Red Barrier Gates
    for (const g of state.gates) {
      if (g.shattered || g.y < viewTopWorld - 60 || g.y > viewBottomWorld + 60) continue;
      this.drawGate(
        ctx,
        g.x,
        g.y,
        g.width,
        g.height,
        state.invulnTicks > 0,
        palette,
        reducedMotion ? 0 : this.animTime
      );
    }

    const nearest = !state.latch ? findNearestAnchor(state.anchors, px, py) : null;

    // Anchors
    for (const a of state.anchors) {
      if (a.shattered || a.y < viewTopWorld - 130 || a.y > viewBottomWorld + 130) continue;
      const isActive = state.latch?.anchorIndex === a.index;
      const isTarget = nearest?.index === a.index || isActive;
      const activeR = isActive && state.latch ? state.latch.r : null;
      this.drawAnchor(
        ctx,
        a,
        isTarget,
        isActive,
        activeR,
        palette,
        reducedMotion ? 0 : this.animTime,
        reducedMotion
      );
    }

    // Active tether + elastic snap + danger vibration + tangent vector
    if (state.latch) {
      const a = state.anchors[state.latch.anchorIndex];
      const angle = lerp(state.prevPose.latchAngle, state.latch.angle, alpha);
      const r = lerp(state.prevPose.latchR, state.latch.r, alpha);
      this.drawTetherAndRay(ctx, a, px, py, r, angle, state.latch.omega, palette, reducedMotion);
    }

    // Ghost trail & translucent ghost ship
    if (ghostState && ghostState.phase === 'playing') {
      const gx = lerp(ghostState.prevPose.x, ghostState.player.x, alpha);
      const gy = lerp(ghostState.prevPose.y, ghostState.player.y, alpha);
      if (gy > viewTopWorld - 80 && gy < viewBottomWorld + 80) {
        for (let i = 1; i < this.ghostTrail.length; i++) {
          ctx.strokeStyle = palette.ghostStroke;
          ctx.globalAlpha = (i / this.ghostTrail.length) * 0.3;
          ctx.lineWidth = (i / this.ghostTrail.length) * 4;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(this.ghostTrail[i - 1].x, this.ghostTrail[i - 1].y);
          ctx.lineTo(this.ghostTrail[i].x, this.ghostTrail[i].y);
          ctx.stroke();
        }
        ctx.globalAlpha = 1;

        const heading = Math.atan2(ghostState.player.vy, ghostState.player.vx) + Math.PI / 2;
        this.drawChevronShip(
          ctx,
          gx,
          gy,
          heading,
          palette.ghostFill,
          palette.ghostStroke,
          true,
          1,
          1
        );

        ctx.fillStyle = palette.ghostStroke;
        ctx.font = '700 10px "Share Tech Mono", ui-monospace, monospace';
        ctx.textAlign = 'center';
        ctx.fillText('GHOST', gx, gy - 15);
      }
    }

    // Hyper phase afterimages
    for (const img of this.afterimages) {
      ctx.save();
      ctx.globalAlpha = (img.life / img.maxLife) * 0.48;
      this.drawChevronShip(
        ctx,
        img.x,
        img.y,
        img.heading,
        palette.hyperRing,
        palette.hyperRing,
        false,
        0.92,
        1.08
      );
      ctx.restore();
    }

    // Player trail
    for (let i = 1; i < this.trail.length; i++) {
      const frac = i / this.trail.length;
      ctx.globalAlpha = frac * 0.5;
      ctx.strokeStyle = state.invulnTicks > 0 ? palette.hyperRing : palette.tether;
      ctx.lineWidth = frac * 6;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(this.trail[i - 1].x, this.trail[i - 1].y);
      ctx.lineTo(this.trail[i].x, this.trail[i].y);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;

    // Ring pulses (including wall bounce shockwaves)
    for (const p of this.pulses) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, p.life / p.maxLife) * 0.78;
      ctx.strokeStyle = p.color;
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, p.startAngle ?? 0, p.endAngle ?? Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // Player ship + thruster flame
    if (state.phase !== 'over') {
      let heading = 0;
      if (state.latch) {
        const sign = state.latch.omega >= 0 ? 1 : -1;
        const tx = -Math.sin(state.latch.angle) * sign;
        const ty = Math.cos(state.latch.angle) * sign;
        heading = Math.atan2(ty, tx) + Math.PI / 2;
      } else {
        heading = Math.atan2(state.player.vy, state.player.vx) + Math.PI / 2;
      }

      if (!state.latch && state.phase === 'playing') {
        this.drawThrusterFlame(
          ctx,
          px,
          py,
          heading,
          state.invulnTicks > 0,
          palette,
          reducedMotion ? 0 : this.animTime
        );
      }

      if (state.invulnTicks > 0) {
        ctx.save();
        ctx.strokeStyle = palette.hyperRing;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(px, py, 16, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      let scaleX = 1;
      let scaleY = 1;
      if (!reducedMotion) {
        if (this.wallBounceSquash > 0) {
          const f = this.wallBounceSquash / 0.15;
          scaleX = 1 - f * 0.24;
          scaleY = 1 + f * 0.24;
        } else if (this.releaseStretch > 0) {
          const f = this.releaseStretch / 0.16;
          scaleX = 1 - f * 0.16;
          scaleY = 1 + f * 0.24;
        }
      }

      this.drawChevronShip(
        ctx,
        px,
        py,
        heading,
        palette.shipFill,
        state.invulnTicks > 0 ? palette.hyperRing : palette.shipStroke,
        false,
        scaleX,
        scaleY
      );
    }

    // Sparks & rotating debris shards
    for (const p of this.particles) {
      ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    for (const s of this.shards) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, s.life / s.maxLife);
      ctx.translate(s.x, s.y);
      ctx.rotate(s.rot);
      ctx.fillStyle = s.color;
      ctx.fillRect(-s.w * 0.5, -s.h * 0.5, s.w, s.h);
      ctx.restore();
    }

    // Floating score / status popups
    for (const pop of this.popups) {
      ctx.save();
      ctx.globalAlpha = Math.min(1, (pop.life / pop.maxLife) * 1.6);
      ctx.fillStyle = pop.color;
      ctx.font = '700 11px "Orbitron", "Share Tech Mono", monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(pop.text, pop.x, pop.y);
      ctx.restore();
    }

    // Containment walls rendered in world-Y so ticks scroll smoothly with camera
    this.drawContainmentWalls(ctx, viewTopWorld, viewH, palette);

    ctx.restore();

    // Screen flash
    if (this.flashAlpha > 0 && !reducedMotion) {
      ctx.save();
      ctx.globalAlpha = this.flashAlpha;
      ctx.fillStyle = this.flashColor;
      ctx.fillRect(0, 0, WORLD_W, viewH);
      ctx.restore();
    }

    ctx.restore();
  }

  private drawContainmentWalls(
    ctx: CanvasRenderingContext2D,
    viewTopWorld: number,
    viewH: number,
    palette: ThemePalette
  ): void {
    const top = viewTopWorld - 20;
    const height = viewH + 40;
    const rightX = WORLD_W - WALL_THICKNESS;

    // Left & right structural energy rails
    ctx.save();
    ctx.fillStyle = palette.wallFill;
    ctx.fillRect(0, top, WALL_THICKNESS, height);
    ctx.fillRect(rightX, top, WALL_THICKNESS, height);

    // Inner glowing boundary edge lines where ship outer radius collides
    ctx.strokeStyle = palette.wallEdge;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(WALL_THICKNESS, top);
    ctx.lineTo(WALL_THICKNESS, top + height);
    ctx.moveTo(rightX, top);
    ctx.lineTo(rightX, top + height);
    ctx.stroke();

    // Precision tick notches scrolling cleanly along both rails
    const step = 48;
    const firstTick = Math.floor(top / step) * step;
    ctx.strokeStyle = palette.wallTick;
    ctx.lineWidth = 1.4;
    for (let y = firstTick; y < top + height; y += step) {
      ctx.beginPath();
      ctx.moveTo(2, y);
      ctx.lineTo(WALL_THICKNESS - 1, y);
      ctx.moveTo(rightX + 1, y);
      ctx.lineTo(WORLD_W - 2, y);
      ctx.stroke();
    }

    // Localized bounce impact flash segments along hit rail
    for (const wf of this.wallFlashes) {
      const frac = clamp(wf.life / wf.maxLife, 0, 1);
      const xEdge = wf.side === 'left' ? WALL_THICKNESS : rightX;
      const grad = ctx.createLinearGradient(0, wf.y - 52, 0, wf.y + 52);
      grad.addColorStop(0, 'transparent');
      grad.addColorStop(0.5, palette.wallFlash);
      grad.addColorStop(1, 'transparent');

      ctx.save();
      ctx.globalAlpha = frac;
      ctx.strokeStyle = grad;
      ctx.lineWidth = 4.5;
      ctx.beginPath();
      ctx.moveTo(xEdge, wf.y - 52);
      ctx.lineTo(xEdge, wf.y + 52);
      ctx.stroke();
      ctx.restore();
    }
    ctx.restore();
  }

  private drawTetherAndRay(
    ctx: CanvasRenderingContext2D,
    a: Anchor,
    px: number,
    py: number,
    r: number,
    angle: number,
    omega: number,
    palette: ThemePalette,
    reducedMotion: boolean
  ): void {
    const inHyper = isHyperRadius(r);
    const dangerRatio =
      r < HYPER_MIN_R
        ? clamp((HYPER_MIN_R - r) / (HYPER_MIN_R - CORE_RADIUS), 0, 1)
        : 0;

    const lineColor =
      dangerRatio > 0.25 ? palette.hazard : inHyper ? palette.hyperRing : palette.tether;

    ctx.save();
    ctx.strokeStyle = lineColor;
    ctx.lineWidth = inHyper ? 3 : 2.4;

    const dx = px - a.x;
    const dy = py - a.y;
    const len = Math.max(1, Math.hypot(dx, dy));
    const nx = -dy / len;
    const ny = dx / len;

    // Elastic snap wobble on latch + urgent core-proximity vibration
    let bend = 0;
    if (!reducedMotion) {
      if (this.latchAge < 0.14) {
        bend += Math.sin(this.latchAge * 62) * Math.exp(-this.latchAge * 18) * 10;
      }
      if (dangerRatio > 0) {
        bend += Math.sin(this.animTime * 68) * dangerRatio * 3.2;
      }
    }

    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    if (Math.abs(bend) > 0.2) {
      ctx.quadraticCurveTo((a.x + px) * 0.5 + nx * bend, (a.y + py) * 0.5 + ny * bend, px, py);
    } else {
      ctx.lineTo(px, py);
    }
    ctx.stroke();
    ctx.restore();

    // Tangent launch ray
    const sign = omega >= 0 ? 1 : -1;
    const tx = -Math.sin(angle) * sign;
    const ty = Math.cos(angle) * sign;
    ctx.save();
    ctx.setLineDash([4, 4]);
    ctx.lineDashOffset = reducedMotion ? 0 : -this.animTime * 28;
    ctx.strokeStyle = inHyper ? palette.hyperRing : palette.tangentRay;
    ctx.lineWidth = inHyper ? 2.4 : 1.8;
    ctx.beginPath();
    ctx.moveTo(px, py);
    ctx.lineTo(px + tx * (inHyper ? 66 : 50), py + ty * (inHyper ? 66 : 50));
    ctx.stroke();
    ctx.restore();
  }

  private drawThrusterFlame(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    heading: number,
    isHyper: boolean,
    palette: ThemePalette,
    t: number
  ): void {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(heading);
    const flicker = t > 0 ? 0.85 + Math.sin(t * 48) * 0.22 : 1;
    const flameLen = (isHyper ? 19 : 13) * flicker;
    ctx.fillStyle = isHyper ? palette.hyperRing : palette.tether;
    ctx.globalAlpha = isHyper ? 0.85 : 0.65;
    ctx.beginPath();
    ctx.moveTo(-3.5, 6);
    ctx.lineTo(0, 6 + flameLen);
    ctx.lineTo(3.5, 6);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  private drawChevronShip(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    heading: number,
    fill: string,
    stroke: string,
    dashed: boolean,
    scaleX: number,
    scaleY: number
  ): void {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(heading);
    ctx.scale(scaleX, scaleY);
    if (dashed) ctx.setLineDash([3, 2]);
    ctx.fillStyle = fill;
    ctx.strokeStyle = stroke;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, -11);
    ctx.lineTo(8, 8);
    ctx.lineTo(0, 4);
    ctx.lineTo(-8, 8);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  private drawFinishBanner(
    ctx: CanvasRenderingContext2D,
    y: number,
    palette: ThemePalette,
    t: number,
    label: string
  ): void {
    ctx.save();
    ctx.setLineDash([6, 6]);
    ctx.lineDashOffset = -t * 24;
    ctx.strokeStyle = palette.finishBanner;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(24, y);
    ctx.lineTo(WORLD_W - 24, y);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = palette.finishBanner;
    ctx.font = '700 10px "Orbitron", "Share Tech Mono", monospace';
    ctx.textAlign = 'center';
    ctx.fillText(label, WORLD_W / 2, y - 8);
    ctx.restore();
  }

  private drawStar(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    palette: ThemePalette,
    t: number
  ): void {
    ctx.save();
    const bobY = t > 0 ? Math.sin(t * 3.6 + x) * 2.5 : 0;
    ctx.translate(x, y + bobY);

    const pulse = 12 + Math.sin(t * 5) * 2.2;
    ctx.strokeStyle = palette.hyperGlow;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, pulse, 0, Math.PI * 2);
    ctx.stroke();

    ctx.rotate(t * 0.8);
    ctx.fillStyle = palette.starPickup;
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const r = i % 2 === 0 ? 7.8 : 3.4;
      const a = (Math.PI / 5) * i - Math.PI / 2;
      if (i === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
      else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  private drawGate(
    ctx: CanvasRenderingContext2D,
    cx: number,
    cy: number,
    w: number,
    h: number,
    canSmash: boolean,
    palette: ThemePalette,
    t: number
  ): void {
    const left = cx - w * 0.5;
    const top = cy - h * 0.5;
    ctx.save();
    ctx.fillStyle = palette.hazardFill;
    ctx.strokeStyle = canSmash ? palette.hyperRing : palette.hazard;
    ctx.lineWidth = canSmash ? 2.4 : 1.6;
    ctx.beginPath();
    ctx.roundRect(left, top, w, h, 3);
    ctx.fill();
    ctx.stroke();

    // Animated diagonal hazard stripes
    ctx.beginPath();
    ctx.rect(left, top, w, h);
    ctx.clip();
    ctx.strokeStyle = canSmash ? palette.hyperRing : palette.hazard;
    ctx.lineWidth = 1.6;
    const shift = (t * 24) % 12;
    for (let sx = left - h - 12 + shift; sx < left + w + h; sx += 12) {
      ctx.beginPath();
      ctx.moveTo(sx, top + h);
      ctx.lineTo(sx + h, top);
      ctx.stroke();
    }
    ctx.restore();
  }

  private drawAnchor(
    ctx: CanvasRenderingContext2D,
    a: Anchor,
    isTarget: boolean,
    isActive: boolean,
    activeR: number | null,
    palette: ThemePalette,
    t: number,
    reducedMotion: boolean
  ): void {
    const shipInHyper = activeR !== null && isHyperRadius(activeR);
    const dangerRatio =
      activeR !== null && activeR < HYPER_MIN_R
        ? clamp((HYPER_MIN_R - activeR) / (HYPER_MIN_R - CORE_RADIUS), 0, 1)
        : 0;

    // Fragile countdown jitter
    let jx = 0;
    let jy = 0;
    if (!reducedMotion && a.kind === 'fragile' && a.fragileTimerTicks > 0) {
      const urgency = 1 - a.fragileTimerTicks / FRAGILE_SHATTER_TICKS;
      jx = Math.sin(t * 70) * urgency * 2.5;
      jy = Math.cos(t * 58) * urgency * 2.5;
    }

    // Oscillating horizontal rail
    if (a.kind === 'oscillating' && a.amp > 0) {
      ctx.save();
      ctx.strokeStyle = palette.trackRail;
      ctx.lineWidth = 2;
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.moveTo(a.baseX - a.amp, a.y);
      ctx.lineTo(a.baseX + a.amp, a.y);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = palette.trackRail;
      ctx.beginPath();
      ctx.arc(a.baseX - a.amp, a.y, 3, 0, Math.PI * 2);
      ctx.arc(a.baseX + a.amp, a.y, 3, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    const ax = a.x + jx;
    const ay = a.y + jy;

    // Outer dashed capture ring
    ctx.save();
    ctx.setLineDash(a.kind === 'fragile' ? [10, 6] : [5, 6]);
    ctx.lineDashOffset = isTarget && !reducedMotion ? -t * 14 : 0;
    ctx.strokeStyle = isTarget ? palette.captureActive : palette.captureRing;
    ctx.lineWidth = isTarget ? 1.8 : 1.1;
    ctx.beginPath();
    ctx.arc(ax, ay, LATCH_RANGE, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();

    // Golden Hyper-Slingshot band [HYPER_MIN_R .. HYPER_MAX_R]
    const pulse = Math.sin(t * 5 + a.index) * 1.3;
    if (isActive || isTarget) {
      ctx.save();
      ctx.fillStyle = shipInHyper ? palette.hyperGlow : 'transparent';
      ctx.strokeStyle = palette.hyperRing;
      ctx.globalAlpha = shipInHyper ? 0.98 : 0.68;
      ctx.lineWidth = shipInHyper ? 2.8 : 1.7;
      ctx.beginPath();
      ctx.arc(ax, ay, HYPER_MAX_R + (shipInHyper ? pulse * 0.7 : 0), 0, Math.PI * 2);
      if (shipInHyper) ctx.fill();
      ctx.stroke();

      ctx.lineWidth = 1.3;
      ctx.setLineDash([4, 4]);
      ctx.lineDashOffset = reducedMotion ? 0 : t * 18;
      ctx.beginPath();
      ctx.arc(ax, ay, HYPER_MIN_R, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    } else {
      ctx.save();
      ctx.strokeStyle = palette.hyperRing;
      ctx.globalAlpha = 0.36;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.arc(ax, ay, (HYPER_MIN_R + HYPER_MAX_R) * 0.5, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // Fragile countdown arc after release
    if (a.kind === 'fragile') {
      ctx.save();
      ctx.strokeStyle = palette.fragileRing;
      ctx.lineWidth = 2.4;
      ctx.setLineDash([6, 4]);
      const frac = a.fragileTimerTicks > 0 ? a.fragileTimerTicks / FRAGILE_SHATTER_TICKS : 1;
      ctx.beginPath();
      ctx.arc(ax, ay, CORE_RADIUS + 6, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * frac);
      ctx.stroke();
      ctx.restore();
    }

    // Deadly inner hazard core + urgency pulse + X emblem
    const corePulse =
      !reducedMotion && dangerRatio > 0
        ? Math.sin(t * (14 + dangerRatio * 20)) * (1 + dangerRatio * 2.2)
        : 0;

    if (dangerRatio > 0.05) {
      ctx.save();
      ctx.globalAlpha = 0.35 * dangerRatio;
      ctx.strokeStyle = palette.hazard;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(ax, ay, CORE_RADIUS + 4 + corePulse, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    ctx.save();
    ctx.fillStyle = palette.hazard;
    ctx.beginPath();
    ctx.arc(ax, ay, CORE_RADIUS + Math.max(0, corePulse * 0.5), 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = palette.coreMark;
    ctx.lineWidth = 2.2;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(ax - 4.5, ay - 4.5);
    ctx.lineTo(ax + 4.5, ay + 4.5);
    ctx.moveTo(ax + 4.5, ay - 4.5);
    ctx.lineTo(ax - 4.5, ay + 4.5);
    ctx.stroke();
    ctx.restore();
  }
}

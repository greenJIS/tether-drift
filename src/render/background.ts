import { WORLD_H, WORLD_W } from '../engine/constants';
import type { ThemePalette } from './theme';

const SECTOR_HEIGHT = 540;

interface BackgroundStar {
  x: number;
  y: number;
  r: number;
  alpha: number;
  depth: number;
  twinkleSpeed: number;
  twinklePhase: number;
}

const STARS: BackgroundStar[] = Array.from({ length: 38 }, (_, i) => {
  const x = ((i * 137 + 41) % (WORLD_W - 36)) + 18;
  const y = (i * 211 + 19) % WORLD_H;
  const r = 0.8 + (i % 3) * 0.45;
  const alpha = 0.22 + (i % 4) * 0.11;
  const depth = i % 2 === 0 ? 0.12 : 0.24;
  const twinkleSpeed = 1.4 + (i % 5) * 0.65;
  const twinklePhase = i * 0.9;
  return { x, y, r, alpha, depth, twinkleSpeed, twinklePhase };
});

function wrapPositive(v: number, mod: number): number {
  const m = v % mod;
  return m < 0 ? m + mod : m;
}

function drawOrbitingMoon(
  ctx: CanvasRenderingContext2D,
  rx: number,
  ry: number,
  angle: number,
  moonR: number,
  palette: ThemePalette
): void {
  // Faint wake arc behind moon
  ctx.save();
  ctx.setLineDash([]);
  ctx.strokeStyle = palette.planetStroke;
  ctx.lineWidth = 1.4;
  ctx.globalAlpha = 0.45;
  ctx.beginPath();
  ctx.ellipse(0, 0, rx, ry, 0, angle - 0.5, angle);
  ctx.stroke();

  const mx = Math.cos(angle) * rx;
  const my = Math.sin(angle) * ry;
  ctx.globalAlpha = 0.85;
  ctx.fillStyle = palette.planetStroke;
  ctx.beginPath();
  ctx.arc(mx, my, moonR, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

/**
 * Planetary Orbits + Ringed Worlds background renderer with twinkling stars,
 * occasional shooting star, and orbiting moons with arc wakes.
 */
export function drawOrbitBackground(
  ctx: CanvasRenderingContext2D,
  palette: ThemePalette,
  camY: number,
  animTime: number,
  reducedMotion: boolean,
  viewH: number = WORLD_H
): void {
  const t = reducedMotion ? 0 : animTime;

  ctx.fillStyle = palette.bgVoid;
  ctx.fillRect(0, 0, WORLD_W, viewH);

  // Atmospheric radial glows
  const gradA = ctx.createRadialGradient(
    WORLD_W * 0.8,
    viewH * 0.22,
    10,
    WORLD_W * 0.8,
    viewH * 0.22,
    260
  );
  gradA.addColorStop(0, palette.bgGlowA);
  gradA.addColorStop(1, 'transparent');
  ctx.fillStyle = gradA;
  ctx.fillRect(0, 0, WORLD_W, viewH);

  const gradB = ctx.createRadialGradient(
    WORLD_W * 0.2,
    viewH * 0.8,
    10,
    WORLD_W * 0.2,
    viewH * 0.8,
    240
  );
  gradB.addColorStop(0, palette.bgGlowB);
  gradB.addColorStop(1, 'transparent');
  ctx.fillStyle = gradB;
  ctx.fillRect(0, 0, WORLD_W, viewH);

  // Parallax twinkling stars / blueprint motes
  for (const s of STARS) {
    const sy = wrapPositive(s.y - camY * s.depth, viewH);
    const twinkle = reducedMotion
      ? 1
      : 0.65 + 0.35 * Math.sin(t * s.twinkleSpeed + s.twinklePhase);
    ctx.globalAlpha = (palette.mode === 'light' ? s.alpha * 0.72 : s.alpha) * twinkle;
    ctx.fillStyle = palette.starDot;
    ctx.beginPath();
    ctx.arc(s.x, sy, s.r * (0.9 + 0.15 * twinkle), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  // Periodic subtle shooting star across deep space (every 9s, 0.85s streak)
  if (!reducedMotion) {
    const cycle = t % 9;
    if (cycle < 0.85) {
      const p = cycle / 0.85;
      const sx0 = WORLD_W * 0.86 - p * 230;
      const sy0 = WORLD_H * 0.14 + p * 140;
      const tailX = sx0 + 42;
      const tailY = sy0 - 26;
      const grad = ctx.createLinearGradient(sx0, sy0, tailX, tailY);
      grad.addColorStop(0, palette.tether);
      grad.addColorStop(1, 'transparent');
      ctx.save();
      ctx.globalAlpha = Math.sin(p * Math.PI) * 0.55;
      ctx.strokeStyle = grad;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(sx0, sy0);
      ctx.lineTo(tailX, tailY);
      ctx.stroke();
      ctx.restore();
    }
  }

  // Faint altitude grid lines (0.4x parallax)
  const gridSpacing = 160;
  const parallaxCam = camY * 0.4;
  const firstGridY = Math.floor(parallaxCam / gridSpacing) * gridSpacing;
  ctx.strokeStyle = palette.gridLine;
  ctx.lineWidth = 1;
  ctx.font = '600 11px "Share Tech Mono", ui-monospace, monospace';
  ctx.fillStyle = palette.gridLabel;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'bottom';

  for (let gy = firstGridY; gy < parallaxCam + viewH + gridSpacing; gy += gridSpacing) {
    const screenY = gy - parallaxCam;
    ctx.beginPath();
    ctx.moveTo(14, screenY);
    ctx.lineTo(WORLD_W - 14, screenY);
    ctx.stroke();

    const altMeters = Math.round((410 - gy / 0.4) * 0.5);
    if (altMeters >= 0) {
      ctx.fillText(`${altMeters}m`, 18, screenY - 4);
    }
  }

  // Deep-parallax Ringed Worlds & Keplerian Orbital Systems (0.22x parallax)
  const orbitCam = camY * 0.22;
  const firstSector = Math.floor(orbitCam / SECTOR_HEIGHT) - 1;
  const lastSector = Math.floor((orbitCam + viewH) / SECTOR_HEIGHT) + 1;

  for (let sector = firstSector; sector <= lastSector; sector++) {
    const baseY = sector * SECTOR_HEIGHT - orbitCam;
    const isEven = (((sector % 2) + 2) % 2) === 0;
    const planetX = isEven ? WORLD_W * 0.78 : WORLD_W * 0.22;
    const planetY = baseY + 170;
    const planetR = isEven ? 38 : 28;
    const tilt = isEven ? -0.32 : 0.28;

    // Distant elliptical orbital track sweeping across stage
    ctx.save();
    ctx.translate(isEven ? WORLD_W * 0.16 : WORLD_W * 0.84, baseY + 340);
    ctx.rotate(isEven ? -0.22 : 0.22);
    ctx.setLineDash([5, 7]);
    ctx.strokeStyle = palette.orbitTrack;
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.ellipse(0, 0, 260, 96, 0, 0, Math.PI * 2);
    ctx.stroke();

    drawOrbitingMoon(ctx, 260, 96, t * 0.2 + sector * 1.3, 4.2, palette);
    ctx.restore();

    // Secondary golden orbital arc + inner satellite moon
    ctx.save();
    ctx.translate(planetX, planetY);
    ctx.rotate(tilt);
    ctx.setLineDash([3, 6]);
    ctx.strokeStyle = palette.orbitTrackAlt;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.ellipse(0, 0, planetR * 2.4, planetR * 0.95, 0, 0, Math.PI * 2);
    ctx.stroke();
    drawOrbitingMoon(
      ctx,
      planetR * 2.4,
      planetR * 0.95,
      -t * 0.34 + sector * 2.1,
      2.6,
      palette
    );
    ctx.restore();

    // Ringed planet body
    ctx.save();
    ctx.fillStyle = palette.planetFill;
    ctx.strokeStyle = palette.planetStroke;
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.arc(planetX, planetY, planetR, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Planetary ring + subtle breathing shimmer
    ctx.translate(planetX, planetY);
    ctx.rotate(tilt);
    ctx.strokeStyle = palette.planetStroke;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.ellipse(0, 0, planetR * 1.75, planetR * 0.42, 0, 0, Math.PI * 2);
    ctx.stroke();

    ctx.globalAlpha = 0.55;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.ellipse(0, 0, planetR * 1.45, planetR * 0.34, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }
}

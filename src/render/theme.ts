export type ThemePreference = 'system' | 'dark' | 'light';
export type ResolvedTheme = 'dark' | 'light';

export interface ThemePalette {
  mode: ResolvedTheme;
  bgVoid: string;
  bgGlowA: string;
  bgGlowB: string;
  gridLine: string;
  gridLabel: string;
  orbitTrack: string;
  orbitTrackAlt: string;
  planetFill: string;
  planetStroke: string;
  starDot: string;
  tether: string;
  captureRing: string;
  captureActive: string;
  hyperRing: string;
  hyperGlow: string;
  hazard: string;
  hazardFill: string;
  coreMark: string;
  shipFill: string;
  shipStroke: string;
  tangentRay: string;
  ghostFill: string;
  ghostStroke: string;
  starPickup: string;
  trackRail: string;
  fragileRing: string;
  finishBanner: string;
  wallFill: string;
  wallEdge: string;
  wallTick: string;
  wallFlash: string;
  popupText: string;
}

export const DARK_PALETTE: ThemePalette = {
  mode: 'dark',
  bgVoid: '#070b12',
  bgGlowA: 'rgba(56, 189, 248, 0.16)',
  bgGlowB: 'rgba(251, 191, 36, 0.08)',
  gridLine: 'rgba(56, 189, 248, 0.06)',
  gridLabel: 'rgba(56, 189, 248, 0.34)',
  orbitTrack: 'rgba(56, 189, 248, 0.13)',
  orbitTrackAlt: 'rgba(251, 191, 36, 0.10)',
  planetFill: 'rgba(56, 189, 248, 0.09)',
  planetStroke: 'rgba(56, 189, 248, 0.24)',
  starDot: '#e2e8f0',
  tether: '#38bdf8',
  captureRing: 'rgba(56, 189, 248, 0.24)',
  captureActive: 'rgba(56, 189, 248, 0.65)',
  hyperRing: '#fbbf24',
  hyperGlow: 'rgba(251, 191, 36, 0.14)',
  hazard: '#f43f5e',
  hazardFill: 'rgba(244, 63, 94, 0.28)',
  coreMark: '#070b12',
  shipFill: '#f8fafc',
  shipStroke: '#38bdf8',
  tangentRay: 'rgba(248, 250, 252, 0.82)',
  ghostFill: 'rgba(56, 189, 248, 0.26)',
  ghostStroke: 'rgba(56, 189, 248, 0.72)',
  starPickup: '#fbbf24',
  trackRail: 'rgba(148, 163, 184, 0.40)',
  fragileRing: '#38bdf8',
  finishBanner: '#38bdf8',
  wallFill: 'rgba(15, 23, 42, 0.82)',
  wallEdge: 'rgba(56, 189, 248, 0.45)',
  wallTick: 'rgba(56, 189, 248, 0.25)',
  wallFlash: '#38bdf8',
  popupText: '#f8fafc',
};

export const LIGHT_PALETTE: ThemePalette = {
  mode: 'light',
  bgVoid: '#f8fafc',
  bgGlowA: 'rgba(2, 132, 199, 0.12)',
  bgGlowB: 'rgba(217, 119, 6, 0.08)',
  gridLine: 'rgba(2, 132, 199, 0.08)',
  gridLabel: 'rgba(2, 132, 199, 0.42)',
  orbitTrack: 'rgba(2, 132, 199, 0.16)',
  orbitTrackAlt: 'rgba(217, 119, 6, 0.14)',
  planetFill: 'rgba(2, 132, 199, 0.08)',
  planetStroke: 'rgba(2, 132, 199, 0.26)',
  starDot: '#0284c7',
  tether: '#0284c7',
  captureRing: 'rgba(2, 132, 199, 0.28)',
  captureActive: 'rgba(2, 132, 199, 0.72)',
  hyperRing: '#d97706',
  hyperGlow: 'rgba(217, 119, 6, 0.14)',
  hazard: '#e11d48',
  hazardFill: 'rgba(225, 29, 72, 0.16)',
  coreMark: '#f8fafc',
  shipFill: '#0f172a',
  shipStroke: '#0284c7',
  tangentRay: 'rgba(15, 23, 42, 0.80)',
  ghostFill: 'rgba(2, 132, 199, 0.18)',
  ghostStroke: 'rgba(2, 132, 199, 0.75)',
  starPickup: '#d97706',
  trackRail: 'rgba(100, 116, 139, 0.48)',
  fragileRing: '#0284c7',
  finishBanner: '#0284c7',
  wallFill: 'rgba(226, 232, 240, 0.88)',
  wallEdge: 'rgba(2, 132, 199, 0.52)',
  wallTick: 'rgba(2, 132, 199, 0.28)',
  wallFlash: '#0284c7',
  popupText: '#0f172a',
};

export function resolveTheme(pref: ThemePreference): ResolvedTheme {
  if (pref === 'dark' || pref === 'light') return pref;
  if (typeof window !== 'undefined' && window.matchMedia?.('(prefers-color-scheme: light)').matches) {
    return 'light';
  }
  return 'dark';
}

export function getPalette(resolved: ResolvedTheme): ThemePalette {
  return resolved === 'light' ? LIGHT_PALETTE : DARK_PALETTE;
}

type Rgba = [number, number, number, number];
const colorCache = new Map<string, Rgba>();

function parseCssColor(color: string): Rgba {
  const cached = colorCache.get(color);
  if (cached) return cached;

  let parsed: Rgba = [0, 0, 0, 1];
  if (color.startsWith('#')) {
    const hex = color.slice(1);
    const r = Number.parseInt(hex.slice(0, 2), 16);
    const g = Number.parseInt(hex.slice(2, 4), 16);
    const b = Number.parseInt(hex.slice(4, 6), 16);
    parsed = [r, g, b, 1];
  } else {
    const m = color.match(/rgba?\(([^)]+)\)/i);
    if (m) {
      const parts = m[1].split(',').map((s) => Number.parseFloat(s.trim()));
      parsed = [parts[0] ?? 0, parts[1] ?? 0, parts[2] ?? 0, parts[3] ?? 1];
    }
  }
  colorCache.set(color, parsed);
  return parsed;
}

function lerpColor(a: string, b: string, t: number): string {
  const [r1, g1, b1, a1] = parseCssColor(a);
  const [r2, g2, b2, a2] = parseCssColor(b);
  const r = Math.round(r1 + (r2 - r1) * t);
  const g = Math.round(g1 + (g2 - g1) * t);
  const bl = Math.round(b1 + (b2 - b1) * t);
  const al = a1 + (a2 - a1) * t;
  return `rgba(${r}, ${g}, ${bl}, ${al.toFixed(3)})`;
}

export function blendPalettes(from: ThemePalette, to: ThemePalette, t: number): ThemePalette {
  if (t <= 0) return from;
  if (t >= 1) return to;

  return {
    mode: t < 0.5 ? from.mode : to.mode,
    bgVoid: lerpColor(from.bgVoid, to.bgVoid, t),
    bgGlowA: lerpColor(from.bgGlowA, to.bgGlowA, t),
    bgGlowB: lerpColor(from.bgGlowB, to.bgGlowB, t),
    gridLine: lerpColor(from.gridLine, to.gridLine, t),
    gridLabel: lerpColor(from.gridLabel, to.gridLabel, t),
    orbitTrack: lerpColor(from.orbitTrack, to.orbitTrack, t),
    orbitTrackAlt: lerpColor(from.orbitTrackAlt, to.orbitTrackAlt, t),
    planetFill: lerpColor(from.planetFill, to.planetFill, t),
    planetStroke: lerpColor(from.planetStroke, to.planetStroke, t),
    starDot: lerpColor(from.starDot, to.starDot, t),
    tether: lerpColor(from.tether, to.tether, t),
    captureRing: lerpColor(from.captureRing, to.captureRing, t),
    captureActive: lerpColor(from.captureActive, to.captureActive, t),
    hyperRing: lerpColor(from.hyperRing, to.hyperRing, t),
    hyperGlow: lerpColor(from.hyperGlow, to.hyperGlow, t),
    hazard: lerpColor(from.hazard, to.hazard, t),
    hazardFill: lerpColor(from.hazardFill, to.hazardFill, t),
    coreMark: lerpColor(from.coreMark, to.coreMark, t),
    shipFill: lerpColor(from.shipFill, to.shipFill, t),
    shipStroke: lerpColor(from.shipStroke, to.shipStroke, t),
    tangentRay: lerpColor(from.tangentRay, to.tangentRay, t),
    ghostFill: lerpColor(from.ghostFill, to.ghostFill, t),
    ghostStroke: lerpColor(from.ghostStroke, to.ghostStroke, t),
    starPickup: lerpColor(from.starPickup, to.starPickup, t),
    trackRail: lerpColor(from.trackRail, to.trackRail, t),
    fragileRing: lerpColor(from.fragileRing, to.fragileRing, t),
    finishBanner: lerpColor(from.finishBanner, to.finishBanner, t),
    wallFill: lerpColor(from.wallFill, to.wallFill, t),
    wallEdge: lerpColor(from.wallEdge, to.wallEdge, t),
    wallTick: lerpColor(from.wallTick, to.wallTick, t),
    wallFlash: lerpColor(from.wallFlash, to.wallFlash, t),
    popupText: lerpColor(from.popupText, to.popupText, t),
  };
}

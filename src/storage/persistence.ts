import { decodeGhostCode, encodeGhostCode } from '../engine/ghost';
import type { GhostRecording } from '../engine/types';
import type { ThemePreference } from '../render/theme';

export interface UserSettings {
  theme: ThemePreference;
  muted: boolean;
  reducedMotion: 'system' | 'on' | 'off';
}

export interface StoredBest {
  bestScore: number;
  bestAnchors: number;
  bestElapsedTicks: number;
  won: boolean;
  ghostCode: string;
}

const SETTINGS_KEY = 'tether-drift:settings:v1';
const DAILY_PB_PREFIX = 'tether-drift:daily-pb:v1:';
const ENDLESS_PB_KEY = 'tether-drift:endless-pb:v1';
const STATS_KEY = 'tether-drift:stats:v1';
const TUTORIAL_DONE_KEY = 'tether-drift:tutorial-done:v1';

export interface LifetimeStats {
  totalRuns: number;
  dailyClears: number;
  dailyStreak: number;
  lastClearedDateKey: string | null;
  bestHyperRun: number;
  totalGatesShattered: number;
  totalStars: number;
}

const DEFAULT_STATS: LifetimeStats = {
  totalRuns: 0,
  dailyClears: 0,
  dailyStreak: 0,
  lastClearedDateKey: null,
  bestHyperRun: 0,
  totalGatesShattered: 0,
  totalStars: 0,
};

const DEFAULT_SETTINGS: UserSettings = {
  theme: 'system',
  muted: false,
  reducedMotion: 'system',
};

function safeGet(key: string): string | null {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

function safeSet(key: string, value: string): void {
  try {
    window.localStorage.setItem(key, value);
  } catch {
    // Ignore storage quota or private-mode errors
  }
}

export function loadSettings(): UserSettings {
  const raw = safeGet(SETTINGS_KEY);
  if (!raw) return { ...DEFAULT_SETTINGS };
  try {
    const parsed = JSON.parse(raw) as Partial<UserSettings>;
    return {
      theme: parsed.theme === 'dark' || parsed.theme === 'light' ? parsed.theme : 'system',
      muted: Boolean(parsed.muted),
      reducedMotion:
        parsed.reducedMotion === 'on' || parsed.reducedMotion === 'off'
          ? parsed.reducedMotion
          : 'system',
    };
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

export function saveSettings(settings: UserSettings): void {
  safeSet(SETTINGS_KEY, JSON.stringify(settings));
}

export function resolveReducedMotion(pref: UserSettings['reducedMotion']): boolean {
  if (pref === 'on') return true;
  if (pref === 'off') return false;
  if (typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
    return true;
  }
  return false;
}

function isBetterDaily(candidate: StoredBest, existing: StoredBest | null): boolean {
  if (!existing) return true;
  if (candidate.won && !existing.won) return true;
  if (!candidate.won && existing.won) return false;
  if (candidate.won && existing.won) {
    if (candidate.bestElapsedTicks !== existing.bestElapsedTicks) {
      return candidate.bestElapsedTicks < existing.bestElapsedTicks;
    }
    return candidate.bestScore > existing.bestScore;
  }
  if (candidate.bestAnchors !== existing.bestAnchors) {
    return candidate.bestAnchors > existing.bestAnchors;
  }
  return candidate.bestScore > existing.bestScore;
}

export function loadDailyPb(dateKey: string): StoredBest | null {
  const raw = safeGet(`${DAILY_PB_PREFIX}${dateKey}`);
  if (!raw) return null;
  try {
    return JSON.parse(raw) as StoredBest;
  } catch {
    return null;
  }
}

export function saveDailyPbIfBetter(
  dateKey: string,
  recording: GhostRecording,
  won: boolean
): { isNewPb: boolean; best: StoredBest } {
  const existing = loadDailyPb(dateKey);
  const candidate: StoredBest = {
    bestScore: recording.score,
    bestAnchors: recording.anchors,
    bestElapsedTicks: recording.elapsedTicks,
    won,
    ghostCode: encodeGhostCode(recording),
  };

  if (isBetterDaily(candidate, existing)) {
    safeSet(`${DAILY_PB_PREFIX}${dateKey}`, JSON.stringify(candidate));
    return { isNewPb: true, best: candidate };
  }
  return { isNewPb: false, best: existing! };
}

export function loadEndlessPb(): StoredBest | null {
  const raw = safeGet(ENDLESS_PB_KEY);
  if (!raw) return null;
  try {
    return JSON.parse(raw) as StoredBest;
  } catch {
    return null;
  }
}

export function saveEndlessPbIfBetter(
  recording: GhostRecording
): { isNewPb: boolean; best: StoredBest } {
  const existing = loadEndlessPb();
  const candidate: StoredBest = {
    bestScore: recording.score,
    bestAnchors: recording.anchors,
    bestElapsedTicks: recording.elapsedTicks,
    won: false,
    ghostCode: encodeGhostCode(recording),
  };

  if (
    !existing ||
    candidate.bestScore > existing.bestScore ||
    (candidate.bestScore === existing.bestScore && candidate.bestAnchors > existing.bestAnchors)
  ) {
    safeSet(ENDLESS_PB_KEY, JSON.stringify(candidate));
    return { isNewPb: true, best: candidate };
  }
  return { isNewPb: false, best: existing };
}

export function decodeStoredGhost(best: StoredBest | null): GhostRecording | null {
  if (!best?.ghostCode) return null;
  return decodeGhostCode(best.ghostCode);
}

export function parseGhostFromUrlHash(): GhostRecording | null {
  if (typeof window === 'undefined') return null;
  const hash = window.location.hash;
  if (!hash.includes('ghost=')) return null;
  const params = new URLSearchParams(hash.slice(1));
  const raw = params.get('ghost');
  if (!raw) return null;
  return decodeGhostCode(raw);
}

function isNextUtcDay(prevDateKey: string, nextDateKey: string): boolean {
  const prevMs = Date.parse(`${prevDateKey}T00:00:00Z`);
  const nextMs = Date.parse(`${nextDateKey}T00:00:00Z`);
  if (!Number.isFinite(prevMs) || !Number.isFinite(nextMs)) return false;
  return nextMs - prevMs === 86_400_000;
}

export function loadStats(): LifetimeStats {
  const raw = safeGet(STATS_KEY);
  if (!raw) return { ...DEFAULT_STATS };
  try {
    const parsed = JSON.parse(raw) as Partial<LifetimeStats>;
    return {
      totalRuns: Number(parsed.totalRuns) || 0,
      dailyClears: Number(parsed.dailyClears) || 0,
      dailyStreak: Number(parsed.dailyStreak) || 0,
      lastClearedDateKey: parsed.lastClearedDateKey ?? null,
      bestHyperRun: Number(parsed.bestHyperRun) || 0,
      totalGatesShattered: Number(parsed.totalGatesShattered) || 0,
      totalStars: Number(parsed.totalStars) || 0,
    };
  } catch {
    return { ...DEFAULT_STATS };
  }
}

export function recordRunStats(params: {
  mode: 'daily' | 'endless';
  dateKey?: string;
  won: boolean;
  hyperCount: number;
  shatteredGates: number;
  stars: number;
}): LifetimeStats {
  const stats = loadStats();
  stats.totalRuns += 1;
  stats.bestHyperRun = Math.max(stats.bestHyperRun, params.hyperCount);
  stats.totalGatesShattered += params.shatteredGates;
  stats.totalStars += params.stars;

  if (params.mode === 'daily' && params.won && params.dateKey) {
    if (stats.lastClearedDateKey !== params.dateKey) {
      stats.dailyClears += 1;
      if (stats.lastClearedDateKey && isNextUtcDay(stats.lastClearedDateKey, params.dateKey)) {
        stats.dailyStreak += 1;
      } else {
        stats.dailyStreak = 1;
      }
      stats.lastClearedDateKey = params.dateKey;
    }
  }

  safeSet(STATS_KEY, JSON.stringify(stats));
  return stats;
}

export function listDailyHistory(): Array<{ dateKey: string; best: StoredBest }> {
  const items: Array<{ dateKey: string; best: StoredBest }> = [];
  try {
    for (let i = 0; i < window.localStorage.length; i++) {
      const k = window.localStorage.key(i);
      if (!k || !k.startsWith(DAILY_PB_PREFIX)) continue;
      const dateKey = k.slice(DAILY_PB_PREFIX.length);
      const best = loadDailyPb(dateKey);
      if (best) items.push({ dateKey, best });
    }
  } catch {
    // ignore
  }
  return items.sort((a, b) => b.dateKey.localeCompare(a.dateKey));
}

export function clearAllLocalData(): void {
  try {
    const keys: string[] = [];
    for (let i = 0; i < window.localStorage.length; i++) {
      const k = window.localStorage.key(i);
      if (k && k.startsWith('tether-drift:')) keys.push(k);
    }
    for (const k of keys) window.localStorage.removeItem(k);
  } catch {
    // ignore
  }
}

export function isTutorialDone(): boolean {
  return safeGet(TUTORIAL_DONE_KEY) === '1';
}

export function setTutorialDone(done: boolean): void {
  if (done) {
    safeSet(TUTORIAL_DONE_KEY, '1');
  } else {
    try {
      window.localStorage.removeItem(TUTORIAL_DONE_KEY);
    } catch {
      // ignore
    }
  }
}

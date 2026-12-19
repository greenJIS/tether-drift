import { beforeEach, describe, expect, it } from 'vitest';
import type { GhostRecording } from '../../engine/types';
import {
  clearAllLocalData,
  listDailyHistory,
  loadDailyPb,
  loadEndlessPb,
  loadStats,
  recordRunStats,
  saveDailyPbIfBetter,
  saveEndlessPbIfBetter,
} from '../persistence';

function installMockStorage() {
  const store = new Map<string, string>();
  const mockLocalStorage = {
    get length() {
      return store.size;
    },
    key(i: number) {
      return Array.from(store.keys())[i] ?? null;
    },
    getItem(k: string) {
      return store.get(k) ?? null;
    },
    setItem(k: string, v: string) {
      store.set(k, v);
    },
    removeItem(k: string) {
      store.delete(k);
    },
    clear() {
      store.clear();
    },
  };

  (globalThis as unknown as { window: unknown }).window = {
    localStorage: mockLocalStorage,
    location: { hash: '' },
  };
  return store;
}

function makeRecording(overrides: Partial<GhostRecording> = {}): GhostRecording {
  return {
    version: 1,
    mode: 'daily',
    seed: 20261219,
    dateKey: '2026-12-19',
    finalTick: 1200,
    elapsedTicks: 1200,
    score: 30,
    hyperCount: 4,
    anchors: 12,
    transitions: [
      [0, 1],
      [90, 0],
    ],
    ...overrides,
  };
}

describe('persistence', () => {
  let store: Map<string, string>;

  beforeEach(() => {
    store = installMockStorage();
  });

  it('prefers won Daily runs and faster elapsedTicks over slower or unfinished runs', () => {
    const r1 = saveDailyPbIfBetter('2026-12-19', makeRecording({ anchors: 15, score: 40 }), false);
    expect(r1.isNewPb).toBe(true);

    // Unfinished run with fewer anchors is worse
    const r2 = saveDailyPbIfBetter('2026-12-19', makeRecording({ anchors: 10, score: 50 }), false);
    expect(r2.isNewPb).toBe(false);

    // Winning run beats unfinished run even if score is lower
    const r3 = saveDailyPbIfBetter(
      '2026-12-19',
      makeRecording({ anchors: 25, elapsedTicks: 1800, score: 35 }),
      true
    );
    expect(r3.isNewPb).toBe(true);

    // Faster winning run beats slower winning run
    const r4 = saveDailyPbIfBetter(
      '2026-12-19',
      makeRecording({ anchors: 25, elapsedTicks: 1450, score: 35 }),
      true
    );
    expect(r4.isNewPb).toBe(true);
    expect(loadDailyPb('2026-12-19')?.bestElapsedTicks).toBe(1450);
  });

  it('tracks consecutive UTC day streaks and sorts Daily history newest first', () => {
    recordRunStats({
      mode: 'daily',
      dateKey: '2026-12-17',
      won: true,
      hyperCount: 5,
      shatteredGates: 2,
      stars: 3,
    });
    // Consecutive next UTC day increments streak to 2
    recordRunStats({
      mode: 'daily',
      dateKey: '2026-12-18',
      won: true,
      hyperCount: 8,
      shatteredGates: 1,
      stars: 4,
    });
    // Same day repeat clear does not double count
    recordRunStats({
      mode: 'daily',
      dateKey: '2026-12-18',
      won: true,
      hyperCount: 6,
      shatteredGates: 0,
      stars: 1,
    });

    let stats = loadStats();
    expect(stats.totalRuns).toBe(3);
    expect(stats.dailyClears).toBe(2);
    expect(stats.dailyStreak).toBe(2);
    expect(stats.bestHyperRun).toBe(8);
    expect(stats.totalGatesShattered).toBe(3);
    expect(stats.totalStars).toBe(8);

    // Gap day resets streak back to 1
    stats = recordRunStats({
      mode: 'daily',
      dateKey: '2026-12-20',
      won: true,
      hyperCount: 4,
      shatteredGates: 1,
      stars: 2,
    });
    expect(stats.dailyStreak).toBe(1);

    saveDailyPbIfBetter('2026-12-17', makeRecording({ dateKey: '2026-12-17' }), true);
    saveDailyPbIfBetter('2026-12-19', makeRecording({ dateKey: '2026-12-19' }), false);
    const history = listDailyHistory();
    expect(history.map((h) => h.dateKey)).toEqual(['2026-12-19', '2026-12-17']);
  });

  it('saves Endless PB and wipes only tether-drift keys on clearAllLocalData', () => {
    store.set('unrelated-app:key', 'keep');
    saveEndlessPbIfBetter(makeRecording({ mode: 'endless', score: 88, anchors: 31 }));
    expect(loadEndlessPb()?.bestScore).toBe(88);

    clearAllLocalData();
    expect(loadEndlessPb()).toBeNull();
    expect(store.get('unrelated-app:key')).toBe('keep');
  });
});

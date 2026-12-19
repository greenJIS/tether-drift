import type { GameMode, GhostRecording } from '../engine/types';
import type { ResolvedTheme } from '../render/theme';
import {
  clearAllLocalData,
  listDailyHistory,
  loadDailyPb,
  loadEndlessPb,
  loadStats,
  type StoredBest,
  type UserSettings,
} from '../storage/persistence';
import {
  iconBack,
  iconBrandEmblem,
  iconFlame,
  iconGateBreak,
  iconGhost,
  iconGuide,
  iconHyperBolt,
  iconMoon,
  iconSettings,
  iconStar,
  iconStats,
  iconSun,
  iconVolumeOff,
  iconVolumeOn,
} from './icons';
import { formatTimeSeconds } from './shareCard';

export interface HomePageHandlers {
  onPlayDaily: () => void;
  onPlayEndless: () => void;
  onOpenStats: () => void;
  onOpenGhost: () => void;
  onOpenGuide: () => void;
  onOpenSettings: () => void;
  onToggleTheme: (origin?: { x: number; y: number }) => void;
  onToggleMute: () => void;
}

export class BootPage {
  readonly root: HTMLElement;
  private fillEl: HTMLElement;
  private statusEl: HTMLElement;

  constructor(dateKey: string) {
    this.root = document.createElement('section');
    this.root.className = 'page-screen boot-screen';
    this.root.setAttribute('aria-label', 'Loading Tether Drift');

    this.root.innerHTML =
      '<div class="boot-logo-wrap">' +
      '<svg viewBox="0 0 80 80" width="84" height="84" aria-hidden="true">' +
      '<circle cx="40" cy="40" r="34" fill="none" stroke="rgba(56,189,248,0.28)" stroke-dasharray="5 5" stroke-width="1.6"/>' +
      '<g class="boot-spin"><circle cx="40" cy="40" r="22" fill="none" stroke="#fbbf24" stroke-width="2.4" stroke-dasharray="48 22"/></g>' +
      '<circle cx="40" cy="40" r="8" fill="var(--danger)"/>' +
      '<path d="M37 37 L43 43 M43 37 L37 43" stroke="var(--bg)" stroke-width="1.8" stroke-linecap="round"/>' +
      '<g class="boot-orbit"><polygon points="40,11 45,21 40,18 35,21" fill="var(--text)" stroke="var(--accent)" stroke-width="1.4"/></g>' +
      '</svg>' +
      '</div>' +
      '<h1 class="boot-title">TETHER DRIFT</h1>' +
      '<p class="boot-subtitle">One-Button Orbital Slingshot</p>';

    const track = document.createElement('div');
    track.className = 'boot-progress-track';
    this.fillEl = document.createElement('div');
    this.fillEl.className = 'boot-progress-fill';
    track.appendChild(this.fillEl);

    this.statusEl = document.createElement('div');
    this.statusEl.className = 'boot-status';
    this.statusEl.textContent = `Initializing 120Hz Physics • ${dateKey}`;

    this.root.append(track, this.statusEl);
  }

  setProgress(pct: number, statusText: string): void {
    this.fillEl.style.width = `${Math.max(0, Math.min(100, pct))}%`;
    this.statusEl.textContent = statusText;
  }
}

export class GameSkeletonPage {
  readonly root: HTMLElement;
  private labelEl: HTMLElement;

  constructor() {
    this.root = document.createElement('section');
    this.root.className = 'page-screen skeleton-shell';
    this.root.hidden = true;
    this.root.setAttribute('aria-label', 'Loading Game Course');

    const stage = document.createElement('div');
    stage.className = 'skeleton-stage';
    stage.innerHTML =
      '<div class="skeleton-hud">' +
      '<div class="skeleton-box skeleton-shimmer" style="width:44px;height:44px;border-radius:12px;"></div>' +
      '<div class="skeleton-box skeleton-shimmer" style="width:128px;height:40px;border-radius:999px;"></div>' +
      '<div style="display:flex;gap:5px;">' +
      '<div class="skeleton-box skeleton-shimmer" style="width:44px;height:44px;border-radius:12px;"></div>' +
      '<div class="skeleton-box skeleton-shimmer" style="width:44px;height:44px;border-radius:12px;"></div>' +
      '<div class="skeleton-box skeleton-shimmer" style="width:44px;height:44px;border-radius:12px;"></div>' +
      '</div>' +
      '</div>' +
      '<div class="skeleton-ring skeleton-shimmer" style="width:74px;height:74px;"></div>' +
      '<div class="skeleton-ring skeleton-shimmer" style="width:116px;height:116px;border-color:rgba(251,191,36,0.35);">' +
      '<div class="skeleton-shimmer" style="width:28px;height:28px;border-radius:50%;background:rgba(244,63,94,0.28);"></div>' +
      '</div>';

    this.labelEl = document.createElement('div');
    this.labelEl.className = 'skeleton-label';
    this.labelEl.textContent = 'Generating Orbital Course...';
    stage.appendChild(this.labelEl);

    this.root.append(stage);
  }

  setTarget(mode: GameMode, dateKey: string): void {
    this.labelEl.textContent =
      mode === 'tutorial'
        ? 'Preparing 7-Anchor Training...'
        : mode === 'daily'
          ? `Seeding 25 Daily Anchors (${dateKey})...`
          : 'Generating Endless Orbital Sector...';
  }
}

export class HomePage {
  readonly root: HTMLElement;
  private themeBtn: HTMLButtonElement;
  private muteBtn: HTMLButtonElement;
  private dailyDateEl: HTMLElement;
  private dailyDescEl: HTMLElement;
  private dailyMetaEl: HTMLElement;
  private endlessScoreEl: HTMLElement;
  private endlessMetaEl: HTMLElement;

  constructor(handlers: HomePageHandlers) {
    this.root = document.createElement('section');
    this.root.className = 'page-screen page-enter';
    this.root.hidden = true;
    this.root.setAttribute('aria-label', 'Tether Drift Home');

    // Header
    const header = document.createElement('header');
    header.className = 'home-header';

    const brand = document.createElement('div');
    brand.className = 'brand-lockup';
    brand.innerHTML = `${iconBrandEmblem(26)}<span class="brand-title">TETHER DRIFT</span>`;

    const controls = document.createElement('div');
    controls.className = 'hud-right';

    this.themeBtn = document.createElement('button');
    this.themeBtn.type = 'button';
    this.themeBtn.setAttribute('aria-label', 'Toggle Light or Dark theme');
    this.themeBtn.innerHTML = `<span class="theme-glyph">${iconMoon()}</span>`;
    this.themeBtn.addEventListener('click', (e) => {
      const btn = e.currentTarget as HTMLButtonElement;
      const rect = btn.getBoundingClientRect();
      btn.classList.remove('theme-icon-pop');
      void btn.offsetWidth;
      btn.classList.add('theme-icon-pop');
      handlers.onToggleTheme({
        x: rect.left + rect.width * 0.5,
        y: rect.top + rect.height * 0.5,
      });
    });

    this.muteBtn = document.createElement('button');
    this.muteBtn.type = 'button';
    this.muteBtn.setAttribute('aria-label', 'Toggle sound');
    this.muteBtn.addEventListener('click', handlers.onToggleMute);

    const settingsBtn = document.createElement('button');
    settingsBtn.type = 'button';
    settingsBtn.innerHTML = iconSettings();
    settingsBtn.setAttribute('aria-label', 'Open Settings');
    settingsBtn.addEventListener('click', handlers.onOpenSettings);

    controls.append(this.themeBtn, this.muteBtn, settingsBtn);
    header.append(brand, controls);

    // Body
    const body = document.createElement('div');
    body.className = 'home-body';

    // Daily Card
    const dailyCard = document.createElement('div');
    dailyCard.className = 'mode-card featured';

    const dailyTop = document.createElement('div');
    dailyTop.className = 'mode-card-top';
    const dailyTag = document.createElement('span');
    dailyTag.className = 'mode-tag';
    dailyTag.textContent = 'Daily Gauntlet';
    this.dailyDateEl = document.createElement('span');
    this.dailyDateEl.className = 'mode-date';
    dailyTop.append(dailyTag, this.dailyDateEl);

    this.dailyDescEl = document.createElement('p');
    this.dailyDescEl.className = 'mode-desc';
    this.dailyDescEl.textContent =
      '25 seeded anchors worldwide. Release inside the golden ring to shatter red barrier gates.';

    this.dailyMetaEl = document.createElement('div');
    this.dailyMetaEl.className = 'mode-meta-row';

    const playDailyBtn = document.createElement('button');
    playDailyBtn.type = 'button';
    playDailyBtn.className = 'primary';
    playDailyBtn.textContent = 'Play Daily Gauntlet';
    playDailyBtn.addEventListener('click', handlers.onPlayDaily);

    dailyCard.append(dailyTop, this.dailyDescEl, this.dailyMetaEl, playDailyBtn);

    // Endless Card
    const endlessCard = document.createElement('div');
    endlessCard.className = 'mode-card';

    const endlessTop = document.createElement('div');
    endlessTop.className = 'mode-card-top';
    const endlessTag = document.createElement('span');
    endlessTag.className = 'mode-tag';
    endlessTag.textContent = 'Endless Arcade';
    this.endlessScoreEl = document.createElement('span');
    this.endlessScoreEl.className = 'mode-date';
    endlessTop.append(endlessTag, this.endlessScoreEl);

    const endlessDesc = document.createElement('p');
    endlessDesc.className = 'mode-desc';
    endlessDesc.textContent =
      'Infinite orbital climb with oscillating rails, fragile rings, and Hyper-Slingshot combos.';

    this.endlessMetaEl = document.createElement('div');
    this.endlessMetaEl.className = 'mode-meta-row';

    const playEndlessBtn = document.createElement('button');
    playEndlessBtn.type = 'button';
    playEndlessBtn.textContent = 'Play Endless';
    playEndlessBtn.addEventListener('click', handlers.onPlayEndless);

    endlessCard.append(endlessTop, endlessDesc, this.endlessMetaEl, playEndlessBtn);

    // Bottom Navigation Grid
    const navGrid = document.createElement('nav');
    navGrid.className = 'home-nav-grid';
    navGrid.setAttribute('aria-label', 'Extra Pages');

    const statsBtn = document.createElement('button');
    statsBtn.type = 'button';
    statsBtn.innerHTML = `${iconStats()}<span>Stats</span>`;
    statsBtn.addEventListener('click', handlers.onOpenStats);

    const ghostBtn = document.createElement('button');
    ghostBtn.type = 'button';
    ghostBtn.innerHTML = `${iconGhost()}<span>Ghost</span>`;
    ghostBtn.addEventListener('click', handlers.onOpenGhost);

    const guideBtn = document.createElement('button');
    guideBtn.type = 'button';
    guideBtn.innerHTML = `${iconGuide()}<span>Guide</span>`;
    guideBtn.addEventListener('click', handlers.onOpenGuide);

    navGrid.append(statsBtn, ghostBtn, guideBtn);
    body.append(dailyCard, endlessCard, navGrid);
    this.root.append(header, body);
  }

  refresh(params: {
    dateKey: string;
    dailyPb: StoredBest | null;
    endlessPb: StoredBest | null;
    peerGhost: GhostRecording | null;
    theme: ResolvedTheme;
    muted: boolean;
  }): void {
    const glyph = this.themeBtn.querySelector('.theme-glyph');
    if (glyph) glyph.innerHTML = params.theme === 'dark' ? iconMoon() : iconSun();
    this.muteBtn.innerHTML = params.muted ? iconVolumeOff() : iconVolumeOn();
    this.dailyDateEl.textContent = params.dateKey;

    this.dailyMetaEl.innerHTML = '';
    if (params.dailyPb) {
      this.addBadge(
        this.dailyMetaEl,
        params.dailyPb.won
          ? `CLEAR • ${formatTimeSeconds(params.dailyPb.bestElapsedTicks)}`
          : `Best: ${params.dailyPb.bestAnchors}/25`,
        params.dailyPb.won
      );
      this.addBadge(this.dailyMetaEl, 'PB Ghost Ready', false);
    } else {
      this.addBadge(this.dailyMetaEl, 'Unplayed Today', false);
    }

    if (params.peerGhost && params.peerGhost.mode === 'daily') {
      this.addBadge(this.dailyMetaEl, 'Peer Ghost Loaded', true);
    }

    this.endlessMetaEl.innerHTML = '';
    if (params.endlessPb) {
      this.endlessScoreEl.textContent = `PB ${params.endlessPb.bestScore} pts`;
      this.addBadge(this.endlessMetaEl, `${params.endlessPb.bestAnchors} Anchors`, false);
    } else {
      this.endlessScoreEl.textContent = 'No Run Yet';
      this.addBadge(this.endlessMetaEl, '1-Button Survival', false);
    }
  }

  private addBadge(parent: HTMLElement, text: string, gold: boolean): void {
    const b = document.createElement('span');
    b.className = gold ? 'badge gold' : 'badge';
    b.textContent = text;
    parent.appendChild(b);
  }
}

export class StatsPage {
  readonly root: HTMLElement;
  private body: HTMLElement;
  private onBack: () => void;

  constructor(onBack: () => void) {
    this.onBack = onBack;
    this.root = document.createElement('section');
    this.root.className = 'page-screen page-enter';
    this.root.hidden = true;
    this.root.setAttribute('aria-label', 'Records and Stats');

    const header = document.createElement('header');
    header.className = 'home-header';
    const headLeft = document.createElement('div');
    headLeft.className = 'subpage-head';

    const backBtn = document.createElement('button');
    backBtn.type = 'button';
    backBtn.innerHTML = `${iconBack()}<span>Home</span>`;
    backBtn.addEventListener('click', this.onBack);

    const title = document.createElement('h2');
    title.textContent = 'Records & Stats';
    headLeft.append(backBtn, title);
    header.appendChild(headLeft);

    this.body = document.createElement('div');
    this.body.className = 'home-body';
    this.root.append(header, this.body);
  }

  refresh(dateKey: string): void {
    this.body.innerHTML = '';
    const stats = loadStats();
    const endlessPb = loadEndlessPb();
    const history = listDailyHistory();

    const grid = document.createElement('div');
    grid.className = 'metrics-grid';
    const cards = [
      { label: 'Total Runs', value: String(stats.totalRuns) },
      { label: 'Daily Clears', value: `${stats.dailyClears} (${iconFlame()}${stats.dailyStreak})` },
      { label: 'Best Hyper / Run', value: `${iconHyperBolt()}${stats.bestHyperRun}` },
      {
        label: 'Gates / Stars',
        value: `${iconGateBreak()}${stats.totalGatesShattered} • ${iconStar()}${stats.totalStars}`,
      },
      {
        label: 'Endless Best',
        value: endlessPb ? `${endlessPb.bestScore} pts (${endlessPb.bestAnchors}A)` : '—',
      },
      {
        label: `Today (${dateKey})`,
        value: (() => {
          const today = loadDailyPb(dateKey);
          if (!today) return 'Unplayed';
          return today.won ? formatTimeSeconds(today.bestElapsedTicks) : `${today.bestAnchors}/25`;
        })(),
      },
    ];
    for (const c of cards) {
      const box = document.createElement('div');
      box.className = 'metric-box';
      box.innerHTML = `<span class="metric-label">${c.label}</span><span class="metric-value">${c.value}</span>`;
      grid.appendChild(box);
    }

    const histTitle = document.createElement('div');
    histTitle.className = 'metric-label';
    histTitle.textContent = 'Daily Gauntlet History';

    const list = document.createElement('div');
    list.className = 'history-list';
    if (history.length === 0) {
      const empty = document.createElement('p');
      empty.className = 'mode-desc';
      empty.textContent = 'No Daily runs recorded yet.';
      list.appendChild(empty);
    } else {
      for (const item of history.slice(0, 14)) {
        const row = document.createElement('div');
        row.className = 'history-row';
        const status = item.best.won
          ? `CLEAR ${formatTimeSeconds(item.best.bestElapsedTicks)}`
          : `${item.best.bestAnchors}/25`;
        row.innerHTML = `<span>${item.dateKey}</span><span>${status} • ${item.best.bestScore} pts</span>`;
        list.appendChild(row);
      }
    }

    this.body.append(grid, histTitle, list);
  }
}

export class SettingsPage {
  readonly root: HTMLElement;
  private body: HTMLElement;
  private callbacks: {
    getSettings: () => UserSettings;
    onUpdateSettings: (next: UserSettings) => void;
    onClearData: () => void;
    onBack: () => void;
  };

  constructor(callbacks: {
    getSettings: () => UserSettings;
    onUpdateSettings: (next: UserSettings) => void;
    onClearData: () => void;
    onBack: () => void;
  }) {
    this.callbacks = callbacks;
    this.root = document.createElement('section');
    this.root.className = 'page-screen page-enter';
    this.root.hidden = true;
    this.root.setAttribute('aria-label', 'Settings');

    const header = document.createElement('header');
    header.className = 'home-header';
    const headLeft = document.createElement('div');
    headLeft.className = 'subpage-head';

    const backBtn = document.createElement('button');
    backBtn.type = 'button';
    backBtn.innerHTML = `${iconBack()}<span>Home</span>`;
    backBtn.addEventListener('click', callbacks.onBack);

    const title = document.createElement('h2');
    title.textContent = 'Settings';
    headLeft.append(backBtn, title);
    header.appendChild(headLeft);

    this.body = document.createElement('div');
    this.body.className = 'home-body';
    this.root.append(header, this.body);
  }

  refresh(): void {
    this.body.innerHTML = '';
    const s = this.callbacks.getSettings();

    // Theme group
    this.body.appendChild(
      this.buildSegmented('Theme', [
        { label: 'System', value: 'system', active: s.theme === 'system' },
        { label: 'Dark', value: 'dark', active: s.theme === 'dark' },
        { label: 'Light', value: 'light', active: s.theme === 'light' },
      ], (val) => {
        this.callbacks.onUpdateSettings({
          ...this.callbacks.getSettings(),
          theme: val as UserSettings['theme'],
        });
        this.refresh();
      })
    );

    // Sound group
    this.body.appendChild(
      this.buildSegmented('Audio', [
        { label: 'Sound On', value: 'on', active: !s.muted },
        { label: 'Muted', value: 'muted', active: s.muted },
      ], (val) => {
        this.callbacks.onUpdateSettings({
          ...this.callbacks.getSettings(),
          muted: val === 'muted',
        });
        this.refresh();
      })
    );

    // Reduced Motion group
    this.body.appendChild(
      this.buildSegmented('Reduced Motion', [
        { label: 'System', value: 'system', active: s.reducedMotion === 'system' },
        { label: 'On', value: 'on', active: s.reducedMotion === 'on' },
        { label: 'Off', value: 'off', active: s.reducedMotion === 'off' },
      ], (val) => {
        this.callbacks.onUpdateSettings({
          ...this.callbacks.getSettings(),
          reducedMotion: val as UserSettings['reducedMotion'],
        });
        this.refresh();
      })
    );

    // Clear data 2-step safe button
    const dangerGroup = document.createElement('div');
    dangerGroup.className = 'setting-group';
    const dangerLabel = document.createElement('span');
    dangerLabel.className = 'metric-label';
    dangerLabel.textContent = 'Local Save Data';

    let armed = false;
    const clearBtn = document.createElement('button');
    clearBtn.type = 'button';
    clearBtn.className = 'danger';
    clearBtn.textContent = 'Clear PBs, Ghosts & Stats';
    clearBtn.addEventListener('click', () => {
      if (!armed) {
        armed = true;
        clearBtn.textContent = 'Tap Again to Confirm Wipe';
        return;
      }
      clearAllLocalData();
      this.callbacks.onClearData();
      this.refresh();
    });

    dangerGroup.append(dangerLabel, clearBtn);
    this.body.appendChild(dangerGroup);
  }

  private buildSegmented(
    label: string,
    options: Array<{ label: string; value: string; active: boolean }>,
    onSelect: (val: string) => void
  ): HTMLElement {
    const group = document.createElement('div');
    group.className = 'setting-group';

    const title = document.createElement('span');
    title.className = 'metric-label';
    title.textContent = label;

    const row = document.createElement('div');
    row.className = 'segmented-row';
    if (options.length === 2) {
      row.style.gridTemplateColumns = 'repeat(2, 1fr)';
    }

    for (const opt of options) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.textContent = opt.label;
      if (opt.active) btn.className = 'active';
      btn.addEventListener('click', () => onSelect(opt.value));
      row.appendChild(btn);
    }

    group.append(title, row);
    return group;
  }
}

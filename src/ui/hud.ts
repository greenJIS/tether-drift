import { DAILY_ANCHOR_COUNT } from '../engine/constants';
import type { GameMode, SimulationState } from '../engine/types';
import type { ResolvedTheme } from '../render/theme';
import {
  iconGuide,
  iconHome,
  iconHyperBolt,
  iconMoon,
  iconSun,
  iconVolumeOff,
  iconVolumeOn,
} from './icons';
import { formatTimeSeconds } from './shareCard';

export interface HudHandlers {
  onGoHome: () => void;
  onSkipTutorial: () => void;
  onToggleTheme: (origin?: { x: number; y: number }) => void;
  onToggleMute: () => void;
  onOpenHelp: () => void;
  onRestart: () => void;
}

export class HudView {
  readonly root: HTMLElement;
  private homeBtn: HTMLButtonElement;
  private skipBtn: HTMLButtonElement;
  private progressEl: HTMLElement;
  private hyperEl: HTMLElement;
  private timerEl: HTMLElement;
  private themeBtn: HTMLButtonElement;
  private muteBtn: HTMLButtonElement;
  private helpBtn: HTMLButtonElement;
  private lastProgress = '';
  private lastHyper = '';

  constructor(handlers: HudHandlers) {
    this.root = document.createElement('header');
    this.root.className = 'hud';

    this.homeBtn = document.createElement('button');
    this.homeBtn.type = 'button';
    this.homeBtn.className = 'hud-pill-btn';
    this.homeBtn.innerHTML = iconHome();
    this.homeBtn.title = 'Back to Home';
    this.homeBtn.setAttribute('aria-label', 'Back to Home');
    this.homeBtn.addEventListener('click', (e) => {
      (e.currentTarget as HTMLButtonElement).blur();
      handlers.onGoHome();
    });

    const stats = document.createElement('div');
    stats.className = 'hud-stats hud-telemetry-pill';

    this.progressEl = document.createElement('span');
    this.progressEl.className = 'stat-accent';
    this.hyperEl = document.createElement('span');
    this.hyperEl.className = 'stat-gold';
    this.timerEl = document.createElement('span');

    stats.append(this.progressEl, this.hyperEl, this.timerEl);

    const right = document.createElement('div');
    right.className = 'hud-right';

    this.skipBtn = document.createElement('button');
    this.skipBtn.type = 'button';
    this.skipBtn.className = 'hud-pill-btn hud-skip-btn';
    this.skipBtn.textContent = 'Skip →';
    this.skipBtn.hidden = true;
    this.skipBtn.addEventListener('click', (e) => {
      (e.currentTarget as HTMLButtonElement).blur();
      handlers.onSkipTutorial();
    });

    this.themeBtn = document.createElement('button');
    this.themeBtn.type = 'button';
    this.themeBtn.className = 'hud-pill-btn';
    this.themeBtn.setAttribute('aria-label', 'Toggle Light or Dark theme');
    this.themeBtn.innerHTML = `<span class="theme-glyph">${iconMoon()}</span>`;
    this.themeBtn.addEventListener('click', (e) => {
      const btn = e.currentTarget as HTMLButtonElement;
      const rect = btn.getBoundingClientRect();
      btn.blur();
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
    this.muteBtn.className = 'hud-pill-btn';
    this.muteBtn.setAttribute('aria-label', 'Toggle sound');
    this.muteBtn.addEventListener('click', (e) => {
      (e.currentTarget as HTMLButtonElement).blur();
      handlers.onToggleMute();
    });

    this.helpBtn = document.createElement('button');
    this.helpBtn.type = 'button';
    this.helpBtn.className = 'hud-pill-btn';
    this.helpBtn.innerHTML = iconGuide();
    this.helpBtn.setAttribute('aria-label', 'How to Play and Ghost Replay');
    this.helpBtn.addEventListener('click', (e) => {
      (e.currentTarget as HTMLButtonElement).blur();
      handlers.onOpenHelp();
    });

    right.append(this.skipBtn, this.themeBtn, this.muteBtn, this.helpBtn);
    this.root.append(this.homeBtn, stats, right);
  }

  update(state: SimulationState, mode: GameMode, theme: ResolvedTheme, muted: boolean): void {
    const isTutorial = mode === 'tutorial';
    this.skipBtn.hidden = !isTutorial;
    this.themeBtn.hidden = isTutorial;
    this.muteBtn.hidden = isTutorial;
    this.helpBtn.hidden = isTutorial;

    let nextProgress = '';
    if (isTutorial) {
      const step = Math.min(state.anchors.length, state.highestAnchorIndex + 1);
      nextProgress = `TRAINING ${step}/${state.anchors.length}`;
      this.timerEl.textContent = '';
    } else if (mode === 'daily') {
      const a = Math.min(DAILY_ANCHOR_COUNT, state.highestAnchorIndex + 1);
      nextProgress = `${a}/${DAILY_ANCHOR_COUNT}`;
      this.timerEl.textContent = formatTimeSeconds(state.elapsedTicks);
    } else {
      nextProgress = `S:${state.score}`;
      this.timerEl.textContent = `A:${state.highestAnchorIndex + 1}`;
    }
    if (nextProgress !== this.lastProgress) {
      this.lastProgress = nextProgress;
      this.progressEl.textContent = nextProgress;
      this.triggerPop(this.progressEl);
    }

    if (isTutorial) {
      this.hyperEl.hidden = true;
      this.timerEl.hidden = true;
    } else {
      this.hyperEl.hidden = false;
      this.timerEl.hidden = false;
      const nextHyper = String(state.hyperCount);
      if (nextHyper !== this.lastHyper) {
        this.lastHyper = nextHyper;
        this.hyperEl.innerHTML = `${iconHyperBolt()}${nextHyper}`;
        this.triggerPop(this.hyperEl);
      }
    }

    const glyph = this.themeBtn.querySelector('.theme-glyph');
    if (glyph) glyph.innerHTML = theme === 'dark' ? iconMoon() : iconSun();
    this.muteBtn.innerHTML = muted ? iconVolumeOff() : iconVolumeOn();
  }

  private triggerPop(el: HTMLElement): void {
    el.classList.remove('hud-stat-pop');
    void el.offsetWidth;
    el.classList.add('hud-stat-pop');
  }
}

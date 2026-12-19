import '@fontsource/exo-2/latin-500.css';
import '@fontsource/exo-2/latin-700.css';
import '@fontsource/orbitron/latin-700.css';
import '@fontsource/orbitron/latin-800.css';
import '@fontsource/share-tech-mono/latin-400.css';
import './style.css';
import { AudioSynth } from './audio/synth';
import { FIXED_DT, MAX_FRAME_DT } from './engine/constants';
import { GhostPlayback, GhostRecorder } from './engine/ghost';
import { dateKeyToSeed, utcDateKey } from './engine/prng';
import { createSimulation, isHyperRadius, stepTick } from './engine/sim';
import type { GameMode, GhostRecording, SimulationState } from './engine/types';
import { InputController } from './input/controller';
import { CanvasRenderer } from './render/canvasRenderer';
import { blendPalettes, getPalette, resolveTheme, type ThemePalette } from './render/theme';
import {
  decodeStoredGhost,
  isTutorialDone,
  loadDailyPb,
  loadEndlessPb,
  loadSettings,
  parseGhostFromUrlHash,
  recordRunStats,
  resolveReducedMotion,
  saveDailyPbIfBetter,
  saveEndlessPbIfBetter,
  saveSettings,
  setTutorialDone,
  type UserSettings,
} from './storage/persistence';
import { HudView } from './ui/hud';
import { OverlayView } from './ui/modals';
import { BootPage, GameSkeletonPage, HomePage, SettingsPage, StatsPage } from './ui/pages';

type PageRoute = 'boot' | 'home' | 'stats' | 'settings' | 'loading-game' | 'game';

const app = document.getElementById('app');
if (!app) {
  throw new Error('Missing #app root element');
}

let settings: UserSettings = loadSettings();
let resolvedTheme = resolveTheme(settings.theme);
let reducedMotion = resolveReducedMotion(settings.reducedMotion);

function syncDocumentPrefs(): void {
  resolvedTheme = resolveTheme(settings.theme);
  reducedMotion = resolveReducedMotion(settings.reducedMotion);
  document.documentElement.dataset.theme = resolvedTheme;
  document.documentElement.dataset.reducedMotion = String(reducedMotion);
}
syncDocumentPrefs();

const ambientBg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
ambientBg.setAttribute('class', 'ambient-bg');
ambientBg.setAttribute('viewBox', '0 0 1280 800');
ambientBg.setAttribute('preserveAspectRatio', 'xMidYMid slice');
ambientBg.setAttribute('aria-hidden', 'true');
ambientBg.innerHTML =
  '<g fill="none" stroke="var(--accent)" stroke-opacity="0.16">' +
  '<circle class="ambient-orbit-cw" cx="170" cy="210" r="190" stroke-dasharray="10 12" stroke-width="1.6"/>' +
  '<circle cx="170" cy="210" r="110" stroke="var(--gold)" stroke-opacity="0.15" stroke-width="1.4"/>' +
  '<circle cx="170" cy="210" r="24" fill="var(--accent)" fill-opacity="0.06" stroke-opacity="0.24" stroke-width="1.2"/>' +
  '<circle class="ambient-orbit-ccw" cx="1110" cy="590" r="220" stroke-dasharray="12 14" stroke-width="1.6"/>' +
  '<circle cx="1110" cy="590" r="128" stroke="var(--gold)" stroke-opacity="0.14" stroke-dasharray="4 6" stroke-width="1.3"/>' +
  '<ellipse cx="640" cy="400" rx="520" ry="210" transform="rotate(-14 640 400)" stroke-opacity="0.12" stroke-dasharray="6 10" stroke-width="1.3"/>' +
  '<circle cx="960" cy="145" r="78" stroke-opacity="0.15" stroke-dasharray="5 7" stroke-width="1.2"/>' +
  '<circle cx="290" cy="665" r="68" stroke="var(--gold)" stroke-opacity="0.14" stroke-dasharray="4 6" stroke-width="1.2"/>' +
  '</g>';

const shell = document.createElement('div');
shell.className = 'shell';

const gameShell = document.createElement('div');
gameShell.className = 'page-screen';
gameShell.hidden = true;

const stageWrap = document.createElement('main');
stageWrap.className = 'stage-wrap';

const canvas = document.createElement('canvas');
canvas.className = 'stage-canvas';
stageWrap.appendChild(canvas);

let route: PageRoute = 'boot';
let mode: GameMode = 'daily';
let pendingTargetMode: 'daily' | 'endless' = 'daily';
let dateKey = utcDateKey();
let endlessSeedCounter = Date.now() >>> 0;
let peerGhost: GhostRecording | null = parseGhostFromUrlHash();
if (peerGhost) {
  mode = peerGhost.mode;
  if (peerGhost.dateKey) {
    dateKey = peerGhost.dateKey;
  }
}

const synth = new AudioSynth(settings.muted);
const renderer = new CanvasRenderer(canvas);

let sim: SimulationState;
let recorder: GhostRecorder;
let ghostPlayback: GhostPlayback | null = null;
let resultShown = false;
let gameLoadTimer = 0;

let fromPalette: ThemePalette = getPalette(resolvedTheme);
let toPalette: ThemePalette = fromPalette;
let themeBlendProgress = 1;

const bootPage = new BootPage(dateKey);
const skeletonPage = new GameSkeletonPage();

const overlays = new OverlayView({
  onRestart: () => startNewRun(),
  onGoHome: () => navigate('home'),
  onSwitchMode: () => {
    const nextMode = mode === 'daily' ? 'endless' : 'daily';
    pendingTargetMode = nextMode;
    peerGhost = null;
    enterGameWithSkeleton(nextMode);
  },
  onReplayTutorial: () => {
    peerGhost = null;
    enterGameWithSkeleton('tutorial');
  },
  onLoadPeerGhost: (ghost) => {
    peerGhost = ghost;
    if (ghost) {
      mode = ghost.mode;
      if (ghost.mode === 'daily' || ghost.mode === 'endless') {
        pendingTargetMode = ghost.mode;
      }
      if (ghost.dateKey) dateKey = ghost.dateKey;
    }
    enterGameWithSkeleton(mode);
  },
  onCloseHelp: () => {
    if (route === 'game' && sim.phase === 'paused') {
      sim.phase = 'playing';
    }
  },
});

const hud = new HudView({
  onGoHome: () => navigate('home'),
  onSkipTutorial: () => {
    setTutorialDone(true);
    enterGameWithSkeleton(pendingTargetMode);
  },
  onToggleTheme: (origin) => toggleThemeQuick(origin),
  onToggleMute: () => toggleMuteQuick(),
  onOpenHelp: () => openHelpModal(),
  onRestart: () => startNewRun(),
});

stageWrap.append(hud.root, overlays.readyBanner, overlays.tutorialBanner, overlays.resultOverlay);
gameShell.append(stageWrap);

const homePage = new HomePage({
  onPlayDaily: () => launchFromHome('daily'),
  onPlayEndless: () => launchFromHome('endless'),
  onOpenStats: () => navigate('stats'),
  onOpenGhost: () => openHelpModal(),
  onOpenGuide: () => openHelpModal(),
  onOpenSettings: () => navigate('settings'),
  onToggleTheme: (origin) => toggleThemeQuick(origin),
  onToggleMute: () => toggleMuteQuick(),
});

const statsPage = new StatsPage(() => navigate('home'));

const settingsPage = new SettingsPage({
  getSettings: () => settings,
  onUpdateSettings: (next) => {
    const prevResolved = resolvedTheme;
    settings = next;
    saveSettings(settings);
    syncDocumentPrefs();
    if (resolvedTheme !== prevResolved) {
      startPaletteBlend(prevResolved, resolvedTheme);
    }
    synth.setMuted(settings.muted);
    refreshHome();
  },
  onClearData: () => {
    settings = loadSettings();
    peerGhost = null;
    syncDocumentPrefs();
    synth.setMuted(settings.muted);
    refreshHome();
  },
  onBack: () => navigate('home'),
});

// Mount shared help/ghost modal inside shell so it works from both Home and Game
shell.append(
  bootPage.root,
  homePage.root,
  statsPage.root,
  settingsPage.root,
  skeletonPage.root,
  gameShell,
  overlays.helpOverlay
);
app.append(ambientBg, shell);

const controller = new InputController(stageWrap, {
  onHoldChange: (held) => {
    if (held) synth.unlock();
  },
  onRestart: () => {
    if (route === 'game') startNewRun();
  },
  onMuteToggle: () => toggleMuteQuick(),
  onEscape: () => {
    if (overlays.isOpen) {
      overlays.closeHelp();
      return;
    }
    if (route === 'stats' || route === 'settings') {
      navigate('home');
      return;
    }
    if (route === 'game') {
      toggleManualPause();
    }
  },
  onPauseToggle: () => {
    if (route === 'game') toggleManualPause();
  },
  onBlurOrHide: () => {
    synth.stopHum();
    if (route === 'game' && sim.phase === 'playing') {
      sim.phase = 'paused';
      overlays.showPaused(() => {
        sim.phase = 'playing';
      });
    }
  },
  isModalOpen: () => route !== 'game' || overlays.isOpen,
  isRunEnded: () => route === 'game' && (sim.phase === 'won' || sim.phase === 'over'),
});

function toggleManualPause(): void {
  if (sim.phase === 'playing') {
    synth.stopHum();
    sim.phase = 'paused';
    overlays.showPaused(() => {
      sim.phase = 'playing';
    });
  } else if (sim.phase === 'paused') {
    overlays.hideResult();
    sim.phase = 'playing';
  }
}

function startPaletteBlend(from: 'dark' | 'light', to: 'dark' | 'light'): void {
  fromPalette = getPalette(from);
  toPalette = getPalette(to);
  themeBlendProgress = reducedMotion ? 1 : 0;
  if (!reducedMotion) {
    document.documentElement.classList.add('theme-css-anim');
    window.setTimeout(() => {
      document.documentElement.classList.remove('theme-css-anim');
    }, 360);
  }
}

function getActivePalette(): ThemePalette {
  if (themeBlendProgress >= 1) return getPalette(resolvedTheme);
  const eased = 1 - Math.pow(1 - themeBlendProgress, 3);
  return blendPalettes(fromPalette, toPalette, eased);
}

function toggleThemeQuick(origin?: { x: number; y: number }): void {
  const prevResolved = resolvedTheme;
  const nextResolved = resolvedTheme === 'dark' ? 'light' : 'dark';
  const apply = () => {
    resolvedTheme = nextResolved;
    settings = { ...settings, theme: nextResolved };
    saveSettings(settings);
    syncDocumentPrefs();
    refreshHome();
    if (route === 'game') {
      hud.update(sim, mode, resolvedTheme, settings.muted);
      renderer.render(sim, ghostPlayback?.state ?? null, 0, getPalette(resolvedTheme), reducedMotion);
    }
  };

  const docWithTransition = document as Document & {
    startViewTransition?: (cb: () => void) => { ready: Promise<void> };
  };

  if (!reducedMotion && typeof docWithTransition.startViewTransition === 'function') {
    document.documentElement.classList.remove('theme-css-anim');
    fromPalette = getPalette(nextResolved);
    toPalette = fromPalette;
    themeBlendProgress = 1;

    const x = origin?.x ?? window.innerWidth * 0.5;
    const y = origin?.y ?? 32;
    const maxR = Math.hypot(
      Math.max(x, window.innerWidth - x),
      Math.max(y, window.innerHeight - y)
    );

    const transition = docWithTransition.startViewTransition(apply);
    void transition.ready.then(() => {
      document.documentElement.animate(
        {
          clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${maxR}px at ${x}px ${y}px)`],
        },
        {
          duration: 420,
          easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
          pseudoElement: '::view-transition-new(root)',
        }
      );
    });
  } else {
    apply();
    startPaletteBlend(prevResolved, nextResolved);
  }
}

function toggleMuteQuick(): void {
  settings = { ...settings, muted: !settings.muted };
  saveSettings(settings);
  synth.setMuted(settings.muted);
  refreshHome();
}

function openHelpModal(): void {
  synth.stopHum();
  controller.clearHold();
  if (route === 'game' && sim.phase === 'playing') {
    sim.phase = 'paused';
  }
  const pb = mode === 'daily' ? loadDailyPb(dateKey) : loadEndlessPb();
  overlays.showHelpAndGhost(pb);
}

function refreshHome(): void {
  dateKey = utcDateKey();
  homePage.refresh({
    dateKey,
    dailyPb: loadDailyPb(dateKey),
    endlessPb: loadEndlessPb(),
    peerGhost,
    theme: resolvedTheme,
    muted: settings.muted,
  });
}

function navigate(next: PageRoute): void {
  if (gameLoadTimer) {
    window.clearTimeout(gameLoadTimer);
    gameLoadTimer = 0;
  }
  controller.clearHold();
  synth.stopHum();
  overlays.hideResult();
  route = next;

  bootPage.root.hidden = next !== 'boot';
  homePage.root.hidden = next !== 'home';
  statsPage.root.hidden = next !== 'stats';
  settingsPage.root.hidden = next !== 'settings';
  skeletonPage.root.hidden = next !== 'loading-game';
  gameShell.hidden = next !== 'game';

  if (next === 'home') {
    refreshHome();
  } else if (next === 'stats') {
    statsPage.refresh(dateKey);
  } else if (next === 'settings') {
    settingsPage.refresh();
  } else if (next === 'game') {
    renderer.resize();
  }
}

function launchFromHome(target: 'daily' | 'endless'): void {
  pendingTargetMode = target;
  if (!isTutorialDone() && !peerGhost) {
    enterGameWithSkeleton('tutorial');
    return;
  }
  enterGameWithSkeleton(target);
}

function enterGameWithSkeleton(targetMode: GameMode): void {
  mode = targetMode;
  dateKey = utcDateKey();
  skeletonPage.setTarget(mode, dateKey);
  navigate('loading-game');

  const delayMs = reducedMotion ? 90 : 340;
  gameLoadTimer = window.setTimeout(() => {
    gameLoadTimer = 0;
    startNewRun();
    navigate('game');
  }, delayMs);
}

function startNewRun(): void {
  controller.clearHold();
  synth.stopHum();
  overlays.hideResult();
  resultShown = false;

  if (mode === 'daily') {
    dateKey = utcDateKey();
  } else if (!peerGhost) {
    endlessSeedCounter = (endlessSeedCounter + 1) >>> 0;
  }

  const seed =
    peerGhost && peerGhost.mode === mode
      ? peerGhost.seed
      : mode === 'daily'
        ? dateKeyToSeed(dateKey)
        : endlessSeedCounter;

  sim = createSimulation({
    mode,
    seed,
    dateKey: mode === 'daily' ? dateKey : undefined,
  });
  recorder = new GhostRecorder();
  renderer.resetFx();

  let activeGhost: GhostRecording | null = null;
  if (mode !== 'tutorial') {
    if (peerGhost && peerGhost.mode === mode && peerGhost.seed === seed) {
      activeGhost = peerGhost;
      overlays.setPeerGhostLabel('Peer Ghost');
    } else {
      const pb = mode === 'daily' ? loadDailyPb(dateKey) : loadEndlessPb();
      activeGhost = decodeStoredGhost(pb);
      overlays.setPeerGhostLabel(activeGhost ? 'Personal Best' : null);
    }
  } else {
    overlays.setPeerGhostLabel(null);
  }

  ghostPlayback = activeGhost ? new GhostPlayback(activeGhost) : null;
  overlays.setReadyVisible(mode !== 'tutorial');
  overlays.updateTutorialPrompt(sim);
}

function finalizeRun(): void {
  if (resultShown) return;
  resultShown = true;
  controller.clearHold();
  synth.stopHum();

  if (sim.mode === 'tutorial') {
    setTutorialDone(true);
    overlays.showTutorialComplete(
      pendingTargetMode,
      () => enterGameWithSkeleton(pendingTargetMode),
      () => startNewRun()
    );
    return;
  }

  const recording = recorder.finalize(sim);
  const won = sim.phase === 'won';
  recordRunStats({
    mode: sim.mode,
    dateKey,
    won,
    hyperCount: sim.hyperCount,
    shatteredGates: sim.shatteredGates,
    stars: sim.stars,
  });

  const { isNewPb, best } =
    sim.mode === 'daily'
      ? saveDailyPbIfBetter(dateKey, recording, won)
      : saveEndlessPbIfBetter(recording);

  overlays.showResult(sim, recording, best, isNewPb);
}

// Initialize simulation object before first loop
startNewRun();

// Boot sequence -> Home (or directly into Skeleton -> Game if #ghost= URL hash loaded)
function runBootSequence(): void {
  navigate('boot');
  const step1 = reducedMotion ? 30 : 140;
  const step2 = reducedMotion ? 60 : 320;
  const done = reducedMotion ? 110 : 520;

  window.setTimeout(() => bootPage.setProgress(45, `Seeding Daily Gauntlet ${dateKey}...`), step1);
  window.setTimeout(() => bootPage.setProgress(90, 'Loading Ghosts & Audio Synth...'), step2);
  window.setTimeout(() => {
    bootPage.setProgress(100, 'Ready');
    if (peerGhost) {
      enterGameWithSkeleton(peerGhost.mode);
    } else {
      navigate('home');
    }
  }, done);
}

runBootSequence();

let lastTime = performance.now();
let accumulator = 0;

function frame(now: number): void {
  const frameDt = Math.min(MAX_FRAME_DT, Math.max(0, (now - lastTime) / 1000));
  lastTime = now;

  if (route === 'game') {
    if (themeBlendProgress < 1) {
      themeBlendProgress = Math.min(1, themeBlendProgress + frameDt / 0.32);
    }
    const palette = getActivePalette();

    if (sim.phase === 'ready' || sim.phase === 'playing') {
      const tutorialSlowMo =
        sim.mode === 'tutorial' &&
        sim.phase === 'playing' &&
        sim.latch?.anchorIndex === 0 &&
        isHyperRadius(sim.latch.r);
      const simDt = tutorialSlowMo ? frameDt * 0.38 : frameDt;
      accumulator += simDt;
      while (accumulator >= FIXED_DT - 1e-12) {
        if (sim.phase === 'ready' || sim.phase === 'playing') {
          recorder.record(sim.tick, controller.isHolding);
          const events = stepTick(sim, controller.isHolding);

          if (sim.phase !== 'ready') {
            overlays.setReadyVisible(false);
          }

          if (sim.mode === 'tutorial') {
            if (sim.crashReason !== null) {
              overlays.triggerTutorialWarning();
              sim.crashReason = null;
            }
            overlays.updateTutorialPrompt(sim);
          }

          if (ghostPlayback && sim.phase === 'playing') {
            ghostPlayback.step();
          }

          if (events.length > 0) {
            renderer.handleEvents(events, palette, reducedMotion);
            synth.playEvents(events);
          }

          if (events.some((e) => e.type === 'win' || e.type === 'crash')) {
            finalizeRun();
          }
        }
        accumulator -= FIXED_DT;
      }
    } else {
      accumulator = 0;
    }

    synth.updateOrbitHum(sim);
    renderer.updateFx(frameDt, sim, ghostPlayback?.state ?? null);
    const alpha = sim.phase === 'ready' || sim.phase === 'playing' ? accumulator / FIXED_DT : 0;
    renderer.render(sim, ghostPlayback?.state ?? null, alpha, palette, reducedMotion);
    hud.update(sim, mode, resolvedTheme, settings.muted);
  }

  requestAnimationFrame(frame);
}

requestAnimationFrame(frame);

window.addEventListener('resize', () => {
  if (route === 'game') renderer.resize();
});
window.matchMedia?.('(prefers-color-scheme: light)').addEventListener('change', () => {
  if (settings.theme === 'system') {
    syncDocumentPrefs();
    refreshHome();
  }
});
window.matchMedia?.('(prefers-reduced-motion: reduce)').addEventListener('change', () => {
  syncDocumentPrefs();
});

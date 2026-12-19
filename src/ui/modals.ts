import { DAILY_ANCHOR_COUNT } from '../engine/constants';
import { decodeGhostCode, encodeGhostCode } from '../engine/ghost';
import { isHyperRadius } from '../engine/sim';
import type { GhostRecording, SimulationState } from '../engine/types';
import type { StoredBest } from '../storage/persistence';
import {
  iconGateBreak,
  iconHyperBolt,
  iconStar,
  legendBarrierGate,
  legendCaptureRing,
  legendFragileOscillating,
  legendHazardCore,
  legendHyperRing,
} from './icons';
import { formatDailyShareCard, formatTimeSeconds } from './shareCard';

export interface OverlayCallbacks {
  onRestart: () => void;
  onGoHome: () => void;
  onSwitchMode: () => void;
  onReplayTutorial: () => void;
  onLoadPeerGhost: (ghost: GhostRecording | null) => void;
  onCloseHelp: () => void;
}

export class OverlayView {
  readonly readyBanner: HTMLElement;
  readonly tutorialBanner: HTMLElement;
  readonly resultOverlay: HTMLElement;
  readonly helpOverlay: HTMLElement;

  private callbacks: OverlayCallbacks;
  private peerGhostLabel: string | null = null;
  private tutorialTitleEl: HTMLElement;
  private tutorialBodyEl: HTMLElement;
  private tutorialWarnTicks = 0;

  constructor(callbacks: OverlayCallbacks) {
    this.callbacks = callbacks;

    this.readyBanner = document.createElement('div');
    this.readyBanner.className = 'ready-banner';
    this.readyBanner.innerHTML =
      '<strong>Hold &amp; Release anywhere (or Space / ↑)</strong>' +
      '<span>Release inside the golden ring for Hyper-Slingshot</span>';

    this.tutorialBanner = document.createElement('div');
    this.tutorialBanner.className = 'tutorial-coach-banner is-hidden';
    this.tutorialTitleEl = document.createElement('strong');
    this.tutorialBodyEl = document.createElement('span');
    this.tutorialBanner.append(this.tutorialTitleEl, this.tutorialBodyEl);

    this.resultOverlay = document.createElement('div');
    this.resultOverlay.className = 'overlay-card';
    this.resultOverlay.hidden = true;

    this.helpOverlay = document.createElement('div');
    this.helpOverlay.className = 'overlay-card';
    this.helpOverlay.hidden = true;
    this.helpOverlay.addEventListener('click', (e) => {
      if (e.target === this.helpOverlay) {
        this.closeHelp();
      }
    });
  }

  get isOpen(): boolean {
    return !this.helpOverlay.hidden;
  }

  get isResultOpen(): boolean {
    return !this.resultOverlay.hidden;
  }

  setPeerGhostLabel(label: string | null): void {
    this.peerGhostLabel = label;
  }

  setReadyVisible(visible: boolean): void {
    this.readyBanner.classList.toggle('is-hidden', !visible);
  }

  setTutorialVisible(visible: boolean): void {
    this.tutorialBanner.classList.toggle('is-hidden', !visible);
  }

  triggerTutorialWarning(): void {
    this.tutorialWarnTicks = 150;
  }

  updateTutorialPrompt(state: SimulationState): void {
    if (state.mode !== 'tutorial' || state.phase === 'won') {
      this.setTutorialVisible(false);
      return;
    }

    this.setTutorialVisible(true);
    if (this.tutorialWarnTicks > 0) this.tutorialWarnTicks -= 1;

    const inHyper = state.latch !== null && isHyperRadius(state.latch.r);
    this.tutorialBanner.classList.toggle('is-hyper', inHyper);
    this.tutorialBanner.classList.toggle('is-warn', this.tutorialWarnTicks > 0 && !inHyper);

    if (this.tutorialWarnTicks > 0 && !inHyper) {
      this.tutorialTitleEl.textContent = 'Rewound Safely — Try Again';
      this.tutorialBodyEl.textContent =
        state.crashReason === 'gate'
          ? state.highestAnchorIndex === 1
            ? 'Aim right around the Red Gate (or use Golden Ring shield)!'
            : 'Charge Hyper-Slingshot in the Golden Ring to smash Red Gates!'
          : state.crashReason === 'core'
            ? 'Release inside the Golden Ring before hitting the Red X Core!'
            : 'Hold inside the dashed ring to latch — side rails bounce you safely!';
      return;
    }

    if (state.phase === 'ready') {
      this.tutorialTitleEl.textContent = 'Step 1/6 • Decay Orbit & Core';
      this.tutorialBodyEl.textContent =
        'Hold anywhere (or Space) — orbit shrinks toward the Red X Core';
      return;
    }

    if (state.latch) {
      const idx = state.latch.anchorIndex;
      if (idx === 0) {
        if (inHyper) {
          this.tutorialTitleEl.textContent = 'RELEASE NOW! (1/6)';
          this.tutorialBodyEl.textContent = 'Golden Ring = +25% speed & collect bonus Star ★!';
        } else {
          this.tutorialTitleEl.textContent = 'Step 1/6 • Wait for Golden Ring';
          this.tutorialBodyEl.textContent = 'Release inside Gold — never hit the Red X Core!';
        }
      } else if (idx === 1) {
        this.tutorialTitleEl.textContent = inHyper
          ? 'AIM RIGHT! (3/6)'
          : 'Step 3/6 • Avoid Red Barrier';
        this.tutorialBodyEl.textContent =
          'Watch the dotted arrow — launch right (or bounce off walls) around the Red Gate!';
      } else if (idx === 2) {
        this.tutorialTitleEl.textContent = inHyper
          ? 'SMASH NOW! (4/6)'
          : 'Step 4/6 • Shatter Red Gate';
        this.tutorialBodyEl.textContent =
          'Release inside the Golden Ring for shield to break Red Gates (+5 pts)!';
      } else if (idx === 3) {
        this.tutorialTitleEl.textContent = inHyper
          ? 'RELEASE ON TARGET! (5/6)'
          : 'Step 5/6 • Moving Rail Anchor';
        this.tutorialBodyEl.textContent =
          'Rail anchors slide left & right — time your release toward the next ring!';
      } else if (idx === 4) {
        this.tutorialTitleEl.textContent = inHyper
          ? 'LAUNCH FAST! (6/6)'
          : 'Step 6/6 • Fragile Anchor Rule';
        this.tutorialBodyEl.textContent =
          'Segmented rings shatter after 1 orbit or 0.8s post-release — hop up!';
      } else {
        this.tutorialTitleEl.textContent = inHyper ? 'RELEASE NOW!' : 'Final Hop • Goal 7/7';
        this.tutorialBodyEl.textContent = 'Release upward into the final dashed ring to finish!';
      }
    } else if (state.highestAnchorIndex === 0) {
      this.tutorialTitleEl.textContent = 'Step 2/6 • Latch Next Anchor';
      this.tutorialBodyEl.textContent =
        'Hold inside the dashed ring to latch onto Anchor 2!';
    } else if (state.highestAnchorIndex === 1) {
      this.tutorialTitleEl.textContent = 'Steer Clear & Catch Anchor 3';
      this.tutorialBodyEl.textContent =
        'Hold inside the dashed ring once past the Red Barrier!';
    } else {
      this.tutorialTitleEl.textContent = 'Hold Inside Dashed Ring to Latch';
      this.tutorialBodyEl.textContent =
        'Side rails bounce your ship back in — hold inside the next dashed ring!';
    }
  }

  showTutorialComplete(
    targetMode: 'daily' | 'endless',
    onContinue: () => void,
    onReplay: () => void
  ): void {
    this.setTutorialVisible(false);
    this.resultOverlay.innerHTML = '';
    const panel = document.createElement('div');
    panel.className = 'card-panel';

    const h2 = document.createElement('h2');
    h2.textContent = 'Training Complete!';
    const sub = document.createElement('p');
    sub.className = 'card-subtitle';
    sub.textContent =
      'You mastered Decay Orbit, Dodging & Shattering Red Gates, Wall Bounces, Moving Rails, and Fragile Rings.';

    const stack = document.createElement('div');
    stack.className = 'action-stack';

    const goBtn = document.createElement('button');
    goBtn.type = 'button';
    goBtn.className = 'primary';
    goBtn.textContent = targetMode === 'daily' ? 'Start Daily Gauntlet' : 'Start Endless Arcade';
    goBtn.addEventListener('click', () => {
      this.hideResult();
      onContinue();
    });

    const replayBtn = document.createElement('button');
    replayBtn.type = 'button';
    replayBtn.textContent = 'Replay Training';
    replayBtn.addEventListener('click', () => {
      this.hideResult();
      onReplay();
    });

    const homeBtn = document.createElement('button');
    homeBtn.type = 'button';
    homeBtn.textContent = 'Back to Home';
    homeBtn.addEventListener('click', () => {
      this.hideResult();
      this.callbacks.onGoHome();
    });

    stack.append(goBtn, replayBtn, homeBtn);
    panel.append(h2, sub, stack);
    this.resultOverlay.appendChild(panel);
    this.resultOverlay.hidden = false;
  }

  hideResult(): void {
    this.resultOverlay.hidden = true;
    this.resultOverlay.innerHTML = '';
  }

  showPaused(onResume: () => void): void {
    this.resultOverlay.innerHTML = '';
    const panel = document.createElement('div');
    panel.className = 'card-panel';

    const h2 = document.createElement('h2');
    h2.textContent = 'Paused';
    const sub = document.createElement('p');
    sub.className = 'card-subtitle';
    sub.textContent = 'Orbit stabilized while tab was inactive.';

    const stack = document.createElement('div');
    stack.className = 'action-stack';

    const resumeBtn = document.createElement('button');
    resumeBtn.type = 'button';
    resumeBtn.className = 'primary';
    resumeBtn.textContent = 'Resume Run';
    resumeBtn.addEventListener('click', () => {
      this.hideResult();
      onResume();
    });

    const restartBtn = document.createElement('button');
    restartBtn.type = 'button';
    restartBtn.textContent = 'Restart (R)';
    restartBtn.addEventListener('click', () => this.callbacks.onRestart());

    const homeBtn = document.createElement('button');
    homeBtn.type = 'button';
    homeBtn.textContent = 'Back to Home';
    homeBtn.addEventListener('click', () => {
      this.hideResult();
      this.callbacks.onGoHome();
    });

    stack.append(resumeBtn, restartBtn, homeBtn);
    panel.append(h2, sub, stack);
    this.resultOverlay.appendChild(panel);
    this.resultOverlay.hidden = false;
  }

  showResult(
    state: SimulationState,
    recording: GhostRecording,
    pb: StoredBest,
    isNewPb: boolean
  ): void {
    this.resultOverlay.innerHTML = '';
    const panel = document.createElement('div');
    panel.className = 'card-panel';

    const won = state.phase === 'won';
    const h2 = document.createElement('h2');
    h2.textContent = won
      ? 'Daily Gauntlet Clear!'
      : state.crashReason === 'core'
        ? 'Pulled Into Core'
        : state.crashReason === 'gate'
          ? 'Barrier Gate Impact'
          : 'Drifted Into Void';

    const sub = document.createElement('p');
    sub.className = 'card-subtitle';
    sub.textContent =
      state.mode === 'daily'
        ? `Daily Seed ${state.dateKey ?? ''} • 25 Anchors`
        : 'Endless Arcade Run';

    const badges = document.createElement('div');
    badges.className = 'badge-row';
    if (isNewPb) {
      const b = document.createElement('span');
      b.className = 'badge gold';
      b.innerHTML = `${iconStar(12)}<span>NEW PB + GHOST SAVED</span>`;
      badges.appendChild(b);
    }
    if (this.peerGhostLabel) {
      const b = document.createElement('span');
      b.className = 'badge';
      b.textContent = `Racing: ${this.peerGhostLabel}`;
      badges.appendChild(b);
    }

    const metrics = document.createElement('div');
    metrics.className = 'metrics-grid';
    const anchorsReached = Math.min(
      state.mode === 'daily' ? DAILY_ANCHOR_COUNT : 9999,
      state.highestAnchorIndex + 1
    );
    const items = [
      {
        label: state.mode === 'daily' ? 'Anchors' : 'Score',
        value:
          state.mode === 'daily'
            ? `${anchorsReached}/${DAILY_ANCHOR_COUNT}`
            : String(state.score),
      },
      { label: 'Time', value: formatTimeSeconds(state.elapsedTicks) },
      {
        label: 'Hyper / Gates',
        value: `${iconHyperBolt()}${state.hyperCount} • ${iconGateBreak()}${state.shatteredGates}`,
      },
      {
        label: 'Best',
        value:
          state.mode === 'daily'
            ? pb.won
              ? formatTimeSeconds(pb.bestElapsedTicks)
              : `${pb.bestAnchors}/${DAILY_ANCHOR_COUNT}`
            : `${pb.bestScore} pts`,
      },
    ];
    for (const item of items) {
      const box = document.createElement('div');
      box.className = 'metric-box';
      box.innerHTML = `<span class="metric-label">${item.label}</span><span class="metric-value">${item.value}</span>`;
      metrics.appendChild(box);
    }

    const feedback = document.createElement('div');
    feedback.className = 'feedback-msg';

    const stack = document.createElement('div');
    stack.className = 'action-stack';

    const restartBtn = document.createElement('button');
    restartBtn.type = 'button';
    restartBtn.className = 'primary';
    restartBtn.textContent = 'Run Again (R / Space)';
    restartBtn.addEventListener('click', () => this.callbacks.onRestart());
    stack.appendChild(restartBtn);

    if (state.mode === 'daily') {
      const shareBtn = document.createElement('button');
      shareBtn.type = 'button';
      shareBtn.textContent = 'Copy Daily Share Card';
      shareBtn.addEventListener('click', async () => {
        const text = formatDailyShareCard(state);
        await this.copyText(text, feedback, 'Daily summary copied!');
      });
      stack.appendChild(shareBtn);
    }

    const row = document.createElement('div');
    row.className = 'action-row';

    const ghostBtn = document.createElement('button');
    ghostBtn.type = 'button';
    ghostBtn.textContent = 'Copy Ghost Code';
    ghostBtn.addEventListener('click', async () => {
      const code = encodeGhostCode(recording);
      await this.copyText(code, feedback, `Ghost code copied (${code.length} chars)`);
    });
    row.appendChild(ghostBtn);

    const linkBtn = document.createElement('button');
    linkBtn.type = 'button';
    linkBtn.textContent = 'Challenge Link';
    linkBtn.addEventListener('click', async () => {
      const url = this.buildChallengeUrl(encodeGhostCode(recording));
      await this.copyText(url, feedback, 'Challenge link copied!');
    });
    row.appendChild(linkBtn);
    stack.appendChild(row);

    const navRow = document.createElement('div');
    navRow.className = 'action-row';

    const switchBtn = document.createElement('button');
    switchBtn.type = 'button';
    switchBtn.textContent =
      state.mode === 'daily' ? 'Endless Mode' : 'Daily Gauntlet';
    switchBtn.addEventListener('click', () => this.callbacks.onSwitchMode());

    const homeBtn = document.createElement('button');
    homeBtn.type = 'button';
    homeBtn.textContent = 'Home';
    homeBtn.addEventListener('click', () => this.callbacks.onGoHome());

    navRow.append(switchBtn, homeBtn);
    stack.appendChild(navRow);

    panel.append(h2, sub, badges, metrics, stack, feedback);
    this.resultOverlay.appendChild(panel);
    this.resultOverlay.hidden = false;
  }

  showHelpAndGhost(currentPb: StoredBest | null): void {
    this.helpOverlay.innerHTML = '';
    const panel = document.createElement('div');
    panel.className = 'card-panel';

    const h2 = document.createElement('h2');
    h2.textContent = 'How to Play & Ghost Race';

    const legend = document.createElement('ul');
    legend.className = 'legend-list';
    legend.innerHTML =
      `<li><span class="legend-swatch-svg">${legendCaptureRing()}</span><span><strong>Dashed Ring:</strong> Hold anywhere or <code>Space</code>/<code>↑</code> inside to latch.</span></li>` +
      `<li><span class="legend-swatch-svg">${legendHyperRing()}</span><span><strong>Golden Hyper-Ring:</strong> Release inside for +25% launch speed &amp; phase shield.</span></li>` +
      `<li><span class="legend-swatch-svg">${legendHazardCore()}</span><span><strong>Hazard Core:</strong> Orbit decays inward — release before hitting core!</span></li>` +
      `<li><span class="legend-swatch-svg">${legendBarrierGate()}</span><span><strong>Red Barrier Gate:</strong> Fatal normally — shatter with Hyper-Slingshot for +5 pts!</span></li>` +
      `<li><span class="legend-swatch-svg">${legendFragileOscillating()}</span><span><strong>Fragile / Oscillating:</strong> Segmented ring shatters 0.8s post-release; rail anchors slide.</span></li>`;

    const ghostLabel = document.createElement('label');
    ghostLabel.className = 'metric-label';
    ghostLabel.style.marginBottom = '6px';
    ghostLabel.textContent = 'Import Peer Ghost Code (TD1:...)';

    const input = document.createElement('input');
    input.type = 'text';
    input.className = 'ghost-input';
    input.placeholder = 'Paste TD1:... ghost code';

    const feedback = document.createElement('div');
    feedback.className = 'feedback-msg';

    const row = document.createElement('div');
    row.className = 'action-row';
    row.style.marginTop = '8px';

    const loadBtn = document.createElement('button');
    loadBtn.type = 'button';
    loadBtn.className = 'primary';
    loadBtn.textContent = 'Race Ghost';
    loadBtn.addEventListener('click', () => {
      const parsed = decodeGhostCode(input.value);
      if (!parsed) {
        feedback.textContent = 'Invalid TD1 ghost code.';
        return;
      }
      this.callbacks.onLoadPeerGhost(parsed);
      this.closeHelp();
    });

    const clearBtn = document.createElement('button');
    clearBtn.type = 'button';
    clearBtn.textContent = 'Use PB Ghost';
    clearBtn.addEventListener('click', () => {
      this.callbacks.onLoadPeerGhost(null);
      this.closeHelp();
    });

    row.append(loadBtn, clearBtn);

    const extraStack = document.createElement('div');
    extraStack.className = 'action-stack';
    extraStack.style.marginTop = '8px';

    if (currentPb?.ghostCode) {
      const pbRow = document.createElement('div');
      pbRow.className = 'action-row';

      const copyPbBtn = document.createElement('button');
      copyPbBtn.type = 'button';
      copyPbBtn.textContent = 'Copy PB Code';
      copyPbBtn.addEventListener('click', async () => {
        await this.copyText(currentPb.ghostCode, feedback, 'PB ghost code copied!');
      });

      const copyLinkBtn = document.createElement('button');
      copyLinkBtn.type = 'button';
      copyLinkBtn.textContent = 'Challenge Link';
      copyLinkBtn.addEventListener('click', async () => {
        const url = this.buildChallengeUrl(currentPb.ghostCode);
        await this.copyText(url, feedback, 'Challenge link copied!');
      });

      pbRow.append(copyPbBtn, copyLinkBtn);
      extraStack.appendChild(pbRow);
    }

    const replayTutBtn = document.createElement('button');
    replayTutBtn.type = 'button';
    replayTutBtn.textContent = 'Replay Interactive Tutorial';
    replayTutBtn.addEventListener('click', () => {
      this.closeHelp();
      this.callbacks.onReplayTutorial();
    });
    extraStack.appendChild(replayTutBtn);

    const closeBtn = document.createElement('button');
    closeBtn.type = 'button';
    closeBtn.textContent = 'Close (Esc)';
    closeBtn.addEventListener('click', () => this.closeHelp());
    extraStack.appendChild(closeBtn);

    panel.append(h2, legend, ghostLabel, input, row, extraStack, feedback);
    this.helpOverlay.appendChild(panel);
    this.helpOverlay.hidden = false;
    closeBtn.focus();
  }

  private buildChallengeUrl(code: string): string {
    const base = `${window.location.origin}${window.location.pathname}`;
    return `${base}#ghost=${encodeURIComponent(code)}`;
  }

  closeHelp(): void {
    this.helpOverlay.hidden = true;
    this.helpOverlay.innerHTML = '';
    this.callbacks.onCloseHelp();
  }

  private async copyText(text: string, feedbackEl: HTMLElement, successMsg: string): Promise<void> {
    try {
      await navigator.clipboard.writeText(text);
      feedbackEl.textContent = successMsg;
    } catch {
      feedbackEl.textContent = text;
    }
  }
}

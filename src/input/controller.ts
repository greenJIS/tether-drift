export interface InputCallbacks {
  onHoldChange: (held: boolean) => void;
  onRestart: () => void;
  onMuteToggle: () => void;
  onEscape: () => void;
  onPauseToggle: () => void;
  onBlurOrHide: () => void;
  isModalOpen: () => boolean;
  isRunEnded: () => boolean;
}

export class InputController {
  private holding = false;
  private activePointerId: number | null = null;
  private stageEl: HTMLElement;
  private callbacks: InputCallbacks;

  constructor(stageEl: HTMLElement, callbacks: InputCallbacks) {
    this.stageEl = stageEl;
    this.callbacks = callbacks;

    this.stageEl.addEventListener('pointerdown', this.onPointerDown);
    window.addEventListener('pointerup', this.onPointerUp);
    window.addEventListener('pointercancel', this.onPointerUp);
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('blur', this.onWindowBlur);
    document.addEventListener('visibilitychange', this.onVisibilityChange);
  }

  get isHolding(): boolean {
    return this.holding;
  }

  clearHold(): void {
    this.activePointerId = null;
    if (this.holding) {
      this.holding = false;
      this.callbacks.onHoldChange(false);
    }
  }

  destroy(): void {
    this.stageEl.removeEventListener('pointerdown', this.onPointerDown);
    window.removeEventListener('pointerup', this.onPointerUp);
    window.removeEventListener('pointercancel', this.onPointerUp);
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    window.removeEventListener('blur', this.onWindowBlur);
    document.removeEventListener('visibilitychange', this.onVisibilityChange);
  }

  private setHold(next: boolean): void {
    if (this.holding === next) return;
    this.holding = next;
    this.callbacks.onHoldChange(next);
  }

  private onPointerDown = (e: PointerEvent): void => {
    if (this.callbacks.isModalOpen()) return;
    if (e.pointerType === 'mouse' && e.button !== 0) return;

    // Ignore clicks on overlay buttons or floating HUD inside stage container
    const target = e.target as HTMLElement | null;
    if (target?.closest('button, input, textarea, a, .card-panel, .hud-telemetry-pill')) return;

    e.preventDefault();
    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }

    if (this.callbacks.isRunEnded()) {
      this.callbacks.onRestart();
      return;
    }

    this.activePointerId = e.pointerId;
    this.setHold(true);
  };

  private onPointerUp = (e: PointerEvent): void => {
    if (this.activePointerId !== null && e.pointerId !== this.activePointerId) return;
    this.activePointerId = null;
    this.setHold(false);
  };

  private onKeyDown = (e: KeyboardEvent): void => {
    if (e.key === 'Escape') {
      e.preventDefault();
      if (!e.repeat) {
        this.clearHold();
        this.callbacks.onEscape();
      }
      return;
    }

    const target = e.target as HTMLElement | null;
    const inTextField =
      target?.tagName === 'INPUT' ||
      target?.tagName === 'TEXTAREA' ||
      Boolean(target?.isContentEditable);
    if (inTextField) return;

    if (this.callbacks.isModalOpen()) return;

    if (e.code === 'Space' || e.code === 'ArrowUp') {
      e.preventDefault();
      if (e.repeat) return;

      if (this.callbacks.isRunEnded()) {
        this.callbacks.onRestart();
        return;
      }
      this.setHold(true);
    } else if (e.key === 'r' || e.key === 'R') {
      e.preventDefault();
      if (!e.repeat) {
        this.clearHold();
        this.callbacks.onRestart();
      }
    } else if (e.key === 'p' || e.key === 'P') {
      e.preventDefault();
      if (!e.repeat) {
        this.clearHold();
        this.callbacks.onPauseToggle();
      }
    } else if (e.key === 'm' || e.key === 'M') {
      if (!e.repeat) {
        this.callbacks.onMuteToggle();
      }
    }
  };

  private onKeyUp = (e: KeyboardEvent): void => {
    if (e.code === 'Space' || e.code === 'ArrowUp') {
      e.preventDefault();
      this.setHold(false);
    }
  };

  private onWindowBlur = (): void => {
    this.clearHold();
    this.callbacks.onBlurOrHide();
  };

  private onVisibilityChange = (): void => {
    if (document.hidden) {
      this.clearHold();
      this.callbacks.onBlurOrHide();
    }
  };
}

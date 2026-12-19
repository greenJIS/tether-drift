import { CORE_RADIUS, LATCH_MAX_R } from '../engine/constants';
import { isHyperRadius } from '../engine/sim';
import type { SimEvent, SimulationState } from '../engine/types';

export class AudioSynth {
  private ctx: AudioContext | null = null;
  private muted = false;
  private humOsc: OscillatorNode | null = null;
  private humGain: GainNode | null = null;

  constructor(muted: boolean) {
    this.muted = muted;
  }

  setMuted(muted: boolean): void {
    this.muted = muted;
    if (muted) {
      this.stopHum();
    }
  }

  unlock(): void {
    if (typeof window === 'undefined') return;
    if (!this.ctx) {
      const AudioCtor =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtor) return;
      this.ctx = new AudioCtor();
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
  }

  stopHum(): void {
    if (this.humGain && this.ctx) {
      try {
        this.humGain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.02);
      } catch {
        // ignore
      }
    }
  }

  updateOrbitHum(state: SimulationState): void {
    if (this.muted || !this.ctx || this.ctx.state !== 'running') {
      this.stopHum();
      return;
    }

    if (state.phase !== 'playing' || !state.latch) {
      this.stopHum();
      return;
    }

    if (!this.humOsc || !this.humGain) {
      this.humOsc = this.ctx.createOscillator();
      this.humGain = this.ctx.createGain();
      this.humOsc.type = 'triangle';
      this.humGain.gain.value = 0;
      this.humOsc.connect(this.humGain);
      this.humGain.connect(this.ctx.destination);
      this.humOsc.start();
    }

    const norm = Math.max(
      0,
      Math.min(1, (LATCH_MAX_R - state.latch.r) / (LATCH_MAX_R - CORE_RADIUS))
    );
    const inHyper = isHyperRadius(state.latch.r);
    const targetFreq = 155 + norm * 290 + (inHyper ? 45 : 0);
    const targetGain = inHyper ? 0.048 : 0.028;

    const now = this.ctx.currentTime;
    this.humOsc.frequency.setTargetAtTime(targetFreq, now, 0.02);
    this.humGain.gain.setTargetAtTime(targetGain, now, 0.03);
  }

  playEvents(events: SimEvent[]): void {
    if (this.muted || !this.ctx || this.ctx.state !== 'running') return;

    for (const ev of events) {
      switch (ev.type) {
        case 'latch':
          this.tone(520, 720, 0.06, 'sine', 0.07);
          break;
        case 'release':
          if (ev.hyper) {
            this.playHyperChord();
          } else {
            this.tone(360, 220, 0.08, 'triangle', 0.07);
          }
          break;
        case 'gateShatter':
          this.playGateShatter();
          break;
        case 'star':
          this.tone(880, 880, 0.06, 'sine', 0.06);
          this.tone(1320, 1320, 0.09, 'sine', 0.06, 0.05);
          break;
        case 'fragileShatter':
          this.tone(360, 130, 0.12, 'sawtooth', 0.05);
          break;
        case 'wallBounce':
          this.tone(220, 150, 0.05, 'triangle', 0.04);
          break;
        case 'crash':
          this.stopHum();
          this.tone(160, 48, 0.28, 'sawtooth', 0.11);
          break;
        case 'win':
          this.stopHum();
          this.tone(523.25, 523.25, 0.09, 'triangle', 0.08, 0);
          this.tone(659.25, 659.25, 0.09, 'triangle', 0.08, 0.08);
          this.tone(783.99, 783.99, 0.09, 'triangle', 0.08, 0.16);
          this.tone(1046.5, 1046.5, 0.22, 'triangle', 0.09, 0.24);
          break;
      }
    }
  }

  private playHyperChord(): void {
    const notes = [523.25, 659.25, 783.99];
    for (const freq of notes) {
      this.tone(freq, freq * 1.03, 0.2, 'triangle', 0.055);
    }
  }

  private playGateShatter(): void {
    if (!this.ctx) return;
    // Metallic clang + filtered noise burst
    this.tone(940, 240, 0.18, 'square', 0.06);
    this.tone(1380, 420, 0.15, 'triangle', 0.05);

    const sampleRate = this.ctx.sampleRate;
    const len = Math.floor(sampleRate * 0.14);
    const buffer = this.ctx.createBuffer(1, len, sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) {
      data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    }
    const src = this.ctx.createBufferSource();
    src.buffer = buffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'highpass';
    filter.frequency.value = 1400;

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.09, this.ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + 0.14);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.ctx.destination);
    src.start();
  }

  private tone(
    startFreq: number,
    endFreq: number,
    duration: number,
    type: OscillatorType,
    volume: number,
    delay = 0
  ): void {
    if (!this.ctx) return;
    const now = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(startFreq, now);
    if (startFreq !== endFreq) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), now + duration);
    }

    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.0008, now + duration);

    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.01);
  }
}

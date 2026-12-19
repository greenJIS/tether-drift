import { createSimulation, stepTick } from './sim';
import type { GameMode, GhostRecording, InputTransition, SimulationState } from './types';

export class GhostRecorder {
  private lastHeld = false;
  private transitions: InputTransition[] = [];

  record(tick: number, held: boolean): void {
    if (held !== this.lastHeld) {
      this.transitions.push([tick, held ? 1 : 0]);
      this.lastHeld = held;
    }
  }

  finalize(state: SimulationState): GhostRecording {
    return {
      version: 1,
      mode: state.mode,
      seed: state.seed,
      dateKey: state.dateKey,
      finalTick: state.tick,
      elapsedTicks: state.elapsedTicks,
      score: state.score,
      hyperCount: state.hyperCount,
      anchors: state.highestAnchorIndex + 1,
      transitions: this.transitions.slice(),
    };
  }
}

export class GhostPlayback {
  readonly state: SimulationState;
  readonly recording: GhostRecording;
  private cursor = 0;
  private held = false;

  constructor(recording: GhostRecording) {
    this.recording = recording;
    this.state = createSimulation({
      mode: recording.mode,
      seed: recording.seed,
      dateKey: recording.dateKey,
    });
  }

  step(): void {
    if (this.state.phase === 'won' || this.state.phase === 'over') return;
    if (this.state.tick > this.recording.finalTick) return;

    while (
      this.cursor < this.recording.transitions.length &&
      this.recording.transitions[this.cursor][0] === this.state.tick
    ) {
      this.held = this.recording.transitions[this.cursor][1] === 1;
      this.cursor += 1;
    }

    stepTick(this.state, this.held);
  }
}

function toBase64Url(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function fromBase64Url(str: string): Uint8Array | null {
  try {
    const padded = str.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((str.length + 3) % 4);
    const binary = atob(padded);
    const out = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      out[i] = binary.charCodeAt(i);
    }
    return out;
  } catch {
    return null;
  }
}

function writeVarUint(buf: number[], value: number): void {
  let v = value >>> 0;
  while (v >= 0x80) {
    buf.push((v & 0x7f) | 0x80);
    v >>>= 7;
  }
  buf.push(v);
}

function readVarUint(bytes: Uint8Array, offset: { i: number }): number | null {
  let result = 0;
  let shift = 0;
  while (offset.i < bytes.length) {
    const b = bytes[offset.i++];
    result |= (b & 0x7f) << shift;
    if ((b & 0x80) === 0) return result >>> 0;
    shift += 7;
    if (shift > 28) return null;
  }
  return null;
}

/**
 * Compact binary Ghost Code (`TD1:<base64url>`) encoding delta-tick transitions (<500 bytes).
 */
export function encodeGhostCode(rec: GhostRecording): string {
  const buf: number[] = [];
  buf.push(1); // version
  buf.push(rec.mode === 'daily' ? 0 : 1);

  const seed = rec.seed >>> 0;
  buf.push((seed >>> 24) & 0xff, (seed >>> 16) & 0xff, (seed >>> 8) & 0xff, seed & 0xff);

  const dateInt = rec.dateKey ? Number.parseInt(rec.dateKey.replace(/-/g, ''), 10) || 0 : 0;
  buf.push((dateInt >>> 24) & 0xff, (dateInt >>> 16) & 0xff, (dateInt >>> 8) & 0xff, dateInt & 0xff);

  writeVarUint(buf, rec.finalTick);
  writeVarUint(buf, rec.elapsedTicks);
  writeVarUint(buf, rec.score);
  writeVarUint(buf, rec.hyperCount);
  writeVarUint(buf, rec.anchors);
  writeVarUint(buf, rec.transitions.length);

  let prevTick = 0;
  for (const [tick, held] of rec.transitions) {
    const delta = Math.max(0, tick - prevTick);
    prevTick = tick;
    writeVarUint(buf, (delta << 1) | (held ? 1 : 0));
  }

  return `TD1:${toBase64Url(new Uint8Array(buf))}`;
}

export function decodeGhostCode(code: string): GhostRecording | null {
  const trimmed = code.trim();
  if (!trimmed.startsWith('TD1:')) return null;
  const bytes = fromBase64Url(trimmed.slice(4));
  if (!bytes || bytes.length < 14) return null;

  const version = bytes[0];
  if (version !== 1) return null;
  const modeByte = bytes[1];
  if (modeByte !== 0 && modeByte !== 1) return null;
  const mode: GameMode = modeByte === 0 ? 'daily' : 'endless';

  const seed = ((bytes[2] << 24) | (bytes[3] << 16) | (bytes[4] << 8) | bytes[5]) >>> 0;
  const dateInt = ((bytes[6] << 24) | (bytes[7] << 16) | (bytes[8] << 8) | bytes[9]) >>> 0;
  let dateKey: string | undefined;
  if (dateInt > 0) {
    const s = String(dateInt).padStart(8, '0');
    dateKey = `${s.slice(0, 4)}-${s.slice(4, 6)}-${s.slice(6, 8)}`;
  }

  const offset = { i: 10 };
  const finalTick = readVarUint(bytes, offset);
  const elapsedTicks = readVarUint(bytes, offset);
  const score = readVarUint(bytes, offset);
  const hyperCount = readVarUint(bytes, offset);
  const anchors = readVarUint(bytes, offset);
  const count = readVarUint(bytes, offset);

  if (
    finalTick === null ||
    elapsedTicks === null ||
    score === null ||
    hyperCount === null ||
    anchors === null ||
    count === null ||
    count > 5000
  ) {
    return null;
  }

  const transitions: InputTransition[] = [];
  let prevTick = 0;
  for (let idx = 0; idx < count; idx++) {
    const packed = readVarUint(bytes, offset);
    if (packed === null) return null;
    const held = (packed & 1) as 0 | 1;
    const delta = packed >>> 1;
    const tick = prevTick + delta;
    prevTick = tick;
    transitions.push([tick, held]);
  }

  return {
    version: 1,
    mode,
    seed,
    dateKey,
    finalTick,
    elapsedTicks,
    score,
    hyperCount,
    anchors,
    transitions,
  };
}

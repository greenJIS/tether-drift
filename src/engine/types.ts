export type GameMode = 'daily' | 'endless' | 'tutorial';
export type GamePhase = 'ready' | 'playing' | 'paused' | 'won' | 'over';
export type AnchorKind = 'standard' | 'oscillating' | 'fragile';

export interface Anchor {
  index: number;
  x: number;
  baseX: number;
  y: number;
  kind: AnchorKind;
  amp: number;
  phase: number;
  speed: number;
  visited: boolean;
  shattered: boolean;
  /** Remaining ticks until fragile anchor shatters post-release (-1 if inactive). */
  fragileTimerTicks: number;
  /** Whether player launched from this anchor inside the golden hyper ring. */
  hyperCleared: boolean;
  gateShattered: boolean;
}

export interface StarPickup {
  id: number;
  x: number;
  y: number;
  taken: boolean;
}

export interface BarrierGate {
  id: number;
  x: number;
  y: number;
  width: number;
  height: number;
  shattered: boolean;
  /** Anchor index immediately below this gate. */
  afterAnchorIndex: number;
}

export interface LatchState {
  anchorIndex: number;
  r: number;
  angle: number;
  omega: number;
  accumulatedAngle: number;
}

export interface PlayerState {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
}

export interface PoseSnapshot {
  x: number;
  y: number;
  vx: number;
  vy: number;
  camY: number;
  latchAnchorIndex: number | null;
  latchR: number;
  latchAngle: number;
  omega: number;
  invulnTicks: number;
}

export type SimEvent =
  | { type: 'latch'; anchorIndex: number; x: number; y: number; firstVisit: boolean }
  | { type: 'release'; anchorIndex: number; x: number; y: number; hyper: boolean }
  | { type: 'gateShatter'; gateId: number; x: number; y: number }
  | { type: 'star'; starId: number; x: number; y: number }
  | { type: 'fragileShatter'; anchorIndex: number; x: number; y: number }
  | { type: 'wallBounce'; x: number; y: number }
  | { type: 'crash'; reason: 'core' | 'gate' | 'fall'; x: number; y: number }
  | { type: 'win'; score: number; elapsedTicks: number; x: number; y: number };

export interface SimulationState {
  mode: GameMode;
  seed: number;
  dateKey?: string;
  phase: GamePhase;
  tick: number;
  elapsedTicks: number;
  hitStopTicks: number;
  invulnTicks: number;
  score: number;
  stars: number;
  hyperCount: number;
  shatteredGates: number;
  highestAnchorIndex: number;
  camY: number;
  player: PlayerState;
  prevPose: PoseSnapshot;
  latch: LatchState | null;
  anchors: Anchor[];
  starPickups: StarPickup[];
  gates: BarrierGate[];
  nextGeneratedIndex: number;
  crashReason: 'core' | 'gate' | 'fall' | null;
  /** Per-anchor summary outcome for Daily share card. */
  anchorOutcomes: ('normal' | 'hyper' | 'shatter')[];
}

export type InputTransition = readonly [tick: number, held: 0 | 1];

export interface GhostRecording {
  version: 1;
  mode: GameMode;
  seed: number;
  dateKey?: string;
  finalTick: number;
  elapsedTicks: number;
  score: number;
  hyperCount: number;
  anchors: number;
  transitions: InputTransition[];
}

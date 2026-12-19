export const WORLD_W = 460;
export const WORLD_H = 680;
export const CAMERA_PLAYER_Y_RATIO = 0.6;

export const FIXED_HZ = 120;
export const FIXED_DT = 1 / FIXED_HZ;
export const MAX_FRAME_DT = 0.05;

export const LATCH_RANGE = 112;
export const LATCH_MIN_R = 46;
export const LATCH_MAX_R = 92;

export const CORE_RADIUS = 16;
export const HYPER_MIN_R = 24;
export const HYPER_MAX_R = 40;
export const DECAY_RATE = 18;

export const REF_ORBIT_R = 62;
export const BASE_ORBIT_SPEED = 245;
export const MIN_ORBIT_SPEED = 215;
export const MAX_ORBIT_SPEED = 310;

export const MIN_LAUNCH_SPEED = 290;
export const MAX_LAUNCH_SPEED = 385;
export const HYPER_SPEED_MULT = 1.25;

export const GRAVITY = 210;
export const WALL_MARGIN = 18;
export const WALL_RESTITUTION = 0.85;
export const PLAYER_RADIUS = 9;

export const HYPER_INVULN_TICKS = 66; // 0.55s at 120Hz
export const HIT_STOP_TICKS = 5; // ~41.7ms crisp 40ms hit-stop
export const GATE_HIT_STOP_TICKS = 2;
export const FRAGILE_SHATTER_TICKS = 96; // 0.8s after release

export const DAILY_ANCHOR_COUNT = 25;
export const INITIAL_ENDLESS_BUFFER = 14;

export const ANCHOR_MIN_X = 92;
export const ANCHOR_MAX_X = WORLD_W - 92;
export const ANCHOR_MIN_DY = 125;
export const ANCHOR_MAX_DY = 165;
